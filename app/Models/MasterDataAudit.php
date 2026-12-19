<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Carbon;

/**
 * @property int $id
 * @property string $entity_type
 * @property int|null $entity_id
 * @property int|null $user_id
 * @property string $action
 * @property string|null $reason
 * @property array<string, mixed>|null $old_values
 * @property array<string, mixed>|null $new_values
 * @property string|null $ip_address
 * @property string|null $user_agent
 * @property Carbon|null $created_at
 * @property Carbon|null $updated_at
 * @property-read User|null $user
 */
#[Fillable(['entity_type', 'entity_id', 'user_id', 'action', 'reason', 'old_values', 'new_values', 'ip_address', 'user_agent'])]
class MasterDataAudit extends Model
{
    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'old_values' => 'array',
            'new_values' => 'array',
        ];
    }

    /** @return BelongsTo<User, $this> */
    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    /**
     * @param  array<string, mixed>  $old
     * @param  array<string, mixed>  $new
     */
    public static function record(
        string $entityType,
        ?int $entityId,
        ?int $userId,
        string $action,
        array $old = [],
        array $new = [],
        ?string $reason = null,
        ?string $ipAddress = null,
        ?string $userAgent = null,
    ): void {
        $changedOld = [];
        $changedNew = [];

        foreach (array_unique([...array_keys($old), ...array_keys($new)]) as $key) {
            $oldValue = $old[$key] ?? null;
            $newValue = $new[$key] ?? null;

            if ($oldValue != $newValue) {
                $changedOld[$key] = $oldValue;
                $changedNew[$key] = $newValue;
            }
        }

        $ipAddress ??= app()->bound('request') ? request()?->ip() : null;
        $userAgent ??= app()->bound('request') ? request()?->userAgent() : null;

        static::create([
            'entity_type' => $entityType,
            'entity_id' => $entityId,
            'user_id' => $userId,
            'action' => $action,
            'reason' => $reason,
            'old_values' => $changedOld !== [] ? $changedOld : null,
            'new_values' => $changedNew !== [] ? $changedNew : null,
            'ip_address' => $ipAddress,
            'user_agent' => $userAgent,
        ]);
    }
}