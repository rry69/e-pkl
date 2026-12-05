import { Head, Link, router } from '@inertiajs/react';
import { Bell } from 'lucide-react';
import Heading from '@/components/heading';
import { Button } from '@/components/ui/button';

type NotificationRow = {
    id: string;
    type: string;
    title: string;
    body: string;
    url: string | null;
    read_at: string | null;
    created_at: string | null;
    created_at_label: string | null;
};

type Paginator<T> = {
    data: T[];
    links: Array<{ url: string | null; label: string; active: boolean }>;
    current_page: number;
    last_page: number;
    total: number;
};

type Props = {
    notifications: Paginator<NotificationRow>;
    unreadCount: number;
};

export default function NotificationsIndex({
    notifications,
    unreadCount,
}: Props) {
    const markAllRead = () => {
        router.patch('/notifications/read-all', {}, { preserveScroll: true });
    };

    return (
        <>
            <Head title="Notifikasi" />

            <h1 className="sr-only">Notifikasi</h1>

            <div className="space-y-6">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <Heading
                        variant="small"
                        title="Notifikasi"
                        description={`${unreadCount} notifikasi belum dibaca.`}
                    />

                    {unreadCount > 0 && (
                        <Button
                            type="button"
                            variant="outline"
                            onClick={markAllRead}
                        >
                            Tandai semua dibaca
                        </Button>
                    )}
                </div>

                {notifications.data.length === 0 ? (
                    <div className="flex flex-col items-center gap-2 rounded-xl border bg-card p-8 text-center">
                        <Bell className="size-6 text-muted-foreground" />
                        <p className="text-sm font-medium">
                            Belum ada notifikasi
                        </p>
                        <p className="text-xs text-muted-foreground">
                            Notifikasi keputusan dan pengajuan akan muncul di
                            sini.
                        </p>
                    </div>
                ) : (
                    <ul className="space-y-3">
                        {notifications.data.map((notification) => {
                            const unread = notification.read_at === null;

                            return (
                                <li
                                    key={notification.id}
                                    className="rounded-xl border bg-card p-4 shadow-xs"
                                >
                                    <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                                        <div className="min-w-0 space-y-1">
                                            <div className="flex flex-wrap items-center gap-2">
                                                <h2 className="text-sm font-semibold">
                                                    {notification.title}
                                                </h2>
                                                <span className="text-xs font-medium text-muted-foreground">
                                                    {unread
                                                        ? 'Belum dibaca'
                                                        : 'Sudah dibaca'}
                                                </span>
                                            </div>

                                            <p className="text-sm text-muted-foreground">
                                                {notification.body}
                                            </p>

                                            <p className="text-xs text-muted-foreground">
                                                {notification.created_at_label}
                                            </p>
                                        </div>

                                        <div className="flex shrink-0 items-center gap-2">
                                            {notification.url && (
                                                <Button
                                                    asChild
                                                    variant="outline"
                                                    size="sm"
                                                >
                                                    <Link href={notification.url}>
                                                        Buka
                                                    </Link>
                                                </Button>
                                            )}

                                            {unread && (
                                                <Button
                                                    type="button"
                                                    variant="ghost"
                                                    size="sm"
                                                    onClick={() =>
                                                        router.patch(
                                                            `/notifications/${notification.id}/read`,
                                                            {},
                                                            {
                                                                preserveScroll: true,
                                                            },
                                                        )
                                                    }
                                                >
                                                    Tandai dibaca
                                                </Button>
                                            )}
                                        </div>
                                    </div>
                                </li>
                            );
                        })}
                    </ul>
                )}

                {notifications.last_page > 1 && (
                    <nav
                        aria-label="Halaman notifikasi"
                        className="flex flex-wrap items-center gap-2"
                    >
                        {notifications.links.map((link, index) =>
                            link.url ? (
                                <Link
                                    key={index}
                                    href={link.url}
                                    preserveScroll
                                    className={`rounded-md border px-3 py-1 text-sm ${
                                        link.active
                                            ? 'border-primary bg-primary text-primary-foreground'
                                            : 'hover:bg-accent'
                                    }`}
                                    dangerouslySetInnerHTML={{
                                        __html: link.label,
                                    }}
                                />
                            ) : (
                                <span
                                    key={index}
                                    className="rounded-md border px-3 py-1 text-sm text-muted-foreground"
                                    dangerouslySetInnerHTML={{
                                        __html: link.label,
                                    }}
                                />
                            ),
                        )}
                    </nav>
                )}
            </div>
        </>
    );
}

NotificationsIndex.layout = {
    breadcrumbs: [
        {
            title: 'Notifikasi',
            href: '/notifications',
        },
    ],
};
