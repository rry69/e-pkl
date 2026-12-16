<?php

namespace App\Support;

use App\Enums\ApprovalStatus;
use App\Enums\AssessmentStatus;
use App\Enums\AttendanceStatus;
use App\Enums\JournalStatus;
use App\Enums\LeaveType;
use App\Enums\PlacementStatus;
use App\Models\Assessment;
use App\Models\Attendance;
use App\Models\Journal;
use App\Models\Leave;
use App\Models\Placement;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Storage;

/**
 * Weekly development analysis per placement (dashboard section).
 *
 * Weeks are calendar weeks (Monday-Sunday) inside the requested range,
 * intersected with each placement's own period and the elapsed window.
 * Weekly attendance rate = present / due effective workdays in the week,
 * counted per calendar date so a day can never count twice:
 * - a date contributes to the numerator only when it is an effective
 *   workday inside the placement period with an approved leave or a
 *   hadir/terlambat record (anomalies never count as present);
 * - non-workdays, holidays and out-of-period dates never contribute;
 * - a date joins the denominator only once it is due (past day, or today
 *   after the configured work end — see AttendanceDay::isDue) or already
 *   settled by a leave/record, so a still-pending today is excluded
 *   instead of reading as alpha.
 * Holidays and weekends come from PklSettings; an absent period (no due
 * effective workdays) yields a null rate, never a fabricated zero.
 *
 * Trend classes are rule-based and inspectable, no composite score:
 * - data_belum_cukup: the latest week is still running (its workdays are
 *   not all due/settled yet), it has no due days, or no previous completed
 *   week exists — a participant who just started is never labelled
 *   declining.
 * - membaik / menurun: latest completed week vs the previous completed
 *   week differs by at least 5 percentage points.
 * - stabil: difference within ±5 points.
 * Journal validated counts and the current assessment status are reported
 * alongside; assessments have no historical series in the schema (one row
 * per component), so no ability trend is inferred from them.
 *
 * shortcut: daily aggregates are fetched with two grouped queries and
 * bucketed into weeks in PHP. Portable across SQLite/MySQL without
 * driver-specific week functions; fine at school scale. Live-computed,
 * deliberately not cached (no proven need yet).
 */
final class ParticipantDevelopment
{
    public const TREND_IMPROVING = 'membaik';

    public const TREND_STABLE = 'stabil';

    public const TREND_DECLINING = 'menurun';

    public const TREND_INSUFFICIENT = 'data_belum_cukup';

    private const THRESHOLD_PP = 5.0;

