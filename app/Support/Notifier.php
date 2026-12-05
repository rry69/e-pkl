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
}
