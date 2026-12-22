<?php

namespace App\Http\Requests\Journals;

use Illuminate\Foundation\Http\FormRequest;

class UploadJournalPhotoRequest extends FormRequest
{
    public function authorize(): bool
    {
        return (bool) $this->user()?->can('journals.write');
    }

    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        $maxKb = (int) config('pkl.attachment_max_kb', 5120);

        return [
            'photo' => ['required', 'image', 'mimes:jpg,jpeg,png', "max:{$maxKb}"],
        ];
    }

    public function messages(): array
    {
        return [
            'photo.required' => 'Pilih foto yang akan diunggah.',
            'photo.image' => 'File foto harus berupa gambar.',
            'photo.mimes' => 'Format foto harus berupa JPG, JPEG, atau PNG.',
            'photo.max' => 'Ukuran setiap foto maksimal 5 MB.',
        ];
    }
}
