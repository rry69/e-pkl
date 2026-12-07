<?php

namespace App\Support;

use App\Models\User;
use App\Notifications\PklNotification;

final class Notifier
{
    public static function send(
        User $user,
        string $type,
        string $title,
        string $body,
        ?string $url = null,
        ?string $sourceKey = null,
        ?int $sourceId = null,
    ): bool {
        if ($sourceKey !== null && $user->notifications()
            ->where('data->source_key', $sourceKey)
            ->exists()) {
            return false;
        }

        $user->notify(new PklNotification($type, $title, $body, $url, $sourceKey, $sourceId));

        return true;
    }

    /**
     * @param  iterable<mixed>  $users
     */
    public static function sendMany(
        iterable $users,
        string $type,
        string $title,
        string $body,
        ?string $url = null,
        ?string $sourceKeyPrefix = null,
        ?int $sourceId = null,
        ?User $exclude = null,
    ): void {
        $seen = [];

        foreach ($users as $user) {
            if (! $user instanceof User || isset($seen[$user->id])) {
                continue;
            }

            $seen[$user->id] = true;

            if ($exclude !== null && $user->id === $exclude->id) {
                continue;
            }

            self::send(
                $user,
                $type,
                $title,
                $body,
                $url,
                $sourceKeyPrefix !== null ? "{$sourceKeyPrefix}:{$user->id}" : null,
                $sourceId,
            );
        }
    }
}
