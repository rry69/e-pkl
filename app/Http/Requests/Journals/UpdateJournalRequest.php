<?php

namespace App\Http\Requests\Journals;

use Illuminate\Foundation\Http\FormRequest;

class UpdateJournalRequest extends FormRequest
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
        return [
            'date' => ['required', 'date'],
            'title' => ['required', 'string', 'max:150'],
            'description' => ['required', 'string'],
            'photos' => ['prohibited'],
        ];
    }

    public function messages(): array
    {
        return [
            'date.required' => 'Tanggal kegiatan jurnal wajib diisi.',
            'title.required' => 'Judul kegiatan wajib diisi.',
            'title.max' => 'Judul kegiatan maksimal 150 karakter.',
            'description.required' => 'Deskripsi kegiatan wajib diisi.',
            'photos.prohibited' => 'Foto jurnal tidak dapat diubah saat pengeditan teks.',
        ];
    }
}
