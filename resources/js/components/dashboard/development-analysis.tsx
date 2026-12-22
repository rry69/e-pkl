import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link, router } from '@inertiajs/react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import Counter from '@/components/animata/text/counter';
import {
    ArrowUpRight,
    Eye,
    Filter,
    MoreHoriz,
    NavArrowLeft,
    NavArrowRight,
} from 'iconoir-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import SectionHeader from '@/components/dashboard/section-header';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { Empty, EmptyDescription, EmptyHeader } from '@/components/ui/empty';
import {
    Pagination,
    PaginationContent,
    PaginationItem,
    PaginationLink,
} from '@/components/ui/pagination';
import { Progress } from '@/components/ui/progress';
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from '@/components/ui/table';
import {
    Tooltip,
    TooltipContent,
    TooltipTrigger,
} from '@/components/ui/tooltip';
import ParticipantDetailDialog from '@/components/dashboard/participant-detail-dialog';
import { UserAvatar } from '@/components/user-avatar';
import { DashboardSegmentedToggle } from '@/components/dashboard/dashboard-segmented-toggle';
import AppleActivityCard, {
    type ActivityData,
} from '@/components/kokonutui/apple-activity-card';
import { ChartContainer, type ChartConfig } from '@/components/ui/chart';
import {
    Area,
    AreaChart,
    CartesianGrid,
    ReferenceDot,
    Tooltip as ChartTooltip,
    XAxis,
    YAxis,
} from 'recharts';
import SpendingRing, {
    type SpendingCategory,
} from '@/components/kokonutui/spending-ring';
import { Input } from '@/components/ui/input';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';

export type DevelopmentWeek = {
    week_start: string;
    expected_days: number;
    present_days: number;
    rate: number | null;
    validated_journals: number;
    created_journals: number;
};

export type DevelopmentMini = {
    placement_id: number;
    student_name: string;
    delta_pp: number | null;
};

type WeekSummary = {
    week_start: string;
    rate: number | null;
    present_days: number;
    expected_days: number;
    alpha_days: number;
    journals_validated: number;
};

export type DevelopmentRow = {
    placement_id: number;
    student: {
        id: number | null;
        name: string;
        nis: string | null;
        nisn: string | null;
        avatar: string | null;
    };
    place: { id: number; name: string };
    placement_status: string;
    assessment_status: 'completed' | 'incomplete' | 'none';
    assessment_label: string;
    trend: 'membaik' | 'stabil' | 'menurun' | 'data_belum_cukup';
    trend_label: string;
    delta_pp: number | null;
    current_week: WeekSummary | null;
    previous_week: WeekSummary | null;
    reasons: string[];
    detail_url: string | null;
};

export type DevelopmentData = {
    range_start: string;
    range_end: string;
    filters: {
        start: string;
        end: string;
        search: string;
        trend: string | null;
        page: number;
    };
    summary: {
        counts: Record<string, number>;
        total: number;
        decreasing: DevelopmentMini[];
        improving: DevelopmentMini[];
    };
    weeks: DevelopmentWeek[];
    participants: {
        data: DevelopmentRow[];
        current_page: number;
        last_page: number;
        per_page: number;
        total: number;
    };
};

// Colour supports the text label, never replaces it (same rule as
// Monitoring). Stabil/data-belum-cukup stay neutral; amber is reserved
// for the still-running week, which is not final yet.
const trendText: Record<DevelopmentRow['trend'], string> = {
    membaik: 'text-emerald-600 dark:text-emerald-400',
    menurun: 'text-rose-600 dark:text-rose-400',
    stabil: 'text-foreground',
    data_belum_cukup: 'text-muted-foreground',
};

const assessmentText: Record<DevelopmentRow['assessment_status'], string> = {
    completed: 'text-emerald-600 dark:text-emerald-400',
    incomplete: 'text-amber-700 dark:text-amber-400',
    none: 'text-muted-foreground',
};

const deltaText = (row: DevelopmentRow): string =>
    row.delta_pp === null ? 'text-muted-foreground' : trendText[row.trend];

const formatDelta = (delta: number | null): string =>
    delta === null ? '—' : `${delta > 0 ? '+' : ''}${delta} poin`;

// shadcn chart (ChartContainer + Recharts AreaChart) for the weekly trend;
// colours reuse the --chart-normal token from app.css.
const weeklyChartConfig = {
    rate: { label: 'Kehadiran efektif', color: 'var(--chart-normal)' },
} satisfies ChartConfig;

type WeekChartPoint = {
    label: string;
    rate: number;
    present_days: number;
    expected_days: number;
    validated_journals: number;
    isCurrent: boolean;
};

function WeekTooltip({
    active,
    payload,
}: {
    active?: boolean;
    payload?: Array<{ payload: WeekChartPoint }>;
}) {
    const point = payload?.[0]?.payload;
    if (!active || !point) {
        return null;
    }

    return (
        <div className="rounded-lg border bg-popover px-3 py-2 text-popover-foreground shadow-md">
            <p className="text-xs font-medium text-muted-foreground">
                {point.label}
                {point.isCurrent && ' • minggu berjalan'}
            </p>
            <p className="mt-0.5 text-sm font-bold tabular-nums">
                {point.rate}%
                <span className="ml-1.5 text-xs font-normal text-muted-foreground">
                    {point.present_days}/{point.expected_days} hari kerja
                    efektif • {point.validated_journals} jurnal
                </span>
            </p>
        </div>
    );
}

const dayMonth = new Intl.DateTimeFormat('id-ID', {
    day: 'numeric',
    month: 'short',
    timeZone: 'UTC',
});

// Weeks are calendar weeks (Senin–Minggu) per the backend contract, so
// the visible range is week_start .. week_start+6 days. Same-month ranges
// collapse to "16–22 Nov" so chart columns stay readable on mobile.
function weekRangeLabel(weekStart: string): string {
    const [y, m, d] = weekStart.split('-').map(Number);
    const start = Date.UTC(y, m - 1, d);
    const end = start + 6 * 86_400_000;
    const endParts = new Date(end).getUTCMonth();
    if (endParts === m - 1) {
        const endDay = new Date(end).getUTCDate();
        return `${d}–${endDay} ${dayMonth.format(start).split(' ').pop()}`;
    }
    return `${dayMonth.format(start)} – ${dayMonth.format(end)}`;
}

// The week containing today. The backend caps the range at today, so the
// running week (when inside the range) is the one comparison must skip.
function currentWeekStart(): string {
    const now = new Date();
    const mondayOffset = (now.getDay() + 6) % 7;
    const monday = new Date(
        now.getFullYear(),
        now.getMonth(),
        now.getDate() - mondayOffset,
    );
    const pad = (n: number) => String(n).padStart(2, '0');
    return `${monday.getFullYear()}-${pad(monday.getMonth() + 1)}-${pad(monday.getDate())}`;
}

// Backend order (most relevant first) is kept; only two reasons render
// inline in dense layouts, the rest collapse to a count.
function ReasonList({ reasons }: { reasons: string[] }) {
    if (reasons.length === 0) {
        return null;
    }

    const shown = reasons.slice(0, 2);
    const extra = reasons.length - shown.length;

    return (
        <div className="mt-1 space-y-0.5 border-t border-dashed pt-1 text-xs leading-snug text-foreground/80">
            {shown.map((reason) => (
                <p key={reason}>{reason}</p>
            ))}
            {extra > 0 && <p>+{extra} indikator lainnya</p>}
        </div>
    );
}

