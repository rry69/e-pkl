<?php

namespace App\Support;

use App\Models\NotificationOutbox;
use App\Models\User;
use App\Notifications\PklNotification;
use Illuminate\Support\Facades\Log;
use Throwable;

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
        // Nonaktif tidak bisa login (Fortify + EnsureUserIsActive): jangan
        // tumpuk notifikasi basi yang baru terbaca jauh setelah kejadian.
        if (! $user->is_active) {
            return false;
        }

        try {
            if ($sourceKey !== null && $user->notifications()
                ->where('data->source_key', $sourceKey)
                ->exists()) {
                return false;
            }

            if ($sourceKey !== null && NotificationOutbox::query()
                ->where('user_id', $user->id)
                ->where('source_key', $sourceKey)
                ->whereNull('sent_at')
                ->exists()) {
                return false;
            }

            $user->notify(new PklNotification($type, $title, $body, $url, $sourceKey, $sourceId));

            return true;
        } catch (Throwable $e) {
            // Kegagalan tidak boleh membatalkan keputusan yang sudah commit,
            // tetapi sekarang dicatat di outbox agar bisa dikirim ulang
            // lewat pkl:retry-failed-notifications, bukan hilang permanen.
            Log::warning('Gagal mengirim notifikasi.', [
                'type' => $type,
                'source_key' => $sourceKey,
                'error' => $e->getMessage(),
            ]);

            self::queueForRetry($user->id, $type, $title, $body, $url, $sourceKey, $sourceId, $e->getMessage());

            return false;
        }
    }

    public static function retry(NotificationOutbox $row): bool
    {
        $user = $row->user;

        if ($user === null || ! $user->is_active) {
            $row->delete();

            return false;
        }

        if ($row->source_key !== null && $user->notifications()
            ->where('data->source_key', $row->source_key)
            ->exists()) {
            $row->update(['sent_at' => now(), 'error' => null]);

            return true;
        }

        try {
            $user->notify(new PklNotification(
                $row->type,
                $row->title,
                $row->body,
                $row->url,
                $row->source_key,
                $row->source_id,
            ));

            $row->update(['sent_at' => now(), 'error' => null, 'attempts' => $row->attempts + 1]);

            return true;
        } catch (Throwable $e) {
            Log::warning('Pengiriman ulang notifikasi gagal.', [
                'outbox_id' => $row->id,
                'error' => $e->getMessage(),
            ]);

            $row->update(['error' => $e->getMessage(), 'attempts' => $row->attempts + 1]);

            return false;
        }
    }

    private static function queueForRetry(int $userId, string $type, string $title, string $body, ?string $url, ?string $sourceKey, ?int $sourceId, string $error): void
    {
        try {
            if ($sourceKey !== null && NotificationOutbox::query()
                ->where('user_id', $userId)
                ->where('source_key', $sourceKey)
                ->whereNull('sent_at')
                ->exists()) {
                return;
            }

            NotificationOutbox::create([
                'user_id' => $userId,
                'type' => $type,
                'title' => $title,
                'body' => $body,
                'url' => $url,
                'source_key' => $sourceKey,
                'source_id' => $sourceId,
                'error' => $error,
                'attempts' => 1,
            ]);
        } catch (Throwable) {
            // Outbox sendiri gagal ditulis (mis. DB down): cukup log di atas.
        }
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
