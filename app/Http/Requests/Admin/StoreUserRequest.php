<?php

namespace App\Http\Requests\Admin;

use App\Models\User;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Rules\Password;

class StoreUserRequest extends FormRequest
{
    /**
     * Prepare the data for validation.
     */
    protected function prepareForValidation(): void
    {
        $email = is_string($this->input('email')) ? Str::lower(trim($this->input('email'))) : null;

        $this->merge([
            'username' => Str::lower(trim((string) $this->input('username'))),
            'email' => $email === '' ? null : $email,
        ]);
    }

    /**
     * Get the validation rules that apply to the request.
     *
     * @return array<string, ValidationRule|array<mixed>|string>
     */
    public function rules(): array
    {
        return [
            'name' => ['required', 'string', 'max:255'],
            'username' => ['required', 'string', 'max:50', 'regex:/^[a-z0-9._-]+$/', Rule::unique(User::class, 'username')],
            'email' => ['nullable', 'string', 'email', 'max:255', Rule::unique(User::class, 'email')],
            'role' => ['required', 'string', Rule::exists('roles', 'name')],
            'place_id' => ['nullable', 'integer', 'exists:places,id', 'required_if:role,pembimbing_lapangan'],
            'is_active' => ['required', 'boolean'],
            'password_mode' => ['required', Rule::in(['manual', 'generate'])],
            'password' => ['nullable', 'required_if:password_mode,manual', 'string', Password::default(), 'confirmed'],
        ];
    }
}
