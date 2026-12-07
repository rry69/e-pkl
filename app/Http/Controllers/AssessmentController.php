<?php

namespace App\Http\Controllers;

use App\Enums\AssessmentComponent;
use App\Enums\AssessmentStatus;
use App\Enums\Permission as PermissionEnum;
use App\Enums\PlacementStatus;
use App\Http\Requests\Assessments\UpdateAssessmentRequest;
use App\Models\Assessment;
use App\Models\AssessmentAudit;
use App\Models\Placement;
use App\Support\ArchiveGuard;
use App\Support\AssessmentCalculator;
use App\Support\Notifier;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;

final class AssessmentController extends Controller
{
    public function index(Request $request): Response
    {
        $user = $request->user();
        $canManage = $user !== null && $user->can(PermissionEnum::AssessmentsManage->value);

        abort_unless(
            $canManage
            || $user?->can(PermissionEnum::AssessmentsField->value)
            || $user?->can(PermissionEnum::AssessmentsSchool->value),
            403,
        );

        $placements = ($canManage ? Placement::query() : Placement::visibleTo($user))
            ->whereIn('status', [PlacementStatus::Aktif, PlacementStatus::Selesai])
            ->with(['student.classroom', 'student.major', 'place', 'teacher', 'supervisor'])
            ->orderByDesc('start_date')
            ->get();

        $rows = $placements->map(function (Placement $placement) use ($user, $canManage): array {
            $assessments = $this->ensureComponents($placement);

            $audits = AssessmentAudit::whereIn('assessment_id', $assessments->pluck('id'))
                ->with('user:id,name')
                ->latest('id')
                ->limit(20)
                ->get();

            $components = [];

            foreach (AssessmentComponent::cases() as $component) {
                /** @var Assessment $assessment */
                $assessment = $assessments->get($component->value);
                $evaluator = $component === AssessmentComponent::Lapangan
                    ? $placement->supervisor
                    : $placement->teacher;

                $isEvaluator = match ($component) {
                    AssessmentComponent::Lapangan => $placement->supervisor_id !== null
                        && $placement->supervisor_id === $user->id
                        && $user->can(PermissionEnum::AssessmentsField->value),
                    AssessmentComponent::Sekolah => $placement->teacher_id !== null
                        && $placement->teacher_id === $user->id
                        && $user->can(PermissionEnum::AssessmentsSchool->value),
                };

                $components[$component->value] = [
                    'name' => $assessment->name,
                    'weight' => $assessment->weight,
                    'score' => $assessment->score,
                    'status' => $assessment->status->value,
                    'finalized_at' => $assessment->finalized_at?->toDateTimeString(),
                    'evaluator' => $evaluator?->name,
                    'can_edit' => $assessment->status !== AssessmentStatus::Final
                        && ($canManage || $isEvaluator),
                ];
            }

            return [
                'placement_id' => $placement->id,
                'student' => [
                    'id' => $placement->student->id,
                    'name' => $placement->student->name,
                    'nis' => $placement->student->nis,
                    'classroom' => $placement->student->classroom->name,
                    'major' => $placement->student->major->name,
                ],
                'place' => $placement->place->name,
                'status' => $placement->status->value,
                'teacher_name' => $placement->teacher?->name,
                'supervisor_name' => $placement->supervisor?->name,
                'components' => $components,
                'final' => AssessmentCalculator::forPlacement($placement),
                'audits' => $audits->map(fn (AssessmentAudit $audit) => [
                    'id' => $audit->id,
                    'action' => $audit->action,
                    'user' => $audit->user?->name,
                    'old_score' => $audit->old_score,
                    'new_score' => $audit->new_score,
                    'old_status' => $audit->old_status,
                    'new_status' => $audit->new_status,
                    'created_at' => $audit->created_at?->toDateTimeString(),
                ])->all(),
            ];
        });

        return Inertia::render('assessments/index', [
            'rows' => $rows,
            'canManage' => $canManage,
        ]);
    }

