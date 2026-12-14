<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Carbon;

/**
 * @property int $id
 * @property int $placement_id
 * @property int|null $user_id
 * @property int $old_lapangan
 * @property int $old_sekolah
 * @property int $new_lapangan
 * @property int $new_sekolah
 * @property Carbon|null $created_at
 * @property Carbon|null $updated_at
 * @property-read Placement $placement
 * @property-read User|null $user
 */
#[Fillable(['placement_id', 'user_id', 'old_lapangan', 'old_sekolah', 'new_lapangan', 'new_sekolah'])]
class AssessmentWeightAudit extends Model
{
    protected function casts(): array
    {
        return [
            'old_lapangan' => 'integer',
            'old_sekolah' => 'integer',
            'new_lapangan' => 'integer',
            'new_sekolah' => 'integer',
        ];
    }

    /** @return BelongsTo<Placement, $this> */
    public function placement(): BelongsTo
    {
        return $this->belongsTo(Placement::class);
    }

    /** @return BelongsTo<User, $this> */
    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }
}
