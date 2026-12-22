<?php

namespace App\Http\Controllers;

use App\Enums\JournalStatus;
use App\Http\Requests\Journals\RejectJournalRequest;
use App\Http\Requests\Journals\StoreJournalRequest;
use App\Http\Requests\Journals\UpdateJournalRequest;
use App\Models\Journal;
use App\Models\JournalAudit;
use App\Models\JournalPhotoUpload;
use App\Models\Placement;
use App\Models\User;
use App\Support\ArchiveGuard;
use App\Support\JournalProgress;
use App\Support\Notifier;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Pagination\LengthAwarePaginator;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;
use Symfony\Component\HttpFoundation\StreamedResponse;

final class JournalController extends Controller
{
    public function index(Request $request): Response
    {
        $student = $request->user()?->student;
        abort_unless($student !== null, 403, 'Akses hanya untuk siswa.');

        $placement = $student->placements()
            ->with(['place'])
            ->whereIn('status', ['aktif', 'selesai'])
            ->latest()
            ->first();

        if (! $placement) {
            return Inertia::render('journals/index', [
                'placement' => null,
                'journals' => new LengthAwarePaginator([], 0, 15),
                'progress' => ['target' => 0, 'validated_count' => 0, 'percentage' => 0, 'remaining' => 0],
                'canWrite' => false,
                'isReadOnly' => true,
                'highlightJournalId' => $request->integer('highlight') ?: null,
            ]);
        }

        $isReadOnly = $placement->status->value !== 'aktif';

        $journals = $placement->journals()
            ->with(['comments.commenter'])
            ->latest('date')
            ->latest('id')
            ->paginate(15)
            ->withQueryString();

        return Inertia::render('journals/index', [
            'placement' => [
                'id' => $placement->id,
                'status' => $placement->status->value,
                'place' => [
                    'name' => $placement->place->name,
                ],
                'start_date' => $placement->start_date->toDateString(),
                'end_date' => $placement->end_date->toDateString(),
            ],
            'journals' => $journals,
            'progress' => JournalProgress::forPlacement($placement),
            'canWrite' => ! $isReadOnly,
            'isReadOnly' => $isReadOnly,
            'highlightJournalId' => $request->integer('highlight') ?: null,
        ]);
    }

    public function reviewIndex(Request $request): Response
    {
        $user = $request->user();
        abort_unless($user && ($user->can('journals.review') || $user->can('journals.comment')), 403);
        abort_unless($user->hasRole(['guru', 'pembimbing_lapangan']), 403, 'Hanya guru pembimbing atau pembimbing lapangan yang dapat mengakses review jurnal.');

        // Journal review only ever lists the user's own assignments; the
        // placements.manage shortcut in Placement::visibleTo() must not widen it.
        $visiblePlacements = Placement::query()
            ->where(function ($query) use ($user): void {
                if ($user->hasRole('guru')) {
                    $query->where('teacher_id', $user->id);
                }
                if ($user->hasRole('pembimbing_lapangan')) {
                    $query->orWhere('supervisor_id', $user->id);
                }
            })
            ->get(['id']);
        $visiblePlacementIds = $visiblePlacements->pluck('id');

        $query = Journal::whereIn('placement_id', $visiblePlacementIds)
            ->with(['placement.student', 'placement.place', 'placement.academicYear', 'placement.teacher:id,name', 'placement.supervisor:id,name', 'reviewer', 'rejecter', 'comments.commenter', 'audits.user:id,name']);

        if ($request->filled('status')) {
            $query->where('status', $request->input('status'));
        }
        if ($request->filled('date_from') || $request->filled('date_to')) {
            if ($request->filled('date_from')) {
                $query->whereDate('date', '>=', $request->input('date_from'));
            }
            if ($request->filled('date_to')) {
                $query->whereDate('date', '<=', $request->input('date_to'));
            }
        } elseif ($request->filled('date')) {
            $query->whereDate('date', $request->input('date'));
        }
        if ($request->filled('student_id')) {
            $query->whereHas('placement', function ($q) use ($request) {
                $q->where('student_id', $request->input('student_id'));
            });
        }

        $rows = $query->latest('date')->latest('id')->get();

        // shortcut: all filtered rows ship once; the client slices per_page
        // so next/prev swap instantly with no request (same pattern as
        // DashboardController::participantPage). If a reviewer's journals
        // reach the thousands, paginate server-side again instead.
        $journals = new LengthAwarePaginator(
            $rows,
            $rows->count(),
            20,
            1,
            ['path' => $request->url(), 'query' => $request->query()],
        );

        $journals->through(function (Journal $journal) use ($user): Journal {
            $placement = $journal->placement;
            $journal->setAttribute('can_review', $placement !== null
                && $user->hasRole('guru')
                && $placement->teacher_id === $user->id
                && $placement->academicYear?->isArchived() !== true);

            $journal->setAttribute('can_comment', $placement !== null
                && $user->hasRole('pembimbing_lapangan')
                && $placement->supervisor_id === $user->id
                && $placement->academicYear?->isArchived() !== true);

            return $journal;
        });

        $students = Placement::whereIn('id', $visiblePlacementIds)
            ->with('student:id,name')
            ->get()
            ->pluck('student')
            ->filter()
            ->unique('id')
            ->values()
            ->map(fn ($s) => ['id' => $s->id, 'name' => $s->name]);

        return Inertia::render('journals/review', [
            'journals' => $journals,
            'students' => $students,
            'filters' => [
                'status' => (string) ($request->input('status') ?? ''),
                'date' => (string) ($request->input('date') ?? ''),
                'date_from' => (string) ($request->input('date_from') ?? ''),
                'date_to' => (string) ($request->input('date_to') ?? ''),
                'student_id' => (string) ($request->input('student_id') ?? ''),
            ],
            'progress' => JournalProgress::forPlacements($visiblePlacements),
            'pendingCount' => Journal::whereIn('placement_id', $visiblePlacementIds)
                ->where('status', JournalStatus::Menunggu)->count(),
            'canReview' => (bool) $user->can('journals.review'),
            'canComment' => (bool) $user->can('journals.comment'),
            'currentUserId' => $user->id,
        ]);
    }