    public function update(UpdateAssessmentRequest $request, Placement $placement, string $component): RedirectResponse
    {
        $componentEnum = AssessmentComponent::tryFrom($component);
        abort_if($componentEnum === null, 404);

        abort_unless(
            in_array($placement->status, [PlacementStatus::Aktif, PlacementStatus::Selesai], true),
            422,
            'Penilaian hanya tersedia untuk penempatan aktif atau selesai.',
        );
        ArchiveGuard::ensureOpen($placement);

        $user = $request->user();
        $canManage = $user->can(PermissionEnum::AssessmentsManage->value);

        $isEvaluator = match ($componentEnum) {
            AssessmentComponent::Lapangan => $placement->supervisor_id !== null
                && $placement->supervisor_id === $user->id
                && $user->can(PermissionEnum::AssessmentsField->value),
            AssessmentComponent::Sekolah => $placement->teacher_id !== null
                && $placement->teacher_id === $user->id
                && $user->can(PermissionEnum::AssessmentsSchool->value),
        };

        abort_unless($canManage || $isEvaluator, 403);

        /** @var Assessment $assessment */
        $assessment = $this->ensureComponents($placement)->get($componentEnum->value);

        abort_if(
            $assessment->status === AssessmentStatus::Final,
            422,
            'Nilai komponen ini sudah final dan tidak dapat diubah.',
        );

        $oldScore = $assessment->score;
        $oldStatus = $assessment->status->value;
        $status = AssessmentStatus::from($request->validated('status'));

        $assessment->update([
            'score' => $request->validated('score'),
            'status' => $status,
            'finalized_at' => $status === AssessmentStatus::Final ? now() : null,
        ]);

        AssessmentAudit::create([
            'assessment_id' => $assessment->id,
            'user_id' => $user->id,
            'action' => $status === AssessmentStatus::Final ? 'finalized' : 'saved',
            'old_score' => $oldScore,
            'new_score' => $assessment->score,
            'old_status' => $oldStatus,
            'new_status' => $status->value,
        ]);

        if ($status === AssessmentStatus::Final) {
            $placement->loadMissing(['student.user', 'teacher', 'supervisor']);
            $componentLabel = $componentEnum->label();

            Notifier::sendMany(
                [$placement->student->user],
                'assessment_finalized',
                "Nilai {$componentLabel} difinalkan",
                "Nilai komponen {$componentLabel} Anda telah difinalkan.",
                '/dashboard',
                "assessment-finalized:{$assessment->id}",
                $assessment->id,
                $user,
            );

            $counterpart = $componentEnum === AssessmentComponent::Lapangan
                ? $placement->teacher
                : $placement->supervisor;

            if ($counterpart !== null && $counterpart->id !== $user->id) {
                Notifier::send(
                    $counterpart,
                    'assessment_finalized',
                    "Nilai {$componentLabel} difinalkan",
                    "Nilai {$componentLabel} untuk {$placement->student->name} telah difinalkan.",
                    '/assessments',
                    "assessment-finalized:{$assessment->id}:{$counterpart->id}",
                    $assessment->id,
                );
            }
        }

        return back()->with(
            'success',
            $status === AssessmentStatus::Final ? 'Nilai komponen difinalkan.' : 'Nilai komponen disimpan sebagai draft.',
        );
    }

    public function updateWeights(Request $request, Placement $placement): RedirectResponse
    {
        abort_unless($request->user()?->can(PermissionEnum::AssessmentsManage->value), 403);

        abort_unless(
            in_array($placement->status, [PlacementStatus::Aktif, PlacementStatus::Selesai], true),
            422,
            'Bobot hanya dapat diatur untuk penempatan aktif atau selesai.',
        );
        ArchiveGuard::ensureOpen($placement);

        abort_if(
            $placement->assessments()->where('status', AssessmentStatus::Final)->exists(),
            422,
            'Bobot tidak dapat diubah setelah ada komponen yang final.',
        );

        /** @var array{lapangan: int, sekolah: int} $data */
        $data = $request->validate([
            'lapangan' => ['required', 'integer', 'min:0', 'max:100'],
            'sekolah' => ['required', 'integer', 'min:0', 'max:100'],
        ], [
            'lapangan.required' => 'Bobot lapangan wajib diisi.',
            'sekolah.required' => 'Bobot sekolah wajib diisi.',
            'lapangan.integer' => 'Bobot lapangan harus berupa angka bulat.',
            'sekolah.integer' => 'Bobot sekolah harus berupa angka bulat.',
            'lapangan.min' => 'Bobot tidak boleh negatif.',
            'sekolah.min' => 'Bobot tidak boleh negatif.',
            'lapangan.max' => 'Bobot maksimal 100.',
            'sekolah.max' => 'Bobot maksimal 100.',
        ]);

        if ($data['lapangan'] + $data['sekolah'] !== 100) {
            throw ValidationException::withMessages(['lapangan' => 'Total bobot lapangan dan sekolah harus 100.']);
        }

        $components = $this->ensureComponents($placement);
        $components->get(AssessmentComponent::Lapangan->value)->update(['weight' => $data['lapangan']]);
        $components->get(AssessmentComponent::Sekolah->value)->update(['weight' => $data['sekolah']]);

        $placement->loadMissing(['student', 'teacher', 'supervisor']);
        Notifier::sendMany(
            [$placement->teacher, $placement->supervisor],
            'assessment_weights_updated',
            'Bobot penilaian diperbarui',
            "Bobot penilaian {$placement->student->name} diubah menjadi Lapangan {$data['lapangan']}% / Sekolah {$data['sekolah']}%.",
            '/assessments',
            "assessment-weights:{$placement->id}:".now()->format('YmdHisu'),
            $placement->id,
            $request->user(),
        );

        return back()->with('success', 'Bobot penilaian diperbarui.');
    }

    /**
     * Create the two default components lazily so old placements need no backfill.
     *
     * @return Collection<string, Assessment>
     */
    private function ensureComponents(Placement $placement): Collection
    {
        /** @var Collection<string, Assessment> $existing */
        $existing = $placement->assessments()
            ->get()
            ->keyBy(fn (Assessment $assessment) => $assessment->component->value);

        foreach (AssessmentComponent::cases() as $component) {
            if ($existing->has($component->value)) {
                continue;
            }

            $existing->put($component->value, $placement->assessments()->create([
                'component' => $component,
                'name' => $component->defaultName(),
                'weight' => $component->defaultWeight(),
                'status' => AssessmentStatus::Draft,
            ]));
        }

        return $existing;
    }
}
