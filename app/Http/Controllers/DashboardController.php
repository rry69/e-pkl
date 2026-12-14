<?php

namespace App\Http\Controllers;

use App\Enums\ApprovalStatus;
use App\Enums\AssessmentStatus;
use App\Enums\AttendanceStatus;
use App\Enums\JournalStatus;
use App\Enums\LeaveType;
use App\Enums\Permission as PermissionEnum;
use App\Enums\PlacementStatus;
use App\Models\AcademicYear;
use App\Models\Assessment;
use App\Models\Attendance;
use App\Models\AttendanceCorrection;
use App\Models\Journal;
use App\Models\Leave;
use App\Models\Place;
use App\Models\Placement;
use App\Models\User;
use App\Support\AssessmentCalculator;
use App\Support\AttendanceDay;
use App\Support\DashboardCacheVersion;
use App\Support\JournalProgress;
use App\Support\ParticipantDevelopment;
use App\Support\ParticipantProgress;
use App\Support\PklSettings;
use Closure;
use Illuminate\Contracts\Cache\LockTimeoutException;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\Request;
use Illuminate\Pagination\LengthAwarePaginator;
use Illuminate\Support\Carbon;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\Cache;
use Inertia\Inertia;
use Inertia\Response;

class DashboardController extends Controller
{
    /**
     * Show the dashboard with the widest scope the account can access.
     */
    public function __invoke(Request $request): Response
    {
        $user = $request->user();

        $scope = match (true) {
            $user->can(PermissionEnum::DashboardViewAll->value) => 'all',
            $user->can(PermissionEnum::DashboardViewAssigned->value) => 'assigned',
            $user->can(PermissionEnum::DashboardViewOwn->value) => 'own',
            default => null,
        };

        $today = Carbon::today('Asia/Jakarta');
        $todayStr = $today->toDateString();

        // Participant monitoring filters are validated here and only ever
        // narrow the permission-scoped placement query — they can never
        // widen it. Live-computed (not cached): action items must never
        // point at work that was just finished.
        $participantFilters = $this->participantFilters($request, $scope);
        $developmentFilters = $this->developmentFilters($request, $today);

        $data = [
            'scope' => $scope,
            'date' => $todayStr,
            'today_meta' => [
                'date' => $todayStr,
                'is_weekend' => $today->isWeekend(),
                'day_name' => $today->locale('id')->isoFormat('dddd'),
                'formatted' => $today->locale('id')->isoFormat('dddd, D MMMM Y'),
            ],
        ];

        if ($scope === 'assigned') {
            $placementsQuery = $this->assignedPlacementsQuery($user);

            $todaySummary = $this->todaySummary($placementsQuery, $today);

            $assignedStudents = (clone $placementsQuery)
                ->where('status', PlacementStatus::Aktif->value)
                ->with(['student:id,name', 'place:id,name'])
                ->limit(5)
                ->get(['id', 'student_id', 'place_id'])
                ->map(fn (Placement $p) => [
                    'id' => $p->id,
                    'student_name' => $p->student?->name ?? 'Siswa',
                    'place_name' => $p->place?->name ?? 'DUDI',
                ])->values();

            // The cache key must carry the visibility basis, not just the user
            // id: role changes do not bump the cache version, so without the
            // basis a guru->pembimbing downgrade would keep serving the
            // previous basis's snapshot. Keep this precedence in sync with
            // assignedPlacementsQuery(). Note placements.manage deliberately
            // plays no part here: holding it without dashboard.view_all
            // must not widen the assigned scope to all placements.
            $visibilityBasis = $user->hasRole('guru')
                ? 'guru'
                : ($user->hasRole('pembimbing_lapangan') ? 'pembimbing' : 'none');

            $analytics = $this->cachedAnalytics(
                "assigned:user:{$user->id}:{$visibilityBasis}:{$todayStr}",
                fn (): array => $this->buildAnalytics(clone $placementsQuery, $today),
            );

            $participantRows = collect(ParticipantProgress::rows(clone $placementsQuery, $today, $participantFilters));
            $development = ParticipantDevelopment::analyze(clone $placementsQuery, $today, Carbon::parse($developmentFilters['start']), Carbon::parse($developmentFilters['end']));

            $data['assigned'] = [
                'summary' => $todaySummary,
                'students' => $assignedStudents,
                'action_center' => $this->actionCenter($user, $this->participantProblemCount(clone $placementsQuery, $today, $participantFilters, $participantRows), 'assigned'),
                'participants' => $this->participantPage($participantRows, $participantFilters, $user, 'assigned', $request),
                'participant_filters' => $participantFilters,
                'participant_options' => $this->participantOptions(clone $placementsQuery, false),
                'development' => $this->developmentPayload($development, $developmentFilters, $user, 'assigned', $request),
                'cumulative' => $analytics['cumulative'],
                'activities' => $analytics['activities'],
                'placement_distribution' => $analytics['placement_distribution'],
                'attendance_trend' => $analytics['attendance_trend'],
                'dudi_compliance' => $analytics['dudi_compliance'],
            ];
        } elseif ($scope === 'own') {
            $student = $user->student;
            $ownPlacements = $student?->placements()
                ->whereIn('status', ['aktif', 'selesai'])
                ->with(['journalTarget', 'place:id,name', 'academicYear:id,name'])
                ->latest()
                ->get() ?? collect();
            // Pilihan hanya dari penempatan milik peserta ini: id asing
            // jatuh ke penempatan terbaru (perilaku lama).
            $requestedPlacementId = (int) $request->input('placement_id', 0);
            $placement = $ownPlacements->firstWhere('id', $requestedPlacementId) ?? $ownPlacements->first();

            if ($placement) {
                $isReadOnly = $placement->status->value !== 'aktif';
                $att = $placement->attendances()->where('date', $todayStr)->first();
                // Deterministic pick when legacy approved leaves overlap (app flow prevents overlap).
                $lv = $placement->leaves()->where('status', ApprovalStatus::Disetujui)
                    ->where('start_date', '<=', $todayStr)
                    ->where('end_date', '>=', $todayStr)
                    ->orderBy('start_date')
                    ->orderBy('id')
                    ->first();

                $status = AttendanceDay::resolve($placement, $today, $att, $lv);
                $journalCount = Journal::where('placement_id', $placement->id)
                    ->where('date', $todayStr)
                    ->count();

                $analytics = $this->cachedAnalytics(
                    "own:placement:{$placement->id}:{$todayStr}",
                    fn (): array => $this->buildAnalytics(Placement::whereKey($placement->id), $today, includeDudi: false),
                );

                $participantRows = collect(ParticipantProgress::rows(Placement::whereKey($placement->id), $today));
                $ownRow = $participantRows->first();
                $development = ParticipantDevelopment::analyze(Placement::whereKey($placement->id), $today, Carbon::parse($developmentFilters['start']), Carbon::parse($developmentFilters['end']));

                $data['own'] = [
                    'action_center' => $this->ownActionCenter($placement, $today, $att !== null, $lv !== null, $journalCount, is_array($ownRow) ? $ownRow : []),
                    'participants' => $this->participantPage($participantRows, $participantFilters, $user, 'own', $request),
                    'participant_filters' => $participantFilters,
                    'participant_options' => ['teachers' => [], 'places' => [], 'years' => []],
                    'development' => $this->developmentPayload($development, $developmentFilters, $user, 'own', $request),
                    'placement' => [
                        'id' => $placement->id,
                        'status' => $placement->status->value,
                    ],
                    'placements' => $ownPlacements->map(fn (Placement $p) => [
                        'id' => $p->id,
                        'place_name' => $p->place?->name,
                        'academic_year_name' => $p->academicYear?->name,
                        'status' => $p->status->value,
                        'start_date' => $p->start_date?->toDateString(),
                        'end_date' => $p->end_date?->toDateString(),
                    ])->values()->all(),
                    'selected_placement_id' => $placement->id,
                    'status' => $status->value,
                    'status_label' => $status->label(),
                    'badge_variant' => $status->badgeVariant(),
                    'journal_count' => $journalCount,
                    'journal_progress' => JournalProgress::forPlacement($placement),
                    'assessment' => AssessmentCalculator::forPlacement($placement),
                    'isReadOnly' => $isReadOnly,
                    'cumulative' => $analytics['cumulative'],
                    'activities' => $analytics['activities'],
                    'placement_distribution' => $analytics['placement_distribution'],
                    'attendance_trend' => $analytics['attendance_trend'],
                ];
            } else {
                $data['own'] = null;
            }
        } elseif ($scope === 'all') {
            $todaySummary = $this->todaySummary(Placement::query(), $today);

            $analytics = $this->cachedAnalytics(
                "all:{$todayStr}",
                fn (): array => $this->buildAnalytics(Placement::query(), $today),
            );

            $participantRows = collect(ParticipantProgress::rows(Placement::query(), $today, $participantFilters));
            $development = ParticipantDevelopment::analyze(Placement::query(), $today, Carbon::parse($developmentFilters['start']), Carbon::parse($developmentFilters['end']));

            $data['all'] = [
                'summary' => $todaySummary,
                'action_center' => $this->actionCenter($user, $this->participantProblemCount(Placement::query(), $today, $participantFilters, $participantRows), 'all'),
                'participants' => $this->participantPage($participantRows, $participantFilters, $user, 'all', $request),
                'participant_filters' => $participantFilters,
                'participant_options' => $this->participantOptions(Placement::query(), true),
                'development' => $this->developmentPayload($development, $developmentFilters, $user, 'all', $request),
                'cumulative' => $analytics['cumulative'],
                'activities' => $analytics['activities'],
                'placement_distribution' => $analytics['placement_distribution'],
                'attendance_trend' => $analytics['attendance_trend'],
                'dudi_compliance' => $analytics['dudi_compliance'],
            ];
        }

        return Inertia::render('dashboard', $data);
    }

