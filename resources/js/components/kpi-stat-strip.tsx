import {
    Tooltip,
    TooltipContent,
    TooltipTrigger,
} from '@/components/ui/tooltip';
import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

export type KpiStat = {
    label: string;
    value: number | string;
    note?: string;
    valueClass?: string;
    tip?: string;
};

const numberFormatter = new Intl.NumberFormat('id-ID');

const formatValue = (value: number | string): string =>
    typeof value === 'number' ? numberFormatter.format(value) : value;

export function KpiStatCell({ label, value, note, valueClass, tip }: KpiStat) {
    return (
        <div className="min-w-0 bg-card px-5 py-5">
            <dt className="text-xs font-medium text-muted-foreground">
                {tip ? (
                    <Tooltip>
                        <TooltipTrigger asChild>
                            <span tabIndex={0} className="cursor-help">
                                {label}
                            </span>
                        </TooltipTrigger>
                        <TooltipContent side="top" className="max-w-xs">
                            {tip}
                        </TooltipContent>
                    </Tooltip>
                ) : (
                    label
                )}
            </dt>
            <dd className="mt-3">
                <span
                    className={cn(
                        'text-3xl leading-none font-semibold tracking-tight tabular-nums',
                        valueClass,
                    )}
                >
                    {formatValue(value)}
                </span>
                {note && (
                    <span className="mt-2 block text-xs leading-relaxed text-muted-foreground">
                        {note}
                    </span>
                )}
            </dd>
        </div>
    );
}

export type KpiStatCardProps = {
    label: string;
    value: number | string;
    icon?: ReactNode;
    unit?: string;
    bars?: number[];
    footerNote: string;
    footerValue?: string;
    footerTone?: 'good' | 'warn' | 'danger' | 'muted';
    tip?: string;
    valueClass?: string;
    chartTone?: 'good' | 'warn' | 'danger' | 'muted';
    variant?: 'sparkline' | 'donut' | 'bars' | 'share';
    percent?: number;
};

function KpiSparkline({ values }: { values: number[] }) {
    const points = values.length > 0 ? values : [0];
    const max = Math.max(0, ...points);
    const stepX = points.length > 1 ? 100 / (points.length - 1) : 0;
    const coords: Array<[number, number]> = points.map((v, i) => [
        points.length > 1 ? i * stepX : 50,
        max > 0 ? 58 - (v / max) * 48 : 34,
    ]);
    const line = coords.map(([x, y]) => x + ',' + y).join(' ');
    const maxIndex = points.indexOf(max);
    const maxX = points.length > 1 ? maxIndex * stepX : 50;
    const maxY = max > 0 ? 10 : 34;

    return (
        <div className="relative text-foreground" aria-hidden="true">
            <svg
                viewBox="0 0 100 64"
                preserveAspectRatio="none"
                className="h-8 w-full"
            >
                <polygon
                    points={'0,64 ' + line + ' 100,64'}
                    fill="currentColor"
                    fillOpacity={0.08}
                />
                <polyline
                    points={line}
                    fill="none"
                    stroke="currentColor"
                    strokeWidth={2}
                    strokeLinejoin="round"
                    strokeLinecap="round"
                    vectorEffect="non-scaling-stroke"
                />
            </svg>
            <span
                className="absolute size-1.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-foreground"
                style={{
                    left: maxX + '%',
                    top: (maxY / 64) * 100 + '%',
                }}
            />
        </div>
    );
}

type KpiChartTone = 'good' | 'warn' | 'danger' | 'muted';

const chartToneRing: Record<KpiChartTone, string> = {
    good: 'text-emerald-500',
    warn: 'text-amber-500',
    danger: 'text-rose-500',
    muted: 'text-muted-foreground',
};

const chartToneFill: Record<KpiChartTone, string> = {
    good: 'bg-emerald-500',
    warn: 'bg-amber-500',
    danger: 'bg-rose-500',
    muted: 'bg-muted-foreground/60',
};

const chartToneText: Record<KpiChartTone, string> = {
    good: 'text-emerald-600 dark:text-emerald-400',
    warn: 'text-amber-600 dark:text-amber-400',
    danger: 'text-rose-600 dark:text-rose-400',
    muted: 'text-muted-foreground',
};

function KpiDonut({
    percent,
    tone = 'good',
}: {
    percent: number;
    tone?: KpiChartTone;
}) {
    const radius = 15.5;
    const circumference = 2 * Math.PI * radius;
    const clamped = Math.min(100, Math.max(0, percent));

    return (
        <div className="relative size-11 shrink-0" aria-hidden="true">
            <svg viewBox="0 0 36 36" className="size-11 -rotate-90">
                <circle
                    cx="18"
                    cy="18"
                    r={radius}
                    fill="none"
                    strokeWidth={4}
                    style={{ stroke: 'var(--muted)' }}
                />
                <circle
                    cx="18"
                    cy="18"
                    r={radius}
                    fill="none"
                    stroke="currentColor"
                    strokeWidth={4}
                    strokeLinecap="round"
                    className={chartToneRing[tone]}
                    style={{
                        strokeDasharray:
                            (clamped / 100) * circumference +
                            ' ' +
                            circumference,
                    }}
                />
            </svg>
            <span className="absolute inset-0 flex items-center justify-center text-[10px] font-semibold tabular-nums">
                {Math.round(clamped)}%
            </span>
        </div>
    );
}

