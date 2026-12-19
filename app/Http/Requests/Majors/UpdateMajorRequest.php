<?php

namespace App\Http\Requests\Majors;

use App\Models\Major;
use Closure;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;

class UpdateMajorRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user()?->can('majors.manage') ?? false;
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
        /** @var Major $major */
        $major = $this->route('major');

        return [
            'name' => [
                'required',
                'string',
                'max:100',
                function (string $attribute, mixed $value, Closure $fail) use ($major): void {
                    $exists = Major::query()
                        ->whereRaw('LOWER(TRIM(name)) = ?', [strtolower(trim((string) $value))])
                        ->whereKeyNot($major->id)
                        ->exists();

                    if ($exists) {
                        $fail('Nama jurusan sudah terdaftar.');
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
            'name.required' => 'Nama jurusan wajib diisi.',
        ];
    }
}