    /**
     * @param  Builder<Placement>  $placementScope  Permission-scoped placements; only aktif/selesai are analysed.
     * @return array{weeks: list<array<string, mixed>>, rows: list<array<string, mixed>>, summary: array<string, mixed>}
     */
    public static function analyze(Builder $placementScope, Carbon $today, Carbon $rangeStart, Carbon $rangeEnd): array
    {
        $todayStr = $today->toDateString();
        $rangeEndStr = $rangeEnd->toDateString() <= $todayStr ? $rangeEnd->toDateString() : $todayStr;
        $rangeEnd = Carbon::parse($rangeEndStr);
        $rangeStartStr = $rangeStart->toDateString() <= $rangeEndStr ? $rangeStart->toDateString() : $rangeEndStr;
        $rangeStart = Carbon::parse($rangeStartStr);

        // Calendar weeks (Mon-Sun) intersecting the range.
        $weekStarts = [];
        $cursor = $rangeStart->copy()->startOfWeek(Carbon::MONDAY);
        while ($cursor->lte($rangeEnd)) {
            $weekStarts[] = $cursor->toDateString();
            $cursor = $cursor->addWeek();
        }

        $workDays = PklSettings::workDays();
        $holidays = PklSettings::holidays();

        $placements = (clone $placementScope)
            ->whereIn('status', [PlacementStatus::Aktif->value, PlacementStatus::Selesai->value])
            ->with(['student:id,name,nis,nisn,user_id', 'student.user:id,profile_photo_path', 'place:id,name'])
            ->get(['id', 'student_id', 'place_id', 'academic_year_id', 'teacher_id', 'supervisor_id', 'status', 'start_date', 'end_date']);

        $aggregate = [];
        foreach ($weekStarts as $weekStart) {
            $aggregate[$weekStart] = ['week_start' => $weekStart, 'expected_days' => 0, 'present_days' => 0, 'validated_journals' => 0, 'created_journals' => 0];
        }

        if ($placements->isEmpty()) {
            return [
                'weeks' => self::aggregateWeeks($aggregate),
                'rows' => [],
                'summary' => self::summary([]),
            ];
        }

        $ids = $placements->pluck('id')->all();

        // Daily attendance aggregates inside each placement's period.
        $attendanceByDay = Attendance::query()
            ->join('placements', 'placements.id', '=', 'attendances.placement_id')
            ->whereIn('attendances.placement_id', $ids)
            ->whereRaw('attendances.date >= DATE(placements.start_date)')
            ->whereRaw('attendances.date <= DATE(placements.end_date)')
            ->where('attendances.date', '>=', $rangeStartStr)
            ->where('attendances.date', '<=', $rangeEndStr)
            ->selectRaw(
                'attendances.placement_id as placement_id, attendances.date as day,'
                ." SUM(CASE WHEN attendances.check_in_status = '".AttendanceStatus::Hadir->value."' THEN 1 ELSE 0 END) as hadir,"
                ." SUM(CASE WHEN attendances.check_in_status = '".AttendanceStatus::Terlambat->value."' THEN 1 ELSE 0 END) as terlambat,"
                ." SUM(CASE WHEN attendances.check_in_status IN ('".AttendanceStatus::LuarRadius->value."', '".AttendanceStatus::PerluKoreksi->value."') THEN 1 ELSE 0 END) as anomalies"
            )
            ->groupBy('attendances.placement_id', 'attendances.date')
            ->get()
            ->groupBy('placement_id');

        $approvedLeaves = Leave::query()
            ->whereIn('placement_id', $ids)
            ->where('status', ApprovalStatus::Disetujui)
            ->where('start_date', '<=', $rangeEndStr)
            ->where('end_date', '>=', $rangeStartStr)
            ->orderBy('start_date')
            ->orderBy('id')
            ->get(['id', 'placement_id', 'type', 'start_date', 'end_date'])
            ->groupBy('placement_id');

        $journalsByDay = Journal::query()
            ->whereIn('placement_id', $ids)
            ->where('date', '>=', $rangeStartStr)
            ->where('date', '<=', $rangeEndStr)
            ->selectRaw(
                'placement_id, date, COUNT(*) as created,'
                ." SUM(CASE WHEN status = '".JournalStatus::Divalidasi->value."' THEN 1 ELSE 0 END) as validated,"
                ." SUM(CASE WHEN status = '".JournalStatus::Menunggu->value."' THEN 1 ELSE 0 END) as pending,"
                ." SUM(CASE WHEN status = '".JournalStatus::Ditolak->value."' THEN 1 ELSE 0 END) as rejected"
            )
            ->groupBy('placement_id', 'date')
            ->get()
            ->groupBy('placement_id');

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

        $todayDue = AttendanceDay::isDue($today);

        $rows = $placements->map(function (Placement $placement) use (
            $weekStarts, $attendanceByDay, $approvedLeaves, $journalsByDay,
            $assessedIds, $completedIds, $rangeStart, $rangeEnd, $today, $todayStr, $workDays, $holidays, $todayDue
        ): array {
            $pStart = Carbon::parse($placement->start_date->toDateString());
            $pEnd = Carbon::parse($placement->end_date->toDateString());

            $isWorkday = fn (Carbon $date): bool => in_array($date->dayOfWeek, $workDays, true)
                && ! in_array($date->toDateString(), $holidays, true);

            // Per-date attendance presence (duplicate rows on one date, if
            // any legacy data has them, still count that date only once).
            $attByDate = [];
            foreach ($attendanceByDay->get($placement->id, collect()) as $dayRow) {
                $attrs = $dayRow->getAttributes();
                $attByDate[(string) $attrs['day']] = [
                    'hadir' => (int) ($attrs['hadir'] ?? 0) > 0,
                    'terlambat' => (int) ($attrs['terlambat'] ?? 0) > 0,
                    'anomaly' => (int) ($attrs['anomalies'] ?? 0) > 0,
                ];
            }

            // Approved leave days expanded per date; overlapping leaves
            // keep the first type (ordered above) so a day counts once.
            $leaveByDate = [];
            foreach ($approvedLeaves->get($placement->id, collect()) as $leave) {
                $lFrom = Carbon::parse($leave->start_date->toDateString());
                if ($pStart->gt($lFrom)) {
                    $lFrom = $pStart->copy();
                }
                if ($rangeStart->gt($lFrom)) {
                    $lFrom = $rangeStart->copy();
                }
                $lTo = Carbon::parse($leave->end_date->toDateString());
                if ($pEnd->lt($lTo)) {
                    $lTo = $pEnd->copy();
                }
                if ($rangeEnd->lt($lTo)) {
                    $lTo = $rangeEnd->copy();
                }
                for ($cursor = $lFrom->copy(); $cursor->lte($lTo); $cursor->addDay()) {
                    $dateStr = $cursor->toDateString();
                    if ($isWorkday($cursor) && ! isset($leaveByDate[$dateStr])) {
                        $leaveByDate[$dateStr] = $leave->type;
                    }
                }
            }

            $buckets = [];
            $completeFlags = [];
            foreach ($weekStarts as $weekStartStr) {
                $weekStart = Carbon::parse($weekStartStr);
                $weekEnd = $weekStart->copy()->addDays(6);

                $from = $weekStart->copy();
                if ($pStart->gt($from)) {
                    $from = $pStart->copy();
                }
                if ($rangeStart->gt($from)) {
                    $from = $rangeStart->copy();
                }
                $to = $weekEnd->copy();
                if ($pEnd->lt($to)) {
                    $to = $pEnd->copy();
                }
                if ($rangeEnd->lt($to)) {
                    $to = $rangeEnd->copy();
                }
                // Calendar window of this week inside the placement (used
                // only to decide whether the week is complete); the elapsed
                // window caps counting at today.
                $calTo = $weekEnd->copy();
                if ($pEnd->lt($calTo)) {
                    $calTo = $pEnd->copy();
                }
                if ($today->lt($to)) {
                    $to = $today->copy();
                }

                $expected = $present = $hadir = $terlambat = $izin = $sakit = $anomalies = $alpha = 0;
                $completeWeek = true;
                for ($cursor = $from->copy(); $cursor->lte($calTo); $cursor->addDay()) {
                    if (! $isWorkday($cursor)) {
                        continue;
                    }
                    $dateStr = $cursor->toDateString();
                    $settled = isset($leaveByDate[$dateStr]) || isset($attByDate[$dateStr]);
                    if ($dateStr > $todayStr || ($dateStr === $todayStr && ! $todayDue && ! $settled)) {
                        $completeWeek = false;
                    }
                    if ($dateStr > $to->toDateString()) {
                        continue;
                    }
                    if (isset($leaveByDate[$dateStr])) {
                        $expected++;
                        $present++;
                        if ($leaveByDate[$dateStr] === LeaveType::Izin) {
                            $izin++;
                        } elseif ($leaveByDate[$dateStr] === LeaveType::Sakit) {
                            $sakit++;
                        }
                    } elseif (isset($attByDate[$dateStr]) && ($attByDate[$dateStr]['hadir'] || $attByDate[$dateStr]['terlambat'])) {
                        $expected++;
                        $present++;
                        if ($attByDate[$dateStr]['hadir']) {
                            $hadir++;
                        } else {
                            $terlambat++;
                        }
                    } elseif (isset($attByDate[$dateStr]) && $attByDate[$dateStr]['anomaly']) {
                        $expected++;
                        $anomalies++;
                    } elseif ($dateStr === $todayStr && ! $todayDue) {
                        // Still pending today: not due, so neither alpha nor
                        // part of the denominator yet.
                        continue;
                    } else {
                        $expected++;
                        $alpha++;
                    }
                }

                $created = $validated = $pending = $rejected = 0;
                foreach ($journalsByDay->get($placement->id, collect()) as $day) {
                    $date = $day->getAttributes()['date'];
                    if ($date >= $from->toDateString() && $date <= $to->toDateString()) {
                        $attrs = $day->getAttributes();
                        $created += (int) ($attrs['created'] ?? 0);
                        $validated += (int) ($attrs['validated'] ?? 0);
                        $pending += (int) ($attrs['pending'] ?? 0);
                        $rejected += (int) ($attrs['rejected'] ?? 0);
                    }
                }

                $bucket = [
                    'week_start' => $weekStartStr,
                    'week_end' => $weekEnd->toDateString(),
                    'expected_days' => $expected,
                    'present_days' => $present,
                    'hadir' => $hadir,
                    'terlambat' => $terlambat,
                    'izin' => $izin,
                    'sakit' => $sakit,
                    'alpha_days' => $alpha,
                    'anomaly_days' => $anomalies,
                    'rate' => $expected > 0 ? round($present / $expected * 100, 1) : null,
                    'journals_created' => $created,
                    'journals_validated' => $validated,
                    'journals_pending' => $pending,
                    'journals_rejected' => $rejected,
                ];
                $buckets[] = $bucket;
                $completeFlags[] = $completeWeek && $expected > 0;
            }

            // Displayed current week: latest week with due days (may still
            // be running). Trend only ever compares completed weeks, so a
            // running week is reported as insufficient rather than being
            // set against a full previous week.
            $currentIdx = null;
            foreach ($buckets as $idx => $bucket) {
                if ($bucket['expected_days'] > 0) {
                    $currentIdx = $idx;
                }
            }
            $currentIdx ??= count($buckets) > 0 ? count($buckets) - 1 : null;
            $current = $currentIdx !== null ? $buckets[$currentIdx] : null;
            $currentComplete = $currentIdx !== null && ($completeFlags[$currentIdx] ?? false);

            $previous = null;
            if ($current !== null) {
                for ($idx = count($buckets) - 1; $idx >= 0; $idx--) {
                    if ($idx !== $currentIdx && ($completeFlags[$idx] ?? false)) {
                        $previous = $buckets[$idx];
                        break;
                    }
                }
            }

            $reasons = [];
            $delta = null;
            if ($current === null || $current['rate'] === null) {
                $trend = self::TREND_INSUFFICIENT;
                $reasons[] = 'Tidak ada hari kerja efektif pada rentang analisis ini.';
            } elseif (! $currentComplete) {
                $trend = self::TREND_INSUFFICIENT;
                $reasons[] = 'Minggu berjalan belum selesai sehingga belum sebanding dengan minggu penuh.';
            } elseif ($previous === null) {
                $trend = self::TREND_INSUFFICIENT;
                $reasons[] = 'Belum ada minggu pembanding (peserta baru mulai atau rentang analisis baru satu minggu).';
            } else {
                $delta = round($current['rate'] - $previous['rate'], 1);
                $trend = $delta >= self::THRESHOLD_PP
                    ? self::TREND_IMPROVING
                    : ($delta <= -self::THRESHOLD_PP ? self::TREND_DECLINING : self::TREND_STABLE);
                $sign = $delta > 0 ? '+' : '';
                $reasons[] = "Kehadiran {$previous['rate']}% → {$current['rate']}% ({$sign}{$delta} poin).";
            }

            if ($current !== null) {
                if ($current['alpha_days'] > 0) {
                    $reasons[] = "{$current['alpha_days']} hari alpha pada minggu terakhir.";
                }
                if ($current['anomaly_days'] > 0) {
                    $reasons[] = "{$current['anomaly_days']} presensi anomali pada minggu terakhir.";
                }
                if ($current['izin'] + $current['sakit'] > 0) {
                    $reasons[] = 'Termasuk '.($current['izin'] + $current['sakit']).' hari izin/sakit disetujui.';
                }
                if ($previous !== null && $currentComplete) {
                    $reasons[] = "Jurnal tervalidasi {$previous['journals_validated']} → {$current['journals_validated']}.";
                }
                if ($current['journals_pending'] > 0) {
                    $reasons[] = "{$current['journals_pending']} jurnal menunggu validasi.";
                }
                if ($current['journals_rejected'] > 0) {
                    $reasons[] = "{$current['journals_rejected']} jurnal ditolak.";
                }
            }

            $assessmentStatus = in_array($placement->id, $completedIds, true)
                ? 'completed'
                : (in_array($placement->id, $assessedIds, true) ? 'incomplete' : 'none');

            return [
                'placement_id' => $placement->id,
                'student' => [
                    'id' => $placement->student->id,
                    'name' => $placement->student->name,
                    'nis' => $placement->student->nis,
                    'nisn' => $placement->student->nisn,
                    'avatar' => $placement->student->user?->profile_photo_path
                        ? Storage::disk('public')->url($placement->student->user->profile_photo_path)
                        : null,
                ],
                'place' => [
                    'id' => $placement->place_id,
                    'name' => $placement->place->name,
                ],
                'placement_status' => $placement->status->value,
                'period' => [
                    'start_date' => $pStart->toDateString(),
                    'end_date' => $pEnd->toDateString(),
                ],
                'assessment_status' => $assessmentStatus,
                'assessment_label' => match ($assessmentStatus) {
                    'completed' => 'Selesai',
                    'incomplete' => 'Belum selesai',
                    default => 'Belum dinilai',
                },
                'trend' => $trend,
                'trend_label' => match ($trend) {
                    self::TREND_IMPROVING => 'Membaik',
                    self::TREND_DECLINING => 'Menurun',
                    self::TREND_STABLE => 'Stabil',
                    default => 'Data belum cukup',
                },
                'delta_pp' => $delta,
                'current_week' => $current,
                'previous_week' => $previous,
                'weeks' => array_map(fn (array $b): array => [
                    'week_start' => $b['week_start'],
                    'rate' => $b['rate'],
                    'journals_validated' => $b['journals_validated'],
                ], $buckets),
                '_buckets' => $buckets,
                'reasons' => $reasons,
            ];
        })->all();

        // Pooled weekly aggregate for the chart, derived from the buckets
        // (stripped from the rows before they leave this method).
        $pooled = [];
        foreach ($rows as &$row) {
            foreach ($row['_buckets'] as $bucket) {
                $start = $bucket['week_start'];
                $pooled[$start] = [
                    'expected_days' => ($pooled[$start]['expected_days'] ?? 0) + $bucket['expected_days'],
                    'present_days' => ($pooled[$start]['present_days'] ?? 0) + $bucket['present_days'],
                    'validated_journals' => ($pooled[$start]['validated_journals'] ?? 0) + $bucket['journals_validated'],
                    'created_journals' => ($pooled[$start]['created_journals'] ?? 0) + $bucket['journals_created'],
                ];
            }
            unset($row['_buckets']);
        }
        unset($row);
        foreach ($pooled as $start => $totals) {
            $aggregate[$start] = [
                'week_start' => $start,
                'expected_days' => $totals['expected_days'],
                'present_days' => $totals['present_days'],
                'validated_journals' => $totals['validated_journals'],
                'created_journals' => $totals['created_journals'],
            ];
        }

        $rank = [self::TREND_DECLINING => 0, self::TREND_INSUFFICIENT => 1, self::TREND_STABLE => 2, self::TREND_IMPROVING => 3];
        usort($rows, function (array $a, array $b) use ($rank): int {
            $byTrend = ($rank[$a['trend']] ?? 4) <=> ($rank[$b['trend']] ?? 4);
            if ($byTrend !== 0) {
                return $byTrend;
            }
            $byDelta = ($a['delta_pp'] ?? 0.0) <=> ($b['delta_pp'] ?? 0.0);

            return $byDelta !== 0 ? $byDelta : strcmp($a['student']['name'], $b['student']['name']);
        });

        return [
            'weeks' => self::aggregateWeeks($aggregate),
            'rows' => $rows,
            'summary' => self::summary($rows),
        ];
    }

