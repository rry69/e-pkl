import {
    useCallback,
    useEffect,
    useLayoutEffect,
    useRef,
    useState,
    type FormEvent,
} from 'react';
import { Link, router } from '@inertiajs/react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import Counter from '@/components/animata/text/counter';
import SpendingRing, {
    type SpendingCategory,
} from '@/components/kokonutui/spending-ring';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import SectionHeader from '@/components/dashboard/section-header';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { Empty, EmptyDescription, EmptyHeader } from '@/components/ui/empty';
import { Input } from '@/components/ui/input';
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
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import {
    ArrowUpRight,
    Eye,
    Filter,
    MoreHoriz,
    NavArrowLeft,
    NavArrowRight,
} from 'iconoir-react';
import ParticipantDetailDialog from '@/components/dashboard/participant-detail-dialog';
import { UserAvatar } from '@/components/user-avatar';
import { DashboardSegmentedToggle } from '@/components/dashboard/dashboard-segmented-toggle';

export type ParticipantRow = {
    placement_id: number;
    student: {
        id: number | null;
        name: string;
        nis: string | null;
        avatar: string | null;
    };
    place: { id: number; name: string };
    placement_status: string;
    period: { start_date: string; end_date: string };
    remaining_days: number;
    attendance: {
        rate: number | null;
        present_days: number;
        recorded_days: number;
        expected_days: number;
        alpha_days: number;
        anomaly_days: number;
    };
    journals: {
        target: number;
        validated: number;
        pending: number;
        rejected: number;
        remaining: number;
        percentage: number | null;
    };
    assessment_status: 'completed' | 'incomplete' | 'none';
    assessment_label: string;
    condition: 'normal' | 'perhatian' | 'bermasalah';
    condition_label: string;
    reasons: string[];
    detail_url: string | null;
};

export type ParticipantSummary = {
    total: number;
    alpha_days_total: number;
    journals_validated_total: number;
    journals_target_total: number;
    by_condition: Record<
        ParticipantRow['condition'],
        {
            condition: ParticipantRow['condition'];
            label: string;
            count: number;
            alpha_days: number;
            journals_validated: number;
            journals_target: number;
        }
    >;
};

export type ParticipantPage = {
    data: ParticipantRow[];
    current_page: number;
    last_page: number;
    per_page: number;
    total: number;
    summary?: ParticipantSummary;
};

export type ParticipantFilters = {
    search: string;
    teacher_id: number | null;
    place_id: number | null;
    academic_year_id: number | null;
    status: string | null;
    condition: string | null;
    page: number;
};

export type ParticipantOptions = {
    teachers: Array<{ id: number; name: string }>;
    places: Array<{ id: number; name: string }>;
    years: Array<{ id: number; name: string }>;
};

// Color supports the text label, never replaces it.
const conditionText: Record<ParticipantRow['condition'], string> = {
    bermasalah: 'text-rose-600 dark:text-rose-400',
    perhatian: 'text-amber-700 dark:text-amber-400',
    normal: 'text-emerald-600 dark:text-emerald-400',
};

// Ring strokes for the Kokonut SpendingRing summary (same semantics as the
// condition text colours above).
const conditionRing: Record<
    ParticipantRow['condition'],
    Pick<SpendingCategory, 'stroke' | 'dot'>
> = {
    bermasalah: {
        stroke: 'stroke-rose-500 dark:stroke-rose-400',
        dot: 'bg-rose-500 dark:bg-rose-400',
    },
    perhatian: {
        stroke: 'stroke-amber-500 dark:stroke-amber-400',
        dot: 'bg-amber-500 dark:bg-amber-400',
    },
    normal: {
        stroke: 'stroke-emerald-500 dark:stroke-emerald-400',
        dot: 'bg-emerald-500 dark:bg-emerald-400',
    },
};

const assessmentText: Record<ParticipantRow['assessment_status'], string> = {
    completed: 'text-emerald-600 dark:text-emerald-400',
    incomplete: 'text-amber-700 dark:text-amber-400',
    none: 'text-muted-foreground',
};

const formatDate = (val: string): string =>
    `${val.slice(8, 10)}/${val.slice(5, 7)}/${val.slice(0, 4)}`;

// Only the top reason renders inline; the rest collapse to a count.
// Backend order (problems first, then attentions) is preserved.
function ConditionReason({ reasons }: { reasons: string[] }) {
    if (reasons.length === 0) {
        return null;
    }

    const extra = reasons.length - 1;

    return (
        <>
            <p className="mt-0.5 line-clamp-2 text-xs leading-[1.4] text-foreground/80">
                {reasons[0]}
            </p>
            {extra > 0 && (
                <p className="mt-0.5 text-[11px] text-muted-foreground">
                    +{extra} lainnya
                </p>
            )}
        </>
    );
}

