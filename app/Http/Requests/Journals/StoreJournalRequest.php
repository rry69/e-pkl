<?php

namespace App\Http\Requests\Journals;

use Illuminate\Foundation\Http\FormRequest;

class StoreJournalRequest extends FormRequest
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
        $limit = (int) config('pkl.journal_photo_limit', 3);
        $maxKb = (int) config('pkl.attachment_max_kb', 5120);

        return [
            'date' => ['required', 'date'],
            'title' => ['required', 'string', 'max:150'],
            'description' => ['required', 'string'],
            'photos' => ['nullable', 'array', "max:{$limit}"],
            'photos.*' => ['image', 'mimes:jpg,jpeg,png', "max:{$maxKb}"],
        ];
    }

    public function messages(): array
    {
        return [
            'date.required' => 'Tanggal kegiatan jurnal wajib diisi.',
            'title.required' => 'Judul kegiatan wajib diisi.',
            'title.max' => 'Judul kegiatan maksimal 150 karakter.',
            'description.required' => 'Deskripsi kegiatan wajib diisi.',
            'photos.max' => 'Maksimal 3 foto per entri jurnal.',
            'photos.*.image' => 'File foto harus berupa gambar.',
            'photos.*.mimes' => 'Format foto harus berupa JPG, JPEG, atau PNG.',
            'photos.*.max' => 'Ukuran setiap foto maksimal 5 MB.',
        ];
    }
}
