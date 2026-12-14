<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Carbon;

/**
 * @property int $id
 * @property int $assessment_id
 * @property int|null $user_id
 * @property string $action
 * @property string|null $old_score
 * @property string|null $new_score
 * @property string|null $old_status
 * @property string|null $new_status
 * @property string|null $note
 * @property Carbon|null $created_at
 * @property Carbon|null $updated_at
 * @property-read Assessment $assessment
 * @property-read User|null $user
 */
#[Fillable(['assessment_id', 'user_id', 'action', 'old_score', 'new_score', 'old_status', 'new_status', 'note'])]
class AssessmentAudit extends Model
{
    /** @return BelongsTo<Assessment, $this> */
    public function assessment(): BelongsTo
    {
        return $this->belongsTo(Assessment::class);
    }

    /** @return BelongsTo<User, $this> */
    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }
}