function DetailButton({
    row,
    className,
    onDetail,
}: {
    row: ParticipantRow;
    className?: string;
    onDetail: (row: ParticipantRow) => void;
}) {
    if (!row.detail_url) {
        return null;
    }

    // Peserta (own) tetap ke halaman penempatan; modal hanya untuk rekap
    // monitoring staf dari dashboard.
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

const conditionOrder: ParticipantRow['condition'][] = [
    'bermasalah',
    'perhatian',
    'normal',
];

const pctOf = (value: number, total: number): number =>
    total > 0 ? Math.round((value / total) * 100) : 0;

// Kokonut SpendingRing for the condition mix; the text breakdown beside it
// stays the accessible source of the same numbers (plus alpha/journal detail
// the ring does not carry).
function SummaryChart({ summary }: { summary: ParticipantSummary }) {
    const reduceMotion = useReducedMotion() ?? false;
    const entries = conditionOrder
        .map((condition) => summary.by_condition[condition])
        .filter((entry) => entry.count > 0);
    const ringCategories: SpendingCategory[] = entries.map((entry) => ({
        name: entry.label,
        amount: entry.count,
        ...conditionRing[entry.condition],
    }));
    const journalPct = pctOf(
        summary.journals_validated_total,
        summary.journals_target_total,
    );

    return (
        <section aria-label="Ringkasan kondisi">
            <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                <h3 className="text-[13px] font-semibold text-foreground">
                    Ringkasan kondisi
                </h3>
                <span className="text-[11px] text-muted-foreground tabular-nums">
                    {summary.total} peserta
                </span>
            </div>
            <div className="mt-2 grid grid-cols-2 items-start gap-x-3 gap-y-3 min-[761px]:grid-cols-[minmax(0,260px)_minmax(0,1fr)_200px]">
                <div className="col-span-2 mx-auto w-full max-w-[320px] min-w-0 min-[761px]:col-span-1 min-[761px]:mx-0 min-[761px]:max-w-none">
                    <SpendingRing
                        title="Kondisi peserta"
                        categories={ringCategories}
                        format="number"
                        unit="peserta"
                        hideChange
                        className="w-full max-w-none"
                    />
                </div>
                <div className="min-w-0">
                    <p className="text-[11px] text-muted-foreground">
                        Dirinci per kondisi
                    </p>
                    <ul className="mt-1 border-t">
                        {entries.map((entry) => {
                            return (
                                <li key={entry.condition}>
                                    <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-3 gap-y-0.5 border-b px-0.5 py-2">
                                        <span
                                            className={`text-xs font-semibold ${conditionText[entry.condition]}`}
                                        >
                                            {entry.label}
                                        </span>
                                        <span className="text-xs whitespace-nowrap tabular-nums">
                                            <strong>
                                                {reduceMotion ? (
                                                    entry.count
                                                ) : (
                                                    <Counter
                                                        targetValue={
                                                            entry.count
                                                        }
                                                        className="font-bold"
                                                    />
                                                )}
                                            </strong>{' '}
                                            <span className="font-normal text-muted-foreground">
                                                (
                                                {pctOf(
                                                    entry.count,
                                                    summary.total,
                                                )}
                                                %)
                                            </span>
                                        </span>
                                        <span className="col-span-full text-[11px] text-muted-foreground tabular-nums">
                                            Alpha{' '}
                                            <strong className="font-semibold text-foreground/80">
                                                {entry.alpha_days} hari
                                            </strong>{' '}
                                            · Jurnal tervalidasi{' '}
                                            <strong className="font-semibold text-foreground/80">
                                                {entry.journals_validated}/
                                                {entry.journals_target}
                                            </strong>
                                            {entry.journals_target > 0 &&
                                                ` (${pctOf(entry.journals_validated, entry.journals_target)}%)`}
                                        </span>
                                    </div>
                                </li>
                            );
                        })}
                    </ul>
                </div>
                <div className="flex flex-col gap-3 rounded-lg bg-muted/40 p-2.5 min-[761px]:gap-4 min-[761px]:rounded-none min-[761px]:bg-transparent min-[761px]:p-0 min-[761px]:pl-5">
                    <div>
                        <p className="text-[11px] text-muted-foreground">
                            Total alpha
                        </p>
                        <p className="mt-0.5 text-sm leading-[1.3] font-semibold tabular-nums">
                            <span className="text-rose-600 dark:text-rose-400">
                                {reduceMotion ? (
                                    summary.alpha_days_total
                                ) : (
                                    <Counter
                                        targetValue={summary.alpha_days_total}
                                        className="text-base leading-[1.3] font-semibold text-rose-600 dark:text-rose-400"
                                    />
                                )}
                            </span>{' '}
                            <span className="text-[11px] font-normal text-muted-foreground">
                                hari
                            </span>
                        </p>
                    </div>
                    <div>
                        <p className="text-[11px] text-muted-foreground">
                            Jurnal tervalidasi
                        </p>
                        <p className="mt-0.5 text-sm leading-[1.3] font-semibold tabular-nums">
                            {reduceMotion ? (
                                summary.journals_validated_total
                            ) : (
                                <Counter
                                    targetValue={
                                        summary.journals_validated_total
                                    }
                                    className="text-base leading-[1.3] font-semibold text-foreground"
                                />
                            )}
                            /{summary.journals_target_total}{' '}
                            <span className="text-[11px] font-normal text-muted-foreground">
                                ({journalPct}%)
                            </span>
                        </p>
                        {summary.journals_target_total > 0 && (
                            <Progress
                                aria-hidden="true"
                                value={journalPct}
                                className="mt-1.5 h-1 bg-muted [&>div]:bg-foreground"
                            />
                        )}
                    </div>
                </div>
            </div>
        </section>
    );
}

// Peserta POV: one person's own progress as a compact overview panel,
// not a one-row table. Every field here already exists in the row payload.
function OwnOverview({
    row,
    onDetail,
}: {
    row: ParticipantRow;
    onDetail: (row: ParticipantRow) => void;
}) {
    const { attendance: a, journals: j } = row;
    const reduceMotion = useReducedMotion() ?? false;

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
                    <p className="mt-0.5 text-[11px] text-muted-foreground">
                        {formatDate(row.period.start_date)} –{' '}
                        {formatDate(row.period.end_date)}
                    </p>
                </div>
                <div className="w-full shrink-0 text-left lg:w-auto lg:text-right">
                    <p className="text-xs whitespace-nowrap">
                        <span className="text-muted-foreground">
                            Kondisi pemenuhan:{' '}
                        </span>
                        <Badge
                            variant="outline"
                            className={`rounded-full px-2 py-0.5 text-[11px] font-semibold whitespace-nowrap ${conditionText[row.condition]}`}
                        >
                            {row.condition_label}
                        </Badge>
                    </p>
                    <p className="mt-0.5 text-xs whitespace-nowrap text-muted-foreground">
                        Status PKL:{' '}
                        <span className="capitalize">
                            {row.placement_status}
                        </span>
                    </p>
                </div>
            </div>

            <dl className="border-t">
                <div className="flex items-start justify-between gap-4 border-b py-2">
                    <dt className="text-xs text-foreground/80">
                        Kehadiran (presensi tercatat)
                    </dt>
                    <dd className="text-right tabular-nums">
                        {a.rate !== null ? (
                            <>
                                <div className="text-sm leading-[1.25] font-semibold text-foreground">
                                    {reduceMotion ? (
                                        `${a.rate}%`
                                    ) : (
                                        <Counter
                                            targetValue={a.rate}
                                            format={(v) =>
                                                `${Number(v.toFixed(1))}%`
                                            }
                                            className="text-sm leading-[1.25] font-semibold text-foreground"
                                        />
                                    )}
                                </div>
                                <div className="mt-0.5 text-[11px] leading-[1.4] text-muted-foreground">
                                    {a.present_days}/{a.recorded_days} tercatat
                                    {a.alpha_days > 0 && (
                                        <span className="font-semibold text-rose-600 dark:text-rose-400">
                                            {' '}
                                            · {a.alpha_days} alpha
                                        </span>
                                    )}
                                </div>
                            </>
                        ) : (
                            <span className="text-sm text-muted-foreground">
                                Belum ada data
                            </span>
                        )}
                    </dd>
                </div>
                <div className="flex items-start justify-between gap-4 border-b py-2">
                    <dt className="text-xs text-foreground/80">
                        Jurnal tervalidasi
                    </dt>
                    <dd className="text-right tabular-nums">
                        <span className="text-sm leading-[1.25] font-semibold text-foreground">
                            {reduceMotion ? (
                                j.validated
                            ) : (
                                <Counter
                                    targetValue={j.validated}
                                    className="text-sm leading-[1.25] font-semibold text-foreground"
                                />
                            )}
                        </span>
                        {j.target > 0 && (
                            <span className="text-[11px] text-muted-foreground">
                                {' '}
                                / {j.target} target
                            </span>
                        )}
                        {(j.pending > 0 || j.rejected > 0) && (
                            <div className="mt-0.5 text-[11px] leading-[1.4]">
                                {j.pending > 0 && (
                                    <span className="text-amber-700 dark:text-amber-400">
                                        {j.pending} menunggu
                                    </span>
                                )}
                                {j.pending > 0 && j.rejected > 0 && ' · '}
                                {j.rejected > 0 && (
                                    <span className="text-rose-600 dark:text-rose-400">
                                        {j.rejected} ditolak
                                    </span>
                                )}
                            </div>
                        )}
                    </dd>
                </div>
                <div className="flex items-start justify-between gap-4 border-b py-2">
                    <dt className="text-xs text-foreground/80">Penilaian</dt>
                    <dd className="text-right">
                        <Badge
                            variant="outline"
                            className={`rounded-full px-2 py-0.5 text-[11px] font-semibold whitespace-nowrap ${assessmentText[row.assessment_status]}`}
                        >
                            {row.assessment_label}
                        </Badge>
                    </dd>
                </div>
                <div className="flex items-start justify-between gap-4 border-b py-2">
                    <dt className="text-xs text-foreground/80">
                        Sisa masa PKL
                    </dt>
                    <dd className="text-right tabular-nums">
                        <span className="text-sm leading-[1.25] font-semibold text-foreground">
                            {reduceMotion ? (
                                row.remaining_days
                            ) : (
                                <Counter
                                    targetValue={row.remaining_days}
                                    className="text-sm leading-[1.25] font-semibold text-foreground"
                                />
                            )}
                        </span>{' '}
                        <span className="text-[11px] text-muted-foreground">
                            hari
                        </span>
                    </dd>
                </div>
            </dl>

            <div className="mt-3">
                <h3 className="text-[13px] font-semibold text-foreground">
                    Hal yang perlu diperhatikan
                </h3>
                {row.reasons.length > 0 ? (
                    <ul className="mt-1.5 space-y-1 text-xs leading-[1.5] text-foreground/80">
                        {row.reasons.map((reason) => (
                            <li key={reason}>{reason}</li>
                        ))}
                    </ul>
                ) : (
                    <p className="mt-1.5 text-xs text-muted-foreground">
                        Tidak ada hal yang perlu diperhatikan.
                    </p>
                )}
            </div>

            {row.detail_url && (
                <div className="flex justify-end">
                    <DetailButton
                        row={row}
                        className="size-9 text-muted-foreground"
                        onDetail={onDetail}
                    />
                </div>
            )}
        </div>
    );
}

