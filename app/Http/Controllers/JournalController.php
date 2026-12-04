<?php

namespace App\Http\Controllers;

use App\Enums\JournalStatus;
use App\Http\Requests\Journals\RejectJournalRequest;
use App\Http\Requests\Journals\StoreJournalRequest;
use App\Http\Requests\Journals\UpdateJournalRequest;
use App\Models\Journal;
use App\Models\Placement;
use App\Models\User;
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
        if (! $student) {
            return Inertia::render('journals/index', [
                'placement' => null,
                'journals' => new LengthAwarePaginator([], 0, 15),
                'canWrite' => false,
                'isReadOnly' => true,
            ]);
        }

        $placement = $student->placements()
            ->with(['place'])
            ->whereIn('status', ['aktif', 'selesai'])
            ->latest()
            ->first();

        if (! $placement) {
            return Inertia::render('journals/index', [
                'placement' => null,
                'journals' => new LengthAwarePaginator([], 0, 15),
                'canWrite' => false,
                'isReadOnly' => true,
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
            'canWrite' => ! $isReadOnly,
            'isReadOnly' => $isReadOnly,
        ]);
    }

    public function reviewIndex(Request $request): Response
    {
        $user = $request->user();
        abort_unless($user && ($user->can('journals.review') || $user->can('journals.comment')), 403);

        $visiblePlacementIds = Placement::visibleTo($user)->pluck('id');

        $query = Journal::whereIn('placement_id', $visiblePlacementIds)
            ->with(['placement.student', 'placement.place', 'reviewer', 'comments.commenter']);

        if ($request->filled('status')) {
            $query->where('status', $request->input('status'));
        }
        if ($request->filled('date')) {
            $query->whereDate('date', $request->input('date'));
        }
        if ($request->filled('student_id')) {
            $query->whereHas('placement', function ($q) use ($request) {
                $q->where('student_id', $request->input('student_id'));
            });
        }

        $journals = $query->latest('date')->latest('id')->paginate(20)->withQueryString();

        return Inertia::render('journals/review', [
            'journals' => $journals,
            'filters' => [
                'status' => $request->input('status'),
                'date' => $request->input('date'),
                'student_id' => $request->input('student_id'),
            ],
            'canReview' => (bool) $user->can('journals.review'),
            'canComment' => (bool) $user->can('journals.comment'),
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

        $date = Carbon::parse($request->input('date'), 'Asia/Jakarta')->toDateString();
        $today = Carbon::today('Asia/Jakarta')->toDateString();

        if ($date < $placement->start_date->toDateString() || $date > $placement->end_date->toDateString() || $date > $today) {
            throw ValidationException::withMessages([
                'date' => 'Tanggal kegiatan harus berada dalam periode penempatan dan tidak boleh di masa depan.',
            ]);
        }

        $photoPaths = [];
        if ($request->hasFile('photos')) {
            foreach ($request->file('photos') as $photoFile) {
                $photoPaths[] = $photoFile->store('journals', 'local');
            }
        }

        Journal::create([
            'placement_id' => $placement->id,
            'date' => $date,
            'title' => $request->input('title'),
            'description' => $request->input('description'),
            'photos' => ! empty($photoPaths) ? $photoPaths : null,
            'status' => JournalStatus::Menunggu,
        ]);

        return back()->with('success', 'Jurnal kegiatan harian berhasil dibuat.');
    }

    public function update(UpdateJournalRequest $request, Journal $journal): RedirectResponse
    {
        $user = $request->user();
        abort_unless($journal->placement->student->user_id === $user?->id, 403);
        abort_unless($journal->placement->status->value === 'aktif', 403, 'Penempatan sudah tidak aktif.');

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

        $journal->update([
            'date' => $date,
            'title' => $request->input('title'),
            'description' => $request->input('description'),
            'status' => JournalStatus::Menunggu,
            'review_note' => null,
            'reviewed_by' => null,
            'reviewed_at' => null,
        ]);

        return back()->with('success', 'Jurnal berhasil diperbarui.');
    }

    public function destroy(Request $request, Journal $journal): RedirectResponse
    {
        $user = $request->user();
        abort_unless($journal->placement->student->user_id === $user?->id, 403);
        abort_unless($journal->placement->status->value === 'aktif', 403);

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

        DB::transaction(function () use ($journal, $user) {
            $locked = Journal::where('id', $journal->id)->lockForUpdate()->firstOrFail();

            if ($locked->status !== JournalStatus::Menunggu) {
                abort(422, 'Jurnal ini sudah diproses sebelumnya.');
            }

            $locked->update([
                'status' => JournalStatus::Divalidasi,
                'reviewed_by' => $user->id,
                'reviewed_at' => now(),
                'review_note' => null,
            ]);
        });

        return back()->with('success', 'Jurnal berhasil divalidasi.');
    }

    public function reject(RejectJournalRequest $request, Journal $journal): RedirectResponse
    {
        $user = $request->user();
        abort_unless($user !== null, 403);
        $this->authorizeReview($user, $journal->placement);

        DB::transaction(function () use ($journal, $user, $request) {
            $locked = Journal::where('id', $journal->id)->lockForUpdate()->firstOrFail();

            if ($locked->status !== JournalStatus::Menunggu) {
                abort(422, 'Jurnal ini sudah diproses sebelumnya.');
            }

            $locked->update([
                'status' => JournalStatus::Ditolak,
                'reviewed_by' => $user->id,
                'reviewed_at' => now(),
                'review_note' => $request->input('review_note'),
            ]);
        });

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
        if ($user->can('placements.manage')) {
            return;
        }

        if ($user->hasRole('guru') && $placement->teacher_id === $user->id) {
            return;
        }

        abort(403, 'Anda tidak berwenang memvalidasi jurnal untuk penempatan ini.');
    }

    private function authorizeViewPhoto(User $user, Placement $placement): void
    {
        if ($user->can('placements.manage')) {
            return;
        }

        if ($placement->student->user_id === $user->id) {
            return;
        }

        if ($placement->teacher_id === $user->id || $placement->supervisor_id === $user->id) {
            return;
        }

        abort(403, 'Tidak memiliki akses ke foto ini.');
    }
}
