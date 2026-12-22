<?php

namespace App\Http\Controllers;

use App\Enums\ApprovalStatus;
use App\Enums\AttendanceStatus;
use App\Http\Requests\Attendance\CheckInRequest;
use App\Http\Requests\Attendance\CheckOutRequest;
use App\Models\Attendance;
use App\Models\AttendanceCorrection;
use App\Models\Leave;
use App\Models\Placement;
use App\Support\ArchiveGuard;
use App\Support\AttendanceDay;
use App\Support\Geo;
use App\Support\PklSettings;
use Illuminate\Database\QueryException;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;

final class AttendanceController extends Controller
{
    public function index(Request $request): Response
    {
        $student = $request->user()?->student;
        if (! $student) {
            abort(403, 'Akses hanya untuk siswa dengan penempatan.');
        }

        $placement = $student->placements()
            ->with(['place'])
            ->whereIn('status', ['aktif', 'selesai'])
            ->latest()
            ->first();

        if (! $placement) {
            return Inertia::render('attendance/index', [
                'placement' => null,
                'today' => now('Asia/Jakarta')->toDateString(),
                'attendance' => null,
                'leaveToday' => null,
                'history' => [],
                'requests' => ['corrections' => [], 'leaves' => []],
                'workdays' => PklSettings::workDays(),
                'window' => [
                    'start' => PklSettings::workStart(),
                    'end' => PklSettings::workEnd(),
                    'open_minutes_before' => config('pkl.checkin_open_minutes_before', 60),
                ],
                'config' => [
                    'max_accuracy_m' => PklSettings::maxAccuracyMeters(),
                    'late_grace_minutes' => PklSettings::lateGraceMinutes(),
                    'max_leave_days' => (int) config('pkl.max_leave_days', 30),
                    'max_leave_backdate_days' => (int) config('pkl.max_leave_backdate_days', 7),
                    'attachment_max_kb' => (int) config('pkl.attachment_max_kb', 5120),
                ],
                'canCorrect' => false,
                'isReadOnly' => true,
            ]);
        }

        $isReadOnly = $placement->status->value !== 'aktif';
        $today = Carbon::today('Asia/Jakarta');

        $attendance = $placement->attendances()
            ->whereDate('date', $today->toDateString())
            ->first();

        $leaveToday = $placement->leaves()
            ->where('status', ApprovalStatus::Disetujui)
            ->whereDate('start_date', '<=', $today->toDateString())
            ->whereDate('end_date', '>=', $today->toDateString())
            ->first();

        // 30 days history up to min(today, end_date), intersected with placement period
        $historyEnd = $today->copy();
        if ($historyEnd->gt($placement->end_date)) {
            $historyEnd = $placement->end_date->copy();
        }
        $historyStart = $historyEnd->copy()->subDays(29);
        if ($historyStart->lt($placement->start_date)) {
            $historyStart = $placement->start_date->copy();
        }

        $attendancesByDate = $placement->attendances()
            ->whereDate('date', '>=', $historyStart->toDateString())
            ->whereDate('date', '<=', $historyEnd->toDateString())
            ->get()
            ->keyBy(fn (Attendance $a) => Carbon::parse($a->date)->format('Y-m-d'));

        $leaves = $placement->leaves()
            ->where('status', ApprovalStatus::Disetujui)
            ->where(function ($q) use ($historyStart, $historyEnd) {
                $q->whereBetween('start_date', [$historyStart->toDateString(), $historyEnd->toDateString()])
                    ->orWhereBetween('end_date', [$historyStart->toDateString(), $historyEnd->toDateString()])
                    ->orWhere(function ($sub) use ($historyStart, $historyEnd) {
                        $sub->where('start_date', '<=', $historyStart->toDateString())
                            ->where('end_date', '>=', $historyEnd->toDateString());
                    });
            })
            ->get();

        $history = [];
        $cursor = $historyEnd->copy();
        while ($cursor->gte($historyStart)) {
            $dayStr = $cursor->toDateString();
            $att = $attendancesByDate->get($dayStr);
            $lv = $leaves->first(fn (Leave $l) => $dayStr >= $l->start_date->toDateString() && $dayStr <= $l->end_date->toDateString());
            $dailyStatus = AttendanceDay::resolve($placement, $cursor, $att, $lv);

            $history[] = [
                'date' => $dayStr,
                'status' => $dailyStatus->value,
                'status_label' => $dailyStatus->label(),
                'badge_variant' => $dailyStatus->badgeVariant(),
                'check_in_at' => $att?->check_in_at?->format('H:i'),
                'check_out_at' => $att?->check_out_at?->format('H:i'),
                'note' => $att?->note,
            ];
            $cursor = $cursor->subDay();
        }

        $corrections = $placement->corrections()->latest()->take(15)->get();
        $studentLeaves = $placement->leaves()->latest()->take(15)->get();

        $canCorrect = ! $isReadOnly && $leaveToday === null;

        $workStartConfig = PklSettings::workStart();
        $workEndConfig = PklSettings::workEnd();
        $openMinutes = (int) config('pkl.checkin_open_minutes_before', 60);

        [$startH, $startM] = explode(':', $workStartConfig);
        $windowStart = Carbon::today('Asia/Jakarta')->setTime((int) $startH, (int) $startM, 0)->subMinutes($openMinutes)->format('H:i');

        return Inertia::render('attendance/index', [
            'placement' => [
                'id' => $placement->id,
                'status' => $placement->status->value,
                'start_date' => $placement->start_date->toDateString(),
                'end_date' => $placement->end_date->toDateString(),
                'place' => [
                    'name' => $placement->place->name,
                    'radius_m' => $placement->place->radius_m,
                    'latitude' => $placement->place->latitude,
                    'longitude' => $placement->place->longitude,
                ],
            ],
            'today' => $today->toDateString(),
            'attendance' => $attendance ? [
                'id' => $attendance->id,
                'date' => $attendance->date->toDateString(),
                'check_in_at' => $attendance->check_in_at?->format('H:i:s'),
                'check_in_status' => $attendance->check_in_status->value,
                'check_in_status_label' => $attendance->check_in_status->label(),
                'check_in_distance' => $attendance->check_in_distance,
                'check_in_accuracy' => $attendance->check_in_accuracy,
                'check_out_at' => $attendance->check_out_at?->format('H:i:s'),
                'check_out_distance' => $attendance->check_out_distance,
                'check_out_accuracy' => $attendance->check_out_accuracy,
                'source' => $attendance->source,
            ] : null,
            'leaveToday' => $leaveToday ? [
                'id' => $leaveToday->id,
                'type' => $leaveToday->type->value,
                'reason' => $leaveToday->reason,
            ] : null,
            'history' => $history,
            'requests' => [
                'corrections' => $corrections,
                'leaves' => $studentLeaves,
            ],
            'workdays' => PklSettings::workDays(),
            'window' => [
                'start' => $windowStart,
                'end' => $workEndConfig,
                'work_start' => $workStartConfig,
                'open_minutes_before' => $openMinutes,
            ],
            'config' => [
                'max_accuracy_m' => PklSettings::maxAccuracyMeters(),
                'late_grace_minutes' => PklSettings::lateGraceMinutes(),
                'max_leave_days' => (int) config('pkl.max_leave_days', 30),
                'max_leave_backdate_days' => (int) config('pkl.max_leave_backdate_days', 7),
                'attachment_max_kb' => (int) config('pkl.attachment_max_kb', 5120),
            ],
            'canCorrect' => $canCorrect,
            'isReadOnly' => $isReadOnly,
        ]);
    }

