<?php

namespace App\Http\Controllers;

use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Notifications\DatabaseNotification;

final class NotificationController extends Controller
{
    public function markRead(Request $request, DatabaseNotification $notification): RedirectResponse
    {
        $this->ensureOwned($request, $notification);

        $notification->markAsRead();

        return back();
    }

    public function markAllRead(Request $request): RedirectResponse
    {
        $request->user()->unreadNotifications()->update(['read_at' => now()]);

        return back();
    }

    private function ensureOwned(Request $request, DatabaseNotification $notification): void
    {
        $user = $request->user();

        abort_unless(
            $user !== null
            && $notification->notifiable_id === $user->id
            && $notification->notifiable_type === $user->getMorphClass(),
            404,
        );
    }
}
