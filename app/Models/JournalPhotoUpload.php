<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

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
class JournalPhotoUpload extends Model
{
    /** @return BelongsTo<User, $this> */
    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }
}