    /**
     * @param  array<string, array{week_start: string, expected_days: int, present_days: int, validated_journals: int, created_journals: int}>  $aggregate
     * @return list<array<string, mixed>>
     */
    private static function aggregateWeeks(array $aggregate): array
    {
        return array_values(array_map(fn (array $week): array => [
            'week_start' => $week['week_start'],
            'expected_days' => $week['expected_days'],
            'present_days' => $week['present_days'],
            'rate' => $week['expected_days'] > 0 ? round($week['present_days'] / $week['expected_days'] * 100, 1) : null,
            'validated_journals' => $week['validated_journals'],
            'created_journals' => $week['created_journals'],
        ], $aggregate));
    }

    /**
     * @param  list<array<string, mixed>>  $rows
     * @return array<string, mixed>
     */
    private static function summary(array $rows): array
    {
        $counts = [
            self::TREND_IMPROVING => 0,
            self::TREND_STABLE => 0,
            self::TREND_DECLINING => 0,
            self::TREND_INSUFFICIENT => 0,
        ];
        foreach ($rows as $row) {
            $counts[$row['trend']] = ($counts[$row['trend']] ?? 0) + 1;
        }

        $mini = fn (array $list): array => array_map(fn (array $row): array => [
            'placement_id' => $row['placement_id'],
            'student_name' => $row['student']['name'],
            'delta_pp' => $row['delta_pp'],
        ], $list);

        $declining = array_values(array_filter($rows, fn (array $r): bool => $r['trend'] === self::TREND_DECLINING));
        $improving = array_values(array_filter($rows, fn (array $r): bool => $r['trend'] === self::TREND_IMPROVING));
        usort($improving, fn (array $a, array $b): int => ($b['delta_pp'] ?? 0.0) <=> ($a['delta_pp'] ?? 0.0));

        return [
            'counts' => $counts,
            'total' => count($rows),
            'decreasing' => $mini(array_slice($declining, 0, 5)),
            'improving' => $mini(array_slice($improving, 0, 5)),
        ];
    }
}
