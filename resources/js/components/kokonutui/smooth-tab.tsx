'use client';

/**
 * @author: @dorianbaffier
 * @description: Swipe Tabs
 * @version: 2.0.0
 * @date: 2026-10-14
 * @license: MIT
 * @website: https://kokonutui.com
 * @github: https://github.com/kokonut-labs/kokonutui
 */

import type { LucideIcon } from 'lucide-react';
import {
    type AnimationPlaybackControls,
    animate,
    useMotionValue,
} from 'motion/react';
import {
    type KeyboardEvent,
    type ReactNode,
    useCallback,
    useEffect,
    useId,
    useLayoutEffect,
    useRef,
    useState,
} from 'react';
import { cn } from '@/lib/utils';

/**
 * A Notionists face by Zoish (CC0), drawn by DiceBear from the name. It sits
 * over the initials, so they still show if the image can't load.
 */
const face = (name: string) =>
    `url(https://api.dicebear.com/9.x/notionists/png?seed=${encodeURIComponent(name)}&size=96&backgroundColor=e5e5e5)`;

export interface SwipeTabItem {
    id: string;
    title: string;
    /** Shown before the title in the tab. */
    icon?: LucideIcon;
    /** The panel shown for this tab. */
    content?: ReactNode;
}

export interface SmoothTabProps {
    items?: SwipeTabItem[];
    defaultTabId?: string;
    /** The selected tab id, for a controlled tab. Pair it with `onChange`. */
    value?: string;
    onChange?: (tabId: string) => void;
    className?: string;
    /** Background classes for the indicator: the one accent. */
    activeColor?: string;
    /** Text color classes for the label sitting on the indicator. */
    activeTextColor?: string;
    /** Accessible name for the tab list. */
    label?: string;
    /** Extra classes for the tab list track (background, radius). */
    trackClassName?: string;
    /** Indicator corner radius in px. Defaults to a full pill. */
    indicatorRadius?: number;
    /** Render the built-in panel (slides on tab click). Set false for tab bar only. */
    showPanel?: boolean;
}

// A panel one full width away sits at this opacity, so the neighbour reads
// as "next" while it slides in.
const NEIGHBOUR_OPACITY = 0.35;
// Just under critical damping: a firm settle, a hint of overshoot only after
// a fast flick.
const SPRING = { type: 'spring', stiffness: 420, damping: 38 } as const;
const EASE_OUT = [0.23, 1, 0.32, 1] as const;

interface TabRect {
    left: number;
    width: number;
    top: number;
    height: number;
}

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const clamp = (v: number, min: number, max: number) =>
    Math.min(Math.max(v, min), max);

/** The indicator rectangle at a fractional tab position. */
function indicatorRect(rects: TabRect[], progress: number): TabRect | null {
    const last = rects.length - 1;
    if (last < 0) {
        return null;
    }
    const p = clamp(progress, 0, last);
    const i = Math.min(Math.floor(p), Math.max(last - 1, 0));
    const a = rects[i];
    const b = rects[Math.min(i + 1, last)];
    const t = p - i;
    let left = lerp(a.left, b.left, t);
    let width = lerp(a.width, b.width, t);
    // Rubber-banding past an end: the pill presses against the wall and gives
    // on the far side instead of sliding out of the track.
    const over = progress < 0 ? -progress : progress - last;
    if (over > 0) {
        const squash = width * Math.min(over, 0.5) * 0.4;
        width -= squash;
        if (progress > last) {
            left += squash;
        }
    }
    return { left, width, top: a.top, height: a.height };
}

function Stat({ label, value }: { label: string; value: string }) {
    return (
        <div className="rounded-lg bg-zinc-100 px-3 py-2.5 dark:bg-zinc-900">
            <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                {label}
            </p>
            <p className="mt-0.5 text-sm font-medium text-zinc-900 tabular-nums dark:text-zinc-100">
                {value}
            </p>
        </div>
    );
}

const BARS = [38, 52, 44, 61, 57, 72, 66, 80, 74, 88, 69, 92];

const ACTIVITY = [
    ['Deploy #418 promoted to production', '2m'],
    ['Preview built for fix/auth-redirect', '14m'],
    ['Environment variable rotated', '1h'],
    ['Domain app.example.com verified', '3h'],
];

const MEMBERS = [
    ['AL', 'Avery Lane', 'Owner'],
    ['JR', 'Jordan Reyes', 'Admin'],
    ['SK', 'Sam Kato', 'Developer'],
    ['RM', 'Riley Moss', 'Viewer'],
];

