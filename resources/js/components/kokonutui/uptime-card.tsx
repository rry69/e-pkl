'use client';

/**
 * @author: @dorianbaffier
 * @description: Uptime Card
 * @version: 1.0.0
 * @date: 2026-10-15
 * @license: MIT
 * @website: https://kokonutui.com
 * @github: https://github.com/kokonut-labs/kokonutui
 */

import { CheckCircle, WarningTriangle, Xmark } from 'iconoir-react';
import {
    type KeyboardEvent,
    type PointerEvent,
    useCallback,
    useEffect,
    useMemo,
    useRef,
    useState,
} from 'react';
import { cn } from '@/lib/utils';

// How much wider the bar under the pointer gets, and how far the swell
// spreads, in bars.
const MAGNIFY = 5;
const SPREAD = 2.4;
// Bars ease toward their width at this rate, per second.
const EASE = 18;
const DAY = 86_400_000;

export type DayStatus = 'up' | 'degraded' | 'down' | 'none';

export interface IncidentUpdate {
    /** HH:MM, local to the status page. */
    time: string;
    label: string;
    note?: string;
}

export interface Incident {
    title: string;
    status: Exclude<DayStatus, 'up' | 'none'>;
    /** Minutes of impact that day. */
    minutes: number;
    updates: IncidentUpdate[];
}

export interface UptimeService {
    name: string;
    /** Incidents by day index, 0 being the oldest day shown. */
    incidents?: Record<number, Incident>;
    /** Days with no data (before the service existed), from the start. */
    missing?: number;
}

export interface UptimeCardProps {
    title?: string;
    services?: UptimeService[];
    days?: number;
    /** The last day shown, as YYYY-MM-DD. */
    endDate?: string;
    className?: string;
}

const DEFAULT_SERVICES: UptimeService[] = [
    {
        name: 'API',
        incidents: {
            19: {
                title: 'Elevated error rates on writes',
                status: 'degraded',
                minutes: 18,
                updates: [
                    {
                        time: '14:02',
                        label: 'Investigating',
                        note: '5xx on POST rose to 2%.',
                    },
                    {
                        time: '14:11',
                        label: 'Identified',
                        note: 'A bad config push to one region.',
                    },
                    {
                        time: '14:20',
                        label: 'Resolved',
                        note: 'Rolled back; error rates normal.',
                    },
                ],
            },
            84: {
                title: 'Slow responses in eu-west',
                status: 'degraded',
                minutes: 23,
                updates: [
                    {
                        time: '09:41',
                        label: 'Investigating',
                        note: 'p95 latency up 3x in eu-west.',
                    },
                    {
                        time: '09:52',
                        label: 'Monitoring',
                        note: 'Added capacity to the pool.',
                    },
                    { time: '10:04', label: 'Resolved' },
                ],
            },
        },
    },
    {
        name: 'Dashboard',
        incidents: {
            43: {
                title: 'Charts failed to load',
                status: 'degraded',
                minutes: 12,
                updates: [
                    { time: '18:30', label: 'Investigating' },
                    {
                        time: '18:42',
                        label: 'Resolved',
                        note: 'A CDN cache rule was reverted.',
                    },
                ],
            },
        },
    },
    {
        name: 'Webhooks',
        incidents: {
            69: {
                title: 'Deliveries delayed',
                status: 'down',
                minutes: 48,
                updates: [
                    {
                        time: '02:15',
                        label: 'Investigating',
                        note: 'The delivery queue stopped draining.',
                    },
                    {
                        time: '02:38',
                        label: 'Identified',
                        note: 'A worker deploy failed health checks.',
                    },
                    {
                        time: '03:03',
                        label: 'Resolved',
                        note: 'Backlog delivered in order.',
                    },
                ],
            },
        },
    },
    {
        name: 'Database',
        missing: 6,
        incidents: {
            27: {
                title: 'Failover to replica',
                status: 'down',
                minutes: 9,
                updates: [
                    {
                        time: '22:07',
                        label: 'Investigating',
                        note: 'Primary stopped accepting writes.',
                    },
                    {
                        time: '22:16',
                        label: 'Resolved',
                        note: 'Promoted the replica; no data lost.',
                    },
                ],
            },
        },
    },
];

const clamp = (v: number, lo: number, hi: number) =>
    Math.min(hi, Math.max(lo, v));

const formatDay = (ms: number) =>
    new Date(ms).toLocaleDateString('id-ID', {
        weekday: 'short',
        month: 'short',
        day: 'numeric',
        timeZone: 'UTC',
    });

