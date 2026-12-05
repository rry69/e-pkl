<?php

namespace App\Http\Requests\Placements;

use Illuminate\Foundation\Http\FormRequest;

class UpdateJournalTargetRequest extends FormRequest
{
    public function authorize(): bool
    {
        return (bool) $this->user()?->can('journal_targets.manage');
    }

    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        return [
            'target' => ['required', 'integer', 'min:0', 'max:1000'],
        ];
    }

    public function messages(): array
    {
        return [
            'target.required' => 'Target jurnal wajib diisi.',
            'target.min' => 'Target jurnal tidak boleh negatif.',
            'target.max' => 'Target jurnal maksimal 1000.',
        ];
    }
}
