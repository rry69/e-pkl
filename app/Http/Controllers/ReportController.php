<?php

namespace App\Http\Controllers;

use App\Enums\AttendanceStatus;
use App\Enums\JournalStatus;
use App\Enums\Permission as PermissionEnum;
use App\Enums\PlacementStatus;
use App\Models\AcademicYear;
use App\Models\Attendance;
use App\Models\Classroom;
use App\Models\Journal;
use App\Models\Major;
use App\Models\Place;
use App\Models\Placement;
use App\Models\SavedReportFilter;
use App\Models\Student;
use App\Models\User;
use App\Support\AssessmentCalculator;
use App\Support\RecapExportData;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

final class ReportController extends Controller
{
    public function index(Request $request): Response
    {
        $user = $request->user();
        $canViewReport = (bool) $user?->can(PermissionEnum::ReportsView->value);
        $canDownload = (bool) $user?->can(PermissionEnum::ExportsView->value);
        abort_unless($canViewReport || $canDownload, 403);

        $filters = $request->validate([
            'academic_year_id' => ['nullable', 'integer', 'exists:academic_years,id'],
            'classroom_id' => ['nullable', 'integer', 'exists:classrooms,id'],
            'major_id' => ['nullable', 'integer', 'exists:majors,id'],
            'place_id' => ['nullable', 'integer', 'exists:places,id'],
            'student_id' => ['nullable', 'integer', 'exists:students,id'],
            'teacher_id' => ['nullable', 'integer', 'exists:users,id'],
            'supervisor_id' => ['nullable', 'integer', 'exists:users,id'],
            'status' => ['nullable', Rule::enum(PlacementStatus::class)],
            // Filter detail ekspor diteruskan agar halaman yang sama dapat langsung mengunduh.
            'start_date' => ['nullable', 'date'],
            'end_date' => ['nullable', 'date', 'after_or_equal:start_date'],
            'attendance_status' => ['nullable', Rule::enum(AttendanceStatus::class)],
            'journal_status' => ['nullable', Rule::enum(JournalStatus::class)],
        ]);

        $visible = RecapExportData::placements($user, []);

        // Nilai akhir hanya untuk pemegang reports.view; pemegang exports.view saja cukup membuka halaman ekspor.
        $placementModels = $canViewReport ? RecapExportData::placements($user, $filters)
            ->with([
                'student:id,name,nisn,classroom_id,major_id,user_id',
                'student.user:id,profile_photo_path',
                'student.classroom:id,name',
                'student.major:id,name',
                'place:id,name',
                'teacher:id,name',
                'supervisor:id,name',
                'academicYear:id,name,archived_at',
                'assessments',
            ])
            ->withCount([
                'attendances as hadir_count' => fn (Builder $query) => $query->where('check_in_status', AttendanceStatus::Hadir->value),
                'attendances as terlambat_count' => fn (Builder $query) => $query->where('check_in_status', AttendanceStatus::Terlambat->value),
                'attendances as luar_radius_count' => fn (Builder $query) => $query->where('check_in_status', AttendanceStatus::LuarRadius->value),
                'attendances as perlu_koreksi_count' => fn (Builder $query) => $query->where('check_in_status', AttendanceStatus::PerluKoreksi->value),
                'journals as validated_journals_count' => fn (Builder $query) => $query->where('status', JournalStatus::Divalidasi->value),
            ])
            ->addSelect([
                'oldest_pending_journal_at' => Journal::query()
                    ->selectRaw('MIN(created_at)')
                    ->whereColumn('placement_id', 'placements.id')
                    ->where('status', JournalStatus::Menunggu->value)
                    ->limit(1),
                'latest_attendance_at' => Attendance::query()
                    ->selectRaw('MAX(updated_at)')
                    ->whereColumn('placement_id', 'placements.id')
                    ->limit(1),
                'latest_journal_at' => Journal::query()
                    ->selectRaw('MAX(updated_at)')
                    ->whereColumn('placement_id', 'placements.id')
                    ->limit(1),
            ])
            ->orderByDesc('start_date')
            ->orderByDesc('id')
            ->get() : collect();

        $rows = $placementModels->map(function (Placement $placement) {
            $final = AssessmentCalculator::forAssessments($placement->assessments);
            $hadir = (int) $placement->getAttribute('hadir_count');
            $totalAttendance = $hadir
                + (int) $placement->getAttribute('terlambat_count')
                + (int) $placement->getAttribute('luar_radius_count')
                + (int) $placement->getAttribute('perlu_koreksi_count');

            $reasons = [];

            if (in_array($placement->status, [PlacementStatus::Ditolak, PlacementStatus::Ditarik], true)) {
                $reasons[] = 'Status penempatan: '.$placement->status->label();
            }

            $attendanceMinPercent = (int) config('pkl.attention.attendance_min_percent', 80);
            if ($totalAttendance > 0 && ($hadir / $totalAttendance) * 100 < $attendanceMinPercent) {
                $reasons[] = sprintf('Kehadiran %d%% (batas %d%%)', (int) round(($hadir / $totalAttendance) * 100), $attendanceMinPercent);
            }

            $journalWaitingDays = (int) config('pkl.attention.journal_waiting_days', 7);
            $oldestPending = $placement->getAttribute('oldest_pending_journal_at');
            if ($oldestPending !== null) {
                $waitingDays = (int) Carbon::parse($oldestPending)->startOfDay()->diffInDays(now()->startOfDay());
                if ($waitingDays >= $journalWaitingDays) {
                    $reasons[] = sprintf('Ada jurnal menunggu %d hari', $waitingDays);
                }
            }

            if ($final === null && in_array($placement->status, [PlacementStatus::Aktif, PlacementStatus::Selesai], true)) {
                $reasons[] = 'Nilai akhir belum ada';
            }

            return [
                'placement_id' => $placement->id,
                'student' => [
                    'name' => $placement->student->name,
                    'nisn' => $placement->student->nisn,
                    'classroom' => $placement->student->classroom->name,
                    'major' => $placement->student->major->name,
                    'avatar' => $placement->student->user?->profile_photo_path
                        ? Storage::disk('public')->url($placement->student->user->profile_photo_path)
                        : null,
                ],
                'place' => $placement->place->name,
                'teacher' => $placement->teacher?->name,
                'supervisor' => $placement->supervisor?->name,
                'academic_year' => $placement->academicYear?->name,
                'archived' => $placement->academicYear?->isArchived() ?? false,
                'status' => $placement->status->value,
                'status_label' => $placement->status->label(),
                'attendance' => [
                    'hadir' => $hadir,
                    'terlambat' => (int) $placement->getAttribute('terlambat_count'),
                    'luar_radius' => (int) $placement->getAttribute('luar_radius_count'),
                    'perlu_koreksi' => (int) $placement->getAttribute('perlu_koreksi_count'),
                ],
                'validated_journals' => (int) $placement->getAttribute('validated_journals_count'),
                'final' => $final,
                'attention_reasons' => $reasons,
            ];
        });

        $lastUpdatedAt = null;
        if ($canViewReport) {
            $latest = $placementModels
                ->flatMap(fn (Placement $placement) => [
                    $placement->updated_at,
                    $placement->getAttribute('latest_attendance_at'),
                    $placement->getAttribute('latest_journal_at'),
                    $placement->assessments->max('updated_at'),
                ])
                ->filter()
                ->map(fn (mixed $value) => $value instanceof Carbon ? $value : Carbon::parse($value))
                ->max();
            $lastUpdatedAt = $latest?->timezone('Asia/Jakarta')->toIso8601String();
        }

        return Inertia::render('reports/index', [
            'rows' => $rows,
            'last_updated_at' => $lastUpdatedAt,
            'saved_filters' => $user !== null
                ? SavedReportFilter::query()->where('user_id', $user->id)->orderByDesc('id')->get(['id', 'name', 'filters'])
                : collect(),
            'filters' => $filters,
            'permissions' => [
                'viewReport' => $canViewReport,
                'download' => $canDownload,
            ],
            'options' => [
                'academicYears' => AcademicYear::orderByDesc('start_date')->get(['id', 'name', 'archived_at']),
                'classrooms' => Classroom::orderBy('name')->get(['id', 'name']),
                'majors' => Major::orderBy('name')->get(['id', 'name']),
                'places' => Place::whereIn('id', (clone $visible)->select('place_id'))->orderBy('name')->get(['id', 'name']),
                'students' => Student::whereIn('id', (clone $visible)->select('student_id'))->orderBy('name')->get(['id', 'name']),
                'teachers' => User::whereIn('id', (clone $visible)->whereNotNull('teacher_id')->select('teacher_id'))->orderBy('name')->get(['id', 'name']),
                'supervisors' => User::whereIn('id', (clone $visible)->whereNotNull('supervisor_id')->select('supervisor_id'))->orderBy('name')->get(['id', 'name']),
                'statuses' => collect(PlacementStatus::cases())->map(fn (PlacementStatus $status) => [
                    'value' => $status->value,
                    'label' => $status->label(),
                ])->values(),
                'attendanceStatuses' => collect(AttendanceStatus::cases())->map(fn (AttendanceStatus $status) => ['value' => $status->value, 'label' => $status->label()])->values(),
                'journalStatuses' => collect(JournalStatus::cases())->map(fn (JournalStatus $status) => ['value' => $status->value, 'label' => $status->label()])->values(),
            ],
            'summary' => [
                'placements' => $rows->count(),
                'hadir' => $rows->sum('attendance.hadir'),
                'terlambat' => $rows->sum('attendance.terlambat'),
                'luar_radius' => $rows->sum('attendance.luar_radius'),
                'perlu_koreksi' => $rows->sum('attendance.perlu_koreksi'),
                'validated_journals' => $rows->sum('validated_journals'),
                'finalized' => $rows->whereNotNull('final')->count(),
                'needs_attention' => $rows->filter(fn (array $row) => $row['attention_reasons'] !== [])->count(),
            ],
        ]);
    }
}