    public function review(Request $request): Response
    {
        $user = $request->user();
        abort_unless($user && ($user->can('attendance.decide') || $user->can('attendance.view')), 403);

        $visiblePlacementIds = Placement::visibleTo($user)->pluck('id');

        $corrections = AttendanceCorrection::whereIn('placement_id', $visiblePlacementIds)
            ->with(['placement.student.user', 'placement.student', 'placement.place', 'placement.academicYear', 'decider'])
            ->latest()
            ->latest('id')
            ->paginate(20, ['*'], 'corrections_page')
            ->withQueryString();

        $leaves = Leave::whereIn('placement_id', $visiblePlacementIds)
            ->with(['placement.student.user', 'placement.student', 'placement.place', 'placement.academicYear', 'decider'])
            ->latest()
            ->latest('id')
            ->paginate(20, ['*'], 'leaves_page')
            ->withQueryString();

        $corrections->through(function (AttendanceCorrection $correction) use ($user): AttendanceCorrection {
            $placement = $correction->placement;
            $student = $placement?->student;
            if ($student !== null) {
                $student->setAttribute('avatar', $student->user?->profile_photo_path ? Storage::disk('public')->url($student->user->profile_photo_path) : null);
            }
            $correction->setAttribute('can_decide', $placement !== null
                && $placement->canBeDecidedBy($user)
                && $placement->academicYear?->isArchived() !== true);

            return $correction;
        });

        $leaves->through(function (Leave $leave) use ($user): Leave {
            $placement = $leave->placement;
            $student = $placement?->student;
            if ($student !== null) {
                $student->setAttribute('avatar', $student->user?->profile_photo_path ? Storage::disk('public')->url($student->user->profile_photo_path) : null);
            }
            $leave->setAttribute('can_decide', $placement !== null
                && $placement->canBeDecidedBy($user)
                && $placement->academicYear?->isArchived() !== true);

            return $leave;
        });

        $canDecide = (bool) $user->can('attendance.decide');

        // Tab badges count only submissions still awaiting a decision,
        // scoped to the placements this user may see.
        $pendingCounts = [
            'corrections' => AttendanceCorrection::whereIn('placement_id', $visiblePlacementIds)
                ->where('status', ApprovalStatus::Diajukan)->count(),
            'leaves' => Leave::whereIn('placement_id', $visiblePlacementIds)
                ->where('status', ApprovalStatus::Diajukan)->count(),
        ];

        return Inertia::render('attendance/review', [
            'corrections' => $corrections,
            'leaves' => $leaves,
            'pendingCounts' => $pendingCounts,
            'canDecide' => $canDecide,
            'isReadOnly' => ! $canDecide,
        ]);
    }

