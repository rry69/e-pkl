<?php

namespace App\Http\Requests\Assessments;

use App\Support\AssessmentRubric;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Validator;

class UpdateAssessmentRequest extends FormRequest
{
    public function authorize(): bool
    {
        $user = $this->user();

        return $user !== null && (
            $user->can('assessments.manage')
            || $user->can('assessments.field')
            || $user->can('assessments.school')
        );
    }

    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        return [
            'score' => ['required', 'numeric', 'decimal:0,2', 'min:0', 'max:100'],
            'status' => ['required', 'in:draft,final'],
            'expected_score' => ['nullable', 'numeric', 'decimal:0,2', 'min:0', 'max:100'],
            'aspects' => ['nullable', 'array'],
            'aspects.kedisiplinan' => ['nullable', 'numeric', 'decimal:0,2', 'min:0', 'max:100'],
            'aspects.keterampilan' => ['nullable', 'numeric', 'decimal:0,2', 'min:0', 'max:100'],
            'aspects.tanggung_jawab' => ['nullable', 'numeric', 'decimal:0,2', 'min:0', 'max:100'],
            'aspects.sikap' => ['nullable', 'numeric', 'decimal:0,2', 'min:0', 'max:100'],
            'note' => ['nullable', 'string', 'max:1000'],
        ];
    }

    public function withValidator(Validator $validator): void
    {
        $validator->after(function (Validator $validator): void {
            $unknown = array_diff(array_keys($this->all()), ['score', 'status', 'expected_score', 'aspects', 'note', '_method']);
            foreach ($unknown as $field) {
                $validator->errors()->add($field, 'Field ini tidak dikenali.');
            }

            $aspects = $this->input('aspects');
            if (is_array($aspects) && $aspects !== []) {
                foreach (array_diff(array_keys($aspects), AssessmentRubric::keys()) as $key) {
                    $validator->errors()->add("aspects.{$key}", 'Aspek rubrik ini tidak dikenali.');
                }
                foreach (AssessmentRubric::keys() as $key) {
                    if (! array_key_exists($key, $aspects) || $aspects[$key] === null || $aspects[$key] === '') {
                        $validator->errors()->add("aspects.{$key}", 'Aspek '.AssessmentRubric::ASPECTS[$key]['label'].' wajib diisi bila rubrik dipakai.');
                    }
                }
            }
        });
    }

    /**
     * @return array<string, mixed>
     */
    public function messages(): array
    {
        return [
            'score.required' => 'Nilai wajib diisi.',
            'score.numeric' => 'Nilai harus berupa angka.',
            'score.decimal' => 'Nilai maksimal 2 angka desimal.',
            'score.min' => 'Nilai tidak boleh kurang dari 0.',
            'score.max' => 'Nilai tidak boleh lebih dari 100.',
            'status.required' => 'Status penilaian wajib dipilih.',
            'status.in' => 'Status penilaian tidak valid.',
            'expected_score.numeric' => 'Nilai harus berupa angka.',
            'expected_score.decimal' => 'Nilai maksimal 2 angka desimal.',
            'expected_score.min' => 'Nilai tidak boleh kurang dari 0.',
            'expected_score.max' => 'Nilai tidak boleh lebih dari 100.',
            'aspects.*.numeric' => 'Nilai aspek harus berupa angka.',
            'aspects.*.decimal' => 'Nilai aspek maksimal 2 angka desimal.',
            'aspects.*.min' => 'Nilai aspek tidak boleh kurang dari 0.',
            'aspects.*.max' => 'Nilai aspek tidak boleh lebih dari 100.',
            'note.string' => 'Catatan penilai harus berupa teks.',
            'note.max' => 'Catatan penilai maksimal 1000 karakter.',
        ];
    }
}
