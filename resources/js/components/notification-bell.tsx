import { router, usePage } from '@inertiajs/react';
import {
    Bell,
    CalendarDays,
    CheckCheck,
    ClipboardList,
    FileText,
    KeyRound,
    MapPin,
    MessageCircle,
    NotebookPen,
    X,
} from 'lucide-react';
import { type ReactNode, useLayoutEffect, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { useIsMobile } from '@/hooks/use-mobile';
import { cn } from '@/lib/utils';
import type { NotificationItem } from '@/types';

// Collapsed: how much of each card behind the front one peeks out.
const PEEK = 10;
const VISIBLE_BEHIND = 2;
const GAP = 8;
// Used until a card has been measured, so the stack does not jump on mount.
const FALLBACK_HEIGHT = 76;

function iconFor(type: string): ReactNode {
    const cls = 'size-5';
    if (type.startsWith('placement'))
        return <MapPin className={cn(cls, 'text-sky-500')} />;
    if (type.startsWith('journal_comment'))
        return <MessageCircle className={cn(cls, 'text-violet-500')} />;
    if (type.startsWith('journal'))
        return <NotebookPen className={cn(cls, 'text-emerald-500')} />;
    if (type.startsWith('assessment'))
        return <ClipboardList className={cn(cls, 'text-amber-500')} />;
    if (type.startsWith('document'))
        return <FileText className={cn(cls, 'text-indigo-500')} />;
    if (type === 'account_created' || type === 'password_reset')
        return (
            <KeyRound className={cn(cls, 'text-zinc-500 dark:text-zinc-300')} />
        );
    if (type.startsWith('academic_year'))
        return <CalendarDays className={cn(cls, 'text-teal-500')} />;
    if (type.startsWith('leave') || type.startsWith('attendance_correction'))
        return <CalendarDays className={cn(cls, 'text-rose-500')} />;
    return <Bell className={cn(cls, 'text-primary')} />;
}

export function NotificationBell() {
    const notifications = usePage().props.notifications;
    const unread = notifications?.unread_count ?? 0;
    const recent = notifications?.recent ?? [];
    const isMobile = useIsMobile();
    const [hovered, setHovered] = useState(false);
    const [focused, setFocused] = useState(false);
    const [pinned, setPinned] = useState(false);
    const [dismissed, setDismissed] = useState<Set<string>>(() => new Set());
    const [heights, setHeights] = useState<Record<string, number>>({});
    const listRef = useRef<HTMLOListElement>(null);

    const items = recent.filter((item) => !dismissed.has(item.id));
    const expanded =
        !isMobile && (hovered || focused || pinned) && items.length > 1;
    const itemsKey = items.map((item) => item.id).join('|');

    // Measure each card so the stack and the expanded list can share one
    // layout: every card moves between the two offsets instead of remounting.
    useLayoutEffect(() => {
        const list = listRef.current;
        if (!list || isMobile) {
            return;
        }
        const measure = (entries: { id?: string; height: number }[]) => {
            setHeights((prev) => {
                let next = prev;
                for (const { id, height } of entries) {
                    if (id && height && prev[id] !== height) {
                        next = next === prev ? { ...prev } : next;
                        next[id] = height;
                    }
                }
                return next;
            });
        };
        const cards = Array.from(list.children) as HTMLElement[];
        measure(
            cards.map((card) => ({
                id: card.dataset.id,
                height: card.offsetHeight,
            })),
        );
        const observer = new ResizeObserver((entries) => {
            measure(
                entries.map((entry) => ({
                    id: (entry.target as HTMLElement).dataset.id,
                    height: Math.round(entry.borderBoxSize[0]?.blockSize ?? 0),
                })),
            );
        });
        for (const card of cards) {
            observer.observe(card);
        }
        return () => observer.disconnect();
    }, [itemsKey, isMobile]);

    const heightOf = (id: string) => heights[id] ?? FALLBACK_HEIGHT;

    const frontHeight = items[0] ? heightOf(items[0].id) : 0;
    const stackHeight = expanded
        ? items.reduce((sum, item) => sum + heightOf(item.id), 0) +
          Math.max(items.length - 1, 0) * GAP
        : frontHeight + Math.min(items.length - 1, VISIBLE_BEHIND) * PEEK;

    const offsets: number[] = [];
    let running = 0;
    for (const item of items) {
        offsets.push(running);
        running += heightOf(item.id) + GAP;
    }

    const handleSelect = (item: NotificationItem) => {
        if (!item.read_at) {
            router.patch(
                `/notifications/${item.id}/read`,
                {},
                {
                    preserveScroll: true,
                    onSuccess: () => {
                        if (item.url) router.visit(item.url);
                    },
                },
            );
            return;
        }
        if (item.url) router.visit(item.url);
    };

    const markAllRead = () => {
        router.patch('/notifications/read-all', {}, { preserveScroll: true });
    };

    const dismiss = (item: NotificationItem) => {
        setDismissed((prev) => new Set(prev).add(item.id));
        if (!item.read_at) {
            router.patch(
                `/notifications/${item.id}/read`,
                {},
                { preserveScroll: true },
            );
        }
    };

    return (
        <DropdownMenu
            onOpenChange={(open) => {
                if (!open) {
                    setHovered(false);
                    setFocused(false);
                    setPinned(false);
                }
            }}
        >
            <DropdownMenuTrigger asChild>
                <button
                    type="button"
                    aria-label={`Notifikasi, ${unread} belum dibaca`}
                    className="group relative inline-flex h-9 w-9 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-accent hover:text-accent-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                >
                    <Bell className="size-5 transition-transform duration-300 ease-out group-hover:scale-110 group-hover:-rotate-12 motion-reduce:transition-none" />
                    <span
                        aria-live="polite"
                        className={cn(
                            'absolute -top-1 -right-1 min-w-4 rounded-full bg-primary px-1 text-center text-[10px] leading-4 font-semibold text-primary-foreground',
                            unread === 0 && 'sr-only',
                        )}
                    >
                        {unread > 9 ? '9+' : unread}
                    </span>
                </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent
                align="end"
                className="w-[calc(100vw-2rem)] overflow-visible border-none bg-transparent p-0 shadow-none sm:w-96"
            >
                {/* biome-ignore lint/a11y: hover/focus only widens the stack; buttons handle actions. */}
                <div
                    className="rounded-xl border bg-popover p-3 text-popover-foreground shadow-md"
                    onBlur={(event) => {
                        if (
                            !event.currentTarget.contains(
                                event.relatedTarget as Node,
                            )
                        ) {
                            setFocused(false);
                        }
                    }}
                    onFocus={() => setFocused(true)}
                    onPointerEnter={(event) => {
                        if (event.pointerType === 'mouse') setHovered(true);
                    }}
                    onPointerLeave={(event) => {
                        if (event.pointerType === 'mouse') setHovered(false);
                    }}
                >
                    <div className="mb-3 flex h-7 items-center justify-between px-1">
                        <p className="text-sm font-medium">
                            Notifikasi
                            <span className="ml-2 text-muted-foreground tabular-nums">
                                {items.length}
                            </span>
                            {unread > 0 && (
                                <span className="ml-2 text-xs font-normal text-muted-foreground">
                                    · {unread} belum dibaca
                                </span>
                            )}
                        </p>
                        {!isMobile && items.length > 1 && (
                            <button
                                type="button"
                                aria-expanded={expanded}
                                onClick={() => setPinned((prev) => !prev)}
                                className="rounded-md px-2 py-1 text-xs text-muted-foreground transition-colors hover:bg-accent hover:text-accent-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                            >
                                {expanded ? 'Tutup' : 'Lihat semua'}
                            </button>
                        )}
                    </div>

                    {items.length === 0 ? (
                        <p className="py-8 text-center text-sm text-muted-foreground">
                            Belum ada notifikasi.
                        </p>
                    ) : isMobile ? (
                        <ol className="-mx-1 flex max-h-[min(60vh,24rem)] flex-col gap-3 overflow-y-auto overscroll-contain px-2 py-2">
                            {items.map((item) => (
                                <li key={item.id}>
                                    <NotificationCard
                                        item={item}
                                        muted={false}
                                        showDismiss
                                        dismissVisible
                                        onSelect={handleSelect}
                                        onDismiss={dismiss}
                                    />
                                </li>
                            ))}
                        </ol>
                    ) : (
                        <ol
                            ref={listRef}
                            className={cn(
                                'relative transition-[height] duration-300 ease-[cubic-bezier(0.23,1,0.32,1)] outline-none motion-reduce:transition-none',
                                // Clip the cards animating back into the stack so
                                // they cannot paint past the panel on hover out.
                                // The 10px clip margin keeps the floating dismiss
                                // button (offset -8px) visible when collapsed.
                                expanded
                                    ? 'overflow-y-auto'
                                    : 'overflow-clip [overflow-clip-margin:10px]',
                            )}
                            style={{
                                // Clamp the expanded height: the height
                                // transition must start from the visible
                                // (scroll-capped) height. Using the full stack
                                // height made the panel flash down the page on
                                // collapse and re-trigger hover at its edge.
                                height: expanded
                                    ? `min(${stackHeight}px, 60vh, 24rem)`
                                    : stackHeight,
                            }}
                        >
                            {items.map((item, index) => {
                                const depth = index;
                                const hiddenBehind =
                                    !expanded && depth > VISIBLE_BEHIND;
                                const scale = expanded ? 1 : 1 - depth * 0.05;
                                const restingY = expanded
                                    ? offsets[depth]
                                    : frontHeight +
                                      depth * PEEK -
                                      heightOf(item.id) * scale;
                                return (
                                    <li
                                        key={item.id}
                                        data-id={item.id}
                                        inert={hiddenBehind}
                                        className="absolute inset-x-0 top-0 origin-top transition-[transform,opacity] duration-300 ease-[cubic-bezier(0.23,1,0.32,1)] motion-reduce:transition-opacity"
                                        style={{
                                            transform: `translateY(${restingY}px) scale(${scale})`,
                                            opacity: hiddenBehind ? 0 : 1,
                                            zIndex: items.length - depth,
                                            pointerEvents: hiddenBehind
                                                ? 'none'
                                                : undefined,
                                        }}
                                    >
                                        <NotificationCard
                                            item={item}
                                            muted={!expanded && depth > 0}
                                            showDismiss={
                                                expanded || depth === 0
                                            }
                                            onSelect={handleSelect}
                                            onDismiss={dismiss}
                                        />
                                    </li>
                                );
                            })}
                        </ol>
                    )}

                    {unread > 0 && (
                        <div className="mt-3 border-t pt-2">
                            <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                onClick={markAllRead}
                                className="h-8 w-full justify-center gap-1.5 text-xs"
                            >
                                <CheckCheck className="size-3.5" />
                                Tandai semua dibaca
                            </Button>
                        </div>
                    )}
                </div>
            </DropdownMenuContent>
        </DropdownMenu>
    );
}

function NotificationCard({
    item,
    muted,
    showDismiss,
    dismissVisible = false,
    onSelect,
    onDismiss,
}: {
    item: NotificationItem;
    /** Cards behind the front one show only their edge, so their content
     * fades out instead of poking through. */
    muted: boolean;
    showDismiss: boolean;
    /** Mobile has no hover, so its dismiss control stays visible. */
    dismissVisible?: boolean;
    onSelect: (item: NotificationItem) => void;
    onDismiss: (item: NotificationItem) => void;
}) {
    return (
        <div className="group/card relative">
            <button
                type="button"
                onClick={() => onSelect(item)}
                className={cn(
                    'flex w-full gap-3 rounded-2xl border border-border bg-card p-3.5 text-left shadow-sm transition-colors hover:bg-accent/40 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none',
                    !item.read_at && 'ring-1 ring-primary/15',
                )}
            >
                <div
                    className={cn(
                        'flex min-w-0 flex-1 gap-3 transition-opacity duration-200',
                        muted && 'opacity-0',
                    )}
                >
                    <div className="shrink-0">{iconFor(item.type)}</div>
                    <div className="min-w-0 flex-1">
                        <div className="flex items-baseline justify-between gap-2">
                            <p className="truncate text-sm font-medium text-foreground">
                                {item.title}
                            </p>
                            {item.created_at_label && (
                                <span className="shrink-0 text-xs text-muted-foreground tabular-nums">
                                    {item.created_at_label}
                                </span>
                            )}
                        </div>
                        {item.body && (
                            <p className="mt-0.5 line-clamp-2 text-sm text-muted-foreground">
                                {item.body}
                            </p>
                        )}
                    </div>
                </div>
                {!item.read_at && !muted && (
                    <span className="absolute top-3.5 right-3.5 size-2 rounded-full bg-primary" />
                )}
            </button>
            {showDismiss && (
                <button
                    type="button"
                    aria-label={`Tandai dibaca: ${item.title}`}
                    onClick={(event) => {
                        event.stopPropagation();
                        onDismiss(item);
                    }}
                    className={cn(
                        'absolute -top-2 -left-2 flex size-6 items-center justify-center rounded-full border border-border bg-background text-muted-foreground shadow-sm transition-opacity duration-150 hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none',
                        dismissVisible
                            ? 'opacity-100'
                            : 'opacity-0 group-hover/card:opacity-100 focus-visible:opacity-100',
                        muted && 'hidden',
                    )}
                >
                    <X className="size-3" />
                </button>
            )}
        </div>
    );
}
