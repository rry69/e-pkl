<?php

namespace App\Http\Requests\Placements;

use App\Models\Placement;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Validator;

class ApprovePlacementRequest extends FormRequest
{
    public function authorize(): bool
    {
        return (bool) $this->user()?->can('placements.approve');
    }

    public function rules(): array
    {
        return [
            'teacher_id' => ['required', 'integer', 'exists:users,id'],
            'supervisor_id' => ['required', 'integer', 'exists:users,id'],
            'decision_note' => ['nullable', 'string', 'max:1000'],
        ];
    }

    public function after(): array
    {
        return [function (Validator $validator): void {
            $teacher = \App\Models\User::find($this->input('teacher_id'));
            if ($teacher && ! $teacher->hasRole('guru')) {
                $validator->errors()->add('teacher_id', 'Guru pembimbing tidak valid.');
            }

            $supervisor = \App\Models\User::find($this->input('supervisor_id'));
            if (! $supervisor) {
                return;
            }
            $placement = $this->route('placement');
            if (! $supervisor->hasRole('pembimbing_lapangan') || $supervisor->place_id !== $placement->place_id) {
                $validator->errors()->add('supervisor_id', 'Pembimbing lapangan harus berasal dari tempat penempatan.');
            }
        }];
    }
}
