<?php

namespace App\Http\Requests\Exports;

use App\Enums\AttendanceStatus;
use App\Enums\JournalStatus;
use App\Enums\PlacementStatus;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class ExportRecapRequest extends FormRequest
{
    public function authorize(): bool
    {
        return (bool) $this->user()?->can('exports.view');
    }

    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        return [
            'academic_year_id' => ['nullable', 'integer', 'exists:academic_years,id'],
            'start_date' => ['nullable', 'date'],
            'end_date' => ['nullable', 'date', 'after_or_equal:start_date'],
            'classroom_id' => ['nullable', 'integer', 'exists:classrooms,id'],
            'major_id' => ['nullable', 'integer', 'exists:majors,id'],
            'place_id' => ['nullable', 'integer', 'exists:places,id'],
            'student_id' => ['nullable', 'integer', 'exists:students,id'],
            'teacher_id' => ['nullable', 'integer', 'exists:users,id'],
            'supervisor_id' => ['nullable', 'integer', 'exists:users,id'],
            'status' => ['nullable', Rule::enum(PlacementStatus::class)],
            'attendance_status' => ['nullable', Rule::enum(AttendanceStatus::class)],
            'journal_status' => ['nullable', Rule::enum(JournalStatus::class)],
            'types' => ['nullable', 'array', 'min:1'],
            'types.*' => ['string', Rule::in(['attendance', 'journal'])],
        ];
    }

    public function messages(): array
    {
        return [
            'end_date.after_or_equal' => 'Tanggal akhir harus setelah atau sama dengan tanggal mulai.',
            'types.required' => 'Pilih minimal satu jenis rekap.',
        ];
    }
}
