import { Link, usePage } from '@inertiajs/react';
import { Bell } from 'lucide-react';
import { cn } from '@/lib/utils';

export function NotificationBell() {
    const unread = usePage().props.notifications?.unread_count ?? 0;

    return (
        <Link
            href="/notifications"
            prefetch
            aria-label={`Notifikasi, ${unread} belum dibaca`}
            className="relative inline-flex h-9 w-9 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-accent hover:text-accent-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
        >
            <Bell className="size-5" />
            <span
                aria-live="polite"
                className={cn(
                    'absolute -top-1 -right-1 min-w-4 rounded-full bg-primary px-1 text-center text-[10px] font-semibold leading-4 text-primary-foreground',
                    unread === 0 && 'sr-only',
                )}
            >
                {unread > 9 ? '9+' : unread}
            </span>
        </Link>
    );
}