function statusOf(service: UptimeService, day: number): DayStatus {
    if (day < (service.missing ?? 0)) {
        return 'none';
    }
    return service.incidents?.[day]?.status ?? 'up';
}

/** Downtime counts in full, degraded time at half. */
function uptimeOf(service: UptimeService, days: number) {
    const tracked = days - (service.missing ?? 0);
    let lost = 0;
    for (const incident of Object.values(service.incidents ?? {})) {
        lost += incident.minutes * (incident.status === 'down' ? 1 : 0.5);
    }
    return 100 * (1 - lost / (tracked * 1440));
}

/** Target widths: a swell around the focus, flat without one. */
function swell(count: number, focus: number | null, out: Float64Array) {
    for (let i = 0; i < count; i++) {
        out[i] =
            focus === null
                ? 1
                : 1 + MAGNIFY * Math.exp(-(((i - focus) / SPREAD) ** 2));
    }
    return out;
}

/** The bar under x (0 to 1) when bars have these widths. */
function barAt(weights: Float64Array, x: number) {
    let total = 0;
    for (const w of weights) {
        total += w;
    }
    let at = x * total;
    for (let i = 0; i < weights.length; i++) {
        at -= weights[i];
        if (at <= 0) {
            return i;
        }
    }
    return weights.length - 1;
}

function describeServiceDay(service: UptimeService, day: number) {
    if (day < (service.missing ?? 0)) {
        return `${service.name} — belum ada data presensi`;
    }
    const incident = service.incidents?.[day];
    if (!incident) {
        return `${service.name} — tidak ada keterlambatan atau anomali tercatat`;
    }
    if (incident.status === 'down') {
        return `${service.name} — ada anomali lokasi/GPS (check-in di luar radius DUDI)`;
    }
    return `${service.name} — ada peserta yang terlambat check-in`;
}

const BAR_COLOR: Record<DayStatus, string> = {
    up: 'bg-emerald-500 dark:bg-emerald-400',
    degraded: 'bg-amber-400 dark:bg-amber-300',
    down: 'bg-rose-500 dark:bg-rose-400',
    none: 'bg-muted',
};

const STATUS_TEXT: Record<DayStatus, string> = {
    up: 'Normal',
    degraded: 'Terlambat',
    down: 'Anomali',
    none: 'Tanpa data',
};

interface CellTarget {
    row: number;
    day: number;
}

function makeRowBuffers(rows: number, days: number) {
    return Array.from({ length: rows }, () => new Float64Array(days).fill(1));
}

