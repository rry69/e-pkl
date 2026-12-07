<?php

namespace App\Http\Controllers;

use App\Enums\ApprovalStatus;
use App\Enums\AssessmentStatus;
use App\Enums\DailyStatus;
use App\Enums\JournalStatus;
use App\Enums\LeaveType;
use App\Enums\Permission as PermissionEnum;
use App\Models\Assessment;
use App\Models\Attendance;
use App\Models\Journal;
use App\Models\Leave;
use App\Models\Place;
use App\Models\Placement;
use App\Support\AssessmentCalculator;
use App\Support\AttendanceDay;
use App\Support\JournalProgress;
use Illuminate\Database\Eloquent\Collection;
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
            'today_meta' => [
                'date' => $todayStr,
                'is_weekend' => $today->isWeekend(),
                'day_name' => $today->locale('id')->isoFormat('dddd'),
                'formatted' => $today->locale('id')->isoFormat('dddd, D MMMM Y'),
            ],
        ];

        if ($scope === 'assigned') {
            $placementsQuery = Placement::visibleTo($user);
            $activePlacements = (clone $placementsQuery)
                ->where('status', 'aktif')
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

            $todaySummary = $this->resolveTodaySummary($activePlacements, $today);

            $assignedStudents = $activePlacements->take(5)->map(fn (Placement $p) => [
                'id' => $p->id,
                'student_name' => $p->student?->name ?? 'Siswa',
                'place_name' => $p->place?->name ?? 'DUDI',
            ])->values();

            $allAssignedIds = (clone $placementsQuery)->pluck('id');
            $analytics = $this->buildAnalytics($allAssignedIds, $today);

            $data['assigned'] = [
                'summary' => $todaySummary,
                'students' => $assignedStudents,
                'cumulative' => $analytics['cumulative'],
                'activities' => $analytics['activities'],
                'placement_distribution' => $analytics['placement_distribution'],
                'attendance_trend' => $analytics['attendance_trend'],
                'dudi_compliance' => $analytics['dudi_compliance'],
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

                $placementIds = collect([$placement->id]);
                $analytics = $this->buildAnalytics($placementIds, $today);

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
                    'cumulative' => $analytics['cumulative'],
                    'activities' => $analytics['activities'],
                    'placement_distribution' => $analytics['placement_distribution'],
                    'attendance_trend' => $analytics['attendance_trend'],
                ];
            } else {
                $data['own'] = null;
            }
        } elseif ($scope === 'all') {
            $activePlacements = Placement::where('status', 'aktif')
                ->with([
                    'attendances' => fn ($q) => $q->whereDate('date', $todayStr),
                    'leaves' => fn ($q) => $q->where('status', ApprovalStatus::Disetujui)
                        ->whereDate('start_date', '<=', $todayStr)
                        ->whereDate('end_date', '>=', $todayStr),
                ])
                ->get();

            $todaySummary = $this->resolveTodaySummary($activePlacements, $today);
            $allPlacementIds = Placement::pluck('id');
            $analytics = $this->buildAnalytics($allPlacementIds, $today);

            $data['all'] = [
                'summary' => $todaySummary,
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
     * @param Collection<int, Placement> $placements
     * @return array{hadir: int, terlambat: int, izin: int, sakit: int, present: int, total: int}
     */
    private function resolveTodaySummary(Collection $placements, Carbon $today): array
    {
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

        return [
            'hadir' => $hadir,
            'terlambat' => $terlambat,
            'izin' => $izin,
            'sakit' => $sakit,
            'present' => $present,
            'total' => $total,
        ];
    }

    /**
     * Build rich cumulative metrics and KokonutUI datasets.
     *
     * @param \Illuminate\Support\Collection<int, int> $placementIds
     * @return array<string, mixed>
     */
    private function buildAnalytics(\Illuminate\Support\Collection $placementIds, Carbon $today): array
    {
        $totalPlacements = Placement::whereIn('id', $placementIds)->count();
        $activePlacements = Placement::whereIn('id', $placementIds)->where('status', 'aktif')->count();
        $completedPlacements = Placement::whereIn('id', $placementIds)->where('status', 'selesai')->count();
        $pendingPlacements = Placement::whereIn('id', $placementIds)->where('status', 'diajukan')->count();
        $rejectedPlacements = Placement::whereIn('id', $placementIds)->whereIn('status', ['ditolak', 'ditarik'])->count();

        // Cumulative attendances
        $hadirCount = Attendance::whereIn('placement_id', $placementIds)->where('check_in_status', 'hadir')->count();
        $terlambatCount = Attendance::whereIn('placement_id', $placementIds)->where('check_in_status', 'terlambat')->count();
        $luarRadiusCount = Attendance::whereIn('placement_id', $placementIds)->where('check_in_status', 'luar_radius')->count();
        $perluKoreksiCount = Attendance::whereIn('placement_id', $placementIds)->where('check_in_status', 'perlu_koreksi')->count();
        $totalCheckIns = Attendance::whereIn('placement_id', $placementIds)->count();

        // Cumulative approved leaves
        $izinCount = Leave::whereIn('placement_id', $placementIds)
            ->where('status', ApprovalStatus::Disetujui)
            ->where('type', LeaveType::Izin)
            ->count();
        $sakitCount = Leave::whereIn('placement_id', $placementIds)
            ->where('status', ApprovalStatus::Disetujui)
            ->where('type', LeaveType::Sakit)
            ->count();

        // Cumulative journals
        $totalJournals = Journal::whereIn('placement_id', $placementIds)->count();
        $validatedJournals = Journal::whereIn('placement_id', $placementIds)->where('status', JournalStatus::Divalidasi)->count();
        $pendingJournals = Journal::whereIn('placement_id', $placementIds)->where('status', JournalStatus::Menunggu)->count();

        // Assessments
        $finalizedAssessments = Assessment::whereIn('placement_id', $placementIds)->where('status', AssessmentStatus::Final)->count();

        $presentCumulative = $hadirCount + $terlambatCount;
        $totalPresensiEntries = $presentCumulative + $izinCount + $sakitCount + $luarRadiusCount;
        $attendanceRate = $totalPresensiEntries > 0
            ? round(($presentCumulative / $totalPresensiEntries) * 100, 1)
            : 0;

        $targetWorkDays = max(1, $activePlacements + $completedPlacements) * 24;

        // 1. Apple Activity Card
        $activities = [
            [
                'label' => 'Kehadiran Efektif',
                'color' => '#10b981',
                'colorEnd' => '#34d399',
                'size' => 196,
                'current' => $presentCumulative,
                'target' => max($presentCumulative, $targetWorkDays),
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
                'current' => $finalizedAssessments,
                'target' => max(1, $totalPlacements),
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

        $dailyAtt = Attendance::whereIn('placement_id', $placementIds)
            ->whereBetween('date', [$startDateStr, $todayStr])
            ->selectRaw('date, check_in_status, count(*) as count')
            ->groupBy('date', 'check_in_status')
            ->get()
            ->groupBy(fn ($item) => Carbon::parse($item->date)->toDateString());

        $attendanceTrend = [];
        $cursor = $startDate->copy();
        while ($cursor->lte($today)) {
            $dStr = $cursor->toDateString();
            $group = $dailyAtt->get($dStr);

            $hadir = 0;
            $terlambat = 0;
            $izinSakit = 0;

            if ($group) {
                foreach ($group as $g) {
                    $checkInStatus = $g->check_in_status instanceof \BackedEnum
                        ? $g->check_in_status->value
                        : (string) $g->check_in_status;

                    if ($checkInStatus === 'hadir' || $checkInStatus === 'luar_radius') {
                        $hadir += (int) $g->count;
                    } elseif ($checkInStatus === 'terlambat') {
                        $terlambat += (int) $g->count;
                    } else {
                        $izinSakit += (int) $g->count;
                    }
                }
            }

            $attendanceTrend[] = [
                'date' => $dStr,
                'parts' => [$hadir, $terlambat, $izinSakit],
            ];

            $cursor->addDay();
        }

        // 4. Uptime Card (Top Places Compliance 30 days)
        $topPlaces = Place::whereHas('placements', fn ($q) => $q->whereIn('id', $placementIds))
            ->with(['placements' => fn ($q) => $q->whereIn('id', $placementIds)])
            ->take(4)
            ->get();

        $dudiServices = [];
        $uptimeDays = 30;
        $uptimeStart = $today->copy()->subDays($uptimeDays - 1);

        foreach ($topPlaces as $place) {
            $placePlacementIds = $place->placements->pluck('id');
            $placeAtt = Attendance::whereIn('placement_id', $placePlacementIds)
                ->whereBetween('date', [$uptimeStart->toDateString(), $todayStr])
                ->get(['date', 'check_in_status'])
                ->groupBy(fn ($item) => Carbon::parse($item->date)->toDateString());

            $incidents = [];
            for ($i = 0; $i < $uptimeDays; $i++) {
                $curDay = $uptimeStart->copy()->addDays($i);
                $curDayStr = $curDay->toDateString();
                $recs = $placeAtt->get($curDayStr);

                if (! $curDay->isWeekend() && $recs) {
                    $statuses = $recs->map(fn ($r) => $r->check_in_status instanceof \BackedEnum
                        ? $r->check_in_status->value
                        : (string) $r->check_in_status);
                    $hasLate = $statuses->contains('terlambat');
                    $hasAnomaly = $statuses->contains(fn ($s) => in_array($s, ['luar_radius', 'perlu_koreksi'], true));

                    if ($hasAnomaly) {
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
                    } elseif ($hasLate) {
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
            }

            $dudiServices[] = [
                'name' => $place->name,
                'incidents' => (object) $incidents,
            ];
        }

        return [
            'cumulative' => [
                'hadir' => $hadirCount,
                'terlambat' => $terlambatCount,
                'luar_radius' => $luarRadiusCount,
                'perlu_koreksi' => $perluKoreksiCount,
                'izin' => $izinCount,
                'sakit' => $sakitCount,
                'present' => $presentCumulative,
                'total_presensi' => $totalCheckIns,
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
            'dudi_compliance' => [
                'title' => 'Kepatuhan Presensi DUDI (30 Hari Terakhir)',
                'days' => $uptimeDays,
                'endDate' => $todayStr,
                'services' => $dudiServices,
            ],
        ];
    }
}

