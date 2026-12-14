<?php

namespace App\Http\Requests\Placements;

use App\Enums\AssessmentStatus;
use App\Models\User;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Validator;

class UpdatePlacementRequest extends FormRequest
{
    public function authorize(): bool
    {
        return (bool) $this->user()?->can('placements.manage');
    }

    public function rules(): array
    {
        return [
            'start_date' => ['required', 'date'],
            'end_date' => ['required', 'date', 'after_or_equal:start_date'],
            'teacher_id' => ['required', 'integer', 'exists:users,id'],
            'supervisor_id' => ['required', 'integer', 'exists:users,id'],
        ];
    }

    public function after(): array
    {
        return [function (Validator $validator): void {
            $placement = $this->route('placement');
            $teacher = User::find($this->input('teacher_id'));
            if ($teacher && ! $teacher->hasRole('guru')) {
                $validator->errors()->add('teacher_id', 'Guru pembimbing tidak valid.');
            }
            if ($teacher && ! $teacher->is_active) {
                $validator->errors()->add('teacher_id', 'Guru pembimbing tidak aktif.');
            }
            $supervisor = User::find($this->input('supervisor_id'));
            if ($supervisor && ! $supervisor->is_active) {
                $validator->errors()->add('supervisor_id', 'Pembimbing lapangan tidak aktif.');
            }
            if ($supervisor && (! $supervisor->hasRole('pembimbing_lapangan') || $supervisor->place_id !== $placement->place_id)) {
                $validator->errors()->add('supervisor_id', 'Pembimbing lapangan harus berasal dari tempat penempatan.');
            }
            $teacherChanged = (int) $this->input('teacher_id') !== (int) $placement->teacher_id;
            $supervisorChanged = (int) $this->input('supervisor_id') !== (int) $placement->supervisor_id;
            if (($teacherChanged || $supervisorChanged)
                && $placement->assessments()->where('status', AssessmentStatus::Final)->exists()) {
                if ($teacherChanged) {
                    $validator->errors()->add('teacher_id', 'Penugasan guru tidak dapat diganti setelah ada komponen final.');
                }
                if ($supervisorChanged) {
                    $validator->errors()->add('supervisor_id', 'Penugasan pembimbing tidak dapat diganti setelah ada komponen final.');
                }
            }
            if ($this->date('start_date') && $this->date('end_date') && $placement->academicYear) {
                if ($this->date('start_date')->lt($placement->academicYear->start_date) || $this->date('end_date')->gt($placement->academicYear->end_date)) {
                    $validator->errors()->add('start_date', 'Periode harus berada dalam tahun ajaran penempatan.');
                }
            }
        }];
    }
}