    public function store(StoreJournalRequest $request): RedirectResponse
    {
        $student = $request->user()?->student;
        abort_unless($student !== null, 403, 'Profil siswa tidak ditemukan.');

        $placement = $student->placements()
            ->where('status', 'aktif')
            ->latest()
            ->first();

        abort_unless($placement !== null, 403, 'Tidak ada penempatan aktif.');
        ArchiveGuard::ensureOpen($placement);

        $date = Carbon::parse($request->input('date'), 'Asia/Jakarta')->toDateString();
        $today = Carbon::today('Asia/Jakarta')->toDateString();

        if ($date < $placement->start_date->toDateString() || $date > $placement->end_date->toDateString() || $date > $today) {
            throw ValidationException::withMessages([
                'date' => 'Tanggal kegiatan harus berada dalam periode penempatan dan tidak boleh di masa depan.',
            ]);
        }

        $uploadIds = array_map('intval', $request->input('photo_uploads', []));

        $journal = DB::transaction(function () use ($request, $placement, $date, $uploadIds, $student): Journal {
            $photoPaths = [];

            if ($uploadIds !== []) {
                $uploads = JournalPhotoUpload::query()
                    ->where('user_id', $student->user_id)
                    ->whereIn('id', $uploadIds)
                    ->lockForUpdate()
                    ->get()
                    ->keyBy('id');

                if ($uploads->count() !== count($uploadIds)) {
                    throw ValidationException::withMessages([
                        'photo_uploads' => 'Foto belum selesai diunggah atau tidak valid. Silakan unggah ulang.',
                    ]);
                }

                foreach ($uploadIds as $uploadId) {
                    $upload = $uploads->get($uploadId);
                    $target = 'journals/'.basename($upload->path);

                    if (! Storage::disk('local')->exists($upload->path)) {
                        throw ValidationException::withMessages([
                            'photo_uploads' => 'File foto sementara tidak ditemukan. Silakan unggah ulang.',
                        ]);
                    }

                    Storage::disk('local')->move($upload->path, $target);
                    $photoPaths[] = $target;
                }
            }

            if ($request->hasFile('photos')) {
                foreach ($request->file('photos') as $photoFile) {
                    $photoPaths[] = $photoFile->store('journals', 'local');
                }
            }

            $journal = Journal::create([
                'placement_id' => $placement->id,
                'date' => $date,
                'title' => $request->input('title'),
                'description' => $request->input('description'),
                'photos' => ! empty($photoPaths) ? $photoPaths : null,
                'status' => JournalStatus::Menunggu,
            ]);

            JournalAudit::create([
                'journal_id' => $journal->id,
                'user_id' => $student->user_id,
                'action' => 'submitted',
            ]);

            if ($uploadIds !== []) {
                JournalPhotoUpload::whereIn('id', $uploadIds)->delete();
            }

            return $journal;
        });

        $dateLabel = Carbon::parse($date)->translatedFormat('d M Y');
        foreach (array_filter([$placement->teacher, $placement->supervisor]) as $reviewer) {
            Notifier::send(
                $reviewer,
                'journal_submitted',
                'Jurnal baru menunggu validasi',
                "{$student->name} mengirim jurnal tanggal {$dateLabel}.",
                '/journals/review',
                "journal-submitted:{$journal->id}:{$reviewer->id}",
                $journal->id,
            );
        }

        return back()->with('success', 'Jurnal kegiatan harian berhasil dibuat.');
    }