export default function UptimeCard({
    title = 'System status',
    services = DEFAULT_SERVICES,
    days = 90,
    endDate = '2026-10-14',
    className,
}: UptimeCardProps) {
    const [active, setActive] = useState<CellTarget | null>(null);
    const [pinned, setPinned] = useState<CellTarget | null>(null);
    const barsRef = useRef<HTMLDivElement>(null);
    const touchRowRef = useRef<number | null>(null);
    const sim = useRef({
        weights: makeRowBuffers(services.length, days),
        target: makeRowBuffers(services.length, days),
        raf: 0,
        last: 0,
        reduceMotion: false,
    });
    if (
        sim.current.weights.length !== services.length ||
        (sim.current.weights[0]?.length ?? 0) !== days
    ) {
        sim.current.weights = makeRowBuffers(services.length, days);
        sim.current.target = makeRowBuffers(services.length, days);
    }

    const end = Date.parse(`${endDate}T00:00:00Z`);
    const dateOf = useCallback(
        (day: number) => end - (days - 1 - day) * DAY,
        [end, days],
    );
    const uptimes = useMemo(
        () => services.map((s) => uptimeOf(s, days)),
        [services, days],
    );
    const openIssues = services.filter(
        (s) =>
            statusOf(s, days - 1) !== 'up' && statusOf(s, days - 1) !== 'none',
    );

    // Widths are written straight to the bars, one flex-grow per bar per row.
    const paint = useCallback(() => {
        const rows =
            barsRef.current?.querySelectorAll<HTMLElement>('[data-row]');
        const { weights } = sim.current;
        rows?.forEach((rowEl, rowIdx) => {
            const rowWeights = weights[rowIdx];
            if (!rowWeights) {
                return;
            }
            const bars = rowEl.children;
            for (let i = 0; i < bars.length; i++) {
                (bars[i] as HTMLElement).style.flexGrow =
                    rowWeights[i].toFixed(3);
            }
        });
    }, []);

    const tick = useCallback(
        (now: number) => {
            const s = sim.current;
            s.raf = 0;
            const dt = s.last
                ? Math.min((now - s.last) / 1000, 1 / 30)
                : 1 / 60;
            s.last = now;
            const k = 1 - Math.exp(-EASE * dt);
            let moving = false;
            for (let r = 0; r < s.weights.length; r++) {
                const w = s.weights[r];
                const t = s.target[r];
                for (let i = 0; i < w.length; i++) {
                    const gap = t[i] - w[i];
                    if (Math.abs(gap) > 0.002) {
                        w[i] += gap * k;
                        moving = true;
                    } else {
                        w[i] = t[i];
                    }
                }
            }
            paint();
            if (moving) {
                s.raf = requestAnimationFrame(tick);
            } else {
                s.last = 0;
            }
        },
        [paint],
    );

    const focusOn = useCallback(
        (focus: CellTarget | null) => {
            const s = sim.current;
            for (let r = 0; r < s.target.length; r++) {
                swell(
                    days,
                    focus && focus.row === r ? focus.day : null,
                    s.target[r],
                );
            }
            if (s.reduceMotion) {
                for (let r = 0; r < s.weights.length; r++) {
                    s.weights[r].set(s.target[r]);
                }
                paint();
            } else if (!s.raf) {
                s.raf = requestAnimationFrame(tick);
            }
        },
        [days, paint, tick],
    );

    useEffect(() => {
        const s = sim.current;
        s.reduceMotion = window.matchMedia(
            '(prefers-reduced-motion: reduce)',
        ).matches;
        return () => cancelAnimationFrame(s.raf);
    }, []);

    /** Locate row index and day index under the pointer. */
    const cellAt = (
        clientX: number,
        clientY: number,
        lockedRow: number | null = null,
    ): CellTarget | null => {
        const rows =
            barsRef.current?.querySelectorAll<HTMLElement>('[data-row]');
        if (!rows || rows.length === 0) {
            return null;
        }

        let row = lockedRow;
        let rowRect: DOMRect | null = null;

        if (row !== null && rows[row]) {
            rowRect = rows[row].getBoundingClientRect();
        } else {
            for (let i = 0; i < rows.length; i++) {
                const rect = rows[i].getBoundingClientRect();
                if (clientY >= rect.top - 2 && clientY <= rect.bottom + 2) {
                    row = i;
                    rowRect = rect;
                    break;
                }
            }
        }

        if (row === null || !rowRect || rowRect.width === 0) {
            return null;
        }

        const x = clamp((clientX - rowRect.left) / rowRect.width, 0, 1);
        const probe = new Float64Array(days);
        let day = Math.round(x * (days - 1));
        // Centre the swell on the bar that ends up under the pointer.
        for (let pass = 0; pass < 3; pass++) {
            day = barAt(swell(days, day, probe), x);
        }
        return { row, day };
    };

    const handlePointerMove = (event: PointerEvent<HTMLDivElement>) => {
        if (
            event.pointerType !== 'mouse' &&
            !event.currentTarget.hasPointerCapture(event.pointerId)
        ) {
            return;
        }
        const target = cellAt(
            event.clientX,
            event.clientY,
            event.pointerType === 'mouse' ? null : touchRowRef.current,
        );
        if (!target) {
            if (active !== null) {
                setActive(null);
                focusOn(pinned);
            }
            return;
        }
        if (active && active.row === target.row && active.day === target.day) {
            return;
        }
        setActive(target);
        focusOn(target);
    };

    const handlePointerDown = (event: PointerEvent<HTMLDivElement>) => {
        if (event.pointerType === 'mouse' && event.button !== 0) {
            return;
        }
        const target = cellAt(event.clientX, event.clientY);
        if (!target) {
            return;
        }
        if (event.pointerType !== 'mouse') {
            touchRowRef.current = target.row;
            event.currentTarget.setPointerCapture(event.pointerId);
        }
        setActive(target);
        focusOn(target);
    };

    const handleClick = () => {
        if (active !== null) {
            setPinned((p) =>
                p && p.row === active.row && p.day === active.day
                    ? null
                    : active,
            );
        }
    };

    const leave = () => {
        touchRowRef.current = null;
        setActive(null);
        focusOn(pinned);
    };

    const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
        const from = active ?? pinned ?? { row: 0, day: days - 1 };
        if (event.key === 'Enter' || event.key === ' ') {
            event.preventDefault();
            setPinned((p) =>
                p && p.row === from.row && p.day === from.day ? null : from,
            );
            return;
        }
        if (event.key === 'Escape') {
            setPinned(null);
            setActive(null);
            focusOn(null);
            return;
        }

        let next: CellTarget | null = null;
        if (event.key === 'ArrowLeft') {
            next = { row: from.row, day: clamp(from.day - 1, 0, days - 1) };
        } else if (event.key === 'ArrowRight') {
            next = { row: from.row, day: clamp(from.day + 1, 0, days - 1) };
        } else if (event.key === 'Home') {
            next = { row: from.row, day: 0 };
        } else if (event.key === 'End') {
            next = { row: from.row, day: days - 1 };
        } else if (event.key === 'ArrowUp') {
            next = {
                row: clamp(from.row - 1, 0, Math.max(0, services.length - 1)),
                day: from.day,
            };
        } else if (event.key === 'ArrowDown') {
            next = {
                row: clamp(from.row + 1, 0, Math.max(0, services.length - 1)),
                day: from.day,
            };
        }

        if (!next) {
            return;
        }
        event.preventDefault();
        setActive(next);
        focusOn(next);
    };

    const shown = active ?? pinned;
    const shownService = shown ? services[shown.row] : undefined;
    const summary =
        shown && shownService
            ? `${formatDay(dateOf(shown.day))} · ${describeServiceDay(shownService, shown.day)}`
            : 'Arahkan kursor ke kotak untuk melihat keterangan hari itu';
    // The log keeps showing the last pinned cell while it collapses.
    const lastPinned = useRef<CellTarget | null>(null);
    if (pinned !== null) {
        lastPinned.current = pinned;
    }
    const logTarget = pinned ?? lastPinned.current;
    const logService = logTarget ? services[logTarget.row] : undefined;
    const logIncident =
        logTarget && logService
            ? logService.incidents?.[logTarget.day]
            : undefined;

    return (
        <div
            className={cn(
                'w-full max-w-xl rounded-3xl border border-border bg-card p-5 text-card-foreground shadow-sm select-none',
                className,
            )}
        >
            <div className="flex items-center justify-between gap-4">
                <p className="text-sm font-medium">{title}</p>
                {openIssues.length ? (
                    <p className="flex items-center gap-1.5 text-sm text-amber-600 dark:text-amber-400">
                        <WarningTriangle aria-hidden className="size-4" />
                        {openIssues.length} DUDI ada catatan hari ini
                    </p>
                ) : (
                    <p className="flex items-center gap-1.5 text-sm text-emerald-600 dark:text-emerald-400">
                        <CheckCircle aria-hidden className="size-4" />
                        Tidak ada masalah tercatat hari ini
                    </p>
                )}
            </div>
            <p
                aria-live="polite"
                className="mt-1 truncate text-sm text-muted-foreground tabular-nums"
            >
                {summary}
            </p>

            <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-muted-foreground">
                <span className="inline-flex items-center gap-1.5">
                    <span
                        className={cn('size-2.5 rounded-[2px]', BAR_COLOR.up)}
                    />
                    Tidak ada keterlambatan / anomali tercatat
                </span>
                <span className="inline-flex items-center gap-1.5">
                    <span
                        className={cn(
                            'size-2.5 rounded-[2px]',
                            BAR_COLOR.degraded,
                        )}
                    />
                    Ada peserta terlambat
                </span>
                <span className="inline-flex items-center gap-1.5">
                    <span
                        className={cn('size-2.5 rounded-[2px]', BAR_COLOR.down)}
                    />
                    Ada anomali lokasi / GPS
                </span>
            </div>

            <div
                aria-label={`Status presensi harian ${days} hari terakhir. Gunakan tombol panah kiri/kanan untuk pindah hari, atas/bawah untuk pindah DUDI, dan Enter untuk melihat detail.`}
                aria-valuemax={days}
                aria-valuemin={1}
                aria-valuenow={(shown?.day ?? days - 1) + 1}
                aria-valuetext={summary}
                className="mt-4 cursor-pointer touch-pan-y rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
                onBlur={() => {
                    if (active !== null) {
                        leave();
                    }
                }}
                onClick={handleClick}
                onKeyDown={handleKeyDown}
                onLostPointerCapture={(event) => {
                    // A touch's implicit capture on the bar it started on moves to this
                    // element on pointerdown; that bubbling event is not the end.
                    if (event.target === event.currentTarget) {
                        leave();
                    }
                }}
                onPointerDown={handlePointerDown}
                onPointerLeave={(event) => {
                    if (event.pointerType === 'mouse') {
                        leave();
                    }
                }}
                onPointerMove={handlePointerMove}
                ref={barsRef}
                role="slider"
                tabIndex={0}
            >
                {services.map((service, row) => (
                    <div className={cn(row > 0 && 'mt-3')} key={service.name}>
                        <div className="mb-1.5 flex justify-between text-xs">
                            <span className="font-medium">{service.name}</span>
                            <span className="text-muted-foreground tabular-nums">
                                {uptimes[row].toFixed(2)}%
                            </span>
                        </div>
                        <div className="flex h-7 gap-px sm:gap-[2px]" data-row>
                            {Array.from({ length: days }, (_, day) => {
                                const status = statusOf(service, day);
                                const isRowActive = shown?.row === row;
                                const lit = isRowActive && day === shown?.day;
                                return (
                                    <div
                                        className={cn(
                                            'min-w-0 basis-0 rounded-[2px] transition-opacity duration-150 ease-out',
                                            BAR_COLOR[status],
                                            isRowActive && !lit && 'opacity-60',
                                        )}
                                        // biome-ignore lint/suspicious/noArrayIndexKey: one bar per day, never reordered
                                        key={day}
                                        style={{ flexGrow: 1 }}
                                    />
                                );
                            })}
                        </div>
                    </div>
                ))}
                <div className="mt-2 flex justify-between text-xs text-muted-foreground">
                    <span>{days} hari lalu</span>
                    <span>Hari ini</span>
                </div>
            </div>

            {/* A pinned day opens its detail log for that DUDI. */}
            <div
                className={cn(
                    'grid transition-[grid-template-rows,opacity] duration-[260ms] ease-[cubic-bezier(0.23,1,0.32,1)]',
                    pinned === null
                        ? 'grid-rows-[0fr] opacity-0'
                        : 'grid-rows-[1fr] opacity-100',
                )}
                inert={pinned === null}
            >
                <div className="overflow-hidden">
                    {logTarget !== null && logService && (
                        <div className="mt-4 rounded-2xl border border-border bg-muted/40 p-4">
                            <div className="flex items-center justify-between">
                                <p className="text-sm font-medium">
                                    {formatDay(dateOf(logTarget.day))} ·{' '}
                                    {logService.name}
                                </p>
                                <button
                                    aria-label="Tutup detail"
                                    className="rounded-full p-1 text-muted-foreground transition-colors duration-150 ease-out outline-none hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
                                    onClick={() => {
                                        setPinned(null);
                                        focusOn(null);
                                    }}
                                    type="button"
                                >
                                    <Xmark aria-hidden className="size-3.5" />
                                </button>
                            </div>
                            {!logIncident ? (
                                <p className="mt-1 text-sm text-muted-foreground">
                                    Tidak ada keterlambatan atau anomali
                                    presensi yang tercatat untuk{' '}
                                    {logService.name} pada tanggal ini.
                                </p>
                            ) : (
                                <div className="mt-3">
                                    <p className="flex flex-wrap items-center gap-2 text-sm">
                                        <span
                                            className={cn(
                                                'rounded-full px-2 py-0.5 text-[11px] font-medium',
                                                logIncident.status === 'down'
                                                    ? 'bg-rose-100 text-rose-700 dark:bg-rose-500/15 dark:text-rose-300'
                                                    : 'bg-amber-100 text-amber-800 dark:bg-amber-400/15 dark:text-amber-200',
                                            )}
                                        >
                                            {STATUS_TEXT[logIncident.status]}
                                        </span>
                                        <span className="font-medium">
                                            {logService.name}
                                        </span>
                                        <span className="text-muted-foreground">
                                            {logIncident.title}
                                        </span>
                                    </p>
                                    <ol className="mt-2.5 ml-1 border-l border-border">
                                        {logIncident.updates.map((update) => (
                                            <li
                                                className="relative pb-2.5 pl-4 text-sm last:pb-0"
                                                key={`${update.time}-${update.label}`}
                                            >
                                                <span className="absolute top-[7px] -left-[3.5px] size-1.5 rounded-full bg-muted-foreground" />
                                                <span className="font-medium">
                                                    {update.label}
                                                </span>
                                                {update.note && (
                                                    <span className="text-zinc-500 dark:text-zinc-400">
                                                        {' — '}
                                                        {update.note}
                                                    </span>
                                                )}
                                            </li>
                                        ))}
                                    </ol>
                                </div>
                            )}
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}
