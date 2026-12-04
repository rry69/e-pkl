<?php

namespace App\Http\Requests\Journals;

use Illuminate\Foundation\Http\FormRequest;

class RejectJournalRequest extends FormRequest
{
    public function authorize(): bool
    {
        return (bool) $this->user()?->can('journals.review');
    }

    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        return [
            'review_note' => ['required', 'string', 'max:1000'],
        ];
    }

    public function messages(): array
    {
        return [
            'review_note.required' => 'Catatan penolakan jurnal wajib diisi.',
            'review_note.max' => 'Catatan penolakan maksimal 1000 karakter.',
        ];
    }
}