    public function update(UpdateJournalRequest $request, Journal $journal): RedirectResponse
    {
        $user = $request->user();
        abort_unless($journal->placement->student->user_id === $user?->id, 403);
        abort_unless($journal->placement->status->value === 'aktif', 403, 'Penempatan sudah tidak aktif.');
        ArchiveGuard::ensureOpen($journal->placement);

        if (! in_array($journal->status, [JournalStatus::Menunggu, JournalStatus::Ditolak], true)) {
            abort(422, 'Jurnal yang sudah divalidasi tidak dapat diedit.');
        }

        $date = Carbon::parse($request->input('date'), 'Asia/Jakarta')->toDateString();
        $today = Carbon::today('Asia/Jakarta')->toDateString();

        if ($date < $journal->placement->start_date->toDateString() || $date > $journal->placement->end_date->toDateString() || $date > $today) {
            throw ValidationException::withMessages([
                'date' => 'Tanggal kegiatan harus berada dalam periode penempatan dan tidak boleh di masa depan.',
            ]);
        }

        $wasRejected = $journal->status === JournalStatus::Ditolak;

        $journal->update([
            'date' => $date,
            'title' => $request->input('title'),
            'description' => $request->input('description'),
            'status' => JournalStatus::Menunggu,
            'review_note' => null,
            'reviewed_by' => null,
            'reviewed_at' => null,
        ]);

        JournalAudit::create([
            'journal_id' => $journal->id,
            'user_id' => $user?->id,
            'action' => $wasRejected ? 'resubmitted' : 'edited',
        ]);

        if ($wasRejected) {
            $placement = $journal->placement;
            $studentName = $placement->student->name;
            $dateLabel = Carbon::parse($date)->translatedFormat('d M Y');
            $stamp = now()->format('YmdHisu');

            Notifier::sendMany(
                [$placement->teacher, $placement->supervisor],
                'journal_resubmitted',
                'Jurnal dikirim ulang',
                "{$studentName} memperbaiki dan mengirim ulang jurnal tanggal {$dateLabel}.",
                '/journals/review',
                "journal-resubmitted:{$journal->id}:{$stamp}",
                $journal->id,
                $user,
            );
        }

        return back()->with('success', 'Jurnal berhasil diperbarui.');
    }

    public function destroy(Request $request, Journal $journal): RedirectResponse
    {
        $user = $request->user();
        abort_unless($journal->placement->student->user_id === $user?->id, 403);
        abort_unless($journal->placement->status->value === 'aktif', 403);
        ArchiveGuard::ensureOpen($journal->placement);

        if (! in_array($journal->status, [JournalStatus::Menunggu, JournalStatus::Ditolak], true)) {
            abort(422, 'Jurnal yang sudah divalidasi tidak dapat dihapus.');
        }

        if (is_array($journal->photos)) {
            foreach ($journal->photos as $path) {
                if ($path && Storage::disk('local')->exists($path)) {
                    Storage::disk('local')->delete($path);
                }
            }
        }

        $journal->delete();

        return back()->with('success', 'Entri jurnal berhasil dihapus.');
    }