// Compact inline reason for the table's Catatan column (same rule as
// Monitoring's ConditionReason): first reason clamped, rest collapse.
function ReasonText({ reasons }: { reasons: string[] }) {
    if (reasons.length === 0) {
        return <span className="text-muted-foreground">—</span>;
    }

    const extra = reasons.length - 1;

    return (
        <>
            <p className="line-clamp-2 text-[13px] leading-[1.45] text-foreground/80">
                {reasons[0]}
            </p>
            {extra > 0 && (
                <p className="mt-0.5 text-[13px] text-muted-foreground">
                    +{extra} lainnya
                </p>
            )}
        </>
    );
}

// Same shadcn Button treatment as Monitoring's DetailButton so "Lihat
// detail" looks and behaves identically in both statistics sections.
function DetailLink({
    row,
    className,
    onDetail,
}: {
    row: DevelopmentRow;
    className?: string;
    onDetail: (row: DevelopmentRow) => void;
}) {
    if (!row.detail_url) {
        return null;
    }

    // Peserta (own) tetap ke halaman penempatan; modal hanya untuk
    // rekap monitoring staf dari dashboard.
    if (!row.detail_url.startsWith('/monitoring/')) {
        return (
            <Tooltip>
                <TooltipTrigger asChild>
                    <Button
                        variant="ghost"
                        size="icon"
                        asChild
                        className={className}
                    >
                        <Link
                            href={row.detail_url}
                            aria-label={`Lihat detail ${row.student.name}`}
                        >
                            <ArrowUpRight
                                aria-hidden="true"
                                className="size-4"
                            />
                        </Link>
                    </Button>
                </TooltipTrigger>
                <TooltipContent side="left">Lihat detail</TooltipContent>
            </Tooltip>
        );
    }

    return (
        <Tooltip>
            <TooltipTrigger asChild>
                <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    aria-haspopup="dialog"
                    aria-label={`Lihat detail ${row.student.name}`}
                    className={className}
                    onClick={() => onDetail(row)}
                >
                    <Eye aria-hidden="true" className="size-4" />
                </Button>
            </TooltipTrigger>
            <TooltipContent side="left">Lihat detail</TooltipContent>
        </Tooltip>
    );
}

function WeekFigure({
    week,
    isCurrent,
    unavailableLabel,
}: {
    week: WeekSummary | null;
    isCurrent: boolean;
    unavailableLabel: string;
}) {
    const reduceMotion = useReducedMotion() ?? false;

    if (!week || week.rate === null) {
        return (
            <span className="text-base font-medium text-muted-foreground">
                {unavailableLabel}
            </span>
        );
    }

    return (
        <>
            <span
                className={`text-xl leading-none font-bold tracking-tight ${
                    isCurrent
                        ? 'text-amber-700 dark:text-amber-400'
                        : 'text-foreground'
                }`}
            >
                {reduceMotion ? (
                    `${week.rate}%`
                ) : (
                    <Counter
                        targetValue={week.rate}
                        format={(v) => `${Number(v.toFixed(1))}%`}
                        className={`text-xl leading-none font-bold tracking-tight ${
                            isCurrent
                                ? 'text-amber-700 dark:text-amber-400'
                                : 'text-foreground'
                        }`}
                    />
                )}
            </span>
            <Progress
                aria-hidden="true"
                value={Math.min(100, week.rate)}
                className={`mt-1.5 h-1 bg-muted ${isCurrent ? '[&>div]:bg-amber-500' : '[&>div]:bg-foreground'}`}
            />
            <span className="mt-1 block text-[11px] text-muted-foreground">
                {weekRangeLabel(week.week_start)} • {week.present_days}/
                {week.expected_days} hari kerja efektif
                {week.alpha_days > 0 && (
                    <span className="font-medium text-rose-700 dark:text-rose-400">
                        {' '}
                        • {week.alpha_days} alpha
                    </span>
                )}
                {isCurrent && (
                    <span className="font-medium text-amber-700 dark:text-amber-400">
                        {' '}
                        • minggu berjalan
                    </span>
                )}
            </span>
        </>
    );
}

function JournalsFigure({ row }: { row: DevelopmentRow }) {
    const reduceMotion = useReducedMotion() ?? false;
    const current = row.current_week?.journals_validated ?? 0;

    return (
        <>
            <span className="text-xl leading-none font-bold tracking-tight text-foreground">
                {reduceMotion ? (
                    current
                ) : (
                    <Counter
                        targetValue={current}
                        className="text-xl leading-none font-bold tracking-tight text-foreground"
                    />
                )}
            </span>
            <span className="mt-1 block text-[11px] text-muted-foreground">
                {row.previous_week
                    ? `sebelumnya ${row.previous_week.journals_validated}`
                    : 'jurnal tervalidasi'}
            </span>
        </>
    );
}

function DevelopmentDetailBody({
    row,
    runningWeekStart,
}: {
    row: DevelopmentRow;
    runningWeekStart: string;
}) {
    return (
        <div className="space-y-3">
            <p className="text-xs text-muted-foreground">
                Tren:{' '}
                <span
                    className={`font-semibold whitespace-nowrap ${trendText[row.trend]}`}
                >
                    {row.trend_label}
                </span>{' '}
                ·{' '}
                {row.delta_pp !== null
                    ? `${formatDelta(row.delta_pp)} dari minggu sebelumnya`
                    : 'Belum dapat dibandingkan antar minggu'}
            </p>

            <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-lg bg-border lg:grid-cols-4">
                <div className="bg-background p-2.5 sm:p-3">
                    <dt className="text-[11px] font-medium text-muted-foreground">
                        Kehadiran minggu terakhir
                    </dt>
                    <dd className="mt-1.5 tabular-nums">
                        <WeekFigure
                            week={row.current_week}
                            unavailableLabel="Belum ada data"
                            isCurrent={
                                row.current_week?.week_start ===
                                runningWeekStart
                            }
                        />
                    </dd>
                </div>
                <div className="bg-background p-2.5 sm:p-3">
                    <dt className="text-[11px] font-medium text-muted-foreground">
                        Minggu sebelumnya
                    </dt>
                    <dd className="mt-1.5 tabular-nums">
                        <WeekFigure
                            week={row.previous_week}
                            unavailableLabel="Belum ada pembanding"
                            isCurrent={false}
                        />
                    </dd>
                </div>
                <div className="bg-background p-2.5 sm:p-3">
                    <dt className="text-[11px] font-medium text-muted-foreground">
                        Jurnal tervalidasi
                    </dt>
                    <dd className="mt-1.5 tabular-nums">
                        <JournalsFigure row={row} />
                    </dd>
                </div>
                <div className="bg-background p-2.5 sm:p-3">
                    <dt className="text-[11px] font-medium text-muted-foreground">
                        Penilaian
                    </dt>
                    <dd className="mt-1.5">
                        <span
                            className={`text-base font-semibold ${assessmentText[row.assessment_status]}`}
                        >
                            {row.assessment_label}
                        </span>
                    </dd>
                </div>
            </dl>

            {row.reasons.length > 0 ? (
                <div>
                    <h3 className="text-[13px] font-semibold text-foreground">
                        Catatan perkembangan
                    </h3>
                    <ul className="mt-1.5 divide-y border-y text-xs leading-[1.5] text-foreground/80">
                        {row.reasons.map((reason) => (
                            <li key={reason} className="py-1.5">
                                {reason}
                            </li>
                        ))}
                    </ul>
                </div>
            ) : (
                <p className="text-xs text-muted-foreground">
                    Belum ada catatan perkembangan.
                </p>
            )}
        </div>
    );
}

