<?php

namespace App\Http\Requests\Journals;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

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
            'photo_uploads' => ['nullable', 'array', "max:{$limit}"],
            'photo_uploads.*' => [
                'integer',
                'distinct',
                Rule::exists('journal_photo_uploads', 'id')
                    ->where('user_id', $this->user()?->id),
            ],
        ];
    }

    /**
     * @return array<int, callable>
     */
    public function after(): array
    {
        return [
            function ($validator): void {
                if ($validator->errors()->hasAny(['photos', 'photo_uploads'])) {
                    return;
                }

                $limit = (int) config('pkl.journal_photo_limit', 3);
                $legacyCount = $this->hasFile('photos') ? count($this->file('photos')) : 0;
                $uploadCount = count($this->input('photo_uploads', []));

                if ($legacyCount + $uploadCount > $limit) {
                    $validator->errors()->add('photos', "Maksimal {$limit} foto per entri jurnal.");
                }
            },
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
            'photo_uploads.max' => 'Maksimal 3 foto per entri jurnal.',
            'photo_uploads.*.integer' => 'Foto yang diunggah tidak valid.',
            'photo_uploads.*.distinct' => 'Foto yang sama tidak boleh dipilih dua kali.',
            'photo_uploads.*.exists' => 'Foto belum selesai diunggah atau tidak valid. Silakan unggah ulang.',
        ];
    }
}
