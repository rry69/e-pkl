<?php

namespace App\Http\Controllers;

use App\Enums\ApprovalStatus;
use App\Enums\DailyStatus;
use App\Models\Attendance;
use App\Models\Classroom;
use App\Models\Leave;
use App\Models\Place;
use App\Models\Placement;
use App\Support\AttendanceDay;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Pagination\LengthAwarePaginator;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Storage;
use Inertia\Inertia;
use Inertia\Response;

final class MonitoringController extends Controller
{
    public function index(Request $request): Response
    {
        $user = $request->user();
        abort_unless($user && $user->can('monitoring.view'), 403);

        $today = Carbon::today('Asia/Jakarta');
        $rawDate = $request->input('date');
        $date = $rawDate ? Carbon::parse($rawDate, 'Asia/Jakarta')->startOfDay() : $today->copy();
        if ($date->gt($today)) {
            $date = $today->copy();
        }
        $selectedDate = $date->toDateString();

        $query = Placement::visibleTo($user)
            ->whereIn('status', ['aktif', 'selesai'])
            ->whereDate('start_date', '<=', $selectedDate)
            ->whereDate('end_date', '>=', $selectedDate)
            ->with([
                'student.classroom',
                'student.major',
                'student.user',
                'place',
                'teacher',
                'supervisor',
                'attendances' => fn ($q) => $q->whereDate('date', $selectedDate),
                'leaves' => fn ($q) => $q->where('status', ApprovalStatus::Disetujui)
                    ->whereDate('start_date', '<=', $selectedDate)
                    ->whereDate('end_date', '>=', $selectedDate),
            ])
            ->withCount([
                'journals' => fn ($q) => $q->whereDate('date', $selectedDate),
            ]);

        if ($request->filled('classroom_id')) {
            $query->whereHas('student', fn ($q) => $q->where('classroom_id', $request->input('classroom_id')));
        }
        if ($request->filled('place_id')) {
            $query->where('place_id', $request->input('place_id'));
        }

        $placements = $query->get();

        $allRows = $placements->map(function (Placement $placement) use ($date) {
            /** @var Attendance|null $attendance */
            $attendance = $placement->attendances->first();
            /** @var Leave|null $leave */
            $leave = $placement->leaves->first();

            $dailyStatus = AttendanceDay::resolve($placement, $date, $attendance, $leave);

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
                'place' => [
                    'id' => $placement->place->id,
                    'name' => $placement->place->name,
                ],
                'teacher_name' => $placement->teacher?->name,
                'supervisor_name' => $placement->supervisor?->name,
                'status' => $dailyStatus->value,
                'status_label' => $dailyStatus->label(),
                'badge_variant' => $dailyStatus->badgeVariant(),
                'counts_as_present' => $dailyStatus->countsAsPresent(),
                'counts_as_alpha' => $dailyStatus->countsAsAlpha(),
                'check_in_at' => $attendance?->check_in_at?->format('H:i'),
                'check_out_at' => $attendance?->check_out_at?->format('H:i'),
                'journal_count' => $placement->journals_count,
            ];
        });

        // Summary calculated from all visible placements for that date
        $summary = [
            'total' => $allRows->count(),
            'hadir' => $allRows->where('status', DailyStatus::Hadir->value)->count(),
            'terlambat' => $allRows->where('status', DailyStatus::Terlambat->value)->count(),
            'izin' => $allRows->where('status', DailyStatus::Izin->value)->count(),
            'sakit' => $allRows->where('status', DailyStatus::Sakit->value)->count(),
            'alpha' => $allRows->filter(fn ($r) => $r['counts_as_alpha'])->count(),
            'present' => $allRows->filter(fn ($r) => $r['counts_as_present'])->count(),
            'belum_checkin' => $allRows->where('status', DailyStatus::BelumCheckIn->value)->count(),
            'libur' => $allRows->where('status', DailyStatus::Libur->value)->count(),
        ];

        // Filter by status if provided
        $filteredRows = $allRows;
        if ($request->filled('status')) {
            $statusFilter = $request->input('status');
            $filteredRows = $filteredRows->filter(fn ($r) => $r['status'] === $statusFilter)->values();
        }

        // Manual pagination of 50
        $page = LengthAwarePaginator::resolveCurrentPage('page');
        $perPage = 50;
        $paginated = new LengthAwarePaginator(
            $filteredRows->forPage($page, $perPage)->values(),
            $filteredRows->count(),
            $perPage,
            $page,
            ['path' => $request->url(), 'query' => $request->query()]
        );