// Peserta POV: own progress as a personal panel, not a one-row table.
// Every field here already exists in the row payload.
function OwnDevelopment({
    row,
    runningWeekStart,
    onDetail,
}: {
    row: DevelopmentRow;
    runningWeekStart: string;
    onDetail: (row: DevelopmentRow) => void;
}) {
    const rings: ActivityData[] = [];
    if (row.current_week && row.current_week.expected_days > 0) {
        rings.push({
            label:
                row.current_week.week_start === runningWeekStart
                    ? 'Minggu berjalan'
                    : 'Minggu terakhir',
            color: '#059669',
            colorEnd: '#34D399',
            size: 176,
            current: row.current_week.present_days,
            target: row.current_week.expected_days,
            unit: 'hari',
        });
    }
    if (row.previous_week && row.previous_week.expected_days > 0) {
        rings.push({
            label: 'Minggu sebelumnya',
            color: '#0284C7',
            colorEnd: '#38BDF8',
            size: 136,
            current: row.previous_week.present_days,
            target: row.previous_week.expected_days,
            unit: 'hari',
        });
    }

    return (
        <div className="space-y-3">
            <div className="flex flex-wrap items-start justify-between gap-x-3 gap-y-1.5">
                <div className="min-w-0">
                    <p className="text-sm font-semibold text-foreground sm:text-base">
                        {row.student.name}
                    </p>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                        {row.student.nis ? `NIS ${row.student.nis} • ` : ''}
                        {row.place.name}
                    </p>
                </div>
                <div className="w-full shrink-0 text-left lg:w-auto lg:text-right">
                    <p className="flex items-center gap-1.5 text-xs whitespace-nowrap">
                        <span className="text-muted-foreground">Tren</span>
                        <Badge
                            variant="outline"
                            className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${trendText[row.trend]}`}
                        >
                            {row.trend_label}
                        </Badge>
                    </p>
                    <p className="mt-0.5 text-xs whitespace-nowrap text-muted-foreground">
                        {row.delta_pp !== null
                            ? `${formatDelta(row.delta_pp)} dari minggu sebelumnya`
                            : 'Belum dapat dibandingkan antar minggu'}
                    </p>
                </div>
            </div>

            {rings.length > 0 && (
                <div className="rounded-lg bg-muted/30">
                    <AppleActivityCard
                        title="Kehadiran mingguan"
                        titleAs="h3"
                        activities={rings}
                        className="w-full max-w-none border-0 bg-transparent p-2 shadow-none sm:p-3"
                    />
                </div>
            )}

            <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-lg bg-border lg:grid-cols-4">
                <div className="bg-card p-2.5">
                    <dt className="text-[11px] font-medium text-muted-foreground">
                        Kehadiran minggu terakhir
                    </dt>
                    <dd className="mt-1.5 tabular-nums">
                        <WeekFigure
                            week={row.current_week}
                            unavailableLabel="Belum ada data"
                            isCurrent={
                                row.current_week?.week_start ===
                                runningWeekStart
                            }
                        />
                    </dd>
                </div>
                <div className="bg-card p-2.5">
                    <dt className="text-[11px] font-medium text-muted-foreground">
                        Minggu sebelumnya
                    </dt>
                    <dd className="mt-1.5 tabular-nums">
                        <WeekFigure
                            week={row.previous_week}
                            unavailableLabel="Belum ada pembanding"
                            isCurrent={false}
                        />
                    </dd>
                </div>
                <div className="bg-card p-2.5">
                    <dt className="text-[11px] font-medium text-muted-foreground">
                        Jurnal tervalidasi
                    </dt>
                    <dd className="mt-1.5 tabular-nums">
                        <JournalsFigure row={row} />
                    </dd>
                </div>
                <div className="bg-card p-2.5">
                    <dt className="text-[11px] font-medium text-muted-foreground">
                        Penilaian
                    </dt>
                    <dd className="mt-1">
                        <span
                            className={`text-sm leading-none font-bold tracking-tight ${assessmentText[row.assessment_status]}`}
                        >
                            {row.assessment_label}
                        </span>
                    </dd>
                </div>
            </dl>

            {row.reasons.length > 0 ? (
                <div className="rounded-lg bg-muted/30 p-3">
                    <p className="text-[13px] font-semibold text-foreground">
                        Catatan perkembangan
                    </p>
                    <ul className="mt-1.5 space-y-1 text-xs leading-snug text-foreground/80">
                        {row.reasons.map((reason) => (
                            <li key={reason}>{reason}</li>
                        ))}
                    </ul>
                </div>
            ) : (
                <p className="text-xs text-muted-foreground">
                    Belum ada catatan perkembangan.
                </p>
            )}

            <div className="flex justify-end">
                <DetailLink
                    row={row}
                    className="size-9 text-muted-foreground"
                    onDetail={onDetail}
                />
            </div>
        </div>
    );
}

function DevelopmentCells({
    row,
    onDetail,
}: {
    row: DevelopmentRow;
    onDetail: (row: DevelopmentRow) => void;
}) {
    return (
        <>
            <TableCell className="px-2 py-2 align-top whitespace-normal">
                <div className="flex items-center gap-2">
                    <UserAvatar
                        photoOnly
                        user={{
                            name: row.student.name,
                            avatar: row.student.avatar,
                        }}
                        className="size-7 shrink-0"
                    />
                    <div className="min-w-0">
                        <div className="text-[13px] leading-snug font-semibold text-foreground">
                            {row.student.name}
                        </div>
                        <div className="mt-0.5 text-[11px] text-foreground/70">
                            {row.student.nis ? `NIS ${row.student.nis} • ` : ''}
                            {row.place.name}
                        </div>
                    </div>
                </div>
            </TableCell>
            <TableCell className="px-2 py-2 align-top whitespace-normal tabular-nums">
                {row.current_week?.rate !== null &&
                row.current_week?.rate !== undefined ? (
                    <>
                        <span className="text-[13px] leading-none font-bold text-foreground">
                            {row.current_week.rate}%
                        </span>
                        <Progress
                            aria-hidden="true"
                            value={Math.min(100, row.current_week.rate)}
                            className="mt-1 h-1 w-20 max-w-full bg-muted [&>div]:bg-foreground"
                        />
                    </>
                ) : (
                    <span className="text-muted-foreground">—</span>
                )}
                {row.current_week && (
                    <div className="mt-0.5 text-[11px] text-foreground/70">
                        {row.current_week.present_days}/
                        {row.current_week.expected_days} hari kerja efektif
                    </div>
                )}
                {row.current_week && row.current_week.alpha_days > 0 && (
                    <div className="mt-0.5 text-[11px] font-medium whitespace-nowrap text-rose-700 dark:text-rose-400">
                        {row.current_week.alpha_days} alpha
                    </div>
                )}
            </TableCell>
            <TableCell className="px-2 py-2 align-top whitespace-normal tabular-nums">
                {row.previous_week?.rate !== null &&
                row.previous_week?.rate !== undefined ? (
                    <span className="text-[13px] leading-none font-bold text-foreground">
                        {row.previous_week.rate}%
                    </span>
                ) : (
                    <span className="text-muted-foreground">—</span>
                )}
                <div className="mt-0.5 text-[11px] text-foreground/70">
                    {row.previous_week
                        ? `${row.previous_week.present_days}/${row.previous_week.expected_days} hari kerja efektif`
                        : 'belum ada pembanding'}
                </div>
            </TableCell>
            <TableCell className="px-2 py-2 align-top whitespace-normal tabular-nums">
                <Badge
                    variant="outline"
                    className={`rounded-full px-1.5 py-0.5 text-[11px] leading-none font-semibold whitespace-nowrap ${deltaText(row)}`}
                >
                    {formatDelta(row.delta_pp)}
                </Badge>
            </TableCell>
            <TableCell className="px-2 py-2 align-top whitespace-normal tabular-nums">
                {row.previous_week && (
                    <span className="text-muted-foreground">
                        {row.previous_week.journals_validated} →{' '}
                    </span>
                )}
                <span className="font-bold text-foreground">
                    {row.current_week?.journals_validated ?? 0}
                </span>
                <div className="mt-0.5 text-[11px] text-foreground/70">
                    jurnal tervalidasi
                </div>
            </TableCell>
            <TableCell className="px-2 py-2 align-top whitespace-normal">
                <Badge
                    variant="outline"
                    className={`rounded-full px-1.5 py-0.5 text-[11px] font-semibold whitespace-normal ${assessmentText[row.assessment_status]}`}
                >
                    {row.assessment_label}
                </Badge>
            </TableCell>
            <TableCell className="px-2 py-2 align-top whitespace-normal">
                <Badge
                    variant="outline"
                    className={`rounded-full px-1.5 py-0.5 text-[11px] font-semibold whitespace-normal ${trendText[row.trend]}`}
                >
                    {row.trend_label}
                </Badge>
            </TableCell>
            <TableCell className="px-2 py-2 align-top whitespace-normal">
                <ReasonText reasons={row.reasons} />
            </TableCell>
            <TableCell className="px-2 py-2 align-top whitespace-normal">
                <DetailLink
                    row={row}
                    className="size-8 text-muted-foreground"
                    onDetail={onDetail}
                />
            </TableCell>
        </>
    );
}

const labelClass = 'block text-[11px] font-medium text-muted-foreground';

export default function DevelopmentAnalysis({
    development,
    own = false,
}: {
    development: DevelopmentData;
    own?: boolean;
}) {
    const reduceMotion = useReducedMotion() ?? false;
    const [search, setSearch] = useState(development.filters.search);
    const [trend, setTrend] = useState(development.filters.trend ?? 'all');
    const [start, setStart] = useState(development.filters.start);
    const [end, setEnd] = useState(development.filters.end);
    const [selected, setSelected] = useState<DevelopmentRow | null>(null);

    const [activeTab, setActiveTab] = useState<'ringkasan' | 'daftar'>(
        'ringkasan',
    );

    // Tanpa peserta dalam lingkup, tab disembunyikan dan filter harus
    // terlihat agar rentang bisa dilonggarkan — arahkan ke Daftar
    // (aturan yang sama seperti Monitoring Progres Peserta).
    const showTabs = !own && development.summary.total > 0;

    useEffect(() => {
        if (!showTabs) {
            setActiveTab('daftar');
        }
    }, [showTabs]);

    // Server confirms the applied filters (after clamping); keep the inputs
    // in sync with what actually took effect instead of stale local state.
    useEffect(() => {
        setTrend(development.filters.trend ?? 'all');
    }, [development.filters.trend]);

    useEffect(() => {
        setStart(development.filters.start);
    }, [development.filters.start]);

    useEffect(() => {
        setEnd(development.filters.end);
    }, [development.filters.end]);

    const apply = (nextPage = 1, overrides: Record<string, string> = {}) => {
        setSelected(null);
        // Merge into the current query so the Monitoring filters on the same
        // page keep their values instead of being reset by this visit.
        const params = new URLSearchParams(window.location.search);
        params.set('analysis_start', overrides.start ?? start);
        params.set('analysis_end', overrides.end ?? end);
        params.set('analysis_search', overrides.search ?? search);
        params.set(
            'analysis_trend',
            overrides.trend ?? (trend === 'all' ? '' : trend),
        );
        params.set('analysis_page', String(nextPage));
        router.get('/dashboard', Object.fromEntries(params), {
            preserveScroll: true,
            preserveState: true,
        });
    };

    const handleFilter = (e: FormEvent) => {
        e.preventDefault();
        apply(1);
    };

    // Search applies itself after a pause in typing (same rule as
    // Monitoring); dates/trend still go through Terapkan. appliedSearchRef
    // tracks what the server last confirmed so a pending timer never refires.
    const appliedSearchRef = useRef(development.filters.search);

    useEffect(() => {
        appliedSearchRef.current = development.filters.search;
        setSearch(development.filters.search);
    }, [development.filters.search]);

    useEffect(() => {
        if (search === appliedSearchRef.current) {
            return;
        }
        const timer = setTimeout(() => {
            if (search !== appliedSearchRef.current) {
                apply(1, { search });
            }
        }, 500);
        return () => clearTimeout(timer);
        // apply reads the latest filter state via closure on each render.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [search]);

    const { summary, weeks, participants } = development;
    const hasChartData = weeks.some((week) => week.rate !== null);
    const runningWeekStart = currentWeekStart();
    // Weeks without a rate are not chart points (never plotted as 0%); they
    // still appear in the per-week meta strip below the chart.
    const chartWeeks = weeks.filter(
        (week): week is DevelopmentWeek & { rate: number } =>
            week.rate !== null,
    );
    const chartData: WeekChartPoint[] = chartWeeks.map((week) => ({
        label: weekRangeLabel(week.week_start),
        rate: week.rate,
        present_days: week.present_days,
        expected_days: week.expected_days,
        validated_journals: week.validated_journals,
        isCurrent: week.week_start === runningWeekStart,
    }));
    const averageRate =
        chartWeeks.length > 0
            ? Math.round(
                  (chartWeeks.reduce((sum, week) => sum + week.rate, 0) /
                      chartWeeks.length) *
                      10,
              ) / 10
            : null;
    const runningPoint = chartData.find((point) => point.isCurrent);

    const trendSummary = [
        {
            key: 'membaik' as const,
            label: 'Membaik',
            color: 'text-emerald-600 dark:text-emerald-400',
            stroke: 'stroke-emerald-500 dark:stroke-emerald-400',
            dot: 'bg-emerald-500 dark:bg-emerald-400',
        },
        {
            key: 'stabil' as const,
            label: 'Stabil',
            color: 'text-foreground',
            stroke: 'stroke-sky-500 dark:stroke-sky-400',
            dot: 'bg-sky-500 dark:bg-sky-400',
        },
        {
            key: 'menurun' as const,
            label: 'Menurun',
            color: 'text-rose-600 dark:text-rose-400',
            stroke: 'stroke-rose-500 dark:stroke-rose-400',
            dot: 'bg-rose-500 dark:bg-rose-400',
        },
        {
            key: 'data_belum_cukup' as const,
            label: 'Data belum cukup',
            color: 'text-muted-foreground',
            stroke: 'stroke-zinc-400 dark:stroke-zinc-500',
            dot: 'bg-zinc-400 dark:bg-zinc-500',
        },
    ];

    const ringCategories: SpendingCategory[] = trendSummary.map((item) => ({
        name: item.label,
        amount: summary.counts[item.key] ?? 0,
        stroke: item.stroke,
        dot: item.dot,
    }));

    // Numbered pages stay compact: first, last, and neighbours of current;
    // null renders the ellipsis between gaps (same rule as Monitoring).
    const paginationItems: Array<number | null> = (() => {
        if (participants.last_page <= 7) {
            return Array.from(
                { length: participants.last_page },
                (_, i) => i + 1,
            );
        }
        const pages = [
            1,
            participants.last_page,
            participants.current_page - 1,
            participants.current_page,
            participants.current_page + 1,
        ]
            .filter(
                (p, i, a) =>
                    p >= 1 && p <= participants.last_page && a.indexOf(p) === i,
            )
            .sort((a, b) => a - b);
        const items: Array<number | null> = [];
        pages.forEach((p, i) => {
            if (i > 0 && p - pages[i - 1] > 1) {
                items.push(null);
            }
            items.push(p);
        });
        return items;
    })();

    const chartPanel = (
        <div className="grid gap-2 sm:gap-3 lg:grid-cols-12">
            <div
                className={`min-w-0 ${
                    own ? 'lg:col-span-12' : 'lg:col-span-7'
                }`}
            >
                {hasChartData ? (
                    <>
                        <div className="rounded-xl bg-muted/30 p-3 sm:p-4">
                            <div className="flex flex-wrap items-start justify-between gap-x-3 gap-y-0.5">
                                <div>
                                    <p className="text-xs text-muted-foreground">
                                        Rata-rata kehadiran mingguan
                                    </p>
                                    <p className="mt-0.5 text-xl leading-none font-bold tracking-tight text-foreground tabular-nums">
                                        {averageRate !== null &&
                                            (reduceMotion ? (
                                                `${averageRate}%`
                                            ) : (
                                                <Counter
                                                    targetValue={averageRate}
                                                    format={(v) =>
                                                        `${Number(v.toFixed(1))}%`
                                                    }
                                                    className="text-xl leading-none font-bold tracking-tight text-foreground"
                                                />
                                            ))}
                                    </p>
                                </div>
                                <p className="text-[11px] text-muted-foreground tabular-nums">
                                    {dayMonth.format(
                                        new Date(
                                            `${development.range_start}T00:00:00Z`,
                                        ),
                                    )}{' '}
                                    –{' '}
                                    {dayMonth.format(
                                        new Date(
                                            `${development.range_end}T00:00:00Z`,
                                        ),
                                    )}
                                </p>
                            </div>
                            <div
                                role="img"
                                aria-label={`Grafik kehadiran mingguan, rata-rata ${averageRate}%`}
                                className="mt-3"
                            >
                                <ChartContainer
                                    config={weeklyChartConfig}
                                    className="aspect-auto h-[200px] w-full sm:h-[240px]"
                                >
                                    <AreaChart
                                        data={chartData}
                                        margin={{
                                            top: 8,
                                            right: 8,
                                            bottom: 0,
                                            left: 0,
                                        }}
                                    >
                                        <defs>
                                            <linearGradient
                                                id="weeklyRateFill"
                                                x1="0"
                                                y1="0"
                                                x2="0"
                                                y2="1"
                                            >
                                                <stop
                                                    offset="5%"
                                                    stopColor="var(--color-rate)"
                                                    stopOpacity={0.35}
                                                />
                                                <stop
                                                    offset="95%"
                                                    stopColor="var(--color-rate)"
                                                    stopOpacity={0.05}
                                                />
                                            </linearGradient>
                                        </defs>
                                        <CartesianGrid vertical={false} />
                                        <XAxis
                                            dataKey="label"
                                            tickLine={false}
                                            axisLine={false}
                                            tickMargin={8}
                                            minTickGap={24}
                                        />
                                        <YAxis
                                            domain={[0, 100]}
                                            tickFormatter={(v: number) =>
                                                `${v}%`
                                            }
                                            tickLine={false}
                                            axisLine={false}
                                            tickMargin={8}
                                            width={44}
                                        />
                                        <ChartTooltip
                                            content={<WeekTooltip />}
                                            cursor={{
                                                stroke: 'var(--border)',
                                                strokeDasharray: '4 4',
                                            }}
                                        />
                                        <Area
                                            type="monotone"
                                            dataKey="rate"
                                            stroke="var(--color-rate)"
                                            strokeWidth={2}
                                            fill="url(#weeklyRateFill)"
                                            dot={{ r: 3 }}
                                            activeDot={{ r: 5 }}
                                            isAnimationActive={!reduceMotion}
                                        />
                                        {runningPoint && (
                                            <ReferenceDot
                                                x={runningPoint.label}
                                                y={runningPoint.rate}
                                                r={6}
                                                fill="var(--chart-perhatian)"
                                                stroke="var(--background)"
                                                strokeWidth={2}
                                            />
                                        )}
                                    </AreaChart>
                                </ChartContainer>
                            </div>
                        </div>
                        <ul
                            aria-label="Rincian per minggu"
                            className="mt-2 flex flex-wrap gap-1.5"
                        >
                            {weeks.map((week) => {
                                const isCurrent =
                                    week.week_start === runningWeekStart;

                                return (
                                    <li
                                        key={week.week_start}
                                        className={`min-w-0 flex-1 basis-[8.5rem] rounded-lg px-2.5 py-1.5 ${isCurrent ? 'bg-amber-500/[0.08]' : 'bg-muted/30'}`}
                                    >
                                        <p className="text-[11px] font-medium text-foreground">
                                            {weekRangeLabel(week.week_start)}
                                        </p>
                                        <p className="mt-0.5 flex items-center gap-1 text-xs font-semibold tabular-nums">
                                            {week.rate !== null
                                                ? `${week.rate}%`
                                                : '—'}
                                            {isCurrent && (
                                                <Badge
                                                    variant="outline"
                                                    className="rounded-full px-1.5 py-0 text-[10px] leading-[1.4] font-semibold text-amber-700 dark:text-amber-400"
                                                >
                                                    Berjalan
                                                </Badge>
                                            )}
                                        </p>
                                        {week.rate !== null && (
                                            <Progress
                                                aria-hidden="true"
                                                value={Math.min(100, week.rate)}
                                                className="mt-1 h-1 bg-muted [&>div]:bg-emerald-500 [&>div]:dark:bg-emerald-400"
                                            />
                                        )}
                                        <p className="mt-0.5 text-[11px] whitespace-nowrap text-muted-foreground tabular-nums">
                                            {week.present_days}/
                                            {week.expected_days} hari •{' '}
                                            {week.validated_journals} jurnal
                                        </p>
                                    </li>
                                );
                            })}
                        </ul>
                    </>
                ) : (
                    <Empty className="px-3 py-4 md:p-5">
                        <EmptyHeader>
                            <EmptyDescription>
                                Belum ada minggu dengan hari kerja efektif pada
                                rentang ini — tren belum dapat dibandingkan.
                            </EmptyDescription>
                        </EmptyHeader>
                    </Empty>
                )}
            </div>
            {!own && (
                <div className="flex justify-center lg:col-span-5">
                    <SpendingRing
                        title="Distribusi tren peserta"
                        categories={ringCategories}
                        format="number"
                        unit="peserta"
                        hideChange
                        className="h-full w-full max-w-none"
                    />
                </div>
            )}
        </div>
    );

    const summaryLists = !own &&
        (summary.decreasing.length > 0 || summary.improving.length > 0) && (
            <div className="grid grid-cols-2 gap-2 sm:gap-3">
                {summary.decreasing.length > 0 && (
                    <div className="rounded-lg bg-rose-500/[0.06] p-2.5">
                        <p className="text-[13px] font-semibold text-rose-600 dark:text-rose-400">
                            Mengalami penurunan
                        </p>
                        <ul className="mt-1.5 space-y-1 text-xs">
                            {summary.decreasing.map((item) => (
                                <li
                                    key={item.placement_id}
                                    className="flex items-center justify-between gap-2"
                                >
                                    <span className="truncate">
                                        {item.student_name}
                                    </span>
                                    <span className="shrink-0 rounded-full bg-rose-500/10 px-2 py-0.5 text-xs font-semibold text-rose-700 tabular-nums dark:text-rose-300">
                                        {formatDelta(item.delta_pp)}
                                    </span>
                                </li>
                            ))}
                        </ul>
                    </div>
                )}
                {summary.improving.length > 0 && (
                    <div className="rounded-lg bg-emerald-500/[0.06] p-2.5">
                        <p className="text-[13px] font-semibold text-emerald-600 dark:text-emerald-400">
                            Mengalami peningkatan
                        </p>
                        <ul className="mt-2 space-y-1.5 text-sm">
                            {summary.improving.map((item) => (
                                <li
                                    key={item.placement_id}
                                    className="flex items-center justify-between gap-2"
                                >
                                    <span className="truncate">
                                        {item.student_name}
                                    </span>
                                    <span className="shrink-0 rounded-full bg-emerald-500/10 px-2 py-0.5 text-xs font-semibold text-emerald-700 tabular-nums dark:text-emerald-300">
                                        {formatDelta(item.delta_pp)}
                                    </span>
                                </li>
                            ))}
                        </ul>
                    </div>
                )}
            </div>
        );

    const tabPanelClass =
        'animate-in fade-in-0 slide-in-from-bottom-1 duration-200 [--tw-ease:cubic-bezier(0.16,1,0.3,1)] motion-reduce:animate-none';

    return (
        <Card id="analisis-perkembangan" className="scroll-mt-6">
            <CardHeader className="px-3 pb-2 sm:px-4">
                <SectionHeader
                    title={
                        own
                            ? 'Analisis Perkembangan Saya'
                            : 'Analisis Perkembangan Peserta'
                    }
                    description="Kehadiran per hari kerja efektif yang sudah jatuh tempo, per minggu (Senin–Minggu). Minggu berjalan belum dibandingkan sampai tuntas."
                    meta={
                        <Badge
                            variant="secondary"
                            className="shrink-0 rounded-full px-2.5 py-1 whitespace-nowrap tabular-nums"
                        >
                            {dayMonth.format(
                                new Date(
                                    `${development.range_start}T00:00:00Z`,
                                ),
                            )}{' '}
                            –{' '}
                            {dayMonth.format(
                                new Date(`${development.range_end}T00:00:00Z`),
                            )}
                        </Badge>
                    }
                />
            </CardHeader>
            <CardContent className="space-y-3 px-3 sm:px-4">
                {showTabs && (
                    <div className="mb-3">
                        <DashboardSegmentedToggle<'ringkasan' | 'daftar'>
                            ariaLabel="Bagian Analisis Perkembangan Peserta"
                            value={activeTab}
                            onChange={(id) => setActiveTab(id)}
                            layoutId="development-analysis-subtab-indicator"
                            items={[
                                { id: 'ringkasan', label: 'Ringkasan' },
                                { id: 'daftar', label: 'Daftar peserta' },
                            ]}
                        />
                    </div>
                )}

                <AnimatePresence mode="wait" initial={false}>
                    <motion.div
                        key={showTabs ? activeTab : 'static'}
                        initial={{ opacity: 0, y: 6 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -6 }}
                        transition={{ duration: 0.18, ease: 'easeOut' }}
                    >
                        {showTabs && activeTab === 'ringkasan' ? (
                            <div
                                role="tabpanel"
                                id="analysis-panel-ringkasan"
                                className={`${tabPanelClass} space-y-5`}
                            >
                                {chartPanel}
                                {summaryLists}
                            </div>
                        ) : (
                            <div
                                role={showTabs ? 'tabpanel' : undefined}
                                id={
                                    showTabs
                                        ? 'analysis-panel-daftar'
                                        : undefined
                                }
                                className={
                                    showTabs
                                        ? `${tabPanelClass} space-y-5`
                                        : 'space-y-5'
                                }
                            >
                                {own && chartPanel}

                                {!own && (
                                    <form
                                        onSubmit={handleFilter}
                                        className="grid grid-cols-2 items-end gap-2 rounded-lg bg-muted/30 p-2.5 sm:gap-3 lg:grid-cols-12"
                                    >
                                        <div className="flex min-w-0 flex-col gap-1.5 lg:col-span-2">
                                            <label
                                                className={labelClass}
                                                htmlFor="analysis-start"
                                            >
                                                Dari tanggal
                                            </label>
                                            <Input
                                                id="analysis-start"
                                                className="w-full text-sm"
                                                type="date"
                                                value={start}
                                                onChange={(e) =>
                                                    setStart(e.target.value)
                                                }
                                            />
                                        </div>
                                        <div className="flex min-w-0 flex-col gap-1.5 lg:col-span-2">
                                            <label
                                                className={labelClass}
                                                htmlFor="analysis-end"
                                            >
                                                Sampai tanggal
                                            </label>
                                            <Input
                                                id="analysis-end"
                                                className="w-full text-sm"
                                                type="date"
                                                value={end}
                                                onChange={(e) =>
                                                    setEnd(e.target.value)
                                                }
                                            />
                                        </div>
                                        <div className="col-span-2 flex min-w-0 flex-col gap-1 sm:col-span-2 lg:col-span-4">
                                            <label
                                                className={labelClass}
                                                htmlFor="analysis-search"
                                            >
                                                Cari peserta
                                            </label>
                                            <Input
                                                id="analysis-search"
                                                className="w-full text-sm"
                                                value={search}
                                                onChange={(e) =>
                                                    setSearch(e.target.value)
                                                }
                                                placeholder="Nama, NIS, NISN, atau DUDI…"
                                            />
                                        </div>
                                        <div className="flex min-w-0 flex-col gap-1.5 lg:col-span-2">
                                            <label
                                                className={labelClass}
                                                htmlFor="analysis-trend"
                                            >
                                                Tren
                                            </label>
                                            <Select
                                                value={trend}
                                                onValueChange={setTrend}
                                            >
                                                <SelectTrigger
                                                    id="analysis-trend"
                                                    className="w-full"
                                                >
                                                    <SelectValue placeholder="Semua Tren" />
                                                </SelectTrigger>
                                                <SelectContent>
                                                    <SelectItem value="all">
                                                        Semua Tren
                                                    </SelectItem>
                                                    <SelectItem value="menurun">
                                                        Menurun
                                                    </SelectItem>
                                                    <SelectItem value="membaik">
                                                        Membaik
                                                    </SelectItem>
                                                    <SelectItem value="stabil">
                                                        Stabil
                                                    </SelectItem>
                                                    <SelectItem value="data_belum_cukup">
                                                        Data belum cukup
                                                    </SelectItem>
                                                </SelectContent>
                                            </Select>
                                        </div>
                                        <div className="flex min-w-0 items-center lg:col-span-2">
                                            <Tooltip>
                                                <TooltipTrigger asChild>
                                                    <Button
                                                        type="submit"
                                                        size="icon"
                                                        aria-label="Terapkan filter"
                                                        className="size-9"
                                                    >
                                                        <Filter
                                                            aria-hidden="true"
                                                            className="size-4"
                                                        />
                                                    </Button>
                                                </TooltipTrigger>
                                                <TooltipContent side="top">
                                                    Terapkan filter
                                                </TooltipContent>
                                            </Tooltip>
                                        </div>
                                    </form>
                                )}

                                {summary.total === 0 ? (
                                    <Empty className="px-3 py-4 md:p-5">
                                        <EmptyHeader>
                                            <EmptyDescription>
                                                {own
                                                    ? 'Belum ada penempatan aktif atau selesai yang dapat dianalisis.'
                                                    : 'Belum ada peserta aktif atau selesai dalam lingkup Anda untuk dianalisis.'}
                                            </EmptyDescription>
                                        </EmptyHeader>
                                    </Empty>
                                ) : participants.data.length === 0 ? (
                                    <Empty className="border px-4 py-6 md:p-6">
                                        <EmptyHeader>
                                            <EmptyDescription>
                                                Tidak ada peserta yang cocok
                                                dengan filter. Coba longgarkan
                                                pencarian atau filter tren.
                                            </EmptyDescription>
                                        </EmptyHeader>
                                    </Empty>
                                ) : own ? (
                                    <div className="space-y-3">
                                        {participants.data.map((row) => (
                                            <OwnDevelopment
                                                key={row.placement_id}
                                                row={row}
                                                runningWeekStart={
                                                    runningWeekStart
                                                }
                                                onDetail={setSelected}
                                            />
                                        ))}
                                    </div>
                                ) : (
                                    <>
                                        <div className="grid gap-2 min-[1400px]:hidden md:grid-cols-2">
                                            {participants.data.map((row) => (
                                                <div
                                                    key={row.placement_id}
                                                    className="space-y-2 rounded-lg bg-muted/30 p-3"
                                                >
                                                    <div className="flex items-start justify-between gap-2">
                                                        <div className="min-w-0">
                                                            <p className="font-medium text-foreground">
                                                                {
                                                                    row.student
                                                                        .name
                                                                }
                                                            </p>
                                                            <p className="mt-0.5 text-[11px] text-foreground/70">
                                                                {row.student.nis
                                                                    ? `NIS ${row.student.nis} • `
                                                                    : ''}
                                                                {row.place.name}
                                                            </p>
                                                        </div>
                                                        <div className="shrink-0 text-right">
                                                            <p className="text-xs text-muted-foreground">
                                                                Tren
                                                            </p>
                                                            <p className="mt-1">
                                                                <Badge
                                                                    variant="outline"
                                                                    className={`rounded-full px-2 py-0.5 text-xs font-semibold whitespace-nowrap ${trendText[row.trend]}`}
                                                                >
                                                                    {
                                                                        row.trend_label
                                                                    }
                                                                </Badge>
                                                            </p>
                                                        </div>
                                                    </div>
                                                    <dl className="grid grid-cols-2 gap-x-3 gap-y-2 text-xs">
                                                        <div>
                                                            <dt className="text-xs text-muted-foreground">
                                                                Minggu ini
                                                            </dt>
                                                            <dd className="tabular-nums">
                                                                {row
                                                                    .current_week
                                                                    ?.rate !==
                                                                    null &&
                                                                row.current_week
                                                                    ?.rate !==
                                                                    undefined ? (
                                                                    <>
                                                                        <span className="text-[13px] leading-none font-bold text-foreground">
                                                                            {
                                                                                row
                                                                                    .current_week
                                                                                    .rate
                                                                            }
                                                                            %
                                                                        </span>
                                                                        <Progress
                                                                            aria-hidden="true"
                                                                            value={Math.min(
                                                                                100,
                                                                                row
                                                                                    .current_week
                                                                                    .rate,
                                                                            )}
                                                                            className="mt-1 h-1 w-20 max-w-full bg-muted [&>div]:bg-foreground"
                                                                        />
                                                                    </>
                                                                ) : (
                                                                    <span className="text-muted-foreground">
                                                                        —
                                                                    </span>
                                                                )}
                                                                {row.current_week && (
                                                                    <span className="block text-[11px] text-foreground/70">
                                                                        {
                                                                            row
                                                                                .current_week
                                                                                .present_days
                                                                        }
                                                                        /
                                                                        {
                                                                            row
                                                                                .current_week
                                                                                .expected_days
                                                                        }{' '}
                                                                        hari
                                                                        kerja
                                                                        efektif
                                                                        {row
                                                                            .current_week
                                                                            .alpha_days >
                                                                            0 && (
                                                                            <span className="font-medium text-rose-700 dark:text-rose-400">
                                                                                {' '}
                                                                                •{' '}
                                                                                {
                                                                                    row
                                                                                        .current_week
                                                                                        .alpha_days
                                                                                }{' '}
                                                                                alpha
                                                                            </span>
                                                                        )}
                                                                    </span>
                                                                )}
                                                            </dd>
                                                        </div>
                                                        <div>
                                                            <dt className="text-xs text-muted-foreground">
                                                                Minggu lalu
                                                            </dt>
                                                            <dd className="tabular-nums">
                                                                {row
                                                                    .previous_week
                                                                    ?.rate !==
                                                                    null &&
                                                                row
                                                                    .previous_week
                                                                    ?.rate !==
                                                                    undefined ? (
                                                                    <span className="text-[13px] leading-none font-bold text-foreground">
                                                                        {
                                                                            row
                                                                                .previous_week
                                                                                .rate
                                                                        }
                                                                        %
                                                                    </span>
                                                                ) : (
                                                                    <span className="text-muted-foreground">
                                                                        —
                                                                    </span>
                                                                )}
                                                                <span className="block text-[11px] text-foreground/70">
                                                                    {row.previous_week
                                                                        ? `${row.previous_week.present_days}/${row.previous_week.expected_days} hari kerja efektif`
                                                                        : 'belum ada pembanding'}
                                                                </span>
                                                            </dd>
                                                        </div>
                                                        <div>
                                                            <dt className="text-xs text-muted-foreground">
                                                                Perubahan
                                                            </dt>
                                                            <dd className="tabular-nums">
                                                                <span
                                                                    className={`font-bold ${deltaText(row)}`}
                                                                >
                                                                    {formatDelta(
                                                                        row.delta_pp,
                                                                    )}
                                                                </span>
                                                            </dd>
                                                        </div>
                                                        <div>
                                                            <dt className="text-xs text-muted-foreground">
                                                                Jurnal
                                                                tervalidasi
                                                            </dt>
                                                            <dd className="tabular-nums">
                                                                {row.previous_week && (
                                                                    <span className="text-muted-foreground">
                                                                        {
                                                                            row
                                                                                .previous_week
                                                                                .journals_validated
                                                                        }{' '}
                                                                        →{' '}
                                                                    </span>
                                                                )}
                                                                <span className="font-bold text-foreground">
                                                                    {row
                                                                        .current_week
                                                                        ?.journals_validated ??
                                                                        0}
                                                                </span>
                                                            </dd>
                                                        </div>
                                                        <div className="col-span-2">
                                                            <dt className="text-xs text-muted-foreground">
                                                                Penilaian
                                                            </dt>
                                                            <dd>
                                                                <span
                                                                    className={`font-semibold ${assessmentText[row.assessment_status]}`}
                                                                >
                                                                    {
                                                                        row.assessment_label
                                                                    }
                                                                </span>
                                                            </dd>
                                                        </div>
                                                    </dl>
                                                    <ReasonList
                                                        reasons={row.reasons}
                                                    />
                                                    <div className="flex justify-end">
                                                        <DetailLink
                                                            row={row}
                                                            className="size-8 text-muted-foreground"
                                                            onDetail={
                                                                setSelected
                                                            }
                                                        />
                                                    </div>
                                                </div>
                                            ))}
                                        </div>
                                        <div className="hidden overflow-hidden rounded-lg min-[1400px]:block [&>div]:overflow-x-hidden">
                                            <Table className="w-full table-fixed">
                                                <caption className="sr-only">
                                                    Analisis perkembangan
                                                    peserta per minggu
                                                </caption>
                                                <colgroup>
                                                    <col
                                                        style={{ width: '13%' }}
                                                    />
                                                    <col
                                                        style={{
                                                            width: '11.7%',
                                                        }}
                                                    />
                                                    <col
                                                        style={{
                                                            width: '11.7%',
                                                        }}
                                                    />
                                                    <col
                                                        style={{
                                                            width: '7.4%',
                                                        }}
                                                    />
                                                    <col
                                                        style={{
                                                            width: '9.6%',
                                                        }}
                                                    />
                                                    <col
                                                        style={{
                                                            width: '10.9%',
                                                        }}
                                                    />
                                                    <col
                                                        style={{
                                                            width: '12.2%',
                                                        }}
                                                    />
                                                    <col
                                                        style={{
                                                            width: '12.6%',
                                                        }}
                                                    />
                                                    <col
                                                        style={{
                                                            width: '10.9%',
                                                        }}
                                                    />
                                                </colgroup>
                                                <TableHeader>
                                                    <TableRow className="border-b-0! bg-muted/40 text-left text-[11px] text-muted-foreground hover:bg-muted/40">
                                                        <TableHead className="h-auto px-3 py-2.5 font-semibold whitespace-normal">
                                                            Peserta
                                                        </TableHead>
                                                        <TableHead className="h-auto px-3 py-2.5 font-semibold whitespace-normal">
                                                            <Tooltip>
                                                                <TooltipTrigger
                                                                    asChild
                                                                >
                                                                    <span
                                                                        tabIndex={
                                                                            0
                                                                        }
                                                                    >
                                                                        Minggu
                                                                        Ini
                                                                        <span className="block font-normal">
                                                                            hari
                                                                            kerja
                                                                            efektif
                                                                        </span>
                                                                    </span>
                                                                </TooltipTrigger>
                                                                <TooltipContent side="top">
                                                                    Hadir +
                                                                    terlambat +
                                                                    cuti
                                                                    disetujui
                                                                    per hari
                                                                    kerja
                                                                    efektif yang
                                                                    jatuh tempo
                                                                    pada minggu
                                                                    berjalan
                                                                </TooltipContent>
                                                            </Tooltip>
                                                        </TableHead>
                                                        <TableHead className="h-auto px-3 py-2.5 font-semibold whitespace-normal">
                                                            <Tooltip>
                                                                <TooltipTrigger
                                                                    asChild
                                                                >
                                                                    <span
                                                                        tabIndex={
                                                                            0
                                                                        }
                                                                    >
                                                                        Minggu
                                                                        Lalu
                                                                        <span className="block font-normal">
                                                                            hari
                                                                            kerja
                                                                            efektif
                                                                        </span>
                                                                    </span>
                                                                </TooltipTrigger>
                                                                <TooltipContent side="top">
                                                                    Hadir +
                                                                    terlambat +
                                                                    cuti
                                                                    disetujui
                                                                    per hari
                                                                    kerja
                                                                    efektif pada
                                                                    minggu
                                                                    selesai
                                                                    sebelumnya
                                                                </TooltipContent>
                                                            </Tooltip>
                                                        </TableHead>
                                                        <TableHead className="h-auto px-3 py-2.5 font-semibold whitespace-normal">
                                                            Perubahan
                                                        </TableHead>
                                                        <TableHead className="h-auto px-3 py-2.5 font-semibold whitespace-normal">
                                                            Jurnal Tervalidasi
                                                        </TableHead>
                                                        <TableHead className="h-auto px-3 py-2.5 font-semibold whitespace-normal">
                                                            Penilaian
                                                        </TableHead>
                                                        <TableHead className="h-auto px-3 py-2.5 font-semibold whitespace-normal">
                                                            Tren
                                                        </TableHead>
                                                        <TableHead className="h-auto px-3 py-2.5 font-semibold whitespace-normal">
                                                            Catatan
                                                        </TableHead>
                                                        <TableHead
                                                            className="h-auto px-3 py-2.5 font-semibold whitespace-normal"
                                                            aria-label="Detail"
                                                        />
                                                    </TableRow>
                                                </TableHeader>
                                                <TableBody>
                                                    {participants.data.map(
                                                        (row) => (
                                                            <TableRow
                                                                key={
                                                                    row.placement_id
                                                                }
                                                                className="border-b-0 transition-colors hover:bg-muted/40"
                                                            >
                                                                <DevelopmentCells
                                                                    row={row}
                                                                    onDetail={
                                                                        setSelected
                                                                    }
                                                                />
                                                            </TableRow>
                                                        ),
                                                    )}
                                                </TableBody>
                                            </Table>
                                        </div>

                                        {participants.last_page > 1 && (
                                            <div className="flex flex-wrap items-center justify-between gap-2">
                                                <span className="text-xs text-muted-foreground tabular-nums">
                                                    {participants.total} peserta
                                                    <span
                                                        className="sr-only"
                                                        aria-live="polite"
                                                    >
                                                        , halaman{' '}
                                                        {
                                                            participants.current_page
                                                        }{' '}
                                                        dari{' '}
                                                        {participants.last_page}
                                                    </span>
                                                </span>
                                                <Pagination
                                                    aria-label="Navigasi halaman analisis peserta"
                                                    className="mx-0 w-auto justify-end"
                                                >
                                                    <PaginationContent className="flex-wrap justify-end gap-1 sm:flex-nowrap">
                                                        <PaginationItem>
                                                            <PaginationLink
                                                                href="#"
                                                                aria-label="Halaman sebelumnya"
                                                                aria-disabled={
                                                                    participants.current_page <=
                                                                    1
                                                                }
                                                                className={
                                                                    participants.current_page <=
                                                                    1
                                                                        ? 'pointer-events-none size-11 opacity-50 sm:size-8'
                                                                        : 'size-11 sm:size-8'
                                                                }
                                                                onClick={(
                                                                    event,
                                                                ) => {
                                                                    event.preventDefault();
                                                                    if (
                                                                        participants.current_page <=
                                                                        1
                                                                    ) {
                                                                        return;
                                                                    }
                                                                    apply(
                                                                        participants.current_page -
                                                                            1,
                                                                    );
                                                                }}
                                                            >
                                                                <NavArrowLeft aria-hidden="true" />
                                                            </PaginationLink>
                                                        </PaginationItem>
                                                        {paginationItems.map(
                                                            (item, i) =>
                                                                item ===
                                                                null ? (
                                                                    <PaginationItem
                                                                        key={`ellipsis-${i}`}
                                                                    >
                                                                        <span
                                                                            aria-hidden
                                                                            className="flex size-9 items-center justify-center"
                                                                        >
                                                                            <MoreHoriz className="size-4" />
                                                                            <span className="sr-only">
                                                                                More
                                                                                pages
                                                                            </span>
                                                                        </span>
                                                                    </PaginationItem>
                                                                ) : (
                                                                    <PaginationItem
                                                                        key={
                                                                            item
                                                                        }
                                                                    >
                                                                        <PaginationLink
                                                                            href="#"
                                                                            isActive={
                                                                                item ===
                                                                                participants.current_page
                                                                            }
                                                                            aria-label={`Halaman ${item}`}
                                                                            className="size-11 tabular-nums sm:size-8"
                                                                            onClick={(
                                                                                event,
                                                                            ) => {
                                                                                event.preventDefault();
                                                                                apply(
                                                                                    item,
                                                                                );
                                                                            }}
                                                                        >
                                                                            {
                                                                                item
                                                                            }
                                                                        </PaginationLink>
                                                                    </PaginationItem>
                                                                ),
                                                        )}
                                                        <PaginationItem>
                                                            <PaginationLink
                                                                href="#"
                                                                aria-label="Halaman berikutnya"
                                                                aria-disabled={
                                                                    participants.current_page >=
                                                                    participants.last_page
                                                                }
                                                                className={
                                                                    participants.current_page >=
                                                                    participants.last_page
                                                                        ? 'pointer-events-none size-11 opacity-50 sm:size-8'
                                                                        : 'size-11 sm:size-8'
                                                                }
                                                                onClick={(
                                                                    event,
                                                                ) => {
                                                                    event.preventDefault();
                                                                    if (
                                                                        participants.current_page >=
                                                                        participants.last_page
                                                                    ) {
                                                                        return;
                                                                    }
                                                                    apply(
                                                                        participants.current_page +
                                                                            1,
                                                                    );
                                                                }}
                                                            >
                                                                <NavArrowRight aria-hidden="true" />
                                                            </PaginationLink>
                                                        </PaginationItem>
                                                    </PaginationContent>
                                                </Pagination>
                                            </div>
                                        )}
                                    </>
                                )}
                            </div>
                        )}
                    </motion.div>
                </AnimatePresence>
            </CardContent>

            <ParticipantDetailDialog
                open={selected !== null}
                onOpenChange={(open) => {
                    if (!open) {
                        setSelected(null);
                    }
                }}
                title={selected?.student.name ?? 'Detail peserta'}
                description={
                    selected
                        ? `${selected.student.nis ? `NIS ${selected.student.nis} • ` : ''}${selected.place.name}`
                        : ''
                }
                detailUrl={selected?.detail_url ?? ''}
            >
                {selected && (
                    <DevelopmentDetailBody
                        row={selected}
                        runningWeekStart={runningWeekStart}
                    />
                )}
            </ParticipantDetailDialog>
        </Card>
    );
}