    /**
     * Placements for the "assigned" dashboard scope, bound to the caller's
     * own role: guru -> teacher_id, pembimbing lapangan -> supervisor_id,
     * anything else -> nothing. Unlike Placement::visibleTo(), holding
     * placements.manage does NOT widen this scope — only the "all" scope
     * (dashboard.view_all) may see every placement, so a non-admin can
     * never act like an admin through dashboard statistics/filters, even
     * with a crafted participant_* filter.
     *
     * @return Builder<Placement>
     */
    private function assignedPlacementsQuery(User $user): Builder
    {
        if ($user->hasRole('guru')) {
            return Placement::query()->where('teacher_id', $user->id);
        }

        if ($user->hasRole('pembimbing_lapangan')) {
            return Placement::query()->where('supervisor_id', $user->id);
        }

        return Placement::query()->whereRaw('1 = 0');
    }

    /**
     * @return array{search: string, teacher_id: int|null, place_id: int|null, academic_year_id: int|null, status: string|null, condition: string|null, page: int}
     */
    private function participantFilters(Request $request, ?string $scope): array
    {
        $intOrNull = function (string $key) use ($request): ?int {
            $value = $request->input($key);

            return is_numeric($value) && (int) $value > 0 ? (int) $value : null;
        };

        $status = $request->input('participant_status');

        $condition = $request->input('participant_condition');

        return [
            'search' => mb_substr(trim((string) $request->input('participant_search', '')), 0, 100),
            // The Guru filter is admin-only ("all" scope). Assigned/own users
            // never filter by teacher — their rows are already role-bound,
            // and a crafted participant_teacher_id is discarded here.
            'teacher_id' => $scope === 'all' ? $intOrNull('participant_teacher_id') : null,
            'place_id' => $intOrNull('participant_place_id'),
            'academic_year_id' => $intOrNull('participant_period_id'),
            'status' => in_array($status, [PlacementStatus::Aktif->value, PlacementStatus::Selesai->value], true) ? $status : null,
            'condition' => in_array($condition, [ParticipantProgress::CONDITION_NORMAL, ParticipantProgress::CONDITION_ATTENTION, ParticipantProgress::CONDITION_PROBLEM], true) ? $condition : null,
            'page' => max(1, (int) $request->input('participant_page', 1)),
        ];
    }

