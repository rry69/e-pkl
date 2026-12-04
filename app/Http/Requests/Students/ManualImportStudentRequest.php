<?php

namespace App\Http\Requests\Students;

use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class ManualImportStudentRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user()?->can('students.manage') ?? false;
    }

    /**
     * @return array<string, ValidationRule|array<mixed>|string>
     */
    public function rules(): array
    {
        return [
            'academic_year_id' => ['required', Rule::exists('academic_years', 'id')],
            'rows' => ['required', 'array', 'min:1'],
            'rows.*' => ['array'],
            'rows.*.nisn' => ['nullable', 'string', 'max:20'],
            'rows.*.nis' => ['nullable', 'string', 'max:20'],
            'rows.*.nama' => ['nullable', 'string', 'max:255'],
            'rows.*.jenis_kelamin' => ['nullable', 'string', 'max:2'],
            'rows.*.kelas' => ['nullable', 'string', 'max:255'],
            'rows.*.jurusan' => ['nullable', 'string', 'max:255'],
            'rows.*.no_hp' => ['nullable', 'string', 'max:25'],
        ];
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'academic_year_id.required' => 'Tahun ajaran sasaran wajib dipilih.',
            'academic_year_id.exists' => 'Tahun ajaran tidak valid.',
            'rows.required' => 'Isi minimal satu baris peserta.',
            'rows.min' => 'Isi minimal satu baris peserta.',
        ];
    }

    /**
     * @return array<int, array<string, mixed>>
     */
    public function rows(): array
    {
        $validated = $this->validated('rows', []);

        if (! is_array($validated)) {
            return [];
        }

        $rows = [];

        foreach ($validated as $row) {
            if (! is_array($row)) {
                continue;
            }

            $normalized = [];

            foreach ($row as $key => $value) {
                $normalized[(string) $key] = $value;
            }

            $rows[] = $normalized;
        }

        return $rows;
    }
}
