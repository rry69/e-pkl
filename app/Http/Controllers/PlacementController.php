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
use App\Models\Place;
use App\Models\Placement;
use App\Models\Student;
use App\Models\User;
use App\Support\Notifier;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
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
        $activeYear = AcademicYear::query()->where('is_active', true)->first();
        $placements = $placementQuery->with(['student', 'place', 'teacher', 'supervisor', 'academicYear'])->latest()->get();

        return Inertia::render('placements/index', [
            'placements' => $placements,
            'journalTargets' => JournalTarget::whereIn('placement_id', $placements->pluck('id'))->pluck('target', 'placement_id'),
            'students' => Student::with('academicYear')->orderBy('name')->get(['id', 'name', 'academic_year_id']),
            'places' => Place::query()->where('is_active', true)->orderBy('name')->get()
                ->map(fn (Place $place) => [
                    'id' => $place->id,
                    'name' => $place->name,
                    'quota' => $place->quota,
                    'remaining_quota' => max(0, $place->quota - $place->placements()
                        ->when($activeYear, fn ($query) => $query->where('academic_year_id', $activeYear->id))
                        ->whereIn('status', ['aktif', 'selesai'])->count()),
                ])->values(),
            'teachers' => User::role('guru')->where('is_active', true)->orderBy('name')->get(['id', 'name']),
            'supervisors' => User::role('pembimbing_lapangan')->where('is_active', true)->orderBy('name')->get(['id', 'name', 'place_id']),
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
        $placement = $this->createPlacement($student, $data);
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
        $placement = $this->createPlacement($student, $request->validated());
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

            $placement->update([
                ...$request->safe()->only(['teacher_id', 'supervisor_id', 'decision_note']),
                'status' => 'aktif', 'decided_by' => $request->user()->id, 'decided_at' => now(),
            ]);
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
    private function createPlacement(Student $student, array $data): Placement
    {
        return DB::transaction(function () use ($student, $data): Placement {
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

            return $student->placements()->create([
                'place_id' => $place->id,
                'academic_year_id' => $year->id,
                'status' => 'diajukan',
                'start_date' => $data['start_date'],
                'end_date' => $data['end_date'],
                'note' => $data['note'] ?? null,
            ]);
        });
    }
}