export function ParticipantDetailBody({ row }: { row: ParticipantRow }) {
    const { attendance: a, journals: j } = row;

    return (
        <div className="space-y-3">
            <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-lg bg-border lg:grid-cols-4">
                <div className="bg-background p-2.5 sm:p-3">
                    <dt className="text-[11px] font-medium text-muted-foreground">
                        Kondisi pemenuhan
                    </dt>
                    <dd className="mt-1.5 tabular-nums">
                        <span
                            className={`text-base font-semibold ${conditionText[row.condition]}`}
                        >
                            {row.condition_label}
                        </span>
                        <span className="mt-0.5 block text-[11px] text-muted-foreground">
                            Sisa masa {row.remaining_days} hari
                        </span>
                    </dd>
                </div>
                <div className="bg-background p-2.5 sm:p-3">
                    <dt className="text-[11px] font-medium text-muted-foreground">
                        Kehadiran (presensi tercatat)
                    </dt>
                    <dd className="mt-1.5 tabular-nums">
                        {a.rate !== null ? (
                            <>
                                <span className="text-base leading-none font-bold tracking-tight text-foreground">
                                    {a.rate}%
                                </span>
                                <span className="mt-0.5 block text-[11px] text-muted-foreground">
                                    {a.present_days}/{a.recorded_days} tercatat
                                    {a.alpha_days > 0 && (
                                        <span className="font-semibold text-rose-600 dark:text-rose-400">
                                            {' '}
                                            · {a.alpha_days} alpha
                                        </span>
                                    )}
                                </span>
                            </>
                        ) : (
                            <span className="text-sm text-muted-foreground">
                                Belum ada data
                            </span>
                        )}
                    </dd>
                </div>
                <div className="bg-background p-2.5 sm:p-3">
                    <dt className="text-[11px] font-medium text-muted-foreground">
                        Jurnal
                    </dt>
                    <dd className="mt-1.5 tabular-nums">
                        <span className="text-base leading-none font-bold tracking-tight text-foreground">
                            {j.validated}
                        </span>
                        {j.target > 0 && (
                            <span className="text-[11px] text-muted-foreground">
                                {' '}
                                / {j.target} tervalidasi
                                {j.percentage !== null && ` (${j.percentage}%)`}
                            </span>
                        )}
                        {(j.pending > 0 ||
                            j.rejected > 0 ||
                            j.remaining > 0) && (
                            <span className="mt-0.5 block text-[11px] text-muted-foreground">
                                {[
                                    j.pending > 0 && `${j.pending} menunggu`,
                                    j.rejected > 0 && `${j.rejected} ditolak`,
                                    j.remaining > 0 && `${j.remaining} tersisa`,
                                ]
                                    .filter(Boolean)
                                    .join(' · ')}
                            </span>
                        )}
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

            <div>
                <h3 className="text-[13px] font-semibold text-foreground">
                    Hal yang perlu diperhatikan
                </h3>
                {row.reasons.length > 0 ? (
                    <ul className="mt-1.5 divide-y border-y text-xs leading-[1.5] text-foreground/80">
                        {row.reasons.map((reason) => (
                            <li key={reason} className="py-1.5">
                                {reason}
                            </li>
                        ))}
                    </ul>
                ) : (
                    <p className="mt-1.5 text-xs text-muted-foreground">
                        Tidak ada hal yang perlu diperhatikan.
                    </p>
                )}
            </div>
        </div>
    );
}

