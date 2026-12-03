<?php

namespace App\Http\Requests\AcademicYears;

use App\Models\AcademicYear;
use App\Models\Setting;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Validator;

class UpdateAcademicYearRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user()?->can('academic_years.manage') ?? false;
    }

    /**
     * @return array<string, ValidationRule|array<mixed>|string>
     */
    public function rules(): array
    {
        /** @var AcademicYear $academicYear */
        $academicYear = $this->route('academicYear');

        return [
            'name' => [
                'required',
                'string',
                'max:50',
                Rule::unique(AcademicYear::class, 'name')->ignore($academicYear->id),
            ],
            'start_date' => ['required', 'date'],
            'end_date' => ['required', 'date', 'after:start_date'],
            'is_active' => ['boolean'],
        ];
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'name.required' => 'Nama tahun ajaran wajib diisi.',
            'name.unique' => 'Nama tahun ajaran sudah ada.',
            'start_date.required' => 'Tanggal mulai wajib diisi.',
            'end_date.required' => 'Tanggal selesai wajib diisi.',
            'end_date.after' => 'Tanggal selesai harus setelah tanggal mulai.',
        ];
    }

    /**
     * @return array<int, callable(Validator): void>
     */
    public function after(): array
    {
        return [
            function (Validator $validator) {
                /** @var AcademicYear $academicYear */
                $academicYear = $this->route('academicYear');

                if ($this->boolean('is_active')) {
                    $autoDeactivate = Setting::get('auto_deactivate_previous_academic_year', true);
                    $hasOtherActive = AcademicYear::where('is_active', true)
                        ->where('id', '!=', $academicYear->id)
                        ->exists();

                    if (! $autoDeactivate && $hasOtherActive) {
                        $validator->errors()->add(
                            'is_active',
                            'Tahun ajaran lain masih aktif. Nonaktifkan tahun ajaran yang sedang aktif terlebih dahulu.'
                        );
                    }
                }
            },
        ];
    }
}
