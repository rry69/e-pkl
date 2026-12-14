<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Carbon;

/**
 * @property int $id
 * @property int $journal_id
 * @property int|null $user_id
 * @property string $action
 * @property string|null $note
 * @property Carbon|null $created_at
 * @property Carbon|null $updated_at
 * @property-read Journal $journal
 * @property-read User|null $user
 */
#[Fillable(['journal_id', 'user_id', 'action', 'note'])]
class JournalAudit extends Model
{
    /** @return BelongsTo<Journal, JournalAudit> */
    public function journal(): BelongsTo
    {
        return $this->belongsTo(Journal::class);
    }

    /** @return BelongsTo<User, JournalAudit> */
    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }
}
