<?php

namespace App\Support;

use App\Models\Setting;

/**
 * Single source of operational PKL settings, backed by the settings table
 * with config/pkl.php as the fallback default.
 */
final class PklSettings
{
    /** @var array<string, mixed> */
    private static array $cache = [];

    private static ?object $missing = null;

    public static function forget(): void
    {
        self::$cache = [];
    }

    /**
     * @return list<int>
     */
    public static function workDays(): array
    {
        $days = (array) self::value('pkl_work_days', config('pkl.work_days', [1, 2, 3, 4, 5]));

        return array_values(array_filter(
            array_map('intval', $days),
            fn (int $day): bool => $day >= 1 && $day <= 7,
        ));
    }

    public static function workStart(): string
    {
        return (string) self::value('pkl_work_start', config('pkl.work_start', '07:00'));
    }

    public static function workEnd(): string
    {
        return (string) self::value('pkl_work_end', config('pkl.work_end', '15:00'));
    }

    public static function lateGraceMinutes(): int
    {
        return (int) self::value('pkl_late_grace_minutes', config('pkl.late_grace_minutes', 15));
    }

    public static function maxAccuracyMeters(): int
    {
        return (int) self::value('pkl_max_accuracy_m', config('pkl.max_accuracy_m', 100));
    }

    public static function defaultRadiusMeters(): int
    {
        return (int) self::value('pkl_default_radius_m', config('pkl.default_radius_m', 100));
    }

    /**
     * @return list<string>
     */
    public static function holidays(): array
    {
        $holidays = (array) self::value('pkl_holidays', config('pkl.holidays', []));

        return array_values(array_filter($holidays, 'is_string'));
    }

    private static function value(string $key, mixed $default): mixed
    {
        $missing = self::$missing ??= new \stdClass;

        if (! array_key_exists($key, self::$cache)) {
            self::$cache[$key] = Setting::get($key, $missing);
        }

        return self::$cache[$key] === $missing ? $default : self::$cache[$key];
    }
}