    /**
     * Scope-wide bermasalah count for the Action Center. Reuses the
     * filtered rows when no cheap SQL filter narrowed them; otherwise
     * counts over the unfiltered scope so filtering the monitoring list
     * never changes the indicator.
     *
     * @param  Builder<Placement>  $placementScope
     * @param  Collection<int, array<string, mixed>>  $filteredRows
     * @param  array{search: string, teacher_id: int|null, place_id: int|null, academic_year_id: int|null, status: string|null}  $filters
     */
    private function participantProblemCount(Builder $placementScope, Carbon $today, array $filters, Collection $filteredRows): int
    {
        $hasCheapFilter = $filters['search'] !== ''
            || $filters['teacher_id'] !== null
            || $filters['place_id'] !== null
            || $filters['academic_year_id'] !== null
            || $filters['status'] !== null;

        if (! $hasCheapFilter) {
            return $filteredRows->where('condition', ParticipantProgress::CONDITION_PROBLEM)->count();
        }

        return ParticipantProgress::problemCount($placementScope, $today);
    }

    /**
     * Return every filtered participant row with paginator metadata.
     * Search/teacher/place/year/status were already applied in SQL by
     * ParticipantProgress::rows(); only the derived condition filter
     * remains (in PHP, over the computed rows). Rows arrive sorted
     * worst-first; the client slices them per_page so paging is instant.
     *
     * @param  Collection<int, array<string, mixed>>  $rows
     * @param  array{search: string, teacher_id: int|null, place_id: int|null, academic_year_id: int|null, status: string|null, condition: string|null, page: int}  $filters
     * @return array<string, mixed>
     */
    private function participantPage(Collection $rows, array $filters, User $user, string $scope, Request $request): array
    {
        $filtered = $rows;

        if ($scope !== 'own' && $filters['condition'] !== null) {
            $filtered = $filtered->where('condition', $filters['condition']);
        }

        $filtered = $filtered->values()->map(function (array $row) use ($user, $scope): array {
            // Detail target is decided by the backend permission, never the client.
            $row['detail_url'] = $user->can(PermissionEnum::MonitoringView->value)
                ? '/monitoring/'.$row['placement_id']
                : ($scope === 'own' ? '/my-placement' : null);

            return $row;
        });

        $perPage = 5;

        // shortcut: all filtered rows ship once; the client slices per_page
        // so Berikutnya/Sebelumnya swap instantly with no request, since
        // rows() already aggregates every filtered placement for summary().
        // If placements reach the thousands, use a paged JSON endpoint.
        $result = (new LengthAwarePaginator(
            $filtered->values(),
            $filtered->count(),
            $perPage,
            1,
            ['path' => $request->url(), 'query' => $request->query()],
        ))->toArray();

        if ($scope !== 'own') {
            $result['summary'] = ParticipantProgress::summary($filtered);
        }

        return $result;
    }

    /**
     * Filter options derived from placements inside the caller's scope only.
     * Non-admin ("assigned") callers get no Guru options at all — the
     * frontend hides that filter when the list is empty — and their
     * DUDI/period options cover only their own placements.
     *
     * @param  Builder<Placement>  $placementScope
     * @return array{teachers: mixed, places: mixed, years: mixed}
     */
    private function participantOptions(Builder $placementScope, bool $isAllScope): array
    {
        $teacherIds = (clone $placementScope)->whereNotNull('teacher_id')->distinct()->pluck('teacher_id');

        return [
            'teachers' => $isAllScope
                ? User::whereIn('id', $teacherIds)->orderBy('name')->get(['id', 'name'])
                : [],
            'places' => Place::whereIn('id', (clone $placementScope)->distinct()->pluck('place_id'))->orderBy('name')->get(['id', 'name']),
            'years' => $isAllScope
                ? AcademicYear::orderByDesc('start_date')->get(['id', 'name'])
                : AcademicYear::whereIn('id', (clone $placementScope)->whereNotNull('academic_year_id')->distinct()->pluck('academic_year_id'))->orderByDesc('start_date')->get(['id', 'name']),
        ];
    }

    /**
     * Development-analysis filters, validated server-side. The range clamps
     * to [today-84d, today] so a crafted request cannot widen the work or
     * pull future weeks into the comparison.
     *
     * @return array{start: string, end: string, search: string, trend: string|null, page: int}
     */
    private function developmentFilters(Request $request, Carbon $today): array
    {
        $parse = function (string $key) use ($request): ?Carbon {
            $value = $request->input($key);
            if (! is_string($value) || $value === '') {
                return null;
            }
            try {
                return Carbon::createFromFormat('Y-m-d', $value)?->startOfDay();
            } catch (\Throwable) {
                return null;
            }
        };

        $end = $parse('analysis_end') ?? $today->copy();
        if ($end->gt($today)) {
            $end = $today->copy();
        }
        $start = $parse('analysis_start') ?? $today->copy()->startOfWeek(Carbon::MONDAY)->subWeeks(3);
        if ($start->gt($end)) {
            $start = $end->copy();
        }
        if ($start->lt($end->copy()->subDays(83))) {
            $start = $end->copy()->subDays(83);
        }

        $trend = $request->input('analysis_trend');

        return [
            'start' => $start->toDateString(),
            'end' => $end->toDateString(),
            'search' => mb_substr(trim((string) $request->input('analysis_search', '')), 0, 100),
            'trend' => in_array($trend, [ParticipantDevelopment::TREND_IMPROVING, ParticipantDevelopment::TREND_STABLE, ParticipantDevelopment::TREND_DECLINING, ParticipantDevelopment::TREND_INSUFFICIENT], true) ? $trend : null,
            'page' => max(1, (int) $request->input('analysis_page', 1)),
        ];
    }

