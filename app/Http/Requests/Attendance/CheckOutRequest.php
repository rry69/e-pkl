<?php

namespace App\Http\Requests\Attendance;

use Illuminate\Foundation\Http\FormRequest;

class CheckOutRequest extends FormRequest
{
    public function authorize(): bool
    {
        return (bool) $this->user()?->can('attendance.check');
    }

    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        return [
            'latitude' => ['required', 'numeric', 'between:-90,90'],
            'longitude' => ['required', 'numeric', 'between:-180,180'],
            'accuracy' => ['required', 'integer', 'min:0', 'max:10000'],
        ];
    }

    public function messages(): array
    {
        return [
            'latitude.required' => 'Koordinat latitude wajib ada.',
            'latitude.numeric' => 'Latitude harus berupa angka.',
            'latitude.between' => 'Latitude tidak valid.',
            'longitude.required' => 'Koordinat longitude wajib ada.',
            'longitude.numeric' => 'Longitude harus berupa angka.',
            'longitude.between' => 'Longitude tidak valid.',
            'accuracy.required' => 'Akurasi GPS wajib ada.',
            'accuracy.integer' => 'Akurasi GPS harus berupa bilangan bulat.',
            'accuracy.min' => 'Akurasi GPS minimal 0 meter.',
            'accuracy.max' => 'Akurasi GPS maksimal 10.000 meter.',
        ];
    }
}
