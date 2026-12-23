import {
    type KeyboardEvent,
    useEffect,
    useId,
    useLayoutEffect,
    useRef,
    useState,
} from 'react';
import { Calendar } from 'iconoir-react';
import {
    Popover,
    PopoverContent,
    PopoverTrigger,
} from '@/components/ui/popover';
import { cn } from '@/lib/utils';

const ITEM_HEIGHT = 36;
const MONTHS = [
    'Januari',
    'Februari',
    'Maret',
    'April',
    'Mei',
    'Juni',
    'Juli',
    'Agustus',
    'September',
    'Oktober',
    'November',
    'Desember',
];

type Parts = { year: number; month: number; day: number };
type Option = { value: number; label: string };

const pad = (value: number) => String(value).padStart(2, '0');
const toISO = ({ year, month, day }: Parts) =>
    `${year}-${pad(month + 1)}-${pad(day)}`;
const parseISO = (value: string | undefined): Parts | null => {
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value ?? '');
    if (!match) {
        return null;
    }
    const year = Number(match[1]);
    const month = Number(match[2]) - 1;
    const day = Number(match[3]);
    const date = new Date(year, month, day);
    if (
        date.getFullYear() !== year ||
        date.getMonth() !== month ||
        date.getDate() !== day
    ) {
        return null;
    }
    return { year, month, day };
};
const daysInMonth = (year: number, month: number) =>
    new Date(year, month + 1, 0).getDate();
const formatDate = (value: string): string => {
    const parts = parseISO(value);
    return parts
        ? `${parts.day} ${MONTHS[parts.month]} ${parts.year}`
        : '';
};
const todayParts = (): Parts => {
    const now = new Date();
    return { year: now.getFullYear(), month: now.getMonth(), day: now.getDate() };
};
const clampParts = (
    parts: Parts,
    min: Parts | null,
    max: Parts | null,
): Parts => {
    if (min && toISO(parts) < toISO(min)) {
        return min;
    }
    if (max && toISO(parts) > toISO(max)) {
        return max;
    }
    return parts;
};
const smoothBehavior = (): ScrollBehavior =>
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
        ? 'auto'
        : 'smooth';

function WheelColumn({
    wheel,
    label,
    options,
    value,
    onSelect,
}: {
    wheel: 'day' | 'month' | 'year';
    label: string;
    options: Option[];
    value: number;
    onSelect: (value: number) => void;
}) {
    const ref = useRef<HTMLDivElement>(null);
    const baseId = useId();
    const index = Math.max(
        0,
        options.findIndex((option) => option.value === value),
    );
    const activeRef = useRef(index);

    // Center the initial value before the first paint.
    useLayoutEffect(() => {
        const el = ref.current;
        if (el) {
            el.scrollTop = activeRef.current * ITEM_HEIGHT;
        }
    }, []);

    // Dialog scroll-lock blocks wheel/touch on portaled layers; keep column scrolling local.
    useEffect(() => {
        const el = ref.current;
        if (!el) {
            return;
        }
        const stopPropagation = (event: Event) => event.stopPropagation();
        el.addEventListener('wheel', stopPropagation, { passive: true });
        el.addEventListener('touchmove', stopPropagation, { passive: true });
        return () => {
            el.removeEventListener('wheel', stopPropagation);
            el.removeEventListener('touchmove', stopPropagation);
        };
    }, []);

    // Snap when another column forces the value (e.g. day clamped to month).
    useEffect(() => {
        const el = ref.current;
        if (!el || activeRef.current === index) {
            return;
        }
        activeRef.current = index;
        el.scrollTop = index * ITEM_HEIGHT;
    }, [index]);

    const choose = (next: number) => {
        const el = ref.current;
        const clamped = Math.min(Math.max(next, 0), options.length - 1);
        if (!el || clamped === activeRef.current) {
            el?.scrollTo({ top: clamped * ITEM_HEIGHT, behavior: smoothBehavior() });
            return;
        }
        activeRef.current = clamped;
        onSelect(options[clamped].value);
        el.scrollTo({ top: clamped * ITEM_HEIGHT, behavior: smoothBehavior() });
    };

    const handleScroll = () => {
        const el = ref.current;
        if (!el) {
            return;
        }
        const next = Math.min(
            options.length - 1,
            Math.max(0, Math.round(el.scrollTop / ITEM_HEIGHT)),
        );
        if (next === activeRef.current) {
            return;
        }
        activeRef.current = next;
        onSelect(options[next].value);
    };

    const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
        let next: number;
        switch (event.key) {
            case 'ArrowUp':
                next = activeRef.current - 1;
                break;
            case 'ArrowDown':
                next = activeRef.current + 1;
                break;
            case 'Home':
                next = 0;
                break;
            case 'End':
                next = options.length - 1;
                break;
            default:
                return;
        }
        event.preventDefault();
        choose(next);
    };

    return (
        <div
            className="flex min-w-0 flex-col"
            data-slot="date-wheel-column"
            data-wheel={wheel}
        >
            <span className="flex h-6 items-center justify-center text-[11px] font-medium text-muted-foreground">
                {label}
            </span>
            <div className="relative">
                <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-x-0 top-[72px] h-9 rounded-md bg-accent ring-1 ring-border/70"
                />
                <div
                    ref={ref}
                    role="listbox"
                    aria-label={label}
                    aria-activedescendant={`${baseId}-${value}`}
                    tabIndex={0}
                    data-slot="date-wheel-scroll"
                    data-wheel={wheel}
                    onScroll={handleScroll}
                    onKeyDown={handleKeyDown}
                    className="relative z-10 h-[180px] snap-y snap-mandatory overflow-y-auto overscroll-contain rounded-md py-[72px] outline-none [mask-image:linear-gradient(to_bottom,transparent,black_22%,black_78%,transparent)] [scrollbar-width:none] focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset [&::-webkit-scrollbar]:hidden"
                >
                    {options.map((option, i) => {
                        const distance = Math.abs(i - index);
                        return (
                            <div
                                key={option.value}
                                id={`${baseId}-${option.value}`}
                                role="option"
                                aria-selected={i === index}
                                data-slot="date-wheel-option"
                                onClick={() => choose(i)}
                                className={cn(
                                    'flex h-9 snap-center snap-always cursor-pointer items-center justify-center px-1 text-sm tabular-nums transition-[opacity,color] duration-150 select-none',
                                    i === index
                                        ? 'font-semibold text-foreground'
                                        : 'text-muted-foreground',
                                    distance === 0
                                        ? 'opacity-100'
                                        : distance === 1
                                          ? 'opacity-65'
                                          : 'opacity-30',
                                )}
                            >
                                {option.label}
                            </div>
                        );
                    })}
                </div>
            </div>
        </div>
    );
}

