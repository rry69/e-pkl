<?php

namespace App\Http\Controllers;

use App\Enums\AttendanceStatus;
use App\Enums\JournalStatus;
use App\Enums\PlacementStatus;
use App\Models\SavedReportFilter;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;

final class SavedReportFilterController extends Controller
{
    private const MAX_PER_USER = 10;

    public function store(Request $request): RedirectResponse
    {
        $user = $request->user();
        abort_unless($user !== null, 403);

        $validated = $request->validate([
            'name' => [
                'required', 'string', 'max:100',
                Rule::unique('saved_report_filters', 'name')->where('user_id', $user->id),
            ],
            'filters' => ['required', 'array'],
            'filters.academic_year_id' => ['nullable', 'integer', 'exists:academic_years,id'],
            'filters.classroom_id' => ['nullable', 'integer', 'exists:classrooms,id'],
            'filters.major_id' => ['nullable', 'integer', 'exists:majors,id'],
            'filters.place_id' => ['nullable', 'integer', 'exists:places,id'],
            'filters.student_id' => ['nullable', 'integer', 'exists:students,id'],
            'filters.teacher_id' => ['nullable', 'integer', 'exists:users,id'],
            'filters.supervisor_id' => ['nullable', 'integer', 'exists:users,id'],
            'filters.status' => ['nullable', Rule::enum(PlacementStatus::class)],
            'filters.start_date' => ['nullable', 'date'],
            'filters.end_date' => ['nullable', 'date', 'after_or_equal:filters.start_date'],
            'filters.attendance_status' => ['nullable', Rule::enum(AttendanceStatus::class)],
            'filters.journal_status' => ['nullable', Rule::enum(JournalStatus::class)],
            'filters.types' => ['nullable', 'array', 'min:1'],
            'filters.types.*' => ['string', Rule::in(['attendance', 'journal'])],
        ]);

        if (SavedReportFilter::query()->where('user_id', $user->id)->count() >= self::MAX_PER_USER) {
            throw ValidationException::withMessages([
                'name' => 'Filter tersimpan Anda sudah mencapai batas '.self::MAX_PER_USER.'. Hapus satu filter dahulu.',
            ]);
        }

        // Hanya kunci yang lolos validasi di atas yang disimpan; user_id selalu dari sesi.
        $filters = collect($validated['filters'] ?? [])
            ->reject(fn (mixed $value) => $value === null || $value === '' || $value === [])
            ->all();

        SavedReportFilter::create([
            'user_id' => $user->id,
            'name' => $validated['name'],
            'filters' => $filters,
        ]);

        Inertia::flash('toast', ['type' => 'success', 'message' => 'Filter tersimpan.']);

        return back();
    }

    public function destroy(Request $request, SavedReportFilter $savedReportFilter): RedirectResponse
    {
        abort_unless($savedReportFilter->user_id === $request->user()?->id, 403);

        $savedReportFilter->delete();

        Inertia::flash('toast', ['type' => 'success', 'message' => 'Filter tersimpan dihapus.']);

        return back();
    }
}
