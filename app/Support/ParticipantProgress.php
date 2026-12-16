<?php

namespace App\Support;

use App\Enums\ApprovalStatus;
use App\Enums\AssessmentStatus;
use App\Enums\AttendanceStatus;
use App\Enums\JournalStatus;
use App\Enums\PlacementStatus;
use App\Models\Assessment;
use App\Models\Attendance;
use App\Models\Journal;
use App\Models\JournalTarget;
use App\Models\Leave;
use App\Models\Placement;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Storage;

/**
 * Per-placement progress rows for the dashboard monitoring list.
 *
 * Everything is derived from stored operational data with the same rules as
 * the dashboard KPIs and AttendanceDay: approved leave counts per effective
 * workday, holidays/workdays come from PklSettings, and an assessment only
 * counts complete when both components are final AND valid by
 * AssessmentCalculator's rules (mirrors DashboardController).
 *
 * Condition categories are rule-based, not a health score:
 * - bermasalah: alpha days, attendance anomalies, rejected journals, or an
 *   end-of-placement obligation (assessment / journal target) still unmet
 *   after the placement finished.
 * - perlu perhatian: journals awaiting validation, or validated journals
 *   behind the pro-rata share of the target for the elapsed period.
 * - normal: none of the above.
 *
 * Cheap placement/student filters (search, teacher, place, year, status)
 * are pushed into the placement query so aggregates only run for matched
 * placements; the derived condition filter stays in PHP over the computed
 * rows. Attendance is counted with grouped SQL aggregates — rows() runs a
 * fixed handful of queries regardless of placement/attendance counts.
 */
final class ParticipantProgress
{
    public const CONDITION_NORMAL = 'normal';

    public const CONDITION_ATTENTION = 'perhatian';

    public const CONDITION_PROBLEM = 'bermasalah';