const DEFAULT_TABS: SwipeTabItem[] = [
    {
        id: 'overview',
        title: 'Overview',
        content: (
            <div className="flex h-full flex-col gap-4">
                <div className="grid grid-cols-3 gap-2">
                    <Stat label="Requests" value="24.1k" />
                    <Stat label="Errors" value="0.12%" />
                    <Stat label="p95" value="182 ms" />
                </div>
                <div aria-hidden="true" className="flex h-24 items-end gap-1.5">
                    {BARS.map((h, i) => (
                        <span
                            className={cn(
                                'flex-1 rounded-sm',
                                i === BARS.length - 1
                                    ? 'bg-zinc-900 dark:bg-zinc-100'
                                    : 'bg-zinc-200 dark:bg-zinc-800',
                            )}
                            key={`bar-${i.toString()}`}
                            style={{ height: `${h}%` }}
                        />
                    ))}
                </div>
            </div>
        ),
    },
    {
        id: 'activity',
        title: 'Activity',
        content: (
            <ol className="flex flex-col divide-y divide-zinc-200 dark:divide-zinc-800">
                {ACTIVITY.map(([text, time]) => (
                    <li
                        className="flex items-center justify-between gap-3 py-2.5 first:pt-0"
                        key={text}
                    >
                        <span className="truncate text-sm text-zinc-700 dark:text-zinc-300">
                            {text}
                        </span>
                        <span className="shrink-0 text-xs text-zinc-400 tabular-nums">
                            {time}
                        </span>
                    </li>
                ))}
            </ol>
        ),
    },
    {
        id: 'members',
        title: 'Members',
        content: (
            <ul className="flex flex-col gap-3">
                {MEMBERS.map(([initials, name, role]) => (
                    <li className="flex items-center gap-3" key={name}>
                        <span className="relative flex size-8 shrink-0 items-center justify-center overflow-hidden rounded-full bg-zinc-100 text-[11px] font-medium text-zinc-600 dark:bg-zinc-900 dark:text-zinc-300">
                            {initials}
                            <span
                                aria-hidden="true"
                                className="absolute inset-0 rounded-full bg-cover bg-center"
                                style={{ backgroundImage: face(name) }}
                            />
                        </span>
                        <span className="flex-1 truncate text-sm text-zinc-800 dark:text-zinc-200">
                            {name}
                        </span>
                        <span className="text-xs text-zinc-500 dark:text-zinc-400">
                            {role}
                        </span>
                    </li>
                ))}
            </ul>
        ),
    },
    {
        id: 'billing',
        title: 'Billing',
        content: (
            <div className="flex h-full flex-col gap-5">
                <div className="flex items-baseline justify-between">
                    <p className="text-sm font-medium text-zinc-900 dark:text-zinc-100">
                        Pro plan
                    </p>
                    <p className="text-sm text-zinc-500 tabular-nums dark:text-zinc-400">
                        $20 / month
                    </p>
                </div>
                <div>
                    <div className="mb-1.5 flex justify-between text-xs text-zinc-500 dark:text-zinc-400">
                        <span>Bandwidth</span>
                        <span className="tabular-nums">64 / 100 GB</span>
                    </div>
                    <div className="h-1.5 overflow-hidden rounded-full bg-zinc-100 dark:bg-zinc-900">
                        <div className="h-full w-[64%] rounded-full bg-zinc-900 dark:bg-zinc-100" />
                    </div>
                </div>
                <p className="mt-auto text-xs text-zinc-500 dark:text-zinc-400">
                    Next invoice on Nov 1 · Card ending 4242
                </p>
            </div>
        ),
    },
];

