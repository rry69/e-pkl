<?php

namespace App\Http\Requests\Placements;

use Illuminate\Validation\Validator;

class StorePlacementRequest extends SubmitPlacementRequest
{
    public function authorize(): bool
    {
        return (bool) ($this->user()?->can('placements.approve'));
    }

    public function rules(): array
    {
        return [...parent::rules(), 'student_id' => ['required', 'integer', 'exists:students,id']];
    }
}
