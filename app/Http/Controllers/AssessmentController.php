<?php

namespace App\Http\Controllers;

use App\Enums\AssessmentComponent;
use App\Enums\AssessmentStatus;
use App\Enums\Permission as PermissionEnum;
use App\Enums\PlacementStatus;
use App\Http\Requests\Assessments\CorrectAssessmentRequest;
use App\Http\Requests\Assessments\UpdateAssessmentRequest;
use App\Models\Assessment;
use App\Models\AssessmentAudit;
use App\Models\AssessmentWeightAudit;
use App\Models\Placement;
use App\Models\User;
use App\Support\ArchiveGuard;
use App\Support\AssessmentCalculator;
use App\Support\AssessmentRubric;
use App\Support\Notifier;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Pagination\LengthAwarePaginator;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;

final class AssessmentController extends Controller
{
    public function index(Request $request): Response
    {
        $user = $request->user();
        $canManage = $user !== null && $user->can(PermissionEnum::AssessmentsManage->value);
        $canField = $user !== null && $user->can(PermissionEnum::AssessmentsField->value);
        $canSchool = $user !== null && $user->can(PermissionEnum::AssessmentsSchool->value);

        abort_unless($canManage || $canField || $canSchool, 403);

        // Scope per peran: hanya assessments.manage yang melihat semua
        // penempatan; penilai lain hanya penempatan yang ditugaskan kepadanya
        // sesuai izin komponennya, bukan lewat shortcut Placement::visibleTo()
        // yang bisa melebar karena izin placements.manage.
        $scopedPlacements = function () use ($canManage, $canField, $canSchool, $user) {
            $query = Placement::query();

            if ($canManage) {
                return $query;
            }

            return $query->where(function ($q) use ($canField, $canSchool, $user): void {
                $hasBranch = false;

                if ($canField && $user->place_id !== null) {
                    $q->where(function ($field) use ($user): void {
                        $field->where('supervisor_id', $user->id)
                            ->where('place_id', $user->place_id);
                    });
                    $hasBranch = true;
                }

                if ($canSchool) {
                    $hasBranch
                        ? $q->orWhere('teacher_id', $user->id)
                        : $q->where('teacher_id', $user->id);
                    $hasBranch = true;
                }

                if (! $hasBranch) {
                    $q->whereRaw('1 = 0');
                }
            });
        };

        $search = mb_substr(trim((string) $request->input('search', '')), 0, 100);
        $assessmentStatus = (string) $request->input('assessment_status', '');
        $placementStatus = (string) $request->input('placement_status', '');
        $teacherId = ctype_digit((string) $request->input('teacher_id', '')) ? (int) $request->input('teacher_id') : 0;
        $supervisorId = ctype_digit((string) $request->input('supervisor_id', '')) ? (int) $request->input('supervisor_id') : 0;

        // Ringkasan header: scope visibilitas sama seperti daftar, tetapi
        // dihitung sebelum filter pencarian/status agar statistik stabil
        // saat pengguna memfilter daftar.
        $baseSummaryQuery = function () use ($scopedPlacements) {
            return $scopedPlacements()
                ->whereIn('status', [PlacementStatus::Aktif, PlacementStatus::Selesai]);
        };

        $finalCountSql = "(SELECT COUNT(*) FROM assessments WHERE assessments.placement_id = placements.id AND assessments.status = 'final')";
        $summaryRow = $baseSummaryQuery()
            ->selectRaw("COUNT(*) as total, COALESCE(SUM(CASE WHEN {$finalCountSql} = 0 THEN 1 ELSE 0 END), 0) as belum, COALESCE(SUM(CASE WHEN {$finalCountSql} = 1 THEN 1 ELSE 0 END), 0) as sebagian, COALESCE(SUM(CASE WHEN {$finalCountSql} = 2 THEN 1 ELSE 0 END), 0) as lengkap, COALESCE(SUM(CASE WHEN EXISTS (SELECT 1 FROM assessments WHERE assessments.placement_id = placements.id AND assessments.component = 'lapangan' AND assessments.status = 'final') THEN 1 ELSE 0 END), 0) as lapangan_final, COALESCE(SUM(CASE WHEN EXISTS (SELECT 1 FROM assessments WHERE assessments.placement_id = placements.id AND assessments.component = 'sekolah' AND assessments.status = 'final') THEN 1 ELSE 0 END), 0) as sekolah_final, COALESCE(SUM(CASE WHEN placements.status = 'aktif' THEN 1 ELSE 0 END), 0) as aktif, COALESCE(SUM(CASE WHEN placements.status = 'selesai' THEN 1 ELSE 0 END), 0) as selesai")
            ->first();

        $componentNotFinal = fn (string $component) => fn ($q) => $q->whereNotExists(
            fn ($s) => $s->selectRaw('1')->from('assessments')
                ->whereColumn('assessments.placement_id', 'placements.id')
                ->where('assessments.component', $component)
                ->where('assessments.status', AssessmentStatus::Final->value),
        );

        $mySekolahPending = $user?->can(PermissionEnum::AssessmentsSchool->value)
            ? $baseSummaryQuery()->where('teacher_id', $user->id)->where($componentNotFinal(AssessmentComponent::Sekolah->value))->count()
            : null;
        $myLapanganPending = $user?->can(PermissionEnum::AssessmentsField->value)
            ? $baseSummaryQuery()->where('supervisor_id', $user->id)->where('place_id', $user->place_id)->where($componentNotFinal(AssessmentComponent::Lapangan->value))->count()
            : null;

        $summary = [
            'total' => (int) ($summaryRow?->total ?? 0),
            'belum' => (int) ($summaryRow?->belum ?? 0),
            'sebagian' => (int) ($summaryRow?->sebagian ?? 0),
            'lengkap' => (int) ($summaryRow?->lengkap ?? 0),
            'lapangan_final' => (int) ($summaryRow?->lapangan_final ?? 0),
            'sekolah_final' => (int) ($summaryRow?->sekolah_final ?? 0),
            'aktif' => (int) ($summaryRow?->aktif ?? 0),
            'selesai' => (int) ($summaryRow?->selesai ?? 0),
            'my_lapangan_pending' => $myLapanganPending,
            'my_sekolah_pending' => $mySekolahPending,
        ];

        $query = $scopedPlacements()
            ->whereIn('status', [PlacementStatus::Aktif, PlacementStatus::Selesai])
            ->when(in_array($placementStatus, ['aktif', 'selesai'], true), fn ($q) => $q->where('status', $placementStatus))
            ->when($teacherId > 0, fn ($q) => $q->where('teacher_id', $teacherId))
            ->when($supervisorId > 0, fn ($q) => $q->where('supervisor_id', $supervisorId))
            ->when(in_array($assessmentStatus, ['belum', 'sebagian', 'lengkap'], true), function ($q) use ($assessmentStatus): void {
                $finalCount = match ($assessmentStatus) {
                    'lengkap' => 2,
                    'sebagian' => 1,
                    default => 0,
                };
                $q->whereRaw("(SELECT COUNT(*) FROM assessments WHERE assessments.placement_id = placements.id AND assessments.status = 'final') = ?", [$finalCount]);
            })
            ->when($search !== '', function ($q) use ($search): void {
                $term = '%'.$search.'%';
                $q->where(function ($qq) use ($term): void {
                    $qq->whereHas('student', fn ($s) => $s->where('name', 'like', $term)->orWhere('nis', 'like', $term))
                        ->orWhereHas('place', fn ($p) => $p->where('name', 'like', $term));
                });
            })
            ->orderByDesc('start_date')
            ->orderByDesc('id');

        $placements = $query
            ->with(['student.classroom', 'student.major', 'student.user', 'place', 'teacher', 'supervisor', 'academicYear', 'assessments'])
            ->get();

        // shortcut: all filtered rows ship once; the client slices per_page
        // so next/prev swap instantly with no request (same pattern as
        // DashboardController::participantPage). If placements reach the
        // thousands, paginate server-side again instead.
        $paginator = new LengthAwarePaginator(
            $placements,
            $placements->count(),
            25,
            1,
            ['path' => $request->url(), 'query' => $request->query()],
        );

        $assessmentToPlacement = [];
        $assessmentIds = [];

        foreach ($placements as $placement) {
            foreach ($placement->assessments as $loaded) {
                $assessmentToPlacement[$loaded->id] = $placement->id;
                $assessmentIds[] = $loaded->id;
            }
        }

        $componentAuditsByPlacement = $placements->mapWithKeys(fn (Placement $p) => [$p->id => collect()]);
        $weightAuditsByPlacement = $placements->mapWithKeys(fn (Placement $p) => [$p->id => collect()]);

        if ($assessmentIds !== []) {
            AssessmentAudit::whereIn('assessment_id', $assessmentIds)
                ->with('user:id,name')
                ->orderByDesc('id')
                ->limit(500)
                ->get()
                ->each(function (AssessmentAudit $audit) use ($assessmentToPlacement, $componentAuditsByPlacement): void {
                    $placementId = $assessmentToPlacement[$audit->assessment_id] ?? null;
                    if ($placementId !== null && $componentAuditsByPlacement->get($placementId)->count() < 20) {
                        $componentAuditsByPlacement->get($placementId)->push($audit);
                    }
                });
        }

        if ($placements->isNotEmpty()) {
            AssessmentWeightAudit::whereIn('placement_id', $placements->pluck('id'))
                ->with('user:id,name')
                ->orderByDesc('id')
                ->limit(500)
                ->get()
                ->groupBy('placement_id')
                ->each(function ($group, $placementId) use ($weightAuditsByPlacement): void {
                    $weightAuditsByPlacement->put($placementId, $group->take(20)->values());
                });
        }

        $componentAuditCounts = $assessmentIds === [] ? collect() : AssessmentAudit::whereIn('assessment_id', $assessmentIds)
            ->selectRaw('assessment_id, COUNT(*) as aggregate')
            ->groupBy('assessment_id')
            ->pluck('aggregate', 'assessment_id');

        $weightAuditCounts = $placements->isEmpty() ? collect() : AssessmentWeightAudit::whereIn('placement_id', $placements->pluck('id'))
            ->selectRaw('placement_id, COUNT(*) as aggregate')
            ->groupBy('placement_id')
            ->pluck('aggregate', 'placement_id');

        $rows = $placements->map(function (Placement $placement) use ($user, $canManage, $componentAuditsByPlacement, $weightAuditsByPlacement, $componentAuditCounts, $weightAuditCounts): array {
            $assessments = $this->componentsInMemory($placement);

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
                        && $user->place_id === $placement->place_id
                        && $user->can(PermissionEnum::AssessmentsField->value),
                    AssessmentComponent::Sekolah => $placement->teacher_id !== null
                        && $placement->teacher_id === $user->id
                        && $user->can(PermissionEnum::AssessmentsSchool->value),
                };

                $components[$component->value] = [
                    'name' => $assessment->name,
                    'weight' => $assessment->weight,
                    'score' => $assessment->score,
                    'aspects' => $assessment->aspects,
                    'note' => $assessment->note,
                    'status' => $assessment->status->value,
                    'finalized_at' => $assessment->finalized_at?->toDateTimeString(),
                    'evaluator' => $evaluator?->name,
                    'can_edit' => $assessment->status !== AssessmentStatus::Final
                        && ($canManage || $isEvaluator),
                    'can_correct' => $canManage && $assessment->status === AssessmentStatus::Final,
                ];
            }

            $mergedAudits = $componentAuditsByPlacement->get($placement->id)
                ->map(fn (AssessmentAudit $audit) => $this->componentAuditToArray($audit))
                ->concat($weightAuditsByPlacement->get($placement->id)->map(fn (AssessmentWeightAudit $audit) => $this->weightAuditToArray($audit)))
                ->sortByDesc(fn (array $row) => [(string) ($row['created_at'] ?? ''), (string) $row['key']])
                ->values();

            $auditsTotal = $assessments->sum(fn (Assessment $a) => (int) ($componentAuditCounts->get($a->id, 0)))
                + (int) $weightAuditCounts->get($placement->id, 0);

            $finalCount = $assessments->filter(fn (Assessment $a): bool => $a->status === AssessmentStatus::Final)->count();

            return [
                'placement_id' => $placement->id,
                'student' => [
                    'id' => $placement->student->id,
                    'name' => $placement->student->name,
                    'nis' => $placement->student->nis,
                    'classroom' => $placement->student->classroom->name,
                    'major' => $placement->student->major->name,
                    'avatar' => $placement->student->user?->profile_photo_path
                        ? Storage::disk('public')->url($placement->student->user->profile_photo_path)
                        : null,
                ],
                'place' => $placement->place->name,
                'academic_year' => $placement->academicYear?->name,
                'status' => $placement->status->value,
                'teacher_name' => $placement->teacher?->name,
                'supervisor_name' => $placement->supervisor?->name,
                'components' => $components,
                'final' => AssessmentCalculator::forAssessments($assessments->values()),
                'progress' => [
                    'final_count' => $finalCount,
                    'total' => 2,
                    'percent' => $finalCount * 50,
                    'label' => match ($finalCount) {
                        2 => 'Lengkap — kedua komponen final',
                        1 => 'Sebagian final — menunggu 1 komponen',
                        default => 'Belum ada komponen final',
                    },
                ],
                'audits' => $mergedAudits->take(20)->all(),
                'audits_total' => $auditsTotal,
            ];
        });

        $optionScope = $scopedPlacements();
        $filterOptionUsers = fn (string $column): array => User::whereIn(
            'id',
            (clone $optionScope)->whereNotNull($column)->distinct()->pluck($column),
        )->orderBy('name')->get(['id', 'name'])
            ->map(fn (User $u): array => ['id' => $u->id, 'name' => $u->name])
            ->values()->all();

        return Inertia::render('assessments/index', [
            'rows' => $rows,
            'summary' => $summary,
            'canManage' => $canManage,
            'filterOptions' => [
                'teachers' => $filterOptionUsers('teacher_id'),
                'supervisors' => $filterOptionUsers('supervisor_id'),
            ],
            'pagination' => [
                'current_page' => $paginator->currentPage(),
                'last_page' => $paginator->lastPage(),
                'per_page' => $paginator->perPage(),
                'total' => $paginator->total(),
            ],
            'filters' => [
                'search' => $search,
                'assessment_status' => in_array($assessmentStatus, ['belum', 'sebagian', 'lengkap'], true) ? $assessmentStatus : '',
                'placement_status' => in_array($placementStatus, ['aktif', 'selesai'], true) ? $placementStatus : '',
                'teacher_id' => $teacherId,
                'supervisor_id' => $supervisorId,
            ],
        ]);
    }

    public function audits(Request $request, Placement $placement): JsonResponse
    {
        $user = $request->user();
        abort_unless($user !== null && $this->canViewPlacementAssessments($user, $placement), 403);

        return response()->json($this->mergedHistoryPage($placement, max(1, (int) $request->input('page', 1))));
    }

    public function update(UpdateAssessmentRequest $request, Placement $placement, string $component): RedirectResponse
    {
        $componentEnum = AssessmentComponent::tryFrom($component);
        abort_if($componentEnum === null, 404);

        $user = $request->user();
        $status = AssessmentStatus::from($request->validated('status'));
        $score = $request->validated('score');
        $hasExpected = array_key_exists('expected_score', $request->validated());
        $expectedScore = $request->validated('expected_score');
        $aspects = $request->validated('aspects');
        $note = trim((string) ($request->validated('note') ?? ''));

        // Nilai, status, dan audit ditulis dalam satu transaksi dengan baris
        // penempatan dan penilaian terkunci: finalisasi yang tumpang tindih
        // terserialisasi, dan kegagalan audit me-rollback nilai (Q31-Q39).
        $assessment = DB::transaction(function () use ($aspects, $componentEnum, $expectedScore, $hasExpected, $note, $placement, $score, $status, $user): Assessment {
            $lockedPlacement = Placement::whereKey($placement->id)->lockForUpdate()->firstOrFail();

            abort_unless(
                in_array($lockedPlacement->status, [PlacementStatus::Aktif, PlacementStatus::Selesai], true),
                422,
                'Penilaian hanya tersedia untuk penempatan aktif atau selesai.',
            );
            ArchiveGuard::ensureOpen($lockedPlacement);

            $canManage = $user->can(PermissionEnum::AssessmentsManage->value);
            $isEvaluator = match ($componentEnum) {
                AssessmentComponent::Lapangan => $lockedPlacement->supervisor_id !== null
                    && $lockedPlacement->supervisor_id === $user->id
                    && $user->place_id === $lockedPlacement->place_id
                    && $user->can(PermissionEnum::AssessmentsField->value),
                AssessmentComponent::Sekolah => $lockedPlacement->teacher_id !== null
                    && $lockedPlacement->teacher_id === $user->id
                    && $user->can(PermissionEnum::AssessmentsSchool->value),
            };
            abort_unless($canManage || $isEvaluator, 403);

            /** @var Assessment $existing */
            $existing = $this->ensureComponents($lockedPlacement)->get($componentEnum->value);
            $lockedAssessment = Assessment::whereKey($existing->id)->lockForUpdate()->firstOrFail();

            abort_if(
                $lockedAssessment->status === AssessmentStatus::Final,
                422,
                'Nilai komponen ini sudah final dan tidak dapat diubah.',
            );

            if ($hasExpected && ! $this->scoreMatches($expectedScore, $lockedAssessment->score)) {
                throw ValidationException::withMessages([
                    'score' => 'Data nilai sudah berubah di tempat lain. Muat ulang halaman, lalu coba lagi.',
                ]);
            }

            // Rubrik: bila aspek dikirim, nilai komponen dihitung server dari
            // bobot aspek tetap dan nilai total dari klien harus cocok.
            $storedAspects = null;
            if (is_array($aspects) && $aspects !== []) {
                try {
                    $computed = AssessmentRubric::compute($aspects);
                } catch (InvalidArgumentException $e) {
                    throw ValidationException::withMessages(['aspects' => $e->getMessage()]);
                }
                if (number_format((float) $score, 2, '.', '') !== number_format($computed, 2, '.', '')) {
                    throw ValidationException::withMessages([
                        'score' => 'Nilai total tidak sesuai perhitungan rubrik ('.number_format($computed, 2, ',', '.').'). Muat ulang halaman, lalu coba lagi.',
                    ]);
                }
                $storedAspects = [];
                foreach (AssessmentRubric::keys() as $key) {
                    $storedAspects[$key] = number_format((float) $aspects[$key], 2, '.', '');
                }
            }

            $oldScore = $lockedAssessment->score;
            $oldStatus = $lockedAssessment->status->value;

            $lockedAssessment->update([
                'score' => $score,
                'status' => $status,
                'finalized_at' => $status === AssessmentStatus::Final ? now() : null,
                ...($storedAspects !== null ? ['aspects' => $storedAspects] : []),
                ...($note !== '' || $storedAspects !== null ? ['note' => $note !== '' ? $note : null] : []),
            ]);

            AssessmentAudit::create([
                'assessment_id' => $lockedAssessment->id,
                'user_id' => $user->id,
                'action' => $status === AssessmentStatus::Final ? 'finalized' : 'saved',
                'old_score' => $oldScore,
                'new_score' => $lockedAssessment->score,
                'old_status' => $oldStatus,
                'new_status' => $status->value,
                'note' => $note !== '' ? $note : null,
            ]);

            return $lockedAssessment;
        });

        if ($status === AssessmentStatus::Final) {
            $placement->loadMissing(['student.user', 'teacher', 'supervisor']);
            $componentLabel = $componentEnum->label();
            $other = $componentEnum === AssessmentComponent::Lapangan
                ? AssessmentComponent::Sekolah
                : AssessmentComponent::Lapangan;
            $otherLabel = $other->label();
            $bothFinal = $placement->assessments()
                ->where('component', $other->value)
                ->where('status', AssessmentStatus::Final->value)
                ->exists();

            $studentBody = $bothFinal
                ? "Nilai komponen {$componentLabel} Anda telah difinalkan. Kedua komponen sudah final — nilai akhir Anda sekarang tersedia di dashboard."
                : "Nilai komponen {$componentLabel} Anda telah difinalkan. Nilai akhir belum tersedia karena komponen {$otherLabel} masih menunggu; nilai akhir akan tampil setelah komponen itu difinalkan.";
            $counterpartBody = $bothFinal
                ? "Nilai {$componentLabel} untuk {$placement->student->name} telah difinalkan. Kedua komponen sudah final, nilai akhir siswa sekarang tersedia."
                : "Nilai {$componentLabel} untuk {$placement->student->name} telah difinalkan. Nilai akhir belum tersedia karena komponen {$otherLabel} masih menunggu.";

            Notifier::sendMany(
                [$placement->student->user],
                'assessment_finalized',
                "Nilai {$componentLabel} difinalkan",
                $studentBody,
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
                    $counterpartBody,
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

    public function correct(CorrectAssessmentRequest $request, Placement $placement, string $component): RedirectResponse
    {
        $componentEnum = AssessmentComponent::tryFrom($component);
        abort_if($componentEnum === null, 404);

        $user = $request->user();
        $score = $request->validated('score');
        $reason = $request->validated('reason');
        $hasExpected = array_key_exists('expected_score', $request->validated());
        $expectedScore = $request->validated('expected_score');

        // Koreksi resmi: hanya Admin; status tetap final dan audit finalisasi
        // asli tidak diubah — koreksi dicatat sebagai audit 'corrected'
        // baru beserta alasannya (Q41-Q43).
        $assessment = DB::transaction(function () use ($componentEnum, $expectedScore, $hasExpected, $placement, $reason, $score, $user): Assessment {
            $lockedPlacement = Placement::whereKey($placement->id)->lockForUpdate()->firstOrFail();

            abort_unless(
                in_array($lockedPlacement->status, [PlacementStatus::Aktif, PlacementStatus::Selesai], true),
                422,
                'Koreksi penilaian hanya tersedia untuk penempatan aktif atau selesai.',
            );
            ArchiveGuard::ensureOpen($lockedPlacement);
            abort_unless($user->can(PermissionEnum::AssessmentsManage->value), 403);

            /** @var Assessment $existing */
            $existing = $this->ensureComponents($lockedPlacement)->get($componentEnum->value);
            $lockedAssessment = Assessment::whereKey($existing->id)->lockForUpdate()->firstOrFail();

            abort_unless(
                $lockedAssessment->status === AssessmentStatus::Final,
                422,
                'Hanya nilai yang sudah final yang dapat dikoreksi.',
            );

            if ($hasExpected && ! $this->scoreMatches($expectedScore, $lockedAssessment->score)) {
                throw ValidationException::withMessages([
                    'score' => 'Data nilai sudah berubah di tempat lain. Muat ulang halaman, lalu coba lagi.',
                ]);
            }

            $oldScore = $lockedAssessment->score;

            $lockedAssessment->update(['score' => $score]);

            AssessmentAudit::create([
                'assessment_id' => $lockedAssessment->id,
                'user_id' => $user->id,
                'action' => 'corrected',
                'old_score' => $oldScore,
                'new_score' => $lockedAssessment->score,
                'old_status' => AssessmentStatus::Final->value,
                'new_status' => AssessmentStatus::Final->value,
                'note' => $reason,
            ]);

            return $lockedAssessment;
        });

        $placement->loadMissing(['student.user', 'teacher', 'supervisor']);
        $componentLabel = $componentEnum->label();
        $sourceKey = "assessment-corrected:{$assessment->id}:".now()->format('YmdHisu');

        if ($placement->student?->user !== null) {
            Notifier::send(
                $placement->student->user,
                'assessment_corrected',
                "Nilai {$componentLabel} dikoreksi",
                "Nilai komponen {$componentLabel} Anda telah dikoreksi oleh Admin.",
                '/dashboard',
                "{$sourceKey}:{$placement->student->user->id}",
                $assessment->id,
            );
        }

        Notifier::sendMany(
            [$placement->teacher, $placement->supervisor],
            'assessment_corrected',
            "Nilai {$componentLabel} dikoreksi",
            "Nilai {$componentLabel} untuk {$placement->student->name} telah dikoreksi oleh Admin.",
            '/assessments',
            $sourceKey,
            $assessment->id,
            $user,
        );

        return back()->with('success', 'Nilai final dikoreksi.');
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

        $unknown = array_diff(array_keys($request->all()), ['lapangan', 'sekolah', '_method']);
        if ($unknown !== []) {
            throw ValidationException::withMessages(array_fill_keys($unknown, 'Field ini tidak dikenali.'));
        }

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

        DB::transaction(function () use ($data, $placement, $request): void {
            $lockedPlacement = Placement::whereKey($placement->id)->lockForUpdate()->firstOrFail();

            abort_if(
                $lockedPlacement->assessments()->where('status', AssessmentStatus::Final)->exists(),
                422,
                'Bobot tidak dapat diubah setelah ada komponen yang final.',
            );

            $components = $this->ensureComponents($lockedPlacement);
            $oldLapangan = (int) $components->get(AssessmentComponent::Lapangan->value)->weight;
            $oldSekolah = (int) $components->get(AssessmentComponent::Sekolah->value)->weight;
            $components->get(AssessmentComponent::Lapangan->value)->update(['weight' => $data['lapangan']]);
            $components->get(AssessmentComponent::Sekolah->value)->update(['weight' => $data['sekolah']]);

            if ($oldLapangan !== (int) $data['lapangan'] || $oldSekolah !== (int) $data['sekolah']) {
                AssessmentWeightAudit::create([
                    'placement_id' => $lockedPlacement->id,
                    'user_id' => $request->user()->id,
                    'old_lapangan' => $oldLapangan,
                    'old_sekolah' => $oldSekolah,
                    'new_lapangan' => (int) $data['lapangan'],
                    'new_sekolah' => (int) $data['sekolah'],
                ]);
            }
        });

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
     * Components from the already-loaded relation, synthesizing unsaved
     * defaults for legacy placements without rows. Keeps GET read-only:
     * rows are only created by the transactional write endpoints.
     *
     * @return Collection<string, Assessment>
     */
    private function componentsInMemory(Placement $placement): Collection
    {
        $existing = $placement->assessments
            ->keyBy(fn (Assessment $assessment) => $assessment->component->value);

        foreach (AssessmentComponent::cases() as $component) {
            if ($existing->has($component->value)) {
                continue;
            }

            $synthetic = new Assessment([
                'placement_id' => $placement->id,
                'component' => $component,
                'name' => $component->defaultName(),
                'weight' => $component->defaultWeight(),
                'status' => AssessmentStatus::Draft,
            ]);
            $existing->put($component->value, $synthetic);
        }

        return $existing;
    }

    private function canViewPlacementAssessments(User $user, Placement $placement): bool
    {
        if ($user->can(PermissionEnum::AssessmentsManage->value)) {
            return true;
        }

        if ($placement->teacher_id === $user->id && $user->can(PermissionEnum::AssessmentsSchool->value)) {
            return true;
        }

        return $placement->supervisor_id === $user->id
            && $user->place_id === $placement->place_id
            && $user->can(PermissionEnum::AssessmentsField->value);
    }

    /**
     * @return array<string, mixed>
     */
    private function componentAuditToArray(AssessmentAudit $audit): array
    {
        return [
            'key' => "a-{$audit->id}",
            'source' => 'assessment',
            'id' => $audit->id,
            'action' => $audit->action,
            'user' => $audit->user?->name,
            'old_score' => $audit->old_score,
            'new_score' => $audit->new_score,
            'old_status' => $audit->old_status,
            'new_status' => $audit->new_status,
            'note' => $audit->note,
            'created_at' => $audit->created_at?->toDateTimeString(),
        ];
    }

    /**
     * @return array<string, mixed>
     */
    private function weightAuditToArray(AssessmentWeightAudit $audit): array
    {
        return [
            'key' => "w-{$audit->id}",
            'source' => 'weights',
            'id' => $audit->id,
            'action' => 'weights_updated',
            'user' => $audit->user?->name,
            'old_score' => null,
            'new_score' => null,
            'old_status' => null,
            'new_status' => null,
            'note' => "Bobot diubah: Lapangan {$audit->old_lapangan}% menjadi {$audit->new_lapangan}%, Sekolah {$audit->old_sekolah}% menjadi {$audit->new_sekolah}%.",
            'created_at' => $audit->created_at?->toDateTimeString(),
        ];
    }

    /**
     * One paginated, newest-first history merging component audits and
     * weight audits for a placement (endpoint for rows beyond the first 20).
     *
     * @return array<string, mixed>
     */
    private function mergedHistoryPage(Placement $placement, int $page, int $perPage = 20): array
    {
        $componentQuery = AssessmentAudit::whereHas(
            'assessment',
            fn ($q) => $q->where('placement_id', $placement->id),
        );
        $weightQuery = AssessmentWeightAudit::where('placement_id', $placement->id);

        $total = (clone $componentQuery)->count() + (clone $weightQuery)->count();
        $lastPage = max(1, (int) ceil($total / $perPage));

        // shortcut: merge lightweight id/timestamp stubs and slice one page;
        // full rows are hydrated only for that page. Revisit with SQL UNION
        // if histories ever reach tens of thousands per placement.
        $stubs = (clone $componentQuery)->select(['id', 'created_at'])->get()
            ->map(fn (AssessmentAudit $a) => ['source' => 'assessment', 'id' => $a->id, 'at' => $a->created_at?->timestamp ?? 0, 'seq' => $a->id])
            ->concat((clone $weightQuery)->select(['id', 'created_at'])->get()
                ->map(fn (AssessmentWeightAudit $a) => ['source' => 'weights', 'id' => $a->id, 'at' => $a->created_at?->timestamp ?? 0, 'seq' => 1000000000 + $a->id]))
            ->sortByDesc(fn (array $row) => [$row['at'], $row['seq']])
            ->values();

        $slice = $stubs->slice(($page - 1) * $perPage, $perPage)->values();

        $componentIds = $slice->where('source', 'assessment')->pluck('id')->all();
        $weightIds = $slice->where('source', 'weights')->pluck('id')->all();

        $componentAudits = $componentIds === [] ? collect() : AssessmentAudit::whereIn('id', $componentIds)
            ->with('user:id,name')->get()->keyBy('id');
        $weightAudits = $weightIds === [] ? collect() : AssessmentWeightAudit::whereIn('id', $weightIds)
            ->with('user:id,name')->get()->keyBy('id');

        $data = $slice->map(function (array $stub) use ($componentAudits, $weightAudits): ?array {
            if ($stub['source'] === 'assessment') {
                $audit = $componentAudits->get($stub['id']);

                return $audit !== null ? $this->componentAuditToArray($audit) : null;
            }

            $audit = $weightAudits->get($stub['id']);

            return $audit !== null ? $this->weightAuditToArray($audit) : null;
        })->filter()->values()->all();

        return [
            'data' => $data,
            'current_page' => $page,
            'per_page' => $perPage,
            'last_page' => $lastPage,
            'total' => $total,
        ];
    }

    private function scoreMatches(mixed $expected, mixed $current): bool
    {
        if ($expected === null || $current === null) {
            return $expected === null && $current === null;
        }

        return number_format((float) $expected, 2, '.', '') === number_format((float) $current, 2, '.', '');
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
