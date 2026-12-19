<?php

namespace App\Http\Controllers;

use App\Enums\PlacementStatus;
use App\Http\Requests\Placements\ApprovePlacementRequest;
use App\Http\Requests\Placements\RejectPlacementRequest;
use App\Http\Requests\Placements\StorePlacementRequest;
use App\Http\Requests\Placements\SubmitPlacementRequest;
use App\Http\Requests\Placements\UpdatePlacementRequest;
use App\Models\AcademicYear;
use App\Models\JournalTarget;
use App\Models\MasterDataAudit;
use App\Models\Place;
use App\Models\Placement;
use App\Models\Student;
use App\Models\User;
use App\Support\Notifier;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;

class PlacementController extends Controller
{
    public function index(Request $request): Response
    {
        $user = $request->user();
        abort_unless($user?->can('placements.view') || $user?->can('placements.approve'), 403);

        $placementQuery = $user->can('placements.manage')
            ? Placement::query()
            : Placement::query()->where(fn ($query) => $query
                ->where('status', 'diajukan')->orWhere('teacher_id', $user->id));
        if ($search = $request->input('search')) {
            $placementQuery->where(function ($q) use ($search) {
                $q->whereHas('student', fn ($s) => $s->where('name', 'like', "%{$search}%"))
                    ->orWhereHas('place', fn ($p) => $p->where('name', 'like', "%{$search}%"));
            });
        }

        if (in_array($request->input('status'), ['diajukan', 'aktif', 'ditolak', 'ditarik', 'selesai'], true)) {
            $placementQuery->where('status', $request->input('status'));
        }

        if ($academicYearId = $request->input('academic_year_id')) {
            $placementQuery->where('academic_year_id', $academicYearId);
        }

        $activeYearId = AcademicYear::query()->where('is_active', true)->value('id');
        $placements = $placementQuery
            ->select(['id', 'student_id', 'place_id', 'teacher_id', 'supervisor_id', 'academic_year_id', 'status', 'start_date', 'end_date', 'note', 'decision_note', 'created_at', 'updated_at'])
            ->with([
                'student:id,name,user_id',
                'student.user:id,profile_photo_path',
                'place:id,name,quota',
                'teacher:id,name',
                'supervisor:id,name',
                'academicYear:id,name',
            ])
            ->latest()->latest('id')->paginate(15)->withQueryString();

        $placements->through(function ($placement) {
            $student = $placement->student;
            if ($student !== null) {
                $student->setAttribute('avatar', $student->user?->profile_photo_path ? Storage::disk('public')->url($student->user->profile_photo_path) : null);
            }

            return $placement;
        });

        // One grouped count instead of four separate COUNT queries. Kept in a closure
        // (below) so partial reloads that don't ask for stats skip it entirely.

        return Inertia::render('placements/index', [
            'placements' => $placements,
            'stats' => function () use ($activeYearId) {
                $counts = Placement::query()
                    ->when($activeYearId, fn ($q) => $q->where('academic_year_id', $activeYearId))
                    ->selectRaw('status, COUNT(*) as aggregate')
                    ->groupBy('status')
                    ->pluck('aggregate', 'status');

                // Real monthly counts (last 6 months incl. current) for the KPI sparklines.
                $months = collect(range(0, 5))->map(fn ($i) => now()->subMonths(5 - $i)->format('Y-m'));

                $recent = Placement::query()
                    ->when($activeYearId, fn ($q) => $q->where('academic_year_id', $activeYearId))
                    ->where('created_at', '>=', now()->subMonths(5)->startOfMonth())
                    ->get(['status', 'created_at']);

                $trend = fn (array $statuses) => $months
                    ->map(fn ($month) => $recent
                        ->whereIn('status', $statuses)
                        ->filter(fn ($row) => $row->created_at->format('Y-m') === $month)
                        ->count())
                    ->all();

                return [
                    'diajukan' => (int) ($counts['diajukan'] ?? 0),
                    'aktif' => (int) ($counts['aktif'] ?? 0),
                    'selesai' => (int) ($counts['selesai'] ?? 0),
                    'ditolak' => (int) ($counts['ditolak'] ?? 0) + (int) ($counts['ditarik'] ?? 0),
                    'trends' => [
                        'diajukan' => $trend(['diajukan']),
                        'aktif' => $trend(['aktif']),
                        'selesai' => $trend(['selesai']),
                        'ditolak' => $trend(['ditolak', 'ditarik']),
                    ],
                ];
            },
            'filters' => [
                'search' => $request->input('search', ''),
                'status' => $request->input('status', ''),
                'academic_year_id' => $request->input('academic_year_id', ''),
            ],
            // Dialog option lists are closures: partial reloads (search/filter/pagination)
            // skip them entirely instead of re-querying unrelated data on every keystroke.
            'academicYears' => fn () => AcademicYear::query()->orderByDesc('id')->get(['id', 'name']),
            'journalTargets' => fn () => JournalTarget::whereIn('placement_id', $placements->getCollection()->pluck('id'))->pluck('target', 'placement_id'),
            'students' => fn () => Student::query()->orderBy('name')->get(['id', 'name', 'academic_year_id']),
            'places' => fn () => Place::query()
                ->where('is_active', true)
                ->select(['id', 'name', 'quota'])
                ->withCount(['placements as taken_count' => fn ($q) => $q
                    ->when($activeYearId, fn ($sub) => $sub->where('academic_year_id', $activeYearId))
                    ->whereIn('status', ['aktif', 'selesai'])])
                ->orderBy('name')
                ->get()
                ->map(fn (Place $place) => [
                    'id' => $place->id,
                    'name' => $place->name,
                    'quota' => $place->quota,
                    'remaining_quota' => max(0, $place->quota - (int) $place->taken_count),
                ])->values(),
            'teachers' => fn () => User::role('guru')->where('is_active', true)->orderBy('name')->get(['id', 'name']),
            'supervisors' => fn () => User::role('pembimbing_lapangan')->where('is_active', true)->orderBy('name')->get(['id', 'name', 'place_id']),
            'canApprove' => (bool) $user->can('placements.approve'),
            'canManage' => (bool) $user->can('placements.manage'),
            'canManageTarget' => (bool) $user->can('journal_targets.manage'),
        ]);
    }

