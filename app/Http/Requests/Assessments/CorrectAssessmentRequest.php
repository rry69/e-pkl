<?php

namespace App\Http\Requests\Assessments;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Validator;

class CorrectAssessmentRequest extends FormRequest
{
    public function authorize(): bool
    {
        $user = $this->user();

        return $user !== null && $user->can('assessments.manage');
    }

    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        return [
            'score' => ['required', 'numeric', 'decimal:0,2', 'min:0', 'max:100'],
            'reason' => ['required', 'string', 'max:500'],
            'expected_score' => ['nullable', 'numeric', 'decimal:0,2', 'min:0', 'max:100'],
        ];
    }

    public function withValidator(Validator $validator): void
    {
        $validator->after(function (Validator $validator): void {
            $unknown = array_diff(array_keys($this->all()), ['score', 'reason', 'expected_score', '_method']);
            foreach ($unknown as $field) {
                $validator->errors()->add($field, 'Field ini tidak dikenali.');
            }
        });
    }

    /**
     * @return array<string, mixed>
     */
    public function messages(): array
    {
        return [
            'score.required' => 'Nilai koreksi wajib diisi.',
            'score.numeric' => 'Nilai harus berupa angka.',
            'score.decimal' => 'Nilai maksimal 2 angka desimal.',
            'score.min' => 'Nilai tidak boleh kurang dari 0.',
            'score.max' => 'Nilai tidak boleh lebih dari 100.',
            'reason.required' => 'Alasan koreksi wajib diisi.',
            'reason.string' => 'Alasan koreksi harus berupa teks.',
            'reason.max' => 'Alasan koreksi maksimal 500 karakter.',
            'expected_score.numeric' => 'Nilai harus berupa angka.',
            'expected_score.decimal' => 'Nilai maksimal 2 angka desimal.',
            'expected_score.min' => 'Nilai tidak boleh kurang dari 0.',
            'expected_score.max' => 'Nilai tidak boleh lebih dari 100.',
        ];
    }
}