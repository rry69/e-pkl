<?php

namespace App\Console\Commands;

use App\Enums\ApprovalStatus;
use App\Models\Placement;
use App\Support\Notifier;
use App\Support\PklSettings;
use Illuminate\Console\Command;
use Illuminate\Support\Carbon;

class SendDailyReminders extends Command
{
    protected $signature = 'pkl:daily-reminders {--pretend : Tampilkan penerima tanpa mengirim}';

    protected $description = 'Kirim pengingat absensi dan jurnal untuk penempatan aktif.';

    public function handle(): int
    {
        $today = Carbon::today('Asia/Jakarta');
        $todayStr = $today->toDateString();

        if (! in_array($today->dayOfWeek, PklSettings::workDays(), true)
            || in_array($todayStr, PklSettings::holidays(), true)) {
            $this->info('Hari ini bukan hari kerja, pengingat dilewati.');

            return self::SUCCESS;
        }

        $placements = Placement::where('status', 'aktif')
            ->whereDate('start_date', '<=', $todayStr)
            ->whereDate('end_date', '>=', $todayStr)
            ->whereDoesntHave('attendances', fn ($query) => $query->whereDate('date', $todayStr))
            ->whereDoesntHave('journals', fn ($query) => $query->whereDate('date', $todayStr))
            ->whereDoesntHave('leaves', fn ($query) => $query
                ->where('status', ApprovalStatus::Disetujui)
                ->whereDate('start_date', '<=', $todayStr)
                ->whereDate('end_date', '>=', $todayStr))
            ->with('student.user')
            ->get();

        $sent = 0;

        foreach ($placements as $placement) {
            $user = $placement->student->user;

            if ($this->option('pretend')) {
                $this->line($user->name);

                continue;
            }

            if (Notifier::send(
                $user,
                'daily_reminder',
                'Pengingat absensi dan jurnal',
                'Anda belum mencatat absensi atau jurnal hari ini.',
                '/attendance',
                "daily-reminder:{$todayStr}",
                $placement->id,
            )) {
                $sent++;
            }
        }

        $this->info($this->option('pretend')
            ? "{$placements->count()} penerima pengingat."
            : "{$sent} pengingat dikirim.");

        return self::SUCCESS;
    }
}
