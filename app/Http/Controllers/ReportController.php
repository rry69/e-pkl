<?php

namespace App\Http\Controllers;

use App\Enums\AttendanceStatus;
use App\Enums\JournalStatus;
use App\Enums\Permission as PermissionEnum;
use App\Enums\PlacementStatus;
use App\Models\AcademicYear;
use App\Models\Classroom;
use App\Models\Major;
use App\Models\Place;
use App\Models\Placement;
use App\Models\User;
use App\Support\AssessmentCalculator;
use App\Support\RecapExportData;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

final class ReportController extends Controller
{
    public function index(Request $request): Response
    {
        $user = $request->user();
        abort_unless($user?->can(PermissionEnum::ReportsView->value), 403);

        $filters = $request->validate([
            'academic_year_id' => ['nullable', 'integer', 'exists:academic_years,id'],
            'classroom_id' => ['nullable', 'integer', 'exists:classrooms,id'],
            'major_id' => ['nullable', 'integer', 'exists:majors,id'],
            'place_id' => ['nullable', 'integer', 'exists:places,id'],
            'teacher_id' => ['nullable', 'integer', 'exists:users,id'],
            'supervisor_id' => ['nullable', 'integer', 'exists:users,id'],
            'status' => ['nullable', Rule::enum(PlacementStatus::class)],
        ]);

        $visible = RecapExportData::placements($user, []);

        $rows = RecapExportData::placements($user, $filters)
            ->with([
                'student:id,name,nisn,classroom_id,major_id',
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
            ->orderByDesc('start_date')
            ->orderByDesc('id')
            ->get()
            ->map(fn (Placement $placement) => [
                'placement_id' => $placement->id,
                'student' => [
                    'name' => $placement->student->name,
                    'nisn' => $placement->student->nisn,
                    'classroom' => $placement->student->classroom->name,
                    'major' => $placement->student->major->name,
                ],
                'place' => $placement->place->name,
                'teacher' => $placement->teacher?->name,
                'supervisor' => $placement->supervisor?->name,
                'academic_year' => $placement->academicYear?->name,
                'archived' => $placement->academicYear?->isArchived() ?? false,
                'status' => $placement->status->value,
                'status_label' => $placement->status->label(),
                'attendance' => [
                    'hadir' => (int) $placement->getAttribute('hadir_count'),
                    'terlambat' => (int) $placement->getAttribute('terlambat_count'),
                    'luar_radius' => (int) $placement->getAttribute('luar_radius_count'),
                    'perlu_koreksi' => (int) $placement->getAttribute('perlu_koreksi_count'),
                ],
                'validated_journals' => (int) $placement->getAttribute('validated_journals_count'),
                'final' => AssessmentCalculator::forAssessments($placement->assessments),
            ]);

        return Inertia::render('reports/index', [
            'rows' => $rows,
            'filters' => $filters,
            'options' => [
                'academicYears' => AcademicYear::orderByDesc('start_date')->get(['id', 'name', 'archived_at']),
                'classrooms' => Classroom::orderBy('name')->get(['id', 'name']),
                'majors' => Major::orderBy('name')->get(['id', 'name']),
                'places' => Place::whereIn('id', (clone $visible)->select('place_id'))->orderBy('name')->get(['id', 'name']),
                'teachers' => User::whereIn('id', (clone $visible)->whereNotNull('teacher_id')->select('teacher_id'))->orderBy('name')->get(['id', 'name']),
                'supervisors' => User::whereIn('id', (clone $visible)->whereNotNull('supervisor_id')->select('supervisor_id'))->orderBy('name')->get(['id', 'name']),
                'statuses' => collect(PlacementStatus::cases())->map(fn (PlacementStatus $status) => [
                    'value' => $status->value,
                    'label' => $status->label(),
                ])->values(),
            ],
            'summary' => [
                'placements' => $rows->count(),
                'hadir' => $rows->sum('attendance.hadir'),
                'terlambat' => $rows->sum('attendance.terlambat'),
                'luar_radius' => $rows->sum('attendance.luar_radius'),
                'perlu_koreksi' => $rows->sum('attendance.perlu_koreksi'),
                'validated_journals' => $rows->sum('validated_journals'),
                'finalized' => $rows->whereNotNull('final')->count(),
            ],
        ]);
    }
}