function ParticipantCells({
    row,
    onDetail,
}: {
    row: ParticipantRow;
    onDetail: (row: ParticipantRow) => void;
}) {
    const hasJournalSub = row.journals.pending > 0 || row.journals.rejected > 0;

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
                        <div className="text-[13px] leading-[1.35] font-semibold text-foreground">
                            {row.student.name}
                        </div>
                        <div className="mt-0.5 text-[11px] text-muted-foreground">
                            {row.student.nis ? `NIS ${row.student.nis}` : '—'}
                        </div>
                    </div>
                </div>
            </TableCell>
            <TableCell className="px-2 py-2 align-top whitespace-normal">
                <div className="text-[13px] leading-[1.4] font-semibold text-foreground">
                    {row.place.name}
                </div>
                <div className="mt-0.5 text-[11px] text-muted-foreground">
                    {formatDate(row.period.start_date)} –{' '}
                    {formatDate(row.period.end_date)}
                </div>
            </TableCell>
            <TableCell className="px-2 py-2 align-top whitespace-normal tabular-nums">
                {row.attendance.rate !== null ? (
                    <>
                        <span className="text-[13px] leading-[1.2] font-semibold text-foreground">
                            {row.attendance.rate}%
                        </span>
                        <div className="mt-0.5 text-[11px] leading-[1.4] text-muted-foreground">
                            {row.attendance.present_days}/
                            {row.attendance.recorded_days} tercatat
                        </div>
                        {row.attendance.alpha_days > 0 && (
                            <div className="mt-0.5 text-[11px] leading-[1.4] font-semibold text-rose-600 dark:text-rose-400">
                                {row.attendance.alpha_days} alpha
                            </div>
                        )}
                    </>
                ) : (
                    <span className="text-muted-foreground">
                        Belum ada data
                    </span>
                )}
            </TableCell>
            <TableCell className="px-2 py-2 align-top whitespace-normal tabular-nums">
                <span className="text-[13px] font-semibold text-foreground">
                    {row.journals.validated}
                </span>
                <span className="text-muted-foreground">
                    {row.journals.target > 0
                        ? `/${row.journals.target} tervalidasi`
                        : ' tervalidasi'}
                </span>
                {hasJournalSub && (
                    <div className="mt-0.5 text-[11px] leading-[1.4] text-muted-foreground">
                        {row.journals.pending > 0 &&
                            `${row.journals.pending} menunggu`}
                        {row.journals.pending > 0 &&
                            row.journals.rejected > 0 &&
                            ' · '}
                        {row.journals.rejected > 0 &&
                            `${row.journals.rejected} ditolak`}
                    </div>
                )}
            </TableCell>
            <TableCell className="px-2 py-2 align-top whitespace-normal">
                <span
                    className={`text-[13px] leading-[1.4] font-medium ${assessmentText[row.assessment_status]}`}
                >
                    {row.assessment_label}
                </span>
            </TableCell>
            <TableCell className="px-2 py-2 align-top whitespace-normal tabular-nums">
                <span className="text-[13px] leading-[1.2] font-semibold text-foreground">
                    {row.remaining_days}
                </span>{' '}
                <span className="text-[11px] text-muted-foreground">hari</span>
                <div className="mt-0.5 text-[11px] leading-[1.4] text-muted-foreground capitalize">
                    {row.placement_status}
                </div>
            </TableCell>
            <TableCell className="px-2 py-2 align-top whitespace-normal">
                <span
                    className={`text-xs leading-[1.35] font-semibold ${conditionText[row.condition]}`}
                >
                    {row.condition_label}
                </span>
                <ConditionReason reasons={row.reasons} />
            </TableCell>
            <TableCell className="px-2 py-2 align-top whitespace-normal">
                <DetailButton
                    row={row}
                    className="size-8 text-muted-foreground"
                    onDetail={onDetail}
                />
            </TableCell>
        </>
    );
}

const labelClass = 'block text-[11px] font-medium text-muted-foreground';