    /**
     * @param  Builder<Placement>  $placementScope  Permission-scoped placements; only aktif/selesai are monitored.
     * @param  array{search?: string, teacher_id?: int|null, place_id?: int|null, academic_year_id?: int|null, status?: string|null}  $filters  Cheap SQL-pushdown filters only (already validated + scope-checked by the caller); condition is derived, never pushed down.
     * @return list<array<string, mixed>> Rows sorted worst-condition first.
     */
    public static function rows(Builder $placementScope, Carbon $today, array $filters = []): array
    {
        $todayStr = $today->toDateString();

        $statusFilter = $filters['status'] ?? null;

        $placements = (clone $placementScope)
            ->whereIn('status', [PlacementStatus::Aktif->value, PlacementStatus::Selesai->value])
            ->when($statusFilter !== null, fn (Builder $q) => $q->where('status', $statusFilter))
            ->when(($filters['teacher_id'] ?? null) !== null, fn (Builder $q) => $q->where('teacher_id', $filters['teacher_id']))
            ->when(($filters['place_id'] ?? null) !== null, fn (Builder $q) => $q->where('place_id', $filters['place_id']))
            ->when(($filters['academic_year_id'] ?? null) !== null, fn (Builder $q) => $q->where('academic_year_id', $filters['academic_year_id']))
            ->when(($filters['search'] ?? '') !== '', function (Builder $q) use ($filters): void {
                $term = '%'.$filters['search'].'%';
                $q->whereHas('student', fn (Builder $student) => $student
                    ->where('name', 'like', $term)
                    ->orWhere('nis', 'like', $term));
            })
            ->with(['student:id,name,nis,user_id', 'student.user:id,profile_photo_path', 'place:id,name'])
            ->get(['id', 'student_id', 'place_id', 'academic_year_id', 'teacher_id', 'supervisor_id', 'status', 'start_date', 'end_date']);

        if ($placements->isEmpty()) {
            return [];
        }

        $ids = $placements->pluck('id')->all();

        $workDays = PklSettings::workDays();
        $holidays = PklSettings::holidays();

        // Attendance counted per placement in ONE grouped query instead of
        // hydrating every daily row. Only effective workdays (configured
        // workdays minus holidays) inside each placement's own period, up
        // to today, count. Attendance covered by an approved leave is
        // excluded here because the leave expansion below already settles
        // those dates as present (AttendanceDay precedence; attendances
        // are unique per placement+date, so counts == distinct dates).
        // DATE() normalises placements.start_date (a datetime on some
        // drivers) so plain string comparison stays correct everywhere.
        $holidaySet = array_flip($holidays);
        $effectiveDates = [];
        $minStart = $placements->min('start_date');
        if ($minStart !== null) {
            for ($cursor = Carbon::parse($minStart->toDateString()); $cursor->lte($today); $cursor->addDay()) {
                if (in_array($cursor->dayOfWeek, $workDays, true) && ! isset($holidaySet[$cursor->toDateString()])) {
                    $effectiveDates[] = $cursor->toDateString();
                }
            }
        }

        $attendanceAgg = collect();
        if ($effectiveDates !== []) {
            $leaveCovered = "EXISTS (SELECT 1 FROM leaves WHERE leaves.placement_id = attendances.placement_id AND leaves.status = '".ApprovalStatus::Disetujui->value."' AND leaves.start_date <= attendances.date AND leaves.end_date >= attendances.date)";
            $presentStatuses = "'".AttendanceStatus::Hadir->value."', '".AttendanceStatus::Terlambat->value."'";

            $attendanceAgg = Attendance::query()
                ->join('placements', 'placements.id', '=', 'attendances.placement_id')
                ->whereIn('attendances.placement_id', $ids)
                ->whereIn('attendances.date', $effectiveDates)
                ->whereRaw('attendances.date >= DATE(placements.start_date)')
                ->whereRaw('attendances.date <= DATE(placements.end_date)')
                ->selectRaw(
                    'attendances.placement_id,'
                    ." SUM(CASE WHEN attendances.check_in_status IN ({$presentStatuses}) AND NOT {$leaveCovered} THEN 1 ELSE 0 END) as present_nonleave,"
                    ." SUM(CASE WHEN attendances.check_in_status NOT IN ({$presentStatuses}) AND NOT {$leaveCovered} THEN 1 ELSE 0 END) as anomaly_nonleave"
                )
                ->groupBy('attendances.placement_id')
                ->get()
                ->keyBy('placement_id');
        }

        // Approved leave workdays inside the elapsed window (per placement).
        $approvedLeaves = Leave::query()
            ->whereIn('placement_id', $ids)
            ->where('status', ApprovalStatus::Disetujui)
            ->get(['placement_id', 'type', 'start_date', 'end_date'])
            ->groupBy('placement_id');

        $todayAttendanceIds = Attendance::query()
            ->whereIn('placement_id', $ids)
            ->where('date', $todayStr)
            ->select('placement_id')
            ->distinct()
            ->pluck('placement_id')
            ->all();

        $journalStats = Journal::query()
            ->whereIn('placement_id', $ids)
            ->selectRaw(
                'placement_id,'
                ." SUM(CASE WHEN status = '".JournalStatus::Divalidasi->value."' THEN 1 ELSE 0 END) as validated,"
                ." SUM(CASE WHEN status = '".JournalStatus::Menunggu->value."' THEN 1 ELSE 0 END) as pending,"
                ." SUM(CASE WHEN status = '".JournalStatus::Ditolak->value."' THEN 1 ELSE 0 END) as rejected"
            )
            ->groupBy('placement_id')
            ->get()
            ->keyBy('placement_id');

        $targets = JournalTarget::whereIn('placement_id', $ids)->pluck('target', 'placement_id');

        $assessedIds = Assessment::query()
            ->whereIn('placement_id', $ids)
            ->select('placement_id')
            ->distinct()
            ->pluck('placement_id')
            ->all();

        // Same validity rule as the dashboard "Penilaian Selesai" ring.
        $completedIds = Assessment::query()
            ->whereIn('placement_id', $ids)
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
            ->pluck('placement_id')
            ->all();

        $rows = $placements->map(function (Placement $placement) use (
            $attendanceAgg, $approvedLeaves, $journalStats, $targets,
            $assessedIds, $completedIds, $todayAttendanceIds, $today, $todayStr, $workDays, $holidays
        ): array {
            $start = Carbon::parse($placement->start_date->toDateString());
            $end = Carbon::parse($placement->end_date->toDateString());
            $elapsedEnd = $today->lte($end) ? $today->copy() : $end->copy();

            $expectedDays = self::countWorkDays($start, $elapsedEnd, $workDays, $holidays);
            $totalDays = self::countWorkDays($start, $end, $workDays, $holidays);

            // One count per effective workday, AttendanceDay precedence:
            // approved leave settles a date before any attendance row on
            // it; non-workdays and holidays never settle a date.
            $isEffectiveWorkday = fn (Carbon $date): bool => in_array($date->dayOfWeek, $workDays, true)
                && ! in_array($date->toDateString(), $holidays, true);

            $presentDates = [];
            foreach ($approvedLeaves->get($placement->id, collect()) as $leave) {
                $from = Carbon::parse($leave->start_date->toDateString());
                if ($from->lt($start)) {
                    $from = $start->copy();
                }
                $to = Carbon::parse($leave->end_date->toDateString());
                if ($to->gt($elapsedEnd)) {
                    $to = $elapsedEnd->copy();
                }
                for ($cursor = $from->copy(); $cursor->lte($to); $cursor->addDay()) {
                    if ($isEffectiveWorkday($cursor)) {
                        $presentDates[$cursor->toDateString()] = true;
                    }
                }
            }

            $aggAttrs = $attendanceAgg->get($placement->id)?->getAttributes() ?? [];

            $presentDays = count($presentDates) + (int) ($aggAttrs['present_nonleave'] ?? 0);
            $anomalies = (int) ($aggAttrs['anomaly_nonleave'] ?? 0);
            // Today with no record yet is BelumCheckIn (AttendanceDay), not
            // alpha — only past workdays without a record count as alpha.
            $hasTodayRecord = in_array($placement->id, $todayAttendanceIds, true);
            $hasTodayLeave = $approvedLeaves->get($placement->id, collect())
                ->contains(fn ($leave): bool => $todayStr >= $leave->start_date->toDateString()
                    && $todayStr <= $leave->end_date->toDateString());
            $todayPending = in_array($today->dayOfWeek, $workDays, true)
                && ! in_array($todayStr, $holidays, true)
                && $todayStr >= $start->toDateString()
                && $todayStr <= $end->toDateString()
                && ! AttendanceDay::isDue($today)
                && ! $hasTodayRecord
                && ! $hasTodayLeave;
            $alphaDays = max(0, $expectedDays - $presentDays - $anomalies - ($todayPending ? 1 : 0));
            $recordedDays = $presentDays + $anomalies;
            // Same dictionary as the dashboard: present / recorded entries.
            $attendanceRate = $recordedDays > 0 ? round(($presentDays / $recordedDays) * 100, 1) : null;

            $j = $journalStats->get($placement->id);
            $jAttrs = $j?->getAttributes() ?? [];
            $validated = (int) ($jAttrs['validated'] ?? 0);
            $pending = (int) ($jAttrs['pending'] ?? 0);
            $rejected = (int) ($jAttrs['rejected'] ?? 0);
            $target = (int) ($targets[$placement->id] ?? 0);
            if ($target <= 0) {
                $target = max(0, (int) config('pkl.journal_target_default', 0));
            }

            $assessmentStatus = in_array($placement->id, $completedIds, true)
                ? 'completed'
                : (in_array($placement->id, $assessedIds, true) ? 'incomplete' : 'none');

            $problems = [];
            $attentions = [];

            if ($alphaDays > 0) {
                $problems[] = "{$alphaDays} hari kerja tanpa presensi atau cuti disetujui";
            }
            if ($anomalies > 0) {
                $problems[] = "{$anomalies} presensi anomali (luar radius / perlu koreksi)";
            }
            if ($rejected > 0) {
                $problems[] = "{$rejected} jurnal ditolak dan belum diperbaiki";
            }
            if ($placement->status === PlacementStatus::Selesai && $assessmentStatus !== 'completed') {
                $problems[] = 'Penilaian belum selesai padahal PKL sudah selesai';
            }
            if ($placement->status === PlacementStatus::Selesai && $target > 0 && $validated < $target) {
                $problems[] = 'Target jurnal belum terpenuhi padahal PKL sudah selesai';
            }
            if ($pending > 0) {
                $attentions[] = "{$pending} jurnal menunggu validasi";
            }
            if ($placement->status === PlacementStatus::Aktif && $target > 0 && $totalDays > 0) {
                $expectedJournals = (int) floor($target * $expectedDays / $totalDays);
                if ($validated < $expectedJournals) {
                    $attentions[] = 'Jurnal tervalidasi tertinggal dari progres periode';
                }
            }

            $condition = $problems !== []
                ? self::CONDITION_PROBLEM
                : ($attentions !== [] ? self::CONDITION_ATTENTION : self::CONDITION_NORMAL);

            return [
                'placement_id' => $placement->id,
                'student' => [
                    'id' => $placement->student->id,
                    'name' => $placement->student->name,
                    'nis' => $placement->student->nis,
                    'avatar' => $placement->student->user?->profile_photo_path
                        ? Storage::disk('public')->url($placement->student->user->profile_photo_path)
                        : null,
                ],
                'place' => [
                    'id' => $placement->place_id,
                    'name' => $placement->place->name,
                ],
                'teacher_id' => $placement->teacher_id,
                'supervisor_id' => $placement->supervisor_id,
                'academic_year_id' => $placement->academic_year_id,
                'placement_status' => $placement->status->value,
                'period' => [
                    'start_date' => $start->toDateString(),
                    'end_date' => $end->toDateString(),
                ],
                'remaining_days' => $today->lte($end) ? (int) $today->diffInDays($end) : 0,
                'attendance' => [
                    'rate' => $attendanceRate,
                    'present_days' => $presentDays,
                    'recorded_days' => $recordedDays,
                    'expected_days' => $expectedDays,
                    'alpha_days' => $alphaDays,
                    'anomaly_days' => $anomalies,
                ],
                'journals' => [
                    'target' => $target,
                    'validated' => $validated,
                    'pending' => $pending,
                    'rejected' => $rejected,
                    'remaining' => max(0, $target - $validated),
                    'percentage' => $target > 0 ? min(100, (int) floor($validated / $target * 100)) : null,
                ],
                'assessment_status' => $assessmentStatus,
                'assessment_label' => match ($assessmentStatus) {
                    'completed' => 'Selesai',
                    'incomplete' => 'Belum selesai',
                    default => 'Belum dinilai',
                },
                'condition' => $condition,
                'condition_label' => match ($condition) {
                    self::CONDITION_PROBLEM => 'Bermasalah',
                    self::CONDITION_ATTENTION => 'Perlu perhatian',
                    default => 'Normal',
                },
                'reasons' => array_merge($problems, $attentions),
            ];
        });

        $rank = [self::CONDITION_PROBLEM => 0, self::CONDITION_ATTENTION => 1, self::CONDITION_NORMAL => 2];

        $sorted = $rows
            ->sortBy(fn (array $row): array => [
                $rank[$row['condition']] ?? 3,
                -$row['attendance']['alpha_days'],
                -$row['attendance']['anomaly_days'],
                -$row['journals']['pending'],
                $row['student']['name'],
            ])
            ->values();

        return array_values($sorted->all());
    }

