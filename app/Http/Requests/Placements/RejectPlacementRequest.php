<?php

namespace App\Http\Requests\Placements;

use Illuminate\Foundation\Http\FormRequest;

class RejectPlacementRequest extends FormRequest
{
    public function authorize(): bool
    {
        return (bool) $this->user()?->can('placements.approve');
    }

    public function rules(): array
    {
        return ['decision_note' => ['required', 'string', 'max:1000']];
    }
}