        return Inertia::render('monitoring/index', [
            'date' => $selectedDate,
            'generated_at' => Carbon::now('Asia/Jakarta')->format('H:i'),
            'rows' => $paginated,
            'summary' => $summary,
            'options' => [
                'classrooms' => Classroom::orderBy('name')->get(['id', 'name']),
                'places' => Place::orderBy('name')->get(['id', 'name']),
                'statuses' => collect(DailyStatus::cases())->map(fn (DailyStatus $s) => [
                    'value' => $s->value,
                    'label' => $s->label(),
                ])->values(),
            ],
            'filters' => [
                'date' => $selectedDate,
                'classroom_id' => $request->input('classroom_id'),
                'place_id' => $request->input('place_id'),
                'status' => $request->input('status'),
            ],
            'canDecide' => (bool) $user->can('attendance.decide'),
        ]);
    }

    public function show(Request $request, Placement $placement): RedirectResponse
    {
        $user = $request->user();
        abort_unless($user && $user->can('monitoring.view'), 403);

        $isVisible = Placement::visibleTo($user)->where('id', $placement->id)->exists();
        abort_unless($isVisible, 403);

        $query = array_filter([
            'rekap' => $placement->id,
            'date' => $request->input('date'),
        ]);

        return redirect()->route('monitoring.index', $query);
    }

    public function detail(Request $request, Placement $placement): JsonResponse
    {
        return response()->json($this->detailPayload($request, $placement));
    }

    /** @return array<string, mixed> */
    private function detailPayload(Request $request, Placement $placement): array
    {
        $user = $request->user();
        abort_unless($user && $user->can('monitoring.view'), 403);

        // Visibility check
        $isVisible = Placement::visibleTo($user)->where('id', $placement->id)->exists();
        abort_unless($isVisible, 403);

        $today = Carbon::today('Asia/Jakarta');
        $rawDate = $request->input('date');
        $date = $rawDate ? Carbon::parse($rawDate, 'Asia/Jakarta')->startOfDay() : $today->copy();
        if ($date->gt($today)) {
            $date = $today->copy();
        }

        // 30 days window up to min(date, end_date), starting no earlier than start_date
        $endDate = $date->copy()->startOfDay();
        $placementEnd = Carbon::parse($placement->end_date->toDateString(), 'Asia/Jakarta')->startOfDay();
        $placementStart = Carbon::parse($placement->start_date->toDateString(), 'Asia/Jakarta')->startOfDay();

        if ($endDate->gt($placementEnd)) {
            $endDate = $placementEnd->copy();
        }
        $startDate = $endDate->copy()->subDays(29);
        if ($startDate->lt($placementStart)) {
            $startDate = $placementStart->copy();
        }

        $attendances = $placement->attendances()
            ->whereDate('date', '>=', $startDate->toDateString())
            ->whereDate('date', '<=', $endDate->toDateString())
            ->get()
            ->keyBy(fn (Attendance $a) => Carbon::parse($a->date)->format('Y-m-d'));

        $leaves = $placement->leaves()
            ->where('status', ApprovalStatus::Disetujui)
            ->where(function ($q) use ($startDate, $endDate) {
                $q->whereBetween('start_date', [$startDate->toDateString(), $endDate->toDateString()])
                    ->orWhereBetween('end_date', [$startDate->toDateString(), $endDate->toDateString()])
                    ->orWhere(function ($sub) use ($startDate, $endDate) {
                        $sub->where('start_date', '<=', $startDate->toDateString())
                            ->where('end_date', '>=', $endDate->toDateString());
                    });
            })
            ->get();

        $days = [];
        $cursor = $endDate->copy();
        while ($cursor->gte($startDate)) {
            $dayStr = $cursor->toDateString();
            $att = $attendances->get($dayStr);
            $lv = $leaves->first(fn (Leave $l) => $dayStr >= $l->start_date->toDateString() && $dayStr <= $l->end_date->toDateString());
            $dailyStatus = AttendanceDay::resolve($placement, $cursor, $att, $lv);

            $days[] = [
                'date' => $dayStr,
                'status' => $dailyStatus->value,
                'status_label' => $dailyStatus->label(),
                'badge_variant' => $dailyStatus->badgeVariant(),
                'check_in_at' => $att?->check_in_at?->format('H:i'),
                'check_out_at' => $att?->check_out_at?->format('H:i'),
                'note' => $att?->note,
            ];
            $cursor->subDay();
        }

        $summary = [
            'hadir' => collect($days)->where('status', DailyStatus::Hadir->value)->count(),
            'terlambat' => collect($days)->where('status', DailyStatus::Terlambat->value)->count(),
            'izin' => collect($days)->where('status', DailyStatus::Izin->value)->count(),
            'sakit' => collect($days)->where('status', DailyStatus::Sakit->value)->count(),
            'alpha' => collect($days)->filter(fn ($d) => in_array($d['status'], [DailyStatus::Alpha->value, DailyStatus::LuarRadius->value, DailyStatus::PerluKoreksi->value], true))->count(),
        ];

        return [
            'date' => $date->toDateString(),
            'placement' => $placement->load(['student.classroom', 'student.major', 'place', 'teacher', 'supervisor']),
            'days' => $days,
            'summary' => $summary,
            'canDecide' => (bool) $user->can('attendance.decide'),
        ];
    }
}