    public function mine(Request $request): Response
    {
        $student = $request->user()?->student;
        if ($student === null) {
            return Inertia::render('placements/my', [
                'placement' => null,
                'history' => [],
                'places' => [],
                'academicYear' => null,
                'canSubmit' => false,
            ]);
        }

        $placements = $student->placements()->with(['place', 'teacher', 'supervisor', 'academicYear'])->latest()->get();
        $year = $student->academicYear;
        $places = Place::where('is_active', true)->orderBy('name')->get()
            ->map(fn (Place $place) => [
                'id' => $place->id,
                'name' => $place->name,
                'quota' => $place->quota,
                'remaining_quota' => max(0, $place->quota - $place->placements()
                    ->when($year, fn ($query) => $query->where('academic_year_id', $year->id))
                    ->whereIn('status', ['aktif', 'selesai'])->count()),
            ])->values();

        return Inertia::render('placements/my', [
            'placement' => $placements->first(),
            'history' => $placements,
            'places' => $places,
            'academicYear' => $year,
            'canSubmit' => $year?->is_active && ! $placements->contains(fn ($placement) => in_array($placement->status->value, ['diajukan', 'aktif', 'selesai'], true)),
        ]);
    }

    public function store(StorePlacementRequest $request): RedirectResponse
    {
        $data = $request->validated();
        $student = Student::findOrFail((int) $data['student_id']);
        $placement = $this->createPlacement($student, $data, $request->user()?->id);
        $placement->loadMissing(['student.user', 'place']);

        $approvers = User::permission('placements.approve')->where('is_active', true)->get();
        Notifier::sendMany(
            $approvers,
            'placement_submitted',
            'Pengajuan PKL baru',
            "{$student->name} diajukan ke {$placement->place->name}.",
            '/placements',
            "placement-submitted:{$placement->id}",
            $placement->id,
            $request->user(),
        );

        Notifier::sendMany(
            [$placement->student->user],
            'placement_submitted',
            'Pengajuan PKL dibuat',
            "Pengajuan penempatan PKL Anda di {$placement->place->name} telah dibuat dan menunggu persetujuan.",
            '/my-placement',
            "placement-submitted:{$placement->id}",
            $placement->id,
            $request->user(),
        );

        return back()->with('success', 'Pengajuan penempatan berhasil dibuat.');
    }