type DateWheelPickerProps = {
    id?: string;
    value: string;
    onChange: (value: string) => void;
    min?: string;
    max?: string;
    placeholder?: string;
    className?: string;
    disabled?: boolean;
    'aria-invalid'?: boolean;
    'aria-describedby'?: string;
};

export function DateWheelPicker({
    id,
    value,
    onChange,
    min,
    max,
    placeholder = 'Pilih tanggal',
    className,
    disabled = false,
    'aria-invalid': ariaInvalid,
    'aria-describedby': ariaDescribedBy,
}: DateWheelPickerProps) {
    const minParts = parseISO(min);
    const maxParts = parseISO(max);
    const today = todayParts();
    const minYear = minParts?.year ?? today.year - 5;
    const maxYear = Math.max(minYear, maxParts?.year ?? today.year);
    const contentRef = useRef<HTMLDivElement>(null);
    const [open, setOpen] = useState(false);
    const [parts, setParts] = useState<Parts>(
        clampParts(parseISO(value) ?? today, minParts, maxParts),
    );

    // Radix keeps focus on the trigger; move it into the wheel for arrow keys.
    useEffect(() => {
        if (!open) {
            return;
        }
        const frame = window.requestAnimationFrame(() => {
            contentRef.current
                ?.querySelector<HTMLElement>('[role="listbox"]')
                ?.focus();
        });
        return () => window.cancelAnimationFrame(frame);
    }, [open]);

    const handleOpenChange = (next: boolean) => {
        if (next) {
            const initial = clampParts(
                parseISO(value) ?? today,
                minParts,
                maxParts,
            );
            setParts(initial);
            if (!parseISO(value)) {
                onChange(toISO(initial));
            }
        }
        setOpen(next);
    };

    const update = (patch: Partial<Parts>) => {
        const next = { ...parts, ...patch };
        next.day = Math.min(next.day, daysInMonth(next.year, next.month));
        setParts(next);
        onChange(toISO(next));
    };

    const dayOptions: Option[] = Array.from(
        { length: daysInMonth(parts.year, parts.month) },
        (_, i) => ({ value: i + 1, label: String(i + 1) }),
    );
    const monthOptions: Option[] = MONTHS.map((label, i) => ({
        value: i,
        label,
    }));
    const yearOptions: Option[] = Array.from(
        { length: maxYear - minYear + 1 },
        (_, i) => ({
            value: minYear + i,
            label: String(minYear + i),
        }),
    );
    const formatted = formatDate(value);

    // Non-modal avoids nested modal layers locking body pointer-events on simultaneous close.
    return (
        <Popover open={open} onOpenChange={handleOpenChange}>
            <PopoverTrigger asChild>
                <button
                    id={id}
                    type="button"
                    disabled={disabled}
                    aria-label={
                        formatted
                            ? `Tanggal: ${formatted}`
                            : 'Tanggal: belum dipilih'
                    }
                    aria-invalid={ariaInvalid}
                    aria-describedby={ariaDescribedBy}
                    data-slot="date-wheel-picker-trigger"
                    className={cn(
                        'flex h-9 w-full min-w-0 items-center gap-2 rounded-md border border-input bg-transparent px-3 text-left text-base shadow-xs transition-[color,box-shadow] outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 aria-invalid:border-destructive data-[state=open]:border-ring data-[state=open]:ring-[3px] data-[state=open]:ring-ring/50 disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-50 md:text-sm',
                        !formatted && 'text-muted-foreground',
                        className,
                    )}
                >
                    <Calendar
                        className="size-4 shrink-0 text-muted-foreground"
                        aria-hidden="true"
                    />
                    <span className="truncate tabular-nums">
                        {formatted || placeholder}
                    </span>
                </button>
            </PopoverTrigger>
            <PopoverContent
                ref={contentRef}
                align="start"
                collisionPadding={12}
                data-slot="date-wheel-picker-content"
                className="pointer-events-auto z-[60] w-72 rounded-lg p-0 shadow-lg"
            >
                <div className="grid grid-cols-[1fr_1.4fr_1fr] gap-1 px-3 pb-3 pt-2">
                    <WheelColumn
                        wheel="day"
                        label="Tanggal"
                        options={dayOptions}
                        value={parts.day}
                        onSelect={(day) => update({ day })}
                    />
                    <WheelColumn
                        wheel="month"
                        label="Bulan"
                        options={monthOptions}
                        value={parts.month}
                        onSelect={(month) => update({ month })}
                    />
                    <WheelColumn
                        wheel="year"
                        label="Tahun"
                        options={yearOptions}
                        value={parts.year}
                        onSelect={(year) => update({ year })}
                    />
                </div>
            </PopoverContent>
        </Popover>
    );
}