    public function validateJournal(Request $request, Journal $journal): RedirectResponse
    {
        $user = $request->user();
        abort_unless($user !== null, 403);
        $this->authorizeReview($user, $journal->placement);
        ArchiveGuard::ensureOpen($journal->placement);

        $journal = DB::transaction(function () use ($journal, $user) {
            $locked = Journal::where('id', $journal->id)->lockForUpdate()->firstOrFail();

            if ($locked->status !== JournalStatus::Menunggu) {
                abort(422, 'Jurnal ini sudah diproses sebelumnya.');
            }

            ArchiveGuard::ensureOpen($locked->placement);

            $locked->update([
                'status' => JournalStatus::Divalidasi,
                'reviewed_by' => $user->id,
                'reviewed_at' => now(),
                'review_note' => null,
            ]);

            JournalAudit::create([
                'journal_id' => $locked->id,
                'user_id' => $user->id,
                'action' => 'validated',
            ]);

            return $locked;
        });

        $studentUser = $journal->placement->student->user;
        $dateLabel = $journal->date->translatedFormat('d M Y');
        Notifier::send(
            $studentUser,
            'journal_validated',
            'Jurnal divalidasi',
            "Jurnal tanggal {$dateLabel} telah divalidasi.",
            "/journals?highlight={$journal->id}",
            "journal-validated:{$journal->id}",
            $journal->id,
        );

        return back()->with('success', 'Jurnal berhasil divalidasi.');
    }

    public function reject(RejectJournalRequest $request, Journal $journal): RedirectResponse
    {
        $user = $request->user();
        abort_unless($user !== null, 403);
        $this->authorizeReview($user, $journal->placement);
        ArchiveGuard::ensureOpen($journal->placement);

        $journal = DB::transaction(function () use ($journal, $user, $request) {
            $locked = Journal::where('id', $journal->id)->lockForUpdate()->firstOrFail();

            if ($locked->status !== JournalStatus::Menunggu) {
                abort(422, 'Jurnal ini sudah diproses sebelumnya.');
            }

            ArchiveGuard::ensureOpen($locked->placement);

            $locked->update([
                'status' => JournalStatus::Ditolak,
                'reviewed_by' => $user->id,
                'reviewed_at' => now(),
                'review_note' => $request->input('review_note'),
                'rejection_note' => $request->input('review_note'),
                'rejection_by' => $user->id,
                'rejection_at' => now(),
            ]);

            JournalAudit::create([
                'journal_id' => $locked->id,
                'user_id' => $user->id,
                'action' => 'rejected',
                'note' => $request->input('review_note'),
            ]);

            return $locked;
        });

        $studentUser = $journal->placement->student->user;
        $dateLabel = $journal->date->translatedFormat('d M Y');
        $note = $journal->review_note ? " Catatan: {$journal->review_note}" : '';
        Notifier::send(
            $studentUser,
            'journal_rejected',
            'Jurnal ditolak',
            "Jurnal tanggal {$dateLabel} ditolak.{$note}",
            "/journals?highlight={$journal->id}",
            "journal-rejected:{$journal->id}",
            $journal->id,
        );

        return back()->with('success', 'Jurnal telah ditolak.');
    }

    public function photo(Request $request, Journal $journal, int $index): StreamedResponse
    {
        $user = $request->user();
        abort_unless($user !== null, 403);

        $this->authorizeViewPhoto($user, $journal->placement);

        $photos = $journal->photos;
        if (! is_array($photos) || ! isset($photos[$index])) {
            abort(404, 'Foto tidak ditemukan.');
        }

        $path = $photos[$index];
        if (! Storage::disk('local')->exists($path)) {
            abort(404, 'File foto tidak ditemukan.');
        }

        return Storage::disk('local')->response($path, null, [
            'Content-Disposition' => 'inline',
        ]);
    }

    private function authorizeReview(User $user, Placement $placement): void
    {
        if ($user->hasRole('guru') && $placement->teacher_id === $user->id) {
            return;
        }

        abort(403, 'Anda tidak berwenang memvalidasi jurnal untuk penempatan ini.');
    }

    private function authorizeViewPhoto(User $user, Placement $placement): void
    {
        if ($placement->student->user_id === $user->id) {
            return;
        }

        if ($placement->teacher_id === $user->id || $placement->supervisor_id === $user->id) {
            return;
        }

        abort(403, 'Tidak memiliki akses ke foto ini.');
    }
}
