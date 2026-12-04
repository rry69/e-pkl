<?php

namespace App\Models;

use App\Enums\JournalStatus;
use Database\Factories\JournalFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

#[Fillable([
    'placement_id', 'date', 'title', 'description', 'photos', 'status',
    'review_note', 'reviewed_by', 'reviewed_at',
])]
class Journal extends Model
{
    /** @use HasFactory<JournalFactory> */
    use HasFactory;

    protected function casts(): array
    {
        return [
            'date' => 'date',
            'photos' => 'array',
            'status' => JournalStatus::class,
            'reviewed_at' => 'datetime',
        ];
    }

    /** @return BelongsTo<Placement, $this> */
    public function placement(): BelongsTo
    {
        return $this->belongsTo(Placement::class);
    }

    /** @return BelongsTo<User, $this> */
    public function reviewer(): BelongsTo
    {
        return $this->belongsTo(User::class, 'reviewed_by');
    }

    /** @return HasMany<JournalComment, $this> */
    public function comments(): HasMany
    {
        return $this->hasMany(JournalComment::class);
    }
}
