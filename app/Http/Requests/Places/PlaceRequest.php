<?php

namespace App\Http\Requests\Places;

use App\Models\Place;
use Closure;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;

abstract class PlaceRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user()?->can('places.manage') ?? false;
    }

    protected function prepareForValidation(): void
    {
        $contactName = $this->normalizeText($this->input('contact_name'));
        $phone = is_string($this->input('phone')) ? trim($this->input('phone')) : $this->input('phone');

        $this->merge([
            'name' => $this->normalizeText($this->input('name')),
            'address' => $this->normalizeText($this->input('address')),
            'contact_name' => $contactName === '' ? null : $contactName,
            'phone' => $phone === '' ? null : $phone,
        ]);
    }

    /**
     * @return array<string, ValidationRule|array<mixed>|string>
     */
    public function rules(): array
    {
        return [
            'name' => ['required', 'string', 'max:255', $this->uniqueNameRule()],
            'address' => ['required', 'string', 'max:1000'],
            'contact_name' => ['nullable', 'string', 'max:255'],
            'phone' => ['nullable', 'string', 'max:25'],
            'quota' => ['required', 'integer', 'min:1'],
            'latitude' => ['required', 'numeric', 'between:-90,90'],
            'longitude' => ['required', 'numeric', 'between:-180,180'],
            'radius_m' => ['required', 'integer', 'between:1,10000'],
            'is_active' => ['required', 'boolean'],
        ];
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'name.required' => 'Nama tempat magang wajib diisi.',
            'name.max' => 'Nama tempat magang maksimal 255 karakter.',
            'address.required' => 'Alamat tempat magang wajib diisi.',
            'address.max' => 'Alamat tempat magang maksimal 1000 karakter.',
            'contact_name.max' => 'Nama kontak maksimal 255 karakter.',
            'phone.max' => 'Nomor telepon maksimal 25 karakter.',
            'quota.required' => 'Kuota wajib diisi.',
            'quota.integer' => 'Kuota harus berupa angka bulat.',
            'quota.min' => 'Kuota minimal 1 orang.',
            'latitude.required' => 'Latitude wajib diisi.',
            'latitude.numeric' => 'Latitude harus berupa angka.',
            'latitude.between' => 'Latitude harus berada di antara -90 dan 90.',
            'longitude.required' => 'Longitude wajib diisi.',
            'longitude.numeric' => 'Longitude harus berupa angka.',
            'longitude.between' => 'Longitude harus berada di antara -180 dan 180.',
            'radius_m.required' => 'Radius wajib diisi.',
            'radius_m.integer' => 'Radius harus berupa angka bulat.',
            'radius_m.between' => 'Radius harus berada di antara 1 dan 10.000 meter.',
            'is_active.required' => 'Status aktif wajib diisi.',
            'is_active.boolean' => 'Status aktif tidak valid.',
        ];
    }

    /**
     * Name uniqueness is compared case-insensitively across database engines.
     */
    private function uniqueNameRule(): Closure
    {
        return function (string $attribute, mixed $value, Closure $fail): void {
            if (! is_string($value) || $value === '') {
                return;
            }

            $query = Place::query()->whereRaw('LOWER(name) = ?', [mb_strtolower($value)]);
            $ignoredId = $this->ignoredPlaceId();

            if ($ignoredId !== null) {
                $query->whereKeyNot($ignoredId);
            }

            if ($query->exists()) {
                $fail('Nama tempat magang sudah terdaftar.');
            }
        };
    }

    private function normalizeText(mixed $value): mixed
    {
        if (! is_string($value)) {
            return $value;
        }

        $trimmed = trim($value);

        return preg_replace('/\s+/u', ' ', $trimmed) ?? $trimmed;
    }

    abstract protected function ignoredPlaceId(): ?int;
}