export default function ParticipantMonitoring({
    page,
    filters,
    options,
    own = false,
}: {
    page: ParticipantPage;
    filters: ParticipantFilters;
    options: ParticipantOptions;
    own?: boolean;
}) {
    const [search, setSearch] = useState(filters.search);
    const [teacherId, setTeacherId] = useState(
        filters.teacher_id ? String(filters.teacher_id) : 'all',
    );
    const [placeId, setPlaceId] = useState(
        filters.place_id ? String(filters.place_id) : 'all',
    );
    const [yearId, setYearId] = useState(
        filters.academic_year_id ? String(filters.academic_year_id) : 'all',
    );
    const [status, setStatus] = useState(filters.status ?? 'all');
    const [condition, setCondition] = useState(filters.condition ?? 'all');
    const hasTeachers = options.teachers.length > 0;

    const [selected, setSelected] = useState<ParticipantRow | null>(null);
    const [clientPage, setClientPage] = useState(filters.page);
    // Halaman yang benar-benar dirender tabel/kartu. Selama transisi,
    // clientPage (tujuan, menggerakkan tombol) sudah berubah lebih dulu,
    // renderPage menyusul setelah baris lama memudar keluar.
    const [renderPage, setRenderPage] = useState(filters.page);
    const [pagePhase, setPagePhase] = useState<'idle' | 'out' | 'in'>('idle');
    const [pageDirection, setPageDirection] = useState(1);
    const pageTimerRef = useRef<number | null>(null);
    const pendingScrollRef = useRef<number | null>(null);
    const [activeTab, setActiveTab] = useState<'ringkasan' | 'daftar'>(
        'ringkasan',
    );

    useEffect(() => {
        setSelected(null);
        setClientPage(filters.page);
        setRenderPage(filters.page);
        setPagePhase('idle');
        setPageDirection(1);
        if (pageTimerRef.current !== null) {
            window.clearTimeout(pageTimerRef.current);
            pageTimerRef.current = null;
        }
    }, [
        page.current_page,
        filters.search,
        filters.teacher_id,
        filters.place_id,
        filters.academic_year_id,
        filters.status,
        filters.condition,
        filters.page,
    ]);

    // The server ships every filtered row once; paging only slices it, so
    // page buttons never request, reload, or show loading.
    const lastPage = page.last_page;
    const currentPage = own ? 1 : Math.min(Math.max(clientPage, 1), lastPage);
    const renderCurrentPage = own
        ? 1
        : Math.min(Math.max(renderPage, 1), lastPage);
    const pageRows = own
        ? page.data
        : page.data.slice(
              (renderCurrentPage - 1) * page.per_page,
              renderCurrentPage * page.per_page,
          );
    const summary = page.summary;
    const showTabs = !own && !!summary && summary.total > 0;

    // Tanpa ringkasan (mis. hasil filter kosong) tab disembunyikan dan
    // filter harus terlihat agar bisa dilonggarkan — arahkan ke Daftar.
    useEffect(() => {
        if (!showTabs) {
            setActiveTab('daftar');
        }
    }, [showTabs]);

    // Numbered pages stay compact: first, last, and neighbours of current;
    // null renders the ellipsis between gaps.
    const paginationItems: Array<number | null> = (() => {
        if (page.last_page <= 7) {
            return Array.from({ length: page.last_page }, (_, i) => i + 1);
        }
        const pages = [
            1,
            page.last_page,
            currentPage - 1,
            currentPage,
            currentPage + 1,
        ]
            .filter(
                (p, i, a) =>
                    p >= 1 && p <= page.last_page && a.indexOf(p) === i,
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

    const pageAnimClass =
        pagePhase === 'out'
            ? pageDirection > 0
                ? 'animate-out fade-out-0 slide-out-to-top-1 duration-150'
                : 'animate-out fade-out-0 slide-out-to-bottom-1 duration-150'
            : pagePhase === 'in'
              ? pageDirection > 0
                  ? 'animate-in fade-in-0 slide-in-from-bottom-1 duration-200'
                  : 'animate-in fade-in-0 slide-in-from-top-1 duration-200'
              : '';

    const tabPanelClass =
        'animate-in fade-in-0 slide-in-from-bottom-1 duration-200 [--tw-ease:cubic-bezier(0.16,1,0.3,1)] motion-reduce:animate-none';

    useEffect(
        () => () => {
            if (pageTimerRef.current !== null) {
                window.clearTimeout(pageTimerRef.current);
            }
        },
        [],
    );

    const goToPage = (next: number) => {
        // Transisi dua fase agar pergantian halaman tidak patah: baris lama
        // memudar keluar dulu, baru baris tujuan masuk. Posisi layar
        // disimpan dan dipulihkan tepat saat baris berganti (renderPage).
        const target = Math.min(Math.max(next, 1), lastPage);
        if (target === currentPage) {
            return;
        }
        if (pageTimerRef.current !== null) {
            window.clearTimeout(pageTimerRef.current);
            pageTimerRef.current = null;
        }
        pendingScrollRef.current = window.scrollY;
        if (target === renderCurrentPage) {
            // Klik kembali ke halaman yang sedang tampil di tengah
            // transisi: batalkan pergantian, tampilkan apa adanya.
            setClientPage(target);
            setPagePhase('idle');
            return;
        }
        setPageDirection(target > renderCurrentPage ? 1 : -1);
        setClientPage(target);
        if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
            setRenderPage(target);
            setPagePhase('idle');
            return;
        }
        setPagePhase('out');
        pageTimerRef.current = window.setTimeout(() => {
            setRenderPage(target);
            setPagePhase('in');
            pageTimerRef.current = null;
        }, 150);
    };

    useLayoutEffect(() => {
        if (pendingScrollRef.current === null) {
            return;
        }
        window.scrollTo(0, pendingScrollRef.current);
        pendingScrollRef.current = null;
    }, [renderCurrentPage]);

    const apply = useCallback(
        (nextPage = 1, overrides: Record<string, string> = {}) => {
            router.get(
                '/dashboard',
                {
                    participant_search: overrides.search ?? search,
                    participant_teacher_id:
                        overrides.teacherId ??
                        (teacherId === 'all' ? '' : teacherId),
                    participant_place_id:
                        overrides.placeId ?? (placeId === 'all' ? '' : placeId),
                    participant_period_id:
                        overrides.yearId ?? (yearId === 'all' ? '' : yearId),
                    participant_status:
                        overrides.status ?? (status === 'all' ? '' : status),
                    participant_condition:
                        overrides.condition ??
                        (condition === 'all' ? '' : condition),
                    participant_page: nextPage,
                },
                { preserveScroll: true, preserveState: true },
            );
        },
        [search, teacherId, placeId, yearId, status, condition],
    );

    const handleFilter = (e: FormEvent) => {
        e.preventDefault();
        apply(1);
    };

    // Search applies itself after a pause in typing; the selects still go
    // through Terapkan. The backend search is one scoped SQL filter, so a
    // pause causes a single narrow request. appliedSearchRef tracks what
    // the server last confirmed so a pending timer never refires it.
    const appliedSearchRef = useRef(filters.search);

    useEffect(() => {
        appliedSearchRef.current = filters.search;
    }, [filters.search]);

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
    }, [search, apply]);

    return (
        <Card
            id="monitoring-peserta"
            className="scroll-mt-6 [overflow-anchor:none]"
        >
            <CardHeader className="px-3 pb-2 sm:px-4">
                <SectionHeader
                    title={
                        own ? 'Progres PKL Saya' : 'Monitoring Progres Peserta'
                    }
                    description={
                        own
                            ? 'Kehadiran, jurnal, dan penilaian dari penempatan Anda saat ini. Kehadiran memakai presensi tercatat — berbeda dari tren mingguan di bawahnya.'
                            : 'Peserta yang perlu perhatian tampil lebih dahulu. Kondisi dinilai dari data presensi, jurnal, dan penilaian — bukan skor buatan. Kehadiran memakai presensi tercatat, berbeda dari tren mingguan yang memakai hari kerja efektif.'
                    }
                />
            </CardHeader>
            <CardContent className="space-y-3 px-3 sm:px-4">
                {showTabs && (
                    <div className="mb-3">
                        <DashboardSegmentedToggle<'ringkasan' | 'daftar'>
                            ariaLabel="Bagian Monitoring Progres Peserta"
                            value={activeTab}
                            onChange={(id) => setActiveTab(id)}
                            layoutId="participant-monitoring-subtab-indicator"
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
                        {showTabs && activeTab === 'ringkasan' && summary ? (
                            <div
                                role="tabpanel"
                                id="participant-panel-ringkasan"
                                className={tabPanelClass}
                            >
                                <SummaryChart summary={summary} />
                            </div>
                        ) : (
                            <div
                                role={showTabs ? 'tabpanel' : undefined}
                                id={
                                    showTabs
                                        ? 'participant-panel-daftar'
                                        : undefined
                                }
                                className={
                                    showTabs
                                        ? `${tabPanelClass} space-y-4`
                                        : 'space-y-4'
                                }
                            >
                                {!own && (
                                    <form
                                        onSubmit={handleFilter}
                                        className="grid grid-cols-2 items-end gap-2 border-b pb-3 sm:gap-3 lg:grid-cols-12"
                                    >
                                        <div
                                            className={`col-span-2 flex min-w-0 flex-col gap-1.5 ${hasTeachers ? 'lg:col-span-4' : 'lg:col-span-8'}`}
                                        >
                                            <label
                                                className={labelClass}
                                                htmlFor="participant-search"
                                            >
                                                Cari peserta
                                            </label>
                                            <Input
                                                id="participant-search"
                                                value={search}
                                                onChange={(e) =>
                                                    setSearch(e.target.value)
                                                }
                                                placeholder="Nama atau NIS…"
                                            />
                                        </div>
                                        {options.teachers.length > 0 && (
                                            <div className="flex min-w-0 flex-col gap-1.5 lg:col-span-4">
                                                <label
                                                    className={labelClass}
                                                    htmlFor="participant-teacher"
                                                >
                                                    Guru
                                                </label>
                                                <Select
                                                    value={teacherId}
                                                    onValueChange={setTeacherId}
                                                >
                                                    <SelectTrigger
                                                        id="participant-teacher"
                                                        className="w-full"
                                                    >
                                                        <SelectValue placeholder="Semua Guru" />
                                                    </SelectTrigger>
                                                    <SelectContent>
                                                        <SelectItem value="all">
                                                            Semua Guru
                                                        </SelectItem>
                                                        {options.teachers.map(
                                                            (t) => (
                                                                <SelectItem
                                                                    key={t.id}
                                                                    value={String(
                                                                        t.id,
                                                                    )}
                                                                >
                                                                    {t.name}
                                                                </SelectItem>
                                                            ),
                                                        )}
                                                    </SelectContent>
                                                </Select>
                                            </div>
                                        )}
                                        <div className="flex min-w-0 flex-col gap-1.5 lg:col-span-4">
                                            <label
                                                className={labelClass}
                                                htmlFor="participant-place"
                                            >
                                                DUDI
                                            </label>
                                            <Select
                                                value={placeId}
                                                onValueChange={setPlaceId}
                                            >
                                                <SelectTrigger
                                                    id="participant-place"
                                                    className="w-full"
                                                >
                                                    <SelectValue placeholder="Semua DUDI" />
                                                </SelectTrigger>
                                                <SelectContent>
                                                    <SelectItem value="all">
                                                        Semua DUDI
                                                    </SelectItem>
                                                    {options.places.map((p) => (
                                                        <SelectItem
                                                            key={p.id}
                                                            value={String(p.id)}
                                                        >
                                                            {p.name}
                                                        </SelectItem>
                                                    ))}
                                                </SelectContent>
                                            </Select>
                                        </div>
                                        <div className="flex min-w-0 flex-col gap-1.5 lg:col-span-3">
                                            <label
                                                className={labelClass}
                                                htmlFor="participant-condition"
                                            >
                                                Kondisi
                                            </label>
                                            <Select
                                                value={condition}
                                                onValueChange={setCondition}
                                            >
                                                <SelectTrigger
                                                    id="participant-condition"
                                                    className="w-full"
                                                >
                                                    <SelectValue placeholder="Semua Kondisi" />
                                                </SelectTrigger>
                                                <SelectContent>
                                                    <SelectItem value="all">
                                                        Semua Kondisi
                                                    </SelectItem>
                                                    <SelectItem value="bermasalah">
                                                        Bermasalah
                                                    </SelectItem>
                                                    <SelectItem value="perhatian">
                                                        Perlu perhatian
                                                    </SelectItem>
                                                    <SelectItem value="normal">
                                                        Normal
                                                    </SelectItem>
                                                </SelectContent>
                                            </Select>
                                        </div>
                                        <div className="flex min-w-0 flex-col gap-1.5 lg:col-span-3">
                                            <label
                                                className={labelClass}
                                                htmlFor="participant-period"
                                            >
                                                Periode
                                            </label>
                                            <Select
                                                value={yearId}
                                                onValueChange={setYearId}
                                            >
                                                <SelectTrigger
                                                    id="participant-period"
                                                    className="w-full"
                                                >
                                                    <SelectValue placeholder="Semua Periode" />
                                                </SelectTrigger>
                                                <SelectContent>
                                                    <SelectItem value="all">
                                                        Semua Periode
                                                    </SelectItem>
                                                    {options.years.map((y) => (
                                                        <SelectItem
                                                            key={y.id}
                                                            value={String(y.id)}
                                                        >
                                                            {y.name}
                                                        </SelectItem>
                                                    ))}
                                                </SelectContent>
                                            </Select>
                                        </div>
                                        <div className="flex min-w-0 flex-col gap-1.5 lg:col-span-3">
                                            <label
                                                className={labelClass}
                                                htmlFor="participant-status"
                                            >
                                                Status
                                            </label>
                                            <Select
                                                value={status}
                                                onValueChange={setStatus}
                                            >
                                                <SelectTrigger
                                                    id="participant-status"
                                                    className="w-full"
                                                >
                                                    <SelectValue placeholder="Semua Status" />
                                                </SelectTrigger>
                                                <SelectContent>
                                                    <SelectItem value="all">
                                                        Semua Status
                                                    </SelectItem>
                                                    <SelectItem value="aktif">
                                                        Aktif
                                                    </SelectItem>
                                                    <SelectItem value="selesai">
                                                        Selesai
                                                    </SelectItem>
                                                </SelectContent>
                                            </Select>
                                        </div>
                                        <div className="flex min-w-0 items-center lg:col-span-3">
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

                                {page.data.length === 0 ? (
                                    <Empty className="px-3 py-4 md:p-5">
                                        <EmptyHeader>
                                            <EmptyDescription>
                                                {own
                                                    ? 'Belum ada penempatan aktif atau selesai yang dapat dipantau.'
                                                    : 'Tidak ada peserta yang cocok dengan filter. Coba longgarkan pencarian atau filter.'}
                                            </EmptyDescription>
                                        </EmptyHeader>
                                    </Empty>
                                ) : own ? (
                                    <div className="space-y-3">
                                        {page.data.map((row) => (
                                            <OwnOverview
                                                key={row.placement_id}
                                                row={row}
                                                onDetail={setSelected}
                                            />
                                        ))}
                                    </div>
                                ) : (
                                    <>
                                        <div
                                            key={renderCurrentPage}
                                            id="participant-cards"
                                            className={`grid gap-2 [--tw-ease:cubic-bezier(0.16,1,0.3,1)] motion-reduce:animate-none min-[1400px]:hidden md:grid-cols-2 ${pageAnimClass}`}
                                        >
                                            {pageRows.map((row) => (
                                                <article
                                                    key={row.placement_id}
                                                    className="rounded-lg bg-muted/30 p-3"
                                                >
                                                    <div className="flex items-start justify-between gap-4">
                                                        <div className="min-w-0">
                                                            <p className="text-[13px] leading-[1.35] font-semibold text-foreground">
                                                                {
                                                                    row.student
                                                                        .name
                                                                }
                                                            </p>
                                                            <p className="mt-0.5 text-[11px] leading-[1.4] text-muted-foreground">
                                                                {row.student.nis
                                                                    ? `NIS ${row.student.nis} · `
                                                                    : ''}
                                                                {row.place.name}
                                                            </p>
                                                            <p className="mt-0.5 text-[11px] leading-[1.4] text-muted-foreground">
                                                                {formatDate(
                                                                    row.period
                                                                        .start_date,
                                                                )}{' '}
                                                                –{' '}
                                                                {formatDate(
                                                                    row.period
                                                                        .end_date,
                                                                )}
                                                            </p>
                                                        </div>
                                                        <div className="max-w-[46%] shrink-0 text-right">
                                                            <p className="text-xs text-muted-foreground">
                                                                Kondisi
                                                                pemenuhan
                                                            </p>
                                                            <p
                                                                className={`leading-[1.35] font-semibold whitespace-nowrap ${conditionText[row.condition]}`}
                                                            >
                                                                {
                                                                    row.condition_label
                                                                }
                                                            </p>
                                                            <ConditionReason
                                                                reasons={
                                                                    row.reasons
                                                                }
                                                            />
                                                        </div>
                                                    </div>
                                                    <dl className="mt-2.5 grid grid-cols-2 gap-x-3 gap-y-2 text-xs">
                                                        <div>
                                                            <dt className="text-[11px] text-muted-foreground">
                                                                Kehadiran
                                                                (presensi
                                                                tercatat)
                                                            </dt>
                                                            <dd className="mt-0.5 leading-[1.45] tabular-nums">
                                                                {row.attendance
                                                                    .rate !==
                                                                null ? (
                                                                    <>
                                                                        <span className="font-semibold text-foreground">
                                                                            {
                                                                                row
                                                                                    .attendance
                                                                                    .rate
                                                                            }
                                                                            %
                                                                        </span>
                                                                        <div className="text-[11px] text-muted-foreground">
                                                                            {
                                                                                row
                                                                                    .attendance
                                                                                    .present_days
                                                                            }
                                                                            /
                                                                            {
                                                                                row
                                                                                    .attendance
                                                                                    .recorded_days
                                                                            }{' '}
                                                                            tercatat
                                                                            {row
                                                                                .attendance
                                                                                .alpha_days >
                                                                                0 && (
                                                                                <span className="font-semibold text-rose-600 dark:text-rose-400">
                                                                                    {' '}
                                                                                    ·{' '}
                                                                                    {
                                                                                        row
                                                                                            .attendance
                                                                                            .alpha_days
                                                                                    }{' '}
                                                                                    alpha
                                                                                </span>
                                                                            )}
                                                                        </div>
                                                                    </>
                                                                ) : (
                                                                    <span className="text-muted-foreground">
                                                                        Belum
                                                                        ada data
                                                                    </span>
                                                                )}
                                                            </dd>
                                                        </div>
                                                        <div>
                                                            <dt className="text-[11px] text-muted-foreground">
                                                                Jurnal
                                                            </dt>
                                                            <dd className="mt-0.5 leading-[1.45] tabular-nums">
                                                                {row.journals
                                                                    .target > 0
                                                                    ? `${row.journals.validated}/${row.journals.target} tervalidasi`
                                                                    : `${row.journals.validated} tervalidasi`}
                                                                {(row.journals
                                                                    .pending >
                                                                    0 ||
                                                                    row.journals
                                                                        .rejected >
                                                                        0) && (
                                                                    <div className="text-[11px] text-muted-foreground">
                                                                        {row
                                                                            .journals
                                                                            .pending >
                                                                            0 &&
                                                                            `${row.journals.pending} menunggu`}
                                                                        {row
                                                                            .journals
                                                                            .pending >
                                                                            0 &&
                                                                            row
                                                                                .journals
                                                                                .rejected >
                                                                                0 &&
                                                                            ' · '}
                                                                        {row
                                                                            .journals
                                                                            .rejected >
                                                                            0 &&
                                                                            `${row.journals.rejected} ditolak`}
                                                                    </div>
                                                                )}
                                                            </dd>
                                                        </div>
                                                        <div>
                                                            <dt className="text-[11px] text-muted-foreground">
                                                                Penilaian
                                                            </dt>
                                                            <dd className="mt-0.5">
                                                                <span
                                                                    className={`leading-[1.45] font-semibold ${assessmentText[row.assessment_status]}`}
                                                                >
                                                                    {
                                                                        row.assessment_label
                                                                    }
                                                                </span>
                                                            </dd>
                                                        </div>
                                                        <div>
                                                            <dt className="text-[11px] text-muted-foreground">
                                                                Sisa masa
                                                            </dt>
                                                            <dd className="mt-0.5 leading-[1.45] tabular-nums">
                                                                <span className="font-semibold text-foreground">
                                                                    {
                                                                        row.remaining_days
                                                                    }{' '}
                                                                    hari
                                                                </span>{' '}
                                                                <span className="text-[11px] text-muted-foreground">
                                                                    ·{' '}
                                                                    <span className="capitalize">
                                                                        {
                                                                            row.placement_status
                                                                        }
                                                                    </span>
                                                                </span>
                                                            </dd>
                                                        </div>
                                                    </dl>
                                                    {row.detail_url && (
                                                        <div className="mt-2 flex justify-end">
                                                            <DetailButton
                                                                row={row}
                                                                className="size-8 text-muted-foreground"
                                                                onDetail={
                                                                    setSelected
                                                                }
                                                            />
                                                        </div>
                                                    )}
                                                </article>
                                            ))}
                                        </div>
                                        <div
                                            key={renderCurrentPage}
                                            id="participant-table-wrap"
                                            className={`hidden overflow-hidden rounded-lg [--tw-ease:cubic-bezier(0.16,1,0.3,1)] motion-reduce:animate-none min-[1400px]:block [&>div]:overflow-x-hidden ${pageAnimClass}`}
                                        >
                                            <Table className="w-full table-fixed">
                                                <caption className="sr-only">
                                                    Monitoring progres peserta
                                                </caption>
                                                <colgroup>
                                                    <col
                                                        style={{
                                                            width: '14.4%',
                                                        }}
                                                    />
                                                    <col
                                                        style={{
                                                            width: '16.6%',
                                                        }}
                                                    />
                                                    <col
                                                        style={{
                                                            width: '12.9%',
                                                        }}
                                                    />
                                                    <col
                                                        style={{
                                                            width: '10.6%',
                                                        }}
                                                    />
                                                    <col
                                                        style={{
                                                            width: '9.1%',
                                                        }}
                                                    />
                                                    <col
                                                        style={{
                                                            width: '7.2%',
                                                        }}
                                                    />
                                                    <col
                                                        style={{
                                                            width: '15.9%',
                                                        }}
                                                    />
                                                    <col
                                                        style={{
                                                            width: '13.3%',
                                                        }}
                                                    />
                                                </colgroup>
                                                <TableHeader>
                                                    <TableRow className="border-b-0! bg-muted/40 text-left text-[11px] text-muted-foreground hover:bg-muted/40">
                                                        <TableHead className="h-auto px-3 py-2.5 font-semibold whitespace-normal">
                                                            Peserta
                                                        </TableHead>
                                                        <TableHead className="h-auto px-3 py-2.5 font-semibold whitespace-normal">
                                                            Tempat & Periode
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
                                                                        Kehadiran
                                                                        <span className="block font-normal">
                                                                            dari
                                                                            presensi
                                                                            tercatat
                                                                        </span>
                                                                    </span>
                                                                </TooltipTrigger>
                                                                <TooltipContent side="top">
                                                                    Hadir +
                                                                    terlambat +
                                                                    izin/sakit
                                                                    disetujui,
                                                                    dibagi
                                                                    presensi
                                                                    tercatat
                                                                    (termasuk
                                                                    anomali)
                                                                    dalam
                                                                    periode PKL
                                                                </TooltipContent>
                                                            </Tooltip>
                                                        </TableHead>
                                                        <TableHead className="h-auto px-3 py-2.5 font-semibold whitespace-normal">
                                                            Jurnal
                                                        </TableHead>
                                                        <TableHead className="h-auto px-3 py-2.5 font-semibold whitespace-normal">
                                                            Penilaian
                                                        </TableHead>
                                                        <TableHead className="h-auto px-3 py-2.5 font-semibold whitespace-normal">
                                                            Sisa Masa
                                                        </TableHead>
                                                        <TableHead className="h-auto px-3 py-2.5 font-semibold whitespace-normal">
                                                            Kondisi
                                                        </TableHead>
                                                        <TableHead
                                                            className="h-auto px-3 py-2.5 font-semibold whitespace-normal"
                                                            aria-label="Detail"
                                                        />
                                                    </TableRow>
                                                </TableHeader>
                                                <TableBody>
                                                    {pageRows.map((row) => (
                                                        <TableRow
                                                            key={
                                                                row.placement_id
                                                            }
                                                            className="border-b-0 transition-colors hover:bg-muted/40"
                                                        >
                                                            <ParticipantCells
                                                                row={row}
                                                                onDetail={
                                                                    setSelected
                                                                }
                                                            />
                                                        </TableRow>
                                                    ))}
                                                </TableBody>
                                            </Table>
                                        </div>

                                        {!own && page.last_page > 1 && (
                                            <div className="flex flex-wrap items-center justify-between gap-2">
                                                <span className="text-xs text-muted-foreground tabular-nums">
                                                    {page.total} peserta
                                                    <span
                                                        className="sr-only"
                                                        aria-live="polite"
                                                    >
                                                        , halaman {currentPage}{' '}
                                                        dari {page.last_page}
                                                    </span>
                                                </span>
                                                <Pagination
                                                    aria-label="Navigasi halaman peserta"
                                                    className="mx-0 w-auto justify-end"
                                                >
                                                    <PaginationContent className="flex-wrap justify-end gap-1 sm:flex-nowrap">
                                                        <PaginationItem>
                                                            <PaginationLink
                                                                href="#"
                                                                aria-label="Halaman sebelumnya"
                                                                aria-disabled={
                                                                    currentPage <=
                                                                    1
                                                                }
                                                                className={
                                                                    currentPage <=
                                                                    1
                                                                        ? 'pointer-events-none size-11 opacity-50 sm:size-8'
                                                                        : 'size-11 sm:size-8'
                                                                }
                                                                onClick={(
                                                                    event,
                                                                ) => {
                                                                    event.preventDefault();
                                                                    goToPage(
                                                                        currentPage -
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
                                                                                currentPage
                                                                            }
                                                                            aria-label={`Halaman ${item}`}
                                                                            className="size-11 tabular-nums sm:size-8"
                                                                            onClick={(
                                                                                event,
                                                                            ) => {
                                                                                event.preventDefault();
                                                                                goToPage(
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
                                                                    currentPage >=
                                                                    page.last_page
                                                                }
                                                                className={
                                                                    currentPage >=
                                                                    page.last_page
                                                                        ? 'pointer-events-none size-11 opacity-50 sm:size-8'
                                                                        : 'size-11 sm:size-8'
                                                                }
                                                                onClick={(
                                                                    event,
                                                                ) => {
                                                                    event.preventDefault();
                                                                    goToPage(
                                                                        currentPage +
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
                        ? `${selected.student.nis ? `NIS ${selected.student.nis} • ` : ''}${selected.place.name} • ${formatDate(selected.period.start_date)} – ${formatDate(selected.period.end_date)}`
                        : ''
                }
                detailUrl={selected?.detail_url ?? ''}
            >
                {selected && <ParticipantDetailBody row={selected} />}
            </ParticipantDetailDialog>
        </Card>
    );
}
