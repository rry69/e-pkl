import { useState } from 'react';
import { CalendarDays, ChevronLeft, ChevronRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
    Popover,
    PopoverContent,
    PopoverTrigger,
} from '@/components/ui/popover';
import { cn } from '@/lib/utils';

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
const WEEKDAYS = ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'];

const toISO = (date: Date): string =>
    `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;

const parseISO = (value: string | undefined): Date | null => {
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value ?? '');
    return match
        ? new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]))
        : null;
};

const formatISO = (value: string | undefined): string => {
    const date = parseISO(value);
    return date
        ? `${date.getDate()} ${MONTHS[date.getMonth()]} ${date.getFullYear()}`
        : '';
};

type DatePickerProps = {
    id?: string;
    value: string;
    onChange: (value: string) => void;
    max?: string;
    placeholder?: string;
    className?: string;
};

export function DatePicker({
    id,
    value,
    onChange,
    max,
    placeholder = 'Pilih tanggal',
    className,
}: DatePickerProps) {
    const selected = parseISO(value);
    const today = new Date();
    const [month, setMonth] = useState<Date>(
        () =>
            new Date(
                (selected ?? today).getFullYear(),
                (selected ?? today).getMonth(),
                1,
            ),
    );
    const [open, setOpen] = useState(false);

    const offset = (month.getDay() + 6) % 7; // Monday-first grid
    const daysInMonth = new Date(
        month.getFullYear(),
        month.getMonth() + 1,
        0,
    ).getDate();
    const cells: Array<Date | null> = [
        ...Array<null>(offset).fill(null),
        ...Array.from(
            { length: daysInMonth },
            (_, i) => new Date(month.getFullYear(), month.getMonth(), i + 1),
        ),
    ];
    const nextDisabled =
        max !== undefined &&
        toISO(new Date(month.getFullYear(), month.getMonth() + 1, 1)) > max;

    const goToMonth = (delta: number) =>
        setMonth(
            (current) =>
                new Date(current.getFullYear(), current.getMonth() + delta, 1),
        );

    const pick = (day: Date) => {
        onChange(toISO(day));
        setOpen(false);
    };

    return (
        <Popover open={open} onOpenChange={setOpen}>
            <PopoverTrigger asChild>
                <Button
                    id={id}
                    type="button"
                    variant="outline"
                    className={cn(
                        'w-full justify-start gap-2 px-3 font-normal',
                        !selected && 'text-muted-foreground',
                        className,
                    )}
                >
                    <CalendarDays
                        className="size-4 text-muted-foreground"
                        aria-hidden="true"
                    />
                    {formatISO(value) || placeholder}
                </Button>
            </PopoverTrigger>
            <PopoverContent align="start" className="w-auto p-3">
                <div className="flex items-center justify-between gap-2 pb-2">
                    <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="size-7"
                        aria-label="Bulan sebelumnya"
                        onClick={() => goToMonth(-1)}
                    >
                        <ChevronLeft className="size-4" aria-hidden="true" />
                    </Button>
                    <p className="text-sm font-medium" aria-live="polite">
                        {MONTHS[month.getMonth()]} {month.getFullYear()}
                    </p>
                    <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="size-7"
                        aria-label="Bulan berikutnya"
                        disabled={nextDisabled}
                        onClick={() => goToMonth(1)}
                    >
                        <ChevronRight className="size-4" aria-hidden="true" />
                    </Button>
                </div>

                <div className="grid grid-cols-7 gap-0.5 text-center text-xs text-muted-foreground">
                    {WEEKDAYS.map((day) => (
                        <span key={day} className="py-1">
                            {day}
                        </span>
                    ))}
                </div>

                <div className="grid grid-cols-7 gap-0.5">
                    {cells.map((day, index) => {
                        if (day === null) {
                            return <span key={`empty-${index}`} />;
                        }

                        const iso = toISO(day);
                        const isSelected = iso === value;
                        const isToday = iso === toISO(today);

                        return (
                            <Button
                                key={iso}
                                type="button"
                                variant={isSelected ? 'default' : 'ghost'}
                                size="icon"
                                className={cn(
                                    'size-8 text-sm font-normal tabular-nums',
                                    isToday &&
                                        !isSelected &&
                                        'ring-1 ring-ring/50 ring-inset',
                                )}
                                disabled={max !== undefined && iso > max}
                                aria-pressed={isSelected}
                                aria-label={`${day.getDate()} ${MONTHS[day.getMonth()]} ${day.getFullYear()}`}
                                onClick={() => pick(day)}
                            >
                                {day.getDate()}
                            </Button>
                        );
                    })}
                </div>
            </PopoverContent>
        </Popover>
    );
}
