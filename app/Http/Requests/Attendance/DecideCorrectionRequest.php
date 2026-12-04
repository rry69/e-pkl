<?php

namespace App\Http\Requests\Attendance;

use Illuminate\Foundation\Http\FormRequest;

class DecideCorrectionRequest extends FormRequest
{
    public function authorize(): bool
    {
        return (bool) $this->user()?->can('attendance.decide');
    }

    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        $isReject = $this->routeIs('attendance.corrections.reject') || $this->is('*/reject');

        return [
            'decision_note' => [$isReject ? 'required' : 'nullable', 'string', 'max:1000'],
        ];
    }

    public function messages(): array
    {
        return [
            'decision_note.required' => 'Catatan penolakan wajib diisi.',
            'decision_note.max' => 'Catatan keputusan maksimal 1000 karakter.',
        ];
    }
}
