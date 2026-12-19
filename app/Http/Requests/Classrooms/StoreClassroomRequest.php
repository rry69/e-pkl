<?php

namespace App\Http\Requests\Classrooms;

use App\Models\Classroom;
use Closure;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;

class StoreClassroomRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user()?->can('classes.manage') ?? false;
    }

    protected function prepareForValidation(): void
    {
        $name = $this->input('name');

        if (is_string($name)) {
            $this->merge(['name' => trim(preg_replace('/\s+/u', ' ', $name) ?? '')]);
        }
    }

    /**
     * @return array<string, ValidationRule|array<mixed>|string>
     */
    public function rules(): array
    {
        return [
            'name' => [
                'required',
                'string',
                'max:50',
                function (string $attribute, mixed $value, Closure $fail): void {
                    $exists = Classroom::query()
                        ->whereRaw('LOWER(TRIM(name)) = ?', [strtolower(trim((string) $value))])
                        ->exists();

                    if ($exists) {
                        $fail('Nama kelas sudah terdaftar.');
                    }
                },
            ],
            'is_active' => ['boolean'],
        ];
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'name.required' => 'Nama kelas wajib diisi.',
        ];
    }
}
