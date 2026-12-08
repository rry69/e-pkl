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
 * shortcut: rows are computed in PHP from four grouped queries over the
 * scoped placements (no N+1, no per-row queries). Fine at school scale; if
 * placement counts grow an order of magnitude, move this to SQL aggregates.
 */
final class ParticipantProgress
{
    public const CONDITION_NORMAL = 'normal';

    public const CONDITION_ATTENTION = 'perhatian';

    public const CONDITION_PROBLEM = 'bermasalah';

    /**
     * @param  Builder<Placement>  $placementScope  Permission-scoped placements; only aktif/selesai are monitored.
     * @return list<array<string, mixed>> Rows sorted worst-condition first.
     */
    public static function rows(Builder $placementScope, Carbon $today): array
    {
        $todayStr = $today->toDateString();

        $placements = (clone $placementScope)
            ->whereIn('status', [PlacementStatus::Aktif->value, PlacementStatus::Selesai->value])
            ->with(['student:id,name,nis', 'place:id,name'])
            ->get(['id', 'student_id', 'place_id', 'academic_year_id', 'teacher_id', 'supervisor_id', 'status', 'start_date', 'end_date']);

        if ($placements->isEmpty()) {
            return [];
        }

        $ids = $placements->pluck('id')->all();

        $workDays = PklSettings::workDays();
        $holidays = PklSettings::holidays();

        // Attendance inside each placement's own period, up to today.
        // DATE() normalises placements.start_date (a datetime on some
        // drivers) so plain string comparison stays correct everywhere.
        $attendanceStats = Attendance::query()
            ->join('placements', 'placements.id', '=', 'attendances.placement_id')
            ->whereIn('attendances.placement_id', $ids)
            ->whereRaw('attendances.date >= DATE(placements.start_date)')
            ->whereRaw('attendances.date <= DATE(placements.end_date)')
            ->where('attendances.date', '<=', $todayStr)
            ->selectRaw(
                'attendances.placement_id as placement_id,'
                ." SUM(CASE WHEN attendances.check_in_status = '".AttendanceStatus::Hadir->value."' THEN 1 ELSE 0 END) as hadir,"
                ." SUM(CASE WHEN attendances.check_in_status = '".AttendanceStatus::Terlambat->value."' THEN 1 ELSE 0 END) as terlambat,"
                ." SUM(CASE WHEN attendances.check_in_status IN ('".AttendanceStatus::LuarRadius->value."', '".AttendanceStatus::PerluKoreksi->value."') THEN 1 ELSE 0 END) as anomalies"
            )
            ->groupBy('attendances.placement_id')
            ->get()
            ->keyBy('placement_id');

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
            $attendanceStats, $approvedLeaves, $journalStats, $targets,
            $assessedIds, $completedIds, $todayAttendanceIds, $today, $todayStr, $workDays, $holidays
        ): array {
            $start = Carbon::parse($placement->start_date->toDateString());
            $end = Carbon::parse($placement->end_date->toDateString());
            $elapsedEnd = $today->lte($end) ? $today->copy() : $end->copy();

            $expectedDays = self::countWorkDays($start, $elapsedEnd, $workDays, $holidays);
            $totalDays = self::countWorkDays($start, $end, $workDays, $holidays);

            $att = $attendanceStats->get($placement->id);
            $attAttrs = $att?->getAttributes() ?? [];
            $presentAtt = (int) ($attAttrs['hadir'] ?? 0) + (int) ($attAttrs['terlambat'] ?? 0);
            $anomalies = (int) ($attAttrs['anomalies'] ?? 0);

            $leaveDays = 0;
            foreach ($approvedLeaves->get($placement->id, collect()) as $leave) {
                $from = Carbon::parse($leave->start_date->toDateString());
                $to = Carbon::parse($leave->end_date->toDateString());
                if ($from->lt($start)) {
                    $from = $start->copy();
                }
                if ($to->gt($elapsedEnd)) {
                    $to = $elapsedEnd->copy();
                }
                if ($from->lte($to)) {
                    $leaveDays += self::countWorkDays($from, $to, $workDays, $holidays);
                }
            }

            $presentDays = $presentAtt + $leaveDays;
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
