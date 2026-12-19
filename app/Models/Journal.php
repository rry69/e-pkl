<?php

namespace App\Models;

use App\Enums\JournalStatus;
use Database\Factories\JournalFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Support\Carbon;

/**
 * @property int $id
 * @property int $placement_id
 * @property Carbon $date
 * @property string $title
 * @property string $description
 * @property array<string>|null $photos
 * @property JournalStatus $status
 * @property string|null $review_note
 * @property int|null $reviewed_by
 * @property Carbon|null $reviewed_at
 * @property string|null $rejection_note
 * @property int|null $rejection_by
 * @property Carbon|null $rejection_at
 * @property Carbon|null $created_at
 * @property Carbon|null $updated_at
 * @property-read Placement $placement
 * @property-read User|null $reviewer
 * @property-read Collection<int, JournalComment> $comments
 */
#[Fillable([
    'placement_id', 'date', 'title', 'description', 'photos', 'status',
    'review_note', 'reviewed_by', 'reviewed_at',
    'rejection_note', 'rejection_by', 'rejection_at',
])]
class Journal extends Model
{
    /** @use HasFactory<JournalFactory> */
    use HasFactory;

    protected function casts(): array
    {
        return [
            'date' => 'date:Y-m-d',
            'photos' => 'array',
            'status' => JournalStatus::class,
            'reviewed_at' => 'datetime',
            'rejection_at' => 'datetime',
        ];
    }

    public function setDateAttribute(mixed $value): void
    {
        $this->attributes['date'] = Carbon::parse($value)->format('Y-m-d');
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

    /** @return BelongsTo<User, Journal> */
    public function rejecter(): BelongsTo
    {
        return $this->belongsTo(User::class, 'rejection_by');
    }

    /** @return HasMany<JournalComment, $this> */
    public function comments(): HasMany
    {
        return $this->hasMany(JournalComment::class);
    }

    /** @return HasMany<JournalAudit, Journal> */
    public function audits(): HasMany
    {
        return $this->hasMany(JournalAudit::class)->oldest();
    }
}