    /**
     * Filter + paginate development rows (arrive worst-trend first). Only
     * narrows the permission-scoped set computed by ParticipantDevelopment.
     *
     * @param  array{weeks: list<array<string, mixed>>, rows: list<array<string, mixed>>, summary: array<string, mixed>}  $development
     * @param  array{start: string, end: string, search: string, trend: string|null, page: int}  $filters
     * @return array<string, mixed>
     */
    private function developmentPayload(array $development, array $filters, User $user, string $scope, Request $request): array
    {
        $rows = collect($development['rows']);

        if ($scope !== 'own') {
            if ($filters['search'] !== '') {
                $term = $filters['search'];
                $rows = $rows->filter(fn (array $row): bool => mb_stripos($row['student']['name'], $term) !== false
                    || mb_stripos((string) ($row['student']['nis'] ?? ''), $term) !== false
                    || mb_stripos((string) ($row['student']['nisn'] ?? ''), $term) !== false
                    || mb_stripos($row['place']['name'], $term) !== false);
            }
            if ($filters['trend'] !== null) {
                $rows = $rows->where('trend', $filters['trend']);
            }
        }

        $rows = $rows->values()->map(function (array $row) use ($user, $scope): array {
            $row['detail_url'] = $user->can(PermissionEnum::MonitoringView->value)
                ? '/monitoring/'.$row['placement_id']
                : ($scope === 'own' ? '/my-placement' : null);

            return $row;
        });

        $perPage = 5;
        $lastPage = max(1, (int) ceil($rows->count() / $perPage));
        $page = $scope === 'own' ? 1 : min(max(1, $filters['page']), $lastPage);
        $filters['page'] = $page;

        return [
            'range_start' => $filters['start'],
            'range_end' => $filters['end'],
            'filters' => $filters,
            'summary' => $development['summary'],
            'weeks' => $development['weeks'],
            'participants' => (new LengthAwarePaginator(
                $rows->forPage($page, $perPage)->values(),
                $rows->count(),
                $perPage,
                $page,
                ['path' => $request->url(), 'query' => $request->query()],
            ))->toArray(),
        ];
    }

    /**
     * Work items for all/assigned dashboards. An item only appears when the
     * user can actually act on it (mirrors the review/decide authorization in
     * the operational controllers) and its count is above zero.
     *
     * @return list<array{key: string, label: string, count: int, url: string, priority: string}>
     */
    private function actionCenter(User $user, int $problemCount, string $scope): array
    {
        $items = [];

        $add = function (string $key, string $label, int $count, string $url, string $priority) use (&$items): void {
            if ($count > 0) {
                $items[] = ['key' => $key, 'label' => $label, 'count' => $count, 'url' => $url, 'priority' => $priority];
            }
        };

        // Dashboard authority follows the dashboard scope, not
        // placements.manage: only the "all" scope (dashboard.view_all) covers
        // every placement; an assigned guru covers only placements they
        // teach. Pembimbing lapangan may only comment, so their journal item
        // links to review without promising a validation action.
        $authorityScope = $scope === 'all'
            ? Placement::query()
            : ($user->hasRole('guru') ? Placement::where('teacher_id', $user->id) : null);

        if ($authorityScope !== null && ! $user->hasRole('admin') && $user->can(PermissionEnum::JournalsReview->value)) {
            $add(
                'jurnal_menunggu',
                'Jurnal menunggu validasi',
                Journal::where('status', JournalStatus::Menunggu)
                    ->whereIn('placement_id', (clone $authorityScope)->select('id'))->count(),
                '/journals/review',
                'sedang',
            );
        } elseif (! $user->hasRole('admin') && $user->can(PermissionEnum::JournalsComment->value)) {
            $add(
                'jurnal_menunggu',
                'Jurnal menunggu tindak lanjut',
                Journal::where('status', JournalStatus::Menunggu)
                    ->whereIn('placement_id', ($scope === 'all' ? Placement::query() : $this->assignedPlacementsQuery($user))->select('id'))->count(),
                '/journals/review',
                'sedang',
            );
        }

        if ($authorityScope !== null && $user->can(PermissionEnum::AttendanceDecide->value)) {
            $add(
                'cuti_menunggu',
                'Pengajuan cuti menunggu keputusan',
                Leave::where('status', ApprovalStatus::Diajukan)
                    ->whereIn('placement_id', (clone $authorityScope)->select('id'))->count(),
                '/attendance/review',
                'tinggi',
            );
            $add(
                'koreksi_menunggu',
                'Koreksi absensi menunggu keputusan',
                AttendanceCorrection::where('status', ApprovalStatus::Diajukan)
                    ->whereIn('placement_id', (clone $authorityScope)->select('id'))->count(),
                '/attendance/review',
                'tinggi',
            );
        }

        if ($user->can(PermissionEnum::PlacementsApprove->value)) {
            $add(
                'penempatan_menunggu',
                'Pengajuan penempatan menunggu keputusan',
                ($scope === 'all' ? Placement::query() : $this->assignedPlacementsQuery($user))->where('status', PlacementStatus::Diajukan->value)->count(),
                '/placements',
                'sedang',
            );
        }

        $canField = $user->can(PermissionEnum::AssessmentsField->value);
        $canSchool = $user->can(PermissionEnum::AssessmentsSchool->value);
        if ($user->can(PermissionEnum::AssessmentsManage->value) || $canField || $canSchool) {
            // "assessments.manage" must not widen the assigned scope either:
            // assigned users stay inside their role-bound placements.
            $assessableScope = $scope === 'all'
                ? Placement::query()
                : ($this->assignedPlacementsQuery($user))->where(function (Builder $q) use ($user, $canField, $canSchool): void {
                    if ($canField) {
                        $q->orWhere('supervisor_id', $user->id);
                    }
                    if ($canSchool) {
                        $q->orWhere('teacher_id', $user->id);
                    }
                });

            $assessableTotal = (clone $assessableScope)
                ->whereIn('status', [PlacementStatus::Aktif->value, PlacementStatus::Selesai->value])
                ->count();

            $scopedIds = fn (): Builder => (clone $assessableScope)
                ->whereIn('status', [PlacementStatus::Aktif->value, PlacementStatus::Selesai->value])
                ->select('id');

            $completed = Assessment::query()
                ->whereIn('placement_id', $scopedIds())
                ->where('status', AssessmentStatus::Final)
                ->selectRaw('placement_id, COUNT(*) as final_count, COUNT(score) as scored_count, COALESCE(SUM(weight), 0) as weight_sum, MIN(score) as min_score, MAX(score) as max_score, MIN(weight) as min_weight, MAX(weight) as max_weight')
                ->groupBy('placement_id')
                ->having('final_count', 2)
                ->having('scored_count', 2)
                ->having('weight_sum', 100)
                ->having('min_score', '>=', 0)
                ->having('max_score', '<=', 100)
                ->having('min_weight', '>=', 0)
                ->having('max_weight', '<=', 100)
                ->count();

            $add('penilaian_belum_selesai', 'Penilaian belum selesai', max(0, $assessableTotal - $completed), '/assessments', 'sedang');
        }

        $add(
            'peserta_bermasalah',
            'Peserta bermasalah perlu tindak lanjut',
            $problemCount,
            '/dashboard#monitoring-peserta',
            'tinggi',
        );

        return $this->sortActionItems($items);
    }

