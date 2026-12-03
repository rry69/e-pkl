<?php

namespace App\Http\Requests\Majors;

use App\Models\Major;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class UpdateMajorRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user()?->can('majors.manage') ?? false;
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
                Rule::unique(Major::class, 'name')->ignore($major->id),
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
            'name.unique' => 'Nama jurusan sudah terdaftar.',
        ];
    }
}
