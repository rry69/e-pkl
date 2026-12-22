<?php

namespace App\Http\Requests\Attendance;

use App\Enums\LeaveType;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Rules\Enum;

class StoreLeaveRequest extends FormRequest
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
        $maxKb = config('pkl.attachment_max_kb', 5120);

        return [
            'type' => ['required', new Enum(LeaveType::class)],
            'start_date' => ['required', 'date'],
            'end_date' => ['required', 'date', 'after_or_equal:start_date'],
            'reason' => ['required', 'string', 'min:3', 'max:1000'],
            'attachment' => ['nullable', 'file', 'mimes:pdf,jpg,jpeg,png', "max:{$maxKb}"],
            'attachment_uploads' => ['nullable', 'array', 'max:1'],
            'attachment_uploads.*' => [
                'integer',
                'distinct',
                Rule::exists('attendance_attachment_uploads', 'id')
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
                if ($validator->errors()->hasAny(['attachment', 'attachment_uploads'])) {
                    return;
                }

                $legacy = $this->hasFile('attachment') ? 1 : 0;
                $uploads = count($this->input('attachment_uploads', []));

                if ($legacy + $uploads > 1) {
                    $validator->errors()->add('attachment', 'Maksimal 1 lampiran per pengajuan.');
                }
            },
        ];
    }

    public function messages(): array
    {
        return [
            'type.required' => 'Jenis pengajuan izin/sakit wajib dipilih.',
            'start_date.required' => 'Tanggal mulai wajib diisi.',
            'start_date.date' => 'Format tanggal mulai tidak valid.',
            'end_date.required' => 'Tanggal selesai wajib diisi.',
            'end_date.date' => 'Format tanggal selesai tidak valid.',
            'end_date.after_or_equal' => 'Tanggal selesai tidak boleh sebelum tanggal mulai.',
            'reason.required' => 'Alasan pengajuan wajib diisi.',
            'reason.min' => 'Alasan pengajuan minimal 3 karakter.',
            'reason.max' => 'Alasan pengajuan maksimal 1000 karakter.',
            'attachment.mimes' => 'Format lampiran harus berupa PDF, JPG, JPEG, atau PNG.',
            'attachment.max' => 'Ukuran lampiran maksimal 5 MB.',
            'attachment_uploads.max' => 'Maksimal 1 lampiran per pengajuan.',
            'attachment_uploads.*.integer' => 'Lampiran yang diunggah tidak valid.',
            'attachment_uploads.*.distinct' => 'Lampiran yang sama tidak boleh dipilih dua kali.',
            'attachment_uploads.*.exists' => 'Lampiran belum selesai diunggah atau tidak valid. Silakan unggah ulang.',
        ];
    }
}