    /**
     * @param  array<string, mixed>  $ownRow
     * @return list<array{key: string, label: string, count: int, url: string, priority: string}>
     */
    private function ownActionCenter(Placement $placement, Carbon $today, bool $hasAttendanceToday, bool $hasApprovedLeaveToday, int $journalCountToday, array $ownRow): array
    {
        $items = [];

        $add = function (string $key, string $label, int $count, string $url, string $priority) use (&$items): void {
            if ($count > 0) {
                $items[] = ['key' => $key, 'label' => $label, 'count' => $count, 'url' => $url, 'priority' => $priority];
            }
        };

        $todayStr = $today->toDateString();
        $isWorkDayToday = in_array($today->dayOfWeek, PklSettings::workDays(), true)
            && ! in_array($todayStr, PklSettings::holidays(), true);
        $inPeriodToday = $placement->status === PlacementStatus::Aktif
            && $todayStr >= $placement->start_date->toDateString()
            && $todayStr <= $placement->end_date->toDateString();

        if ($inPeriodToday && $isWorkDayToday && ! $hasAttendanceToday && ! $hasApprovedLeaveToday) {
            $add('belum_checkin', 'Belum check-in hari ini', 1, '/attendance', 'tinggi');
        }

        if ($inPeriodToday && $isWorkDayToday && ! $hasApprovedLeaveToday && $journalCountToday === 0) {
            $add('jurnal_hari_ini', 'Belum mengisi jurnal hari ini', 1, '/journals', 'sedang');
        }

        $journals = $ownRow['journals'] ?? [];
        $add('jurnal_ditolak', 'Jurnal ditolak perlu perbaikan', (int) ($journals['rejected'] ?? 0), '/journals', 'tinggi');

        $attendance = $ownRow['attendance'] ?? [];
        $add('hari_tanpa_presensi', 'Hari kerja tanpa presensi perlu koreksi', (int) ($attendance['alpha_days'] ?? 0), '/attendance', 'tinggi');

        return $this->sortActionItems($items);
    }

    /**
     * @param  list<array{key: string, label: string, count: int, url: string, priority: string}>  $items
     * @return list<array{key: string, label: string, count: int, url: string, priority: string}>
     */
    private function sortActionItems(array $items): array
    {
        $rank = ['tinggi' => 0, 'sedang' => 1, 'rendah' => 2];

        $indexed = [];
        foreach ($items as $index => $item) {
            $indexed[] = [$index, $item];
        }

        usort($indexed, function (array $a, array $b) use ($rank): int {
            $byPriority = ($rank[$a[1]['priority']] ?? 3) <=> ($rank[$b[1]['priority']] ?? 3);

            return $byPriority !== 0 ? $byPriority : $a[0] <=> $b[0];
        });

        return array_map(fn (array $pair): array => $pair[1], $indexed);
    }

    /**
     * Resolve analytics through the cache with stale-while-revalidate.
     *
     * Fresh hits never lock; the stale-window refresh is single-flight via
     * flexible()'s internal lock, and a cold miss is single-flight via
     * withoutOverlapping so concurrent first hits build the value once.
     * Keys are derived from the already permission-checked scope and must
     * stay scoped per user/placement — never share a key across users.
     *
     * @param  Closure(): array<string, mixed>  $build
     * @return array<string, mixed>
     */
    private function cachedAnalytics(string $key, Closure $build): array
    {
        // Version segment is bumped by model observers on operational writes, so
        // fresh data invalidates immediately; TTL/SWR below remains the backstop.
        $key = 'dashboard:v1:'.DashboardCacheVersion::version().":{$key}";

        $ttl = (int) config('pkl.dashboard_cache_ttl', 60);
        $swr = (int) config('pkl.dashboard_cache_swr', 120);

        // shortcut: a cold-miss race between has() and flexible() may compute twice; only lock-everywhere if that shows up in practice.
        if (Cache::has($key)) {
            return Cache::flexible($key, [$ttl, $swr], $build);
        }

        try {
            return Cache::withoutOverlapping("{$key}:lock", fn (): array => Cache::flexible($key, [$ttl, $swr], $build), lockFor: 15, waitFor: 5);
        } catch (LockTimeoutException) {
            return Cache::flexible($key, [$ttl, $swr], $build);
        }
    }

