<?php

namespace App\Console\Commands;

use App\Models\NotificationOutbox;
use App\Support\Notifier;
use Illuminate\Console\Command;

class RetryFailedNotifications extends Command
{
    protected $signature = 'pkl:retry-failed-notifications {--pretend : Tampilkan antrean tanpa mengirim}';

    protected $description = 'Kirim ulang notifikasi yang gagal terkirim (outbox).';

    public function handle(): int
    {
        $pending = NotificationOutbox::query()
            ->whereNull('sent_at')
            ->orderBy('id')
            ->limit(500)
            ->get();

        if ($this->option('pretend')) {
            $this->info("{$pending->count()} notifikasi menunggu pengiriman ulang.");

            return self::SUCCESS;
        }

        $sent = 0;

        foreach ($pending as $row) {
            if (Notifier::retry($row)) {
                $sent++;
            }
        }

        $failed = $pending->count() - $sent;

        $this->info("{$sent} terkirim, {$failed} gagal, dari {$pending->count()} antrean.");

        return self::SUCCESS;
    }
}
