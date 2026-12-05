<?php

namespace App\Http\Controllers;

use App\Enums\ApprovalStatus;
use App\Enums\DailyStatus;
use App\Enums\Permission as PermissionEnum;
use App\Models\Attendance;
use App\Models\Journal;
use App\Models\Leave;
use App\Models\Placement;
use App\Support\AssessmentCalculator;
use App\Support\AttendanceDay;
use App\Support\JournalProgress;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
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

        $data = [
            'scope' => $scope,
            'date' => $todayStr,
        ];

        if ($scope === 'assigned') {
            $placements = Placement::visibleTo($user)
                ->whereIn('status', ['aktif'])
                ->with([
                    'student.classroom',
                    'student.major',
                    'place',
                    'attendances' => fn ($q) => $q->whereDate('date', $todayStr),
                    'leaves' => fn ($q) => $q->where('status', ApprovalStatus::Disetujui)
                        ->whereDate('start_date', '<=', $todayStr)
                        ->whereDate('end_date', '>=', $todayStr),
                ])
                ->get();

            $total = $placements->count();
            $hadir = 0;
            $terlambat = 0;
            $izin = 0;
            $sakit = 0;
            $present = 0;

            foreach ($placements as $placement) {
                /** @var Attendance|null $att */
                $att = $placement->attendances->first();
                /** @var Leave|null $lv */
                $lv = $placement->leaves->first();

                $status = AttendanceDay::resolve($placement, $today, $att, $lv);
                if ($status === DailyStatus::Hadir) {
                    $hadir++;
                } elseif ($status === DailyStatus::Terlambat) {
                    $terlambat++;
                } elseif ($status === DailyStatus::Izin) {
                    $izin++;
                } elseif ($status === DailyStatus::Sakit) {
                    $sakit++;
                }

                if ($status->countsAsPresent()) {
                    $present++;
                }
            }

            $assignedStudents = $placements->take(5)->map(fn (Placement $p) => [
                'id' => $p->id,
                'student_name' => $p->student->name,
                'place_name' => $p->place->name,
            ])->values();

            $data['assigned'] = [
                'summary' => [
                    'hadir' => $hadir,
                    'terlambat' => $terlambat,
                    'izin' => $izin,
                    'sakit' => $sakit,
                    'present' => $present,
                    'total' => $total,
                ],
                'students' => $assignedStudents,
            ];
        } elseif ($scope === 'own') {
            $student = $user->student;
            $placement = $student?->placements()
                ->whereIn('status', ['aktif', 'selesai'])
                ->latest()
                ->first();

            if ($placement) {
                $isReadOnly = $placement->status->value !== 'aktif';
                $att = $placement->attendances()->whereDate('date', $todayStr)->first();
                $lv = $placement->leaves()->where('status', ApprovalStatus::Disetujui)
                    ->whereDate('start_date', '<=', $todayStr)
                    ->whereDate('end_date', '>=', $todayStr)
                    ->first();

                $status = AttendanceDay::resolve($placement, $today, $att, $lv);
                $journalCount = Journal::where('placement_id', $placement->id)
                    ->whereDate('date', $todayStr)
                    ->count();

                $data['own'] = [
                    'placement' => [
                        'id' => $placement->id,
                        'status' => $placement->status->value,
                    ],
                    'status' => $status->value,
                    'status_label' => $status->label(),
                    'badge_variant' => $status->badgeVariant(),
                    'journal_count' => $journalCount,
                    'journal_progress' => JournalProgress::forPlacement($placement),
                    'assessment' => AssessmentCalculator::forPlacement($placement),
                    'isReadOnly' => $isReadOnly,
                ];
            } else {
                $data['own'] = null;
            }
        } elseif ($scope === 'all') {
            $placements = Placement::where('status', 'aktif')
                ->with([
                    'attendances' => fn ($q) => $q->whereDate('date', $todayStr),
                    'leaves' => fn ($q) => $q->where('status', ApprovalStatus::Disetujui)
                        ->whereDate('start_date', '<=', $todayStr)
                        ->whereDate('end_date', '>=', $todayStr),
                ])
                ->get();

            $total = $placements->count();
            $hadir = 0;
            $terlambat = 0;
            $izin = 0;
            $sakit = 0;
            $present = 0;

            foreach ($placements as $placement) {
                /** @var Attendance|null $att */
                $att = $placement->attendances->first();
                /** @var Leave|null $lv */
                $lv = $placement->leaves->first();

                $status = AttendanceDay::resolve($placement, $today, $att, $lv);
                if ($status === DailyStatus::Hadir) {
                    $hadir++;
                } elseif ($status === DailyStatus::Terlambat) {
                    $terlambat++;
                } elseif ($status === DailyStatus::Izin) {
                    $izin++;
                } elseif ($status === DailyStatus::Sakit) {
                    $sakit++;
                }

                if ($status->countsAsPresent()) {
                    $present++;
                }
            }

            $data['all'] = [
                'summary' => [
                    'hadir' => $hadir,
                    'terlambat' => $terlambat,
                    'izin' => $izin,
                    'sakit' => $sakit,
                    'present' => $present,
                    'total' => $total,
                ],
            ];
        }

        return Inertia::render('dashboard', $data);
    }
}
