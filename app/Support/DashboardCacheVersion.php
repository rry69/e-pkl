<?php

namespace App\Support;

use Illuminate\Support\Facades\Cache;
use Throwable;

/**
 * Monotonic version segment for dashboard analytics cache keys.
 *
 * Bumped by model observers on writes feeding the analytics (attendance,
 * leave, journal, assessment, placement, settings, places) so fresh data
 * invalidates the cached analytics immediately; the short TTL remains the
 * backstop.
 * Failures are swallowed: a cache outage must never break a check-in or
 * approval write — worst case the analytics stay stale until TTL expiry.
 */
final class DashboardCacheVersion
{
    private const KEY = 'dashboard:analytics:version';

    public static function version(): int
    {
        try {
            return max(1, (int) Cache::get(self::KEY, 1));
        } catch (Throwable) {
            return 1;
        }
    }

    public static function bump(): void
    {
        try {
            // Atomic increment where the store supports it (database/redis):
            // concurrent bumps can no longer overwrite each other back to an
            // older version and resurrect that version's cached snapshot.
            if (Cache::has(self::KEY) && Cache::increment(self::KEY) !== false) {
                return;
            }

            // Key missing (database store returns false on increment), or a
            // concurrent creator won the race: initialise at 2 — absence
            // means version 1 — or increment the winner's value.
            if (! Cache::add(self::KEY, 2)) {
                Cache::increment(self::KEY);
            }
        } catch (Throwable) {
            // Intentionally ignored — see class docblock.
        }
    }
}