    /**
     * Today's summary for active placements in scope.
     *
     * Mirrors AttendanceDay::resolve() for "today" (out-of-period and
     * non-workday placements count toward total only; an approved leave wins
     * over attendance) but reads three light column sets instead of hydrating
     * every placement with its relations.
     *
     * @param  Builder<Placement>  $placementScope
     * @return array{hadir: int, terlambat: int, izin: int, sakit: int, present: int, total: int}
     */
    private function todaySummary(Builder $placementScope, Carbon $today): array
    {
        $todayStr = $today->toDateString();

        $placements = (clone $placementScope)
            ->where('status', PlacementStatus::Aktif->value)
            ->get(['id', 'start_date', 'end_date']);

        $summary = [
            'hadir' => 0,
            'terlambat' => 0,
            'izin' => 0,
            'sakit' => 0,
            'present' => 0,
            'total' => $placements->count(),
        ];

        $isWorkDay = in_array($today->dayOfWeek, PklSettings::workDays(), true)
            && ! in_array($todayStr, PklSettings::holidays(), true);

        if (! $isWorkDay) {
            return $summary;
        }

        $scopedActiveIds = fn (): Builder => (clone $placementScope)
            ->where('status', PlacementStatus::Aktif->value)
            ->select('id');

        $attendances = Attendance::query()
            ->whereIn('placement_id', $scopedActiveIds())
            ->where('date', $todayStr)
            ->get(['placement_id', 'check_in_status'])
            ->keyBy('placement_id');

        // Deterministic pick when legacy approved leaves overlap (app flow prevents overlap).
        $leaves = Leave::query()
            ->whereIn('placement_id', $scopedActiveIds())
            ->where('status', ApprovalStatus::Disetujui)
            ->where('start_date', '<=', $todayStr)
            ->where('end_date', '>=', $todayStr)
            ->orderBy('start_date')
            ->orderBy('id')
            ->get(['placement_id', 'type'])
            ->groupBy('placement_id')
            ->map(fn ($group) => $group->first());

        foreach ($placements as $placement) {
            if ($todayStr < $placement->start_date->toDateString()
                || $todayStr > $placement->end_date->toDateString()) {
                continue;
            }

            $leave = $leaves->get($placement->id);
            if ($leave !== null) {
                $summary[$leave->type === LeaveType::Sakit ? 'sakit' : 'izin']++;
                $summary['present']++;

                continue;
            }

            $attendance = $attendances->get($placement->id);
            if ($attendance === null) {
                continue;
            }

            if ($attendance->check_in_status === AttendanceStatus::Hadir) {
                $summary['hadir']++;
                $summary['present']++;
            } elseif ($attendance->check_in_status === AttendanceStatus::Terlambat) {
                $summary['terlambat']++;
                $summary['present']++;
            }
        }

        return $summary;
    }