    public function submit(SubmitPlacementRequest $request): RedirectResponse
    {
        $student = $request->user()->student;
        abort_if($student === null, 404);
        $placement = $this->createPlacement($student, $request->validated(), $request->user()?->id);
        $placement->loadMissing('place');

        $approvers = User::permission('placements.approve')->where('is_active', true)->get();
        Notifier::sendMany(
            $approvers,
            'placement_submitted',
            'Pengajuan PKL baru',
            "{$student->name} mengajukan penempatan PKL di {$placement->place->name}.",
            '/placements',
            "placement-submitted:{$placement->id}",
            $placement->id,
            $request->user(),
        );

        return back()->with('success', 'Pengajuan penempatan berhasil dikirim.');
    }

    public function withdraw(Request $request, Placement $placement): RedirectResponse
    {
        abort_unless($placement->student->user_id === $request->user()->id, 403);
        abort_unless($placement->status->value === 'diajukan', 422);
        $placement->update([
            'status' => 'ditarik',
            'decided_by' => $request->user()->id,
            'decided_at' => now(),
            'decision_note' => 'Ditarik oleh peserta.',
        ]);
        MasterDataAudit::record('placement', $placement->id, $request->user()->id, 'withdraw', ['status' => 'diajukan'], ['status' => 'ditarik']);

        $placement->loadMissing(['student', 'place']);
        $approvers = User::permission('placements.approve')->where('is_active', true)->get();
        Notifier::sendMany(
            $approvers,
            'placement_withdrawn',
            'Pengajuan PKL ditarik',
            "{$placement->student->name} menarik pengajuan penempatan di {$placement->place->name}.",
            '/placements',
            "placement-withdrawn:{$placement->id}",
            $placement->id,
            $request->user(),
        );

        return back()->with('success', 'Pengajuan berhasil ditarik.');
    }

    public function approve(ApprovePlacementRequest $request, Placement $placement): RedirectResponse
    {
        DB::transaction(function () use ($request, $placement): void {
            $student = Student::whereKey($placement->student_id)->lockForUpdate()->firstOrFail();
            $placement = Placement::whereKey($placement->id)->lockForUpdate()->firstOrFail();
            abort_unless($placement->status === PlacementStatus::Diajukan, 422);
            if ($student->placements()->where('academic_year_id', $placement->academic_year_id)
                ->where('id', '!=', $placement->id)->whereIn('status', ['aktif', 'selesai'])->exists()) {
                throw ValidationException::withMessages(['student_id' => 'Peserta sudah memiliki penempatan aktif pada tahun ini.']);
            }

            $place = Place::whereKey($placement->place_id)->lockForUpdate()->firstOrFail();
            abort_if(! $place->is_active, 422, 'Tempat magang tidak aktif.');
            if ($place->placements()->where('academic_year_id', $placement->academic_year_id)
                ->whereIn('status', ['aktif', 'selesai'])->count() >= $place->quota) {
                throw ValidationException::withMessages(['place_id' => 'Kuota tempat magang sudah penuh.']);
            }

            $before = ['status' => $placement->status->value, 'teacher_id' => $placement->teacher_id, 'supervisor_id' => $placement->supervisor_id];
            $placement->update([
                ...$request->safe()->only(['teacher_id', 'supervisor_id', 'decision_note']),
                'status' => 'aktif', 'decided_by' => $request->user()->id, 'decided_at' => now(),
            ]);
            MasterDataAudit::record('placement', $placement->id, $request->user()->id, 'approve', $before, ['status' => $placement->status->value, 'teacher_id' => $placement->teacher_id, 'supervisor_id' => $placement->supervisor_id]);
        });

        $placement->refresh()->load(['student.user', 'place', 'teacher', 'supervisor']);
        $actor = $request->user();

        Notifier::sendMany(
            [$placement->student->user],
            'placement_approved',
            'Penempatan PKL disetujui',
            "Pengajuan penempatan PKL Anda di {$placement->place->name} telah disetujui.",
            '/my-placement',
            "placement-approved:{$placement->id}",
            $placement->id,
            $actor,
        );

        Notifier::sendMany(
            [$placement->teacher],
            'placement_assigned',
            'Penugasan bimbingan PKL baru',
            "Anda ditugaskan membimbing {$placement->student->name} di {$placement->place->name}.",
            '/placements',
            "placement-assigned:{$placement->id}",
            $placement->id,
            $actor,
        );

        Notifier::sendMany(
            [$placement->supervisor],
            'placement_assigned',
            'Penugasan bimbingan PKL baru',
            "Anda ditugaskan membimbing {$placement->student->name} di {$placement->place->name}.",
            '/monitoring',
            "placement-assigned:{$placement->id}",
            $placement->id,
            $actor,
        );

        return back()->with('success', 'Penempatan disetujui.');
    }