    public function checkIn(CheckInRequest $request): RedirectResponse
    {
        $student = $request->user()?->student;
        abort_unless($student !== null, 403, 'Profil siswa tidak ditemukan.');

        $placement = $student->placements()
            ->where('status', 'aktif')
            ->latest()
            ->first();

        abort_unless($placement !== null, 403, 'Tidak ada penempatan aktif.');
        ArchiveGuard::ensureOpen($placement);

        $now = Carbon::now('Asia/Jakarta');
        $today = $now->toDateString();

        // Check placement period
        if ($today < $placement->start_date->toDateString() || $today > $placement->end_date->toDateString()) {
            throw ValidationException::withMessages([
                'attendance' => 'Hari ini berada di luar periode penempatan.',
            ]);
        }

        // Check workday
        if (! in_array($now->dayOfWeek, PklSettings::workDays(), true) || in_array($today, PklSettings::holidays(), true)) {
            throw ValidationException::withMessages([
                'attendance' => 'Hari ini adalah hari libur, tidak ada absensi.',
            ]);
        }

        // Check window (work_start - open_minutes to work_end)
        $workStartConfig = PklSettings::workStart();
        $workEndConfig = PklSettings::workEnd();
        $openMinutes = (int) config('pkl.checkin_open_minutes_before', 60);

        [$startH, $startM] = explode(':', $workStartConfig);
        [$endH, $endM] = explode(':', $workEndConfig);

        $workStart = $now->copy()->setTime((int) $startH, (int) $startM, 0);
        $windowStart = $workStart->copy()->subMinutes($openMinutes);
        $workEnd = $now->copy()->setTime((int) $endH, (int) $endM, 0);

        if ($now->lt($windowStart) || $now->gt($workEnd)) {
            throw ValidationException::withMessages([
                'attendance' => "Check-in hanya dapat dilakukan antara pukul {$windowStart->format('H:i')} sampai {$workEnd->format('H:i')}.",
            ]);
        }

        // Check approved leave covering today
        $hasApprovedLeave = $placement->leaves()
            ->where('status', ApprovalStatus::Disetujui)
            ->whereDate('start_date', '<=', $today)
            ->whereDate('end_date', '>=', $today)
            ->exists();

        if ($hasApprovedLeave) {
            throw ValidationException::withMessages([
                'attendance' => 'Anda memiliki izin/sakit yang sudah disetujui untuk hari ini.',
            ]);
        }

        // Distance & Accuracy calculation
        $lat = (float) $request->input('latitude');
        $lng = (float) $request->input('longitude');
        $accuracy = (int) $request->input('accuracy');

        $distance = (int) Geo::distanceMeters($lat, $lng, (float) $placement->place->latitude, (float) $placement->place->longitude);

        $maxAccuracy = PklSettings::maxAccuracyMeters();
        $graceMinutes = PklSettings::lateGraceMinutes();
        $lateThreshold = $workStart->copy()->addMinutes($graceMinutes);

        // Status priority: accuracy > radius > terlambat > hadir
        // Boundaries are inclusive (accuracy <= maxAccuracy is ok, distance <= radius_m is ok, now <= lateThreshold is ok)
        if ($accuracy > $maxAccuracy) {
            $status = AttendanceStatus::PerluKoreksi;
        } elseif ($distance > $placement->place->radius_m) {
            $status = AttendanceStatus::LuarRadius;
        } elseif ($now->gt($lateThreshold)) {
            $status = AttendanceStatus::Terlambat;
        } else {
            $status = AttendanceStatus::Hadir;
        }

        try {
            DB::transaction(function () use ($placement, $today, $now, $lat, $lng, $distance, $accuracy, $status) {
                Attendance::create([
                    'placement_id' => $placement->id,
                    'date' => $today,
                    'check_in_at' => $now,
                    'check_in_lat' => $lat,
                    'check_in_lng' => $lng,
                    'check_in_distance' => $distance,
                    'check_in_accuracy' => $accuracy,
                    'check_in_status' => $status,
                    'source' => 'gps',
                ]);
            });
        } catch (QueryException $e) {
            if (str_contains($e->getMessage(), 'UNIQUE') || str_contains($e->getMessage(), 'unique') || $e->getCode() === '23000') {
                throw ValidationException::withMessages([
                    'attendance' => 'Absensi hari ini sudah tercatat.',
                ]);
            }
            throw $e;
        }

        return back()->with('success', 'Check-in berhasil tercatat.');
    }

