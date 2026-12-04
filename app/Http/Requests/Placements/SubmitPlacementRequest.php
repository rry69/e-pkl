<?php

namespace App\Http\Requests\Placements;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Validator;

class SubmitPlacementRequest extends FormRequest
{
    public function authorize(): bool
    {
        return (bool) $this->user()?->can('placements.apply');
    }

    public function rules(): array
    {
        return [
            'place_id' => ['required', 'integer', 'exists:places,id'],
            'start_date' => ['required', 'date'],
            'end_date' => ['required', 'date'],
            'note' => ['nullable', 'string', 'max:1000'],
        ];
    }

    public function after(): array
    {
        return [function (Validator $validator): void {
            if ($this->date('end_date') && $this->date('start_date') && $this->date('end_date')->lt($this->date('start_date'))) {
                $validator->errors()->add('end_date', 'Tanggal selesai harus setelah tanggal mulai.');
            }
        }];
    }
}