function KpiBars({ values }: { values: number[] }) {
    const max = Math.max(0, ...values);
    const displayBars = values.length > 0 ? values : [0, 0, 0, 0, 0];

    return (
        <div
            aria-hidden="true"
            className="flex h-9 min-w-10 flex-1 items-end justify-end gap-[3px]"
        >
            {displayBars.map((barValue, index) => (
                <span
                    key={index}
                    className={cn(
                        'max-w-[5px] min-w-[2px] flex-1 rounded-full',
                        barValue === max && max > 0
                            ? 'bg-foreground'
                            : 'bg-muted-foreground/30',
                    )}
                    style={{
                        height:
                            (max > 0
                                ? Math.max(18, (barValue / max) * 100)
                                : 18) + '%',
                    }}
                />
            ))}
        </div>
    );
}

function KpiShare({
    percent,
    tone = 'good',
}: {
    percent: number;
    tone?: KpiChartTone;
}) {
    const clamped = Math.min(100, Math.max(0, percent));

    return (
        <div className="flex items-center gap-2" aria-hidden="true">
            <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-muted">
                <div
                    className={'h-full rounded-full ' + chartToneFill[tone]}
                    style={{ width: clamped + '%' }}
                />
            </div>
            <span
                className={cn(
                    'text-[11px] font-semibold tabular-nums',
                    chartToneText[tone],
                )}
            >
                {Math.round(clamped)}%
            </span>
        </div>
    );
}

export function KpiStatCard({
    label,
    value,
    unit,
    bars = [],
    footerNote,
    footerValue,
    footerTone = 'muted',
    tip,
    valueClass,
    chartTone,
    icon,
    variant = 'bars',
    percent = 0,
}: KpiStatCardProps) {
    const resolvedChartTone = chartTone ?? footerTone;

    const rightChart =
        variant === 'donut' ? (
            <KpiDonut percent={percent} tone={resolvedChartTone} />
        ) : variant === 'bars' ? (
            <KpiBars values={bars} />
        ) : null;
    const bottomChart =
        variant === 'sparkline' ? (
            <KpiSparkline values={bars} />
        ) : variant === 'share' ? (
            <KpiShare percent={percent} tone={resolvedChartTone} />
        ) : null;

    const card = (
        <div
            tabIndex={tip ? 0 : undefined}
            className={cn(
                'flex flex-col rounded-xl border border-border bg-card p-4 shadow-xs',
                tip &&
                    'cursor-help focus-visible:ring-2 focus-visible:ring-ring/50 focus-visible:outline-none',
            )}
        >
            <p className="flex items-center gap-1.5 text-[11px] font-medium tracking-wider text-muted-foreground uppercase">
                {icon}
                {label}
            </p>
            <div className="mt-2 flex items-center justify-between gap-3">
                <p className="min-w-0 leading-none break-words">
                    <span
                        className={cn(
                            'font-semibold tracking-tight tabular-nums',
                            typeof value === 'string' && value.length > 7
                                ? 'text-xl'
                                : 'text-[26px]',
                            valueClass,
                        )}
                    >
                        {formatValue(value)}
                    </span>
                    {unit && (
                        <span className="ml-1.5 text-xs text-muted-foreground">
                            {unit}
                        </span>
                    )}
                </p>
                {rightChart}
            </div>
            {bottomChart && <div className="mt-3">{bottomChart}</div>}
            <div className="flex-1" aria-hidden="true" />
            <div className="mt-3 flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5 border-t border-border/70 pt-2.5 text-[11px]">
                <span className="min-w-0 text-muted-foreground">
                    {footerNote}
                </span>
                {footerValue && (
                    <span
                        className={cn(
                            'min-w-0 font-medium tabular-nums',
                            footerTone === 'good' &&
                                'text-emerald-600 dark:text-emerald-400',
                            footerTone === 'warn' &&
                                'text-amber-600 dark:text-amber-400',
                            footerTone === 'danger' &&
                                'text-rose-600 dark:text-rose-400',
                            footerTone === 'muted' && 'text-muted-foreground',
                        )}
                    >
                        {footerValue}
                    </span>
                )}
            </div>
        </div>
    );

    if (!tip) {
        return card;
    }

    return (
        <Tooltip>
            <TooltipTrigger asChild>{card}</TooltipTrigger>
            <TooltipContent side="top" className="max-w-xs">
                {tip}
            </TooltipContent>
        </Tooltip>
    );
}
