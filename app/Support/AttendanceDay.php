<?php

namespace App\Support;

use App\Enums\ApprovalStatus;
use App\Enums\AttendanceStatus;
use App\Enums\DailyStatus;
use App\Enums\LeaveType;
use App\Models\Attendance;
use App\Models\Leave;
use App\Models\Placement;
use Illuminate\Support\Carbon;

final class AttendanceDay
{
    public static function resolve(
        Placement $placement,
        Carbon $date,
        ?Attendance $attendance = null,
        ?Leave $leave = null,
    ): DailyStatus {
        $day = $date->toDateString();

        if ($day < $placement->start_date->toDateString() || $day > $placement->end_date->toDateString()) {
            return DailyStatus::DiLuarPeriode;
        }

        $workDays = config('pkl.work_days', [1, 2, 3, 4, 5]);
        $holidays = config('pkl.holidays', []);
        if (! in_array($date->dayOfWeek, $workDays, true) || in_array($day, $holidays, true)) {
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

        return $day < Carbon::today()->toDateString() ? DailyStatus::Alpha : DailyStatus::BelumCheckIn;
    }
}