    public function reject(RejectPlacementRequest $request, Placement $placement): RedirectResponse
    {
        abort_unless($placement->status === PlacementStatus::Diajukan, 422);
        $placement->update([
            'status' => 'ditolak', 'decision_note' => $request->validated('decision_note'),
            'decided_by' => $request->user()->id, 'decided_at' => now(),
        ]);
        MasterDataAudit::record('placement', $placement->id, $request->user()->id, 'reject', ['status' => 'diajukan'], ['status' => 'ditolak', 'decision_note' => $placement->decision_note]);

        $placement->loadMissing(['student.user', 'place']);
        $note = $placement->decision_note ? " Catatan: {$placement->decision_note}" : '';
        Notifier::sendMany(
            [$placement->student->user],
            'placement_rejected',
            'Pengajuan PKL ditolak',
            "Pengajuan penempatan PKL Anda di {$placement->place->name} ditolak.{$note}",
            '/my-placement',
            "placement-rejected:{$placement->id}",
            $placement->id,
            $request->user(),
        );

        return back()->with('success', 'Pengajuan ditolak.');
    }

    public function complete(Request $request, Placement $placement): RedirectResponse
    {
        abort_unless($request->user()->can('placements.manage') || $placement->teacher_id === $request->user()->id, 403);
        abort_unless($placement->status === PlacementStatus::Aktif, 422);
        $placement->update(['status' => 'selesai']);
        MasterDataAudit::record('placement', $placement->id, $request->user()->id, 'complete', ['status' => 'aktif'], ['status' => 'selesai']);

        $placement->loadMissing(['student.user', 'place', 'teacher', 'supervisor']);
        $actor = $request->user();
        $body = "Penempatan PKL {$placement->student->name} di {$placement->place->name} telah ditandai selesai.";

        Notifier::sendMany(
            [$placement->student->user],
            'placement_completed',
            'Penempatan PKL selesai',
            $body,
            '/my-placement',
            "placement-completed:{$placement->id}",
            $placement->id,
            $actor,
        );
        Notifier::sendMany(
            [$placement->teacher],
            'placement_completed',
            'Penempatan PKL selesai',
            $body,
            '/placements',
            "placement-completed:{$placement->id}",
            $placement->id,
            $actor,
        );
        Notifier::sendMany(
            [$placement->supervisor],
            'placement_completed',
            'Penempatan PKL selesai',
            $body,
            '/monitoring',
            "placement-completed:{$placement->id}",
            $placement->id,
            $actor,
        );

        return back()->with('success', 'Penempatan ditandai selesai.');
    }

