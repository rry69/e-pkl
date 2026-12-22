<?php

namespace App\Support;

use App\Enums\ApprovalStatus;
use App\Enums\AttendanceStatus;
use App\Enums\DailyStatus;
use App\Enums\LeaveType;
use App\Models\Attendance;
use App\Models\Leave;
use App\Models\Placement;
use Carbon\CarbonInterface;
use Illuminate\Support\Carbon;

final class AttendanceDay
{
    public static function resolve(
        Placement $placement,
        CarbonInterface $date,
        ?Attendance $attendance = null,
        ?Leave $leave = null,
    ): DailyStatus {
        $day = $date->toDateString();

        if ($day < $placement->start_date->toDateString() || $day > $placement->end_date->toDateString()) {
            return DailyStatus::DiLuarPeriode;
        }

        if (! in_array($date->dayOfWeek, PklSettings::workDays(), true) || in_array($day, PklSettings::holidays(), true)) {
            return DailyStatus::Libur;
        }

        if ($leave !== null
            && $leave->status === ApprovalStatus::Disetujui
            && $day >= $leave->start_date->toDateString()
            && $day <= $leave->end_date->toDateString()) {
            return $leave->type === LeaveType::Sakit ? DailyStatus::Sakit : DailyStatus::Izin;
        }

        if ($attendance !== null) {
            return match ($attendance->check_in_status) {
                AttendanceStatus::Hadir => DailyStatus::Hadir,
                AttendanceStatus::Terlambat => DailyStatus::Terlambat,
                AttendanceStatus::LuarRadius => DailyStatus::LuarRadius,
                AttendanceStatus::PerluKoreksi => DailyStatus::PerluKoreksi,
            };
        }

        return self::isDue($date) ? DailyStatus::Alpha : DailyStatus::BelumCheckIn;
    }

    /**
     * A workday only becomes due (countable as alpha when unattended) once
     * its configured work end has passed; past days are always due and
     * future days never are. Uses the operational work_end setting rather
     * than a hardcoded hour.
     */
    public static function isDue(CarbonInterface $date): bool
    {
        $day = $date->toDateString();
        $today = Carbon::today()->toDateString();

        if ($day < $today) {
            return true;
        }
        if ($day > $today) {
            return false;
        }

        [$hour, $minute] = array_pad(explode(':', PklSettings::workEnd()), 2, '0');
        $workEnd = Carbon::today()->setTime((int) $hour, (int) $minute, 0);

        return Carbon::now()->gte($workEnd);
    }
}
