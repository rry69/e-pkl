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
];
