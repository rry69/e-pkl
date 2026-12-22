<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\ValidationException;

/**
 * @property int $id
 * @property int $user_id
 * @property string $path
 * @property string $original_name
 * @property string $mime_type
 * @property int $size
 * @property-read User $user
 */
#[Fillable(['user_id', 'path', 'original_name', 'mime_type', 'size'])]
class AttendanceAttachmentUpload extends Model
{
    /** @return BelongsTo<User, $this> */
    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    /**
     * Move an owned temporary upload into its final directory and remove its staging row.
     */
    public static function consume(?int $id, int $userId, string $directory): ?string
    {
        if ($id === null) {
            return null;
        }

        $upload = self::query()
            ->where('user_id', $userId)
            ->whereKey($id)
            ->lockForUpdate()
            ->first();

        if ($upload === null || ! Storage::disk('local')->exists($upload->path)) {
            throw ValidationException::withMessages([
                'attachment_uploads' => 'Lampiran belum selesai diunggah atau tidak valid. Silakan unggah ulang.',
            ]);
        }

        $directory = trim($directory, '/');
        $target = $directory.'/'.basename($upload->path);
        Storage::disk('local')->makeDirectory($directory);
        Storage::disk('local')->move($upload->path, $target);
        $upload->delete();

        return $target;
    }
}
