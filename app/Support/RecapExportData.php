<?php

namespace App\Support;

use App\Enums\AttendanceStatus;
use App\Enums\JournalStatus;
use App\Models\Attendance;
use App\Models\Journal;
use App\Models\Placement;
use App\Models\User;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Collection;

/**
 * Builds authorized report queries and flat rows shared by export sheets and tests.
 * Every query starts from Placement::visibleTo() so optional filters cannot widen scope.
 */
final class RecapExportData
{
    /**
     * @param  array<string, mixed>  $filters
     * @return Builder<Placement>
     */
    public static function placements(User $user, array $filters): Builder
    {
        return Placement::query()
            ->visibleTo($user)
            ->when(! empty($filters['academic_year_id']), fn (Builder $query) => $query->where('academic_year_id', $filters['academic_year_id']))
            ->when(! empty($filters['place_id']), fn (Builder $query) => $query->where('place_id', $filters['place_id']))
            ->when(! empty($filters['student_id']), fn (Builder $query) => $query->where('student_id', $filters['student_id']))
            ->when(! empty($filters['classroom_id']), fn (Builder $query) => $query->whereHas('student', fn (Builder $student) => $student->where('classroom_id', $filters['classroom_id'])))
            ->when(! empty($filters['major_id']), fn (Builder $query) => $query->whereHas('student', fn (Builder $student) => $student->where('major_id', $filters['major_id'])))
            ->when(! empty($filters['teacher_id']), fn (Builder $query) => $query->where('teacher_id', $filters['teacher_id']))
            ->when(! empty($filters['supervisor_id']), fn (Builder $query) => $query->where('supervisor_id', $filters['supervisor_id']))
            ->when(! empty($filters['status']), fn (Builder $query) => $query->where('status', $filters['status']));
    }

    /**
     * @param  Collection<int, Placement>  $placements
     * @param  array<string, mixed>  $filters
     * @return array{rows: array<int, array<int, mixed>>, totals: array<string, int>}
     */
    public static function attendance(Collection $placements, array $filters): array
    {
        if ($placements->isEmpty()) {
            return ['rows' => [], 'totals' => ['total' => 0]];
        }

        $items = Attendance::query()
            ->whereIn('placement_id', $placements->pluck('id'))
            ->with([
                'placement.student.classroom',
                'placement.student.major',
                'placement.place',
                'placement.teacher',
                'placement.supervisor',
            ])
            ->when(! empty($filters['start_date']), fn (Builder $query) => $query->whereDate('date', '>=', $filters['start_date']))
            ->when(! empty($filters['end_date']), fn (Builder $query) => $query->whereDate('date', '<=', $filters['end_date']))
            ->when(! empty($filters['attendance_status']), fn (Builder $query) => $query->where('check_in_status', $filters['attendance_status']))
            ->orderBy('date')
            ->orderBy('id')
            ->get();

        $rows = $items->values()->map(fn (Attendance $attendance, int $index) => [
            $index + 1,
            $attendance->placement->student->nisn,
            $attendance->placement->student->name,
            $attendance->placement->student->classroom->name,
            $attendance->placement->student->major->name,
            $attendance->placement->place->name,
            $attendance->placement->teacher?->name,
            $attendance->placement->supervisor?->name,
            $attendance->date->toDateString(),
            $attendance->check_in_at?->format('H:i'),
            $attendance->check_out_at?->format('H:i'),
            $attendance->check_in_status->label(),
            $attendance->check_in_distance,
            $attendance->check_in_accuracy,
            $attendance->check_out_distance,
            $attendance->check_out_accuracy,
            $attendance->source,
            $attendance->note,
        ])->all();

        $totals = ['total' => count($rows)];
        foreach (AttendanceStatus::cases() as $status) {
            $totals[$status->value] = $items->filter(fn (Attendance $item) => $item->check_in_status === $status)->count();
        }

        return ['rows' => $rows, 'totals' => $totals];
    }

    /**
     * @param  Collection<int, Placement>  $placements
     * @param  array<string, mixed>  $filters
     * @return array{rows: array<int, array<int, mixed>>, totals: array<string, int>}
     */
    public static function journals(Collection $placements, array $filters): array
    {
        if ($placements->isEmpty()) {
            return ['rows' => [], 'totals' => ['total' => 0]];
        }

        $items = Journal::query()
            ->whereIn('placement_id', $placements->pluck('id'))
            ->with([
                'placement.student.classroom',
                'placement.student.major',
                'placement.place',
                'reviewer',
            ])
            ->when(! empty($filters['start_date']), fn (Builder $query) => $query->whereDate('date', '>=', $filters['start_date']))
            ->when(! empty($filters['end_date']), fn (Builder $query) => $query->whereDate('date', '<=', $filters['end_date']))
            ->when(! empty($filters['journal_status']), fn (Builder $query) => $query->where('status', $filters['journal_status']))
            ->orderBy('date')
            ->orderBy('id')
            ->get();

        $rows = $items->values()->map(fn (Journal $journal, int $index) => [
            $index + 1,
            $journal->placement->student->nisn,
            $journal->placement->student->name,
            $journal->placement->student->classroom->name,
            $journal->placement->student->major->name,
            $journal->placement->place->name,
            $journal->date->toDateString(),
            $journal->title,
            $journal->status->label(),
            $journal->review_note,
            $journal->reviewer?->name,
            $journal->reviewed_at?->format('Y-m-d H:i'),
        ])->all();

        $totals = ['total' => count($rows)];
        foreach (JournalStatus::cases() as $status) {
            $totals[$status->value] = $items->filter(fn (Journal $item) => $item->status === $status)->count();
        }

        return ['rows' => $rows, 'totals' => $totals];
    }
}
