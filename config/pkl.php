<?php

return [
    'work_days' => [1, 2, 3, 4, 5],
    'work_start' => '07:00',
    'work_end' => '15:00',
    'late_grace_minutes' => 15,
    'checkin_open_minutes_before' => 60,
    'max_accuracy_m' => 100,
    'default_radius_m' => 100,
    'max_leave_days' => 30,
    'max_leave_backdate_days' => 7,
    'journal_photo_limit' => 3,
    'attachment_max_kb' => 5120,
    'holidays' => [],
    // Aktifkan lewat cron cPanel bila pengingat harian dibutuhkan.
    'daily_reminder_enabled' => false,
    // Dashboard analytics cache: fresh window, then served stale while one request refreshes in the background.
    'dashboard_cache_ttl' => env('DASHBOARD_CACHE_TTL', 60),
    'dashboard_cache_swr' => env('DASHBOARD_CACHE_SWR', 120),
    // Per-placement workday target behind the "Kehadiran Efektif" activity ring.
    'attendance_target_days' => env('PKL_ATTENDANCE_TARGET_DAYS', 24),
];