    public function update(UpdatePlacementRequest $request, Placement $placement): RedirectResponse
    {
        abort_unless($placement->status === PlacementStatus::Aktif, 422);

        $before = [
            'start_date' => $placement->start_date->toDateString(),
            'end_date' => $placement->end_date->toDateString(),
            'teacher_id' => $placement->teacher_id,
            'supervisor_id' => $placement->supervisor_id,
        ];

        $placement->update($request->validated());
        $placement->refresh()->load(['student.user', 'place', 'teacher', 'supervisor']);

        $changed = $before['start_date'] !== $placement->start_date->toDateString()
            || $before['end_date'] !== $placement->end_date->toDateString()
            || $before['teacher_id'] !== $placement->teacher_id
            || $before['supervisor_id'] !== $placement->supervisor_id;

        if ($changed) {
            $actor = $request->user();
            $stamp = now()->format('YmdHisu');
            MasterDataAudit::record('placement', $placement->id, $actor->id, 'update', $before, ['start_date' => $placement->start_date->toDateString(), 'end_date' => $placement->end_date->toDateString(), 'teacher_id' => $placement->teacher_id, 'supervisor_id' => $placement->supervisor_id]);
            $body = "Detail penempatan PKL {$placement->student->name} di {$placement->place->name} telah diperbarui.";

            Notifier::sendMany(
                [$placement->student->user],
                'placement_updated',
                'Penempatan PKL diperbarui',
                $body,
                '/my-placement',
                "placement-updated:{$placement->id}:{$stamp}",
                $placement->id,
                $actor,
            );
            Notifier::sendMany(
                [$placement->teacher],
                'placement_updated',
                'Penempatan PKL diperbarui',
                $body,
                '/placements',
                "placement-updated:{$placement->id}:{$stamp}",
                $placement->id,
                $actor,
            );
            Notifier::sendMany(
                [$placement->supervisor],
                'placement_updated',
                'Penempatan PKL diperbarui',
                $body,
                '/monitoring',
                "placement-updated:{$placement->id}:{$stamp}",
                $placement->id,
                $actor,
            );
        }

        return back()->with('success', 'Penempatan diperbarui.');
    }

    /** @param array<string, mixed> $data */
    private function createPlacement(Student $student, array $data, ?int $userId = null): Placement
    {
        return DB::transaction(function () use ($student, $data, $userId): Placement {
            $student = Student::whereKey($student->id)->lockForUpdate()->firstOrFail();
            $year = $student->academicYear;
            $place = Place::whereKey($data['place_id'])->lockForUpdate()->firstOrFail();

            $startDate = Carbon::parse($data['start_date']);
            $endDate = Carbon::parse($data['end_date']);
            if (! $year->is_active || $startDate->lt($year->start_date) || $endDate->gt($year->end_date)) {
                throw ValidationException::withMessages(['start_date' => 'Periode harus berada dalam tahun ajaran aktif.']);
            }
            if (! $place->is_active) {
                throw ValidationException::withMessages(['place_id' => 'Tempat magang tidak aktif.']);
            }
            if ($student->placements()->where('academic_year_id', $year->id)->whereIn('status', ['diajukan', 'aktif', 'selesai'])->exists()) {
                throw ValidationException::withMessages(['place_id' => 'Peserta sudah memiliki penempatan berjalan pada tahun ajaran ini.']);
            }
            if ($place->placements()->where('academic_year_id', $year->id)->whereIn('status', ['aktif', 'selesai'])->count() >= $place->quota) {
                throw ValidationException::withMessages(['place_id' => 'Kuota tempat magang sudah penuh.']);
            }

            $placement = $student->placements()->create([
                'place_id' => $place->id,
                'academic_year_id' => $year->id,
                'status' => 'diajukan',
                'start_date' => $data['start_date'],
                'end_date' => $data['end_date'],
                'note' => $data['note'] ?? null,
            ]);
            MasterDataAudit::record('placement', $placement->id, $userId, 'create', [], ['student_id' => $placement->student_id, 'place_id' => $placement->place_id, 'academic_year_id' => $placement->academic_year_id, 'status' => $placement->status->value, 'start_date' => $placement->start_date->toDateString(), 'end_date' => $placement->end_date->toDateString()]);

            return $placement;
        });
    }
}