export default function SmoothTab({
    items = DEFAULT_TABS,
    defaultTabId,
    value,
    onChange,
    className,
    activeColor = 'bg-zinc-900 dark:bg-zinc-100',
    activeTextColor = 'text-white dark:text-zinc-900',
    label = 'Sections',
    trackClassName,
    indicatorRadius,
    showPanel = true,
}: SmoothTabProps) {
    const count = items.length;
    const indexOf = (id: string | undefined) =>
        Math.max(
            items.findIndex((item) => item.id === id),
            0,
        );

    const [uncontrolled, setUncontrolled] = useState(() =>
        indexOf(defaultTabId),
    );
    const [activeHeight, setActiveHeight] = useState<number | null>(null);
    const selected =
        value === undefined
            ? clamp(uncontrolled, 0, Math.max(count - 1, 0))
            : indexOf(value);
    // Captured once, so React never rewrites the imperatively painted styles.
    const [initial] = useState(selected);

    // Fractional tab position: 0 … count - 1.
    // It drives the panel track, the indicator and the label clip directly,
    // so tab switches never re-render React.
    const progress = useMotionValue(selected);

    const baseId = useId();
    const tablistRef = useRef<HTMLDivElement>(null);
    const overlayRef = useRef<HTMLDivElement>(null);
    const trackRef = useRef<HTMLDivElement>(null);
    const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);
    const panelRefs = useRef<(HTMLDivElement | null)[]>([]);
    const rects = useRef<TabRect[]>([]);
    const size = useRef({ width: 0, height: 0 });
    const anim = useRef<AnimationPlaybackControls | null>(null);
    const target = useRef(selected);
    const reducedMotion = useRef(false);
    const latest = useRef({ count, items, selected, onChange });
    latest.current = { count, items, selected, onChange };

    const paint = useCallback(
        (p: number) => {
            const track = trackRef.current;
            if (track) {
                track.style.transform = `translate3d(${(-p * 100) / count}%, 0, 0)`;
            }
            panelRefs.current.forEach((panel, i) => {
                if (panel) {
                    const d = Math.min(Math.abs(p - i), 1);
                    panel.style.opacity = String(
                        1 - d * (1 - NEIGHBOUR_OPACITY),
                    );
                }
            });
            const overlay = overlayRef.current;
            const r = indicatorRect(rects.current, p);
            if (overlay && r) {
                const right = size.current.width - r.left - r.width;
                const bottom = size.current.height - r.top - r.height;
                overlay.style.clipPath = `inset(${r.top}px ${right}px ${bottom}px ${r.left}px round ${indicatorRadius ?? r.height / 2}px)`;
            }
        },
        [count, indicatorRadius],
    );

    // Measure the tabs before paint, and again on resize and font load.
    useLayoutEffect(() => {
        const tablist = tablistRef.current;
        if (!tablist) {
            return;
        }
        let alive = true;
        const measure = () => {
            if (!alive) {
                return;
            }
            // Sub-pixel rects, so the clip lines up with the labels exactly.
            // Divided by the list's scale in case an ancestor is transformed.
            const box = tablist.getBoundingClientRect();
            const ratio = box.width / (tablist.offsetWidth || 1);
            // offsetWidth is rounded: only a real transform counts as a scale.
            const scale = Math.abs(ratio - 1) < 0.01 ? 1 : ratio;
            // scrollWidth/scrollLeft are already in unscaled local coordinates, so
            // the indicator stays glued to its tab when the list scrolls sideways.
            size.current = {
                width: tablist.scrollWidth,
                height: box.height / scale,
            };
            if (overlayRef.current) {
                overlayRef.current.style.width = `${tablist.scrollWidth}px`;
            }
            rects.current = tabRefs.current.slice(0, count).map((tab) => {
                const r = tab?.getBoundingClientRect();
                return r
                    ? {
                          left:
                              (r.left - box.left) / scale + tablist.scrollLeft,
                          width: r.width / scale,
                          top: (r.top - box.top) / scale,
                          height: r.height / scale,
                      }
                    : { left: 0, width: 0, top: 0, height: 0 };
            });
            paint(progress.get());
        };
        measure();
        const observer = new ResizeObserver(measure);
        observer.observe(tablist);
        document.fonts.ready.then(measure).catch(() => undefined);
        return () => {
            alive = false;
            observer.disconnect();
        };
    }, [count, paint, progress]);

    // Only the selected panel may set the wrapper height. Every panel stays
    // mounted for the slide, so in normal flow the tallest hidden panel
    // stretched every tab and leaked scroll space below short content.
    useLayoutEffect(() => {
        if (!showPanel) {
            return;
        }
        const panel = panelRefs.current[selected];
        if (!panel) {
            return;
        }
        const measure = () => {
            setActiveHeight(panel.getBoundingClientRect().height);
        };
        measure();
        const observer = new ResizeObserver(measure);
        observer.observe(panel);
        return () => observer.disconnect();
    }, [count, selected, showPanel]);

    useEffect(() => {
        const unsubscribe = progress.on('change', paint);
        const query = window.matchMedia('(prefers-reduced-motion: reduce)');
        const sync = () => {
            reducedMotion.current = query.matches;
        };
        sync();
        query.addEventListener('change', sync);
        return () => {
            unsubscribe();
            query.removeEventListener('change', sync);
            anim.current?.stop();
        };
    }, [paint, progress]);

    /** Moves the position to a tab. `velocity` is in tabs per second. */
    const settle = useCallback(
        (
            index: number,
            opts: { instant?: boolean; velocity?: number } = {},
        ) => {
            target.current = index;
            anim.current?.stop();
            anim.current = null;
            if (opts.instant) {
                progress.jump(index);
                return;
            }
            anim.current = reducedMotion.current
                ? animate(progress, index, { duration: 0.15, ease: EASE_OUT })
                : animate(progress, index, {
                      ...SPRING,
                      velocity: opts.velocity ?? 0,
                  });
        },
        [progress],
    );

    const select = useCallback(
        (index: number, opts?: { instant?: boolean; velocity?: number }) => {
            const { count: n, items: list, selected: current } = latest.current;
            const next = clamp(index, 0, n - 1);
            settle(next, opts);
            if (next !== current) {
                setUncontrolled(next);
                latest.current.onChange?.(list[next].id);
            }
        },
        [settle],
    );

    // A controlled `value` changed from outside: follow it.
    useEffect(() => {
        if (selected !== target.current) {
            settle(selected);
        }
    }, [selected, settle]);

    const handleKeyDown = (e: KeyboardEvent<HTMLButtonElement>, i: number) => {
        const keys: Record<string, number> = {
            ArrowRight: (i + 1) % count,
            ArrowLeft: (i - 1 + count) % count,
            Home: 0,
            End: count - 1,
        };
        const next = keys[e.key];
        if (next === undefined) {
            return;
        }
        e.preventDefault();
        tabRefs.current[next]?.focus();
        // A held key repeats faster than any spring settles: jump instead.
        select(next, { instant: e.repeat });
    };

    const tabId = (i: number) => `${baseId}-tab-${i}`;
    const panelId = (i: number) => `${baseId}-panel-${i}`;

    return (
        <div className={cn('flex w-full max-w-md flex-col gap-3', className)}>
            <div className="flex justify-center">
                <div
                    aria-label={label}
                    className={cn(
                        'relative inline-flex max-w-full [scrollbar-width:none] overflow-x-auto rounded-full bg-zinc-100 p-1 dark:bg-zinc-900 [&::-webkit-scrollbar]:hidden',
                        trackClassName,
                    )}
                    ref={tablistRef}
                    role="tablist"
                >
                    {items.map((item, i) => {
                        const Icon = item.icon;
                        const isSelected = i === selected;
                        return (
                            <button
                                aria-controls={
                                    showPanel ? panelId(i) : undefined
                                }
                                aria-selected={isSelected}
                                className={cn(
                                    'relative flex shrink-0 items-center gap-1.5 rounded-full px-3.5 py-1.5 text-sm font-medium',
                                    'text-zinc-500 transition-colors duration-150 ease-out hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100',
                                    'outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-zinc-400',
                                )}
                                id={tabId(i)}
                                key={item.id}
                                onClick={() => select(i)}
                                onKeyDown={(e) => handleKeyDown(e, i)}
                                ref={(el) => {
                                    tabRefs.current[i] = el;
                                }}
                                role="tab"
                                tabIndex={isSelected ? 0 : -1}
                                type="button"
                            >
                                {Icon && (
                                    <Icon
                                        aria-hidden="true"
                                        className="size-4"
                                    />
                                )}
                                <span className="whitespace-nowrap">
                                    {item.title}
                                </span>
                            </button>
                        );
                    })}
                    {/* The same labels in the active color, clipped to the indicator,
              so each label is exactly right at every point of the slide with
              no color tween. */}
                    <div
                        aria-hidden="true"
                        className={cn(
                            'pointer-events-none absolute inset-0 flex p-1',
                            activeColor,
                        )}
                        ref={overlayRef}
                        style={{ clipPath: 'inset(0 100% 0 0)' }}
                    >
                        {items.map((item) => {
                            const Icon = item.icon;
                            return (
                                <span
                                    className={cn(
                                        'flex shrink-0 items-center gap-1.5 px-3.5 py-1.5 text-sm font-medium',
                                        activeTextColor,
                                    )}
                                    key={item.id}
                                >
                                    {Icon && <Icon className="size-4" />}
                                    <span className="whitespace-nowrap">
                                        {item.title}
                                    </span>
                                </span>
                            );
                        })}
                    </div>
                </div>
            </div>

            {showPanel && (
                <div
                    className="relative touch-pan-y overflow-hidden"
                    style={
                        activeHeight === null
                            ? undefined
                            : { height: activeHeight }
                    }
                >
                    <div
                        className="absolute inset-x-0 top-0 flex items-start will-change-transform"
                        ref={trackRef}
                        style={{
                            width: `${count * 100}%`,
                            transform: `translate3d(${(-initial * 100) / count}%, 0, 0)`,
                        }}
                    >
                        {items.map((item, i) => (
                            <div
                                aria-labelledby={tabId(i)}
                                className="outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
                                id={panelId(i)}
                                inert={i !== selected}
                                key={item.id}
                                ref={(el) => {
                                    panelRefs.current[i] = el;
                                }}
                                role="tabpanel"
                                style={{
                                    width: `${100 / count}%`,
                                    opacity:
                                        i === initial ? 1 : NEIGHBOUR_OPACITY,
                                }}
                                tabIndex={i === selected ? 0 : -1}
                            >
                                {item.content}
                            </div>
                        ))}
                    </div>
                </div>
            )}
        </div>
    );
}
