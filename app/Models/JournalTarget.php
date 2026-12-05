<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Carbon;

/**
 * @property int $id
 * @property int $placement_id
 * @property int $target
 * @property Carbon|null $created_at
 * @property Carbon|null $updated_at
 * @property-read Placement $placement
 */
#[Fillable(['placement_id', 'target'])]
class JournalTarget extends Model
{
    protected function casts(): array
    {
        return [
            'target' => 'integer',
        ];
    }

    /** @return BelongsTo<Placement, $this> */
    public function placement(): BelongsTo
    {
        return $this->belongsTo(Placement::class);
    }
}