    /**
     * Build rich cumulative metrics and KokonutUI datasets.
     *
     * @param  Builder<Placement>  $placementScope  Placements included in the metrics; consumed as a subquery, never materialised as an ID list.
     * @return array<string, mixed>
     */
    private function buildAnalytics(Builder $placementScope, Carbon $today, bool $includeDudi = true): array
    {
        $scopedIds = fn (): Builder => (clone $placementScope)->select('id');

        $placementStats = Placement::query()
            ->whereIn('id', $scopedIds())
            ->selectRaw(
                'COUNT(*) as total,'
                ." SUM(CASE WHEN status = '".PlacementStatus::Aktif->value."' THEN 1 ELSE 0 END) as active,"
                ." SUM(CASE WHEN status = '".PlacementStatus::Selesai->value."' THEN 1 ELSE 0 END) as completed,"
                ." SUM(CASE WHEN status = '".PlacementStatus::Diajukan->value."' THEN 1 ELSE 0 END) as pending,"
                ." SUM(CASE WHEN status IN ('".PlacementStatus::Ditolak->value."', '".PlacementStatus::Ditarik->value."') THEN 1 ELSE 0 END) as rejected"
            )
            ->first();

        $placementStats = $placementStats?->getAttributes() ?? [];

        $totalPlacements = (int) ($placementStats['total'] ?? 0);
        $activePlacements = (int) ($placementStats['active'] ?? 0);
        $completedPlacements = (int) ($placementStats['completed'] ?? 0);
        $pendingPlacements = (int) ($placementStats['pending'] ?? 0);
        $rejectedPlacements = (int) ($placementStats['rejected'] ?? 0);

        // Cumulative attendances
        $attendanceStats = Attendance::query()
            ->whereIn('placement_id', $scopedIds())
            ->selectRaw(
                'COUNT(*) as total,'
                ." SUM(CASE WHEN check_in_status = '".AttendanceStatus::Hadir->value."' THEN 1 ELSE 0 END) as hadir,"
                ." SUM(CASE WHEN check_in_status = '".AttendanceStatus::Terlambat->value."' THEN 1 ELSE 0 END) as terlambat,"
                ." SUM(CASE WHEN check_in_status = '".AttendanceStatus::LuarRadius->value."' THEN 1 ELSE 0 END) as luar_radius,"
                ." SUM(CASE WHEN check_in_status = '".AttendanceStatus::PerluKoreksi->value."' THEN 1 ELSE 0 END) as perlu_koreksi"
            )
            ->first();

        $attendanceStats = $attendanceStats?->getAttributes() ?? [];

        $hadirCount = (int) ($attendanceStats['hadir'] ?? 0);
        $terlambatCount = (int) ($attendanceStats['terlambat'] ?? 0);
        $luarRadiusCount = (int) ($attendanceStats['luar_radius'] ?? 0);
        $perluKoreksiCount = (int) ($attendanceStats['perlu_koreksi'] ?? 0);

        // Cumulative approved leaves, counted per workday like AttendanceDay:
        // a multi-day leave contributes one per effective workday in its
        // range, not one per submission row. The same expansion feeds the
        // daily trend's "Izin & Sakit" bucket below.
        // shortcut: overlapping legacy leaves would double-count a day; the
        // approval flow prevents overlaps, and ranges are validated ≤30 days.
        $approvedLeaves = Leave::query()
            ->whereIn('placement_id', $scopedIds())
            ->where('status', ApprovalStatus::Disetujui)
            ->get(['placement_id', 'type', 'start_date', 'end_date']);

        $workDays = PklSettings::workDays();
        $holidays = PklSettings::holidays();

        $izinCount = 0;
        $sakitCount = 0;
        $leaveDaysByDate = [];

        foreach ($approvedLeaves as $leave) {
            $cursor = Carbon::parse($leave->start_date->toDateString());
            $end = Carbon::parse($leave->end_date->toDateString());
            $iterations = 0;

            while ($cursor->lte($end) && $iterations++ < 3660) {
                if (in_array($cursor->dayOfWeek, $workDays, true)
                    && ! in_array($cursor->toDateString(), $holidays, true)) {
                    if ($leave->type === LeaveType::Sakit) {
                        $sakitCount++;
                    } else {
                        $izinCount++;
                    }

                    $dayKey = $cursor->toDateString();
                    $leaveDaysByDate[$dayKey] = ($leaveDaysByDate[$dayKey] ?? 0) + 1;
                }

                $cursor->addDay();
            }
        }

        // Cumulative journals
        $journalStats = Journal::query()
            ->whereIn('placement_id', $scopedIds())
            ->selectRaw(
                'COUNT(*) as total,'
                ." SUM(CASE WHEN status = '".JournalStatus::Divalidasi->value."' THEN 1 ELSE 0 END) as validated,"
                ." SUM(CASE WHEN status = '".JournalStatus::Menunggu->value."' THEN 1 ELSE 0 END) as pending"
            )
            ->first();

        $journalStats = $journalStats?->getAttributes() ?? [];

        $totalJournals = (int) ($journalStats['total'] ?? 0);
        $validatedJournals = (int) ($journalStats['validated'] ?? 0);
        $pendingJournals = (int) ($journalStats['pending'] ?? 0);

        // Assessments
        $finalizedAssessments = Assessment::whereIn('placement_id', $scopedIds())->where('status', AssessmentStatus::Final)->count();

        // Placements whose assessment is complete — both components final
        // AND valid by AssessmentCalculator's rules (both scored, weights
        // sum to 100, scores/weights in range), so the ring agrees with the
        // report's "finalized" count and the student's own final result.
        // The ring's unit is students, not assessment rows.
        $completedAssessments = Assessment::query()
            ->whereIn('placement_id', $scopedIds())
            ->where('status', AssessmentStatus::Final)
            ->selectRaw(
                'placement_id, COUNT(*) as final_count, COUNT(score) as scored_count,'
                .' COALESCE(SUM(weight), 0) as weight_sum,'
                .' MIN(score) as min_score, MAX(score) as max_score,'
                .' MIN(weight) as min_weight, MAX(weight) as max_weight'
            )
            ->groupBy('placement_id')
            ->having('final_count', 2)
            ->having('scored_count', 2)
            ->having('weight_sum', 100)
            ->having('min_score', '>=', 0)
            ->having('max_score', '<=', 100)
            ->having('min_weight', '>=', 0)
            ->having('max_weight', '<=', 100)
            ->count();

        // One KPI dictionary everywhere (matches the today summary):
        // present = hadir + terlambat + izin + sakit (workdays);
        // total_presensi = every resolved daily entry, anomalies included.
        $presentCumulative = $hadirCount + $terlambatCount + $izinCount + $sakitCount;
        $totalPresensiEntries = $presentCumulative + $luarRadiusCount + $perluKoreksiCount;
        $attendanceRate = $totalPresensiEntries > 0
            ? round(($presentCumulative / $totalPresensiEntries) * 100, 1)
            : 0;

        $assessablePlacements = $activePlacements + $completedPlacements;
        $targetWorkDays = max(1, $assessablePlacements) * (int) config('pkl.attendance_target_days', 24);

        // 1. Apple Activity Card
        $activities = [
            [
                'label' => 'Kehadiran Efektif',
                'color' => '#10b981',
                'colorEnd' => '#34d399',
                'size' => 196,
                'current' => $presentCumulative,
                'target' => $targetWorkDays,
                'unit' => 'presensi',
            ],
            [
                'label' => 'Jurnal Valid',
                'color' => '#0ea5e9',
                'colorEnd' => '#38bdf8',
                'size' => 148,
                'current' => $validatedJournals,
                'target' => max(1, $totalJournals),
                'unit' => 'jurnal',
            ],
            [
                'label' => 'Penilaian Selesai',
                'color' => '#f59e0b',
                'colorEnd' => '#fbbf24',
                'size' => 100,
                'current' => $completedAssessments,
                'target' => max(1, $assessablePlacements),
                'unit' => 'siswa',
            ],
        ];

        // 2. Spending Ring (Placement Distribution)
        $placementDistribution = [
            [
                'name' => 'Aktif Magang',
                'amount' => $activePlacements,
                'change' => 0,
                'stroke' => 'stroke-emerald-500 dark:stroke-emerald-400',
                'dot' => 'bg-emerald-500 dark:bg-emerald-400',
            ],
            [
                'name' => 'Selesai PKL',
                'amount' => $completedPlacements,
                'change' => 0,
                'stroke' => 'stroke-sky-500 dark:stroke-sky-400',
                'dot' => 'bg-sky-500 dark:bg-sky-400',
            ],
            [
                'name' => 'Pengajuan',
                'amount' => $pendingPlacements,
                'change' => 0,
                'stroke' => 'stroke-amber-500 dark:stroke-amber-400',
                'dot' => 'bg-amber-500 dark:bg-amber-400',
            ],
            [
                'name' => 'Ditolak/Batal',
                'amount' => max(0, $rejectedPlacements),
                'change' => 0,
                'stroke' => 'stroke-rose-500 dark:stroke-rose-400',
                'dot' => 'bg-rose-500 dark:bg-rose-400',
            ],
        ];

        // 3. Metric Card (60-day daily trend)
        $startDate = $today->copy()->subDays(59);
        $startDateStr = $startDate->toDateString();
        $todayStr = $today->toDateString();

        $dailyAtt = Attendance::query()
            ->whereIn('placement_id', $scopedIds())
            ->whereBetween('date', [$startDateStr, $todayStr])
            ->selectRaw(
                'date,'
                ." SUM(CASE WHEN check_in_status = '".AttendanceStatus::Hadir->value."' THEN 1 ELSE 0 END) as hadir,"
                ." SUM(CASE WHEN check_in_status = '".AttendanceStatus::Terlambat->value."' THEN 1 ELSE 0 END) as terlambat"
            )
            ->groupBy('date')
            ->get()
            ->keyBy(fn ($item) => Carbon::parse($item->date)->toDateString());

        $attendanceTrend = [];
        $cursor = $startDate->copy();
        while ($cursor->lte($today)) {
            $dStr = $cursor->toDateString();
            $row = $dailyAtt->get($dStr);

            $attrs = $row?->getAttributes() ?? [];
            $hadir = (int) ($attrs['hadir'] ?? 0);
            $terlambat = (int) ($attrs['terlambat'] ?? 0);
            // Third segment is literally "Izin & Sakit" (approved leave workdays);
            // luar_radius/perlu_koreksi are anomalies tracked in cumulative + DUDI.
            $izinSakit = $leaveDaysByDate[$dStr] ?? 0;

            $attendanceTrend[] = [
                'date' => $dStr,
                'parts' => [$hadir, $terlambat, $izinSakit],
            ];

            $cursor->addDay();
        }

        // 4. Uptime Card (Top Places Compliance 30 days)
        $dudiServices = [];
        $uptimeDays = 30;

        if ($includeDudi) {
            $topPlaces = Place::query()
                ->whereHas('placements', fn ($q) => $q->whereIn('id', $scopedIds()))
                ->orderBy('id')
                ->limit(4)
                ->get(['id', 'name']);

            $topPlaceIds = $topPlaces->pluck('id');
            $incidentsByPlace = [];

            if ($topPlaceIds->isNotEmpty()) {
                $uptimeStartStr = $today->copy()->subDays($uptimeDays - 1)->toDateString();

                $placeDayStats = Attendance::query()
                    ->join('placements', 'placements.id', '=', 'attendances.placement_id')
                    ->whereIn('placements.id', $scopedIds())
                    ->whereIn('placements.place_id', $topPlaceIds)
                    ->whereBetween('attendances.date', [$uptimeStartStr, $todayStr])
                    ->selectRaw(
                        'placements.place_id as place_id, attendances.date as date,'
                        ." SUM(CASE WHEN attendances.check_in_status IN ('".AttendanceStatus::LuarRadius->value."', '".AttendanceStatus::PerluKoreksi->value."') THEN 1 ELSE 0 END) as anomalies,"
                        ." SUM(CASE WHEN attendances.check_in_status = '".AttendanceStatus::Terlambat->value."' THEN 1 ELSE 0 END) as lates"
                    )
                    ->groupBy('placements.place_id', 'attendances.date')
                    ->get();

                foreach ($placeDayStats as $stat) {
                    $incidentsByPlace[(int) ($stat->getAttributes()['place_id'] ?? 0)][Carbon::parse($stat->date)->toDateString()] = $stat;
                }
            }

            $uptimeStart = $today->copy()->subDays($uptimeDays - 1);

            foreach ($topPlaces as $place) {
                $incidents = [];
                for ($i = 0; $i < $uptimeDays; $i++) {
                    $curDay = $uptimeStart->copy()->addDays($i);

                    // Align with AttendanceDay's Libur definition, not a fixed weekend.
                    if (! in_array($curDay->dayOfWeek, $workDays, true)
                        || in_array($curDay->toDateString(), $holidays, true)) {
                        continue;
                    }

                    $stat = $incidentsByPlace[$place->id][$curDay->toDateString()] ?? null;

                    if ($stat === null) {
                        continue;
                    }

                    $statAttributes = $stat->getAttributes();

                    if ((int) ($statAttributes['anomalies'] ?? 0) > 0) {
                        $incidents[$i] = [
                            'title' => 'Anomali Lokasi/Radius GPS',
                            'status' => 'down',
                            'minutes' => 45,
                            'updates' => [
                                [
                                    'time' => '07:30',
                                    'label' => 'Terdeteksi',
                                    'note' => 'Presensi tercatat di luar radius koordinat DUDI.',
                                ],
                            ],
                        ];
                    } elseif ((int) ($statAttributes['lates'] ?? 0) > 0) {
                        $incidents[$i] = [
                            'title' => 'Keterlambatan Peserta',
                            'status' => 'degraded',
                            'minutes' => 20,
                            'updates' => [
                                [
                                    'time' => '07:15',
                                    'label' => 'Info',
                                    'note' => 'Peserta melakukan check-in melewati batas jam masuk.',
                                ],
                            ],
                        ];
                    }
                }

                $dudiServices[] = [
                    'name' => $place->name,
                    'incidents' => (object) $incidents,
                ];
            }
        }

        $result = [
            'cumulative' => [
                'hadir' => $hadirCount,
                'terlambat' => $terlambatCount,
                'luar_radius' => $luarRadiusCount,
                'perlu_koreksi' => $perluKoreksiCount,
                'izin' => $izinCount,
                'sakit' => $sakitCount,
                'present' => $presentCumulative,
                'total_presensi' => $totalPresensiEntries,
                'attendance_rate' => $attendanceRate,
                'total_placements' => $totalPlacements,
                'active_placements' => $activePlacements,
                'total_journals' => $totalJournals,
                'validated_journals' => $validatedJournals,
                'pending_journals' => $pendingJournals,
                'finalized_assessments' => $finalizedAssessments,
            ],
            'activities' => $activities,
            'placement_distribution' => $placementDistribution,
            'attendance_trend' => $attendanceTrend,
        ];

        if ($includeDudi) {
            $result['dudi_compliance'] = [
                'title' => 'Kepatuhan Presensi DUDI (30 Hari Terakhir)',
                'days' => $uptimeDays,
                'endDate' => $todayStr,
                'services' => $dudiServices,
            ];
        }

        return $result;
    }
}