    public function checkOut(CheckOutRequest $request): RedirectResponse
    {
        $student = $request->user()?->student;
        abort_unless($student !== null, 403, 'Profil siswa tidak ditemukan.');

        $placement = $student->placements()
            ->where('status', 'aktif')
            ->latest()
            ->first();

        abort_unless($placement !== null, 403, 'Tidak ada penempatan aktif.');
        ArchiveGuard::ensureOpen($placement);

        $now = Carbon::now('Asia/Jakarta');
        $today = $now->toDateString();

        $lat = (float) $request->input('latitude');
        $lng = (float) $request->input('longitude');
        $accuracy = (int) $request->input('accuracy');
        $distance = (int) Geo::distanceMeters($lat, $lng, (float) $placement->place->latitude, (float) $placement->place->longitude);

        DB::transaction(function () use ($placement, $today, $now, $lat, $lng, $distance, $accuracy) {
            $attendance = Attendance::where('placement_id', $placement->id)
                ->whereDate('date', $today)
                ->lockForUpdate()
                ->first();

            if (! $attendance || ! $attendance->check_in_at) {
                throw ValidationException::withMessages([
                    'attendance' => 'Belum ada catatan check-in untuk hari ini.',
                ]);
            }

            if ($attendance->check_out_at !== null) {
                throw ValidationException::withMessages([
                    'attendance' => 'Anda sudah melakukan check-out hari ini.',
                ]);
            }

            // Cannot check-out after midnight on a different day
            if ($attendance->date->toDateString() !== $today) {
                throw ValidationException::withMessages([
                    'attendance' => 'Check-out tidak dapat dilakukan setelah pergantian hari. Silakan ajukan koreksi.',
                ]);
            }

            $attendance->update([
                'check_out_at' => $now,
                'check_out_lat' => $lat,
                'check_out_lng' => $lng,
                'check_out_distance' => $distance,
                'check_out_accuracy' => $accuracy,
            ]);
        });

        return back()->with('success', 'Check-out berhasil tercatat.');
    }
}
