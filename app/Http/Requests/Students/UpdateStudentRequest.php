<?php

namespace App\Http\Requests\Students;

use App\Models\Student;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class UpdateStudentRequest extends FormRequest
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
        /** @var Student $student */
        $student = $this->route('student');

        return [
            'name' => ['required', 'string', 'max:255'],
            'nisn' => [
                'required',
                'string',
                'max:20',
                'regex:/^[0-9]+$/',
                Rule::unique('students', 'nisn')->ignore($student->id),
                Rule::unique('users', 'username')->ignore($student->user_id),
            ],
            'nis' => ['nullable', 'string', 'max:20'],
            'academic_year_id' => ['required', Rule::exists('academic_years', 'id')],
            'classroom_id' => ['required', Rule::exists('classrooms', 'id')->where(fn ($query) => $query->where('is_active', true)->orWhere('id', $student->classroom_id))],
            'major_id' => ['required', Rule::exists('majors', 'id')->where(fn ($query) => $query->where('is_active', true)->orWhere('id', $student->major_id))],
            'gender' => ['required', Rule::in(['L', 'P'])],
            'phone' => ['nullable', 'string', 'max:25'],
            'is_active' => ['nullable', 'boolean'],
        ];
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'name.required' => 'Nama peserta wajib diisi.',
            'nisn.required' => 'NISN wajib diisi.',
            'nisn.unique' => 'NISN sudah terdaftar.',
            'nisn.regex' => 'NISN hanya boleh berisi angka.',
            'academic_year_id.required' => 'Tahun ajaran wajib dipilih.',
            'classroom_id.required' => 'Kelas wajib dipilih.',
            'classroom_id.exists' => 'Kelas tidak valid atau nonaktif.',
            'major_id.required' => 'Jurusan wajib dipilih.',
            'major_id.exists' => 'Jurusan tidak valid atau nonaktif.',
            'gender.required' => 'Jenis kelamin wajib dipilih.',
        ];
    }
}
