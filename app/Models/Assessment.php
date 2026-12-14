<?php

namespace App\Models;

use App\Enums\AssessmentComponent;
use App\Enums\AssessmentStatus;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Support\Carbon;

/**
 * @property int $id
 * @property int $placement_id
 * @property AssessmentComponent $component
 * @property string $name
 * @property int $weight
 * @property string|null $score
 * @property array<string, string>|null $aspects
 * @property string|null $note
 * @property AssessmentStatus $status
 * @property Carbon|null $finalized_at
 * @property Carbon|null $created_at
 * @property Carbon|null $updated_at
 * @property-read Placement $placement
 * @property-read Collection<int, AssessmentAudit> $audits
 */
#[Fillable(['placement_id', 'component', 'name', 'weight', 'score', 'aspects', 'note', 'status', 'finalized_at'])]
class Assessment extends Model
{
    protected function casts(): array
    {
        return [
            'component' => AssessmentComponent::class,
            'status' => AssessmentStatus::class,
            'weight' => 'integer',
            'score' => 'decimal:2',
            'aspects' => 'array',
            'finalized_at' => 'datetime',
        ];
    }

    /** @return BelongsTo<Placement, $this> */
    public function placement(): BelongsTo
    {
        return $this->belongsTo(Placement::class);
    }

    /** @return HasMany<AssessmentAudit, $this> */
    public function audits(): HasMany
    {
        return $this->hasMany(AssessmentAudit::class);
    }
}