    /**
     * Count of bermasalah placements in a scope, without any dashboard
     * filters. Used by the Action Center when the visible monitoring list
     * is filtered, so the indicator always reflects the whole scope.
     *
     * @param  Builder<Placement>  $placementScope
     */
    public static function problemCount(Builder $placementScope, Carbon $today): int
    {
        $count = 0;
        foreach (self::rows($placementScope, $today) as $row) {
            if (($row['condition'] ?? null) === self::CONDITION_PROBLEM) {
                $count++;
            }
        }

        return $count;
    }

    /**
     * Aggregate rows() output for the monitoring summary. Totals cover
     * every row passed in (callers pass the filtered set before pagination),
     * so per-condition counts always add up to the total.
     *
     * @param  iterable<array<string, mixed>>  $rows
     * @return array{total: int, alpha_days_total: int, journals_validated_total: int, journals_target_total: int, by_condition: array<string, array{condition: string, label: string, count: int, alpha_days: int, journals_validated: int, journals_target: int}>}
     */
    public static function summary(iterable $rows): array
    {
        $byCondition = [];
        foreach ([self::CONDITION_PROBLEM, self::CONDITION_ATTENTION, self::CONDITION_NORMAL] as $condition) {
            $byCondition[$condition] = [
                'condition' => $condition,
                'label' => match ($condition) {
                    self::CONDITION_PROBLEM => 'Bermasalah',
                    self::CONDITION_ATTENTION => 'Perlu perhatian',
                    default => 'Normal',
                },
                'count' => 0,
                'alpha_days' => 0,
                'journals_validated' => 0,
                'journals_target' => 0,
            ];
        }

        $total = 0;
        $alphaTotal = 0;
        $validatedTotal = 0;
        $targetTotal = 0;

        foreach ($rows as $row) {
            $total++;
            $alpha = (int) ($row['attendance']['alpha_days'] ?? 0);
            $validated = (int) ($row['journals']['validated'] ?? 0);
            $target = (int) ($row['journals']['target'] ?? 0);
            $alphaTotal += $alpha;
            $validatedTotal += $validated;
            $targetTotal += $target;

            $condition = $row['condition'] ?? null;
            if (isset($byCondition[$condition])) {
                $byCondition[$condition]['count']++;
                $byCondition[$condition]['alpha_days'] += $alpha;
                $byCondition[$condition]['journals_validated'] += $validated;
                $byCondition[$condition]['journals_target'] += $target;
            }
        }

        return [
            'total' => $total,
            'alpha_days_total' => $alphaTotal,
            'journals_validated_total' => $validatedTotal,
            'journals_target_total' => $targetTotal,
            'by_condition' => $byCondition,
        ];
    }

    /**
     * Effective workdays between two dates (inclusive), honouring the
     * configured workdays and holidays. Week arithmetic keeps long periods
     * cheap instead of iterating every day.
     *
     * @param  list<int>  $workDays
     * @param  list<string>  $holidays  Y-m-d dates
     */
    private static function countWorkDays(Carbon $start, Carbon $end, array $workDays, array $holidays): int
    {
        if ($end->lt($start)) {
            return 0;
        }

        $days = (int) $start->diffInDays($end) + 1;
        $fullWeeks = intdiv($days, 7);
        $count = $fullWeeks * count($workDays);

        $cursor = $start->copy()->addWeeks($fullWeeks);
        while ($cursor->lte($end)) {
            if (in_array($cursor->dayOfWeek, $workDays, true)) {
                $count++;
            }
            $cursor->addDay();
        }

        foreach ($holidays as $holiday) {
            $date = Carbon::parse($holiday);
            if ($date->between($start, $end) && in_array($date->dayOfWeek, $workDays, true)) {
                $count--;
            }
        }

        return max(0, $count);
    }
}
