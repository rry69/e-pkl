import { DashboardSegmentedToggle } from '@/components/dashboard/dashboard-segmented-toggle';
import { Link } from '@inertiajs/react';
import { ArrowUpRight, Eye } from 'iconoir-react';
import type { ReactNode } from 'react';
import AppleActivityCard, {
    type ActivityData,
} from '@/components/kokonutui/apple-activity-card';
import MetricCard, {
    type MetricPoint,
} from '@/components/kokonutui/metric-card';
import SpendingRing, {
    type SpendingCategory,
} from '@/components/kokonutui/spending-ring';
import UptimeCard, {
    type UptimeService,
} from '@/components/kokonutui/uptime-card';
import { Button } from '@/components/ui/button';
import {
    Tooltip,
    TooltipContent,
    TooltipTrigger,
} from '@/components/ui/tooltip';
import { cn } from '@/lib/utils';

export type SupervisorStudent = {
    id: number;
    student_name: string;
    place_name: string;
};

type Summary = {
    hadir: number;
    terlambat: number;
    izin: number;
    sakit: number;
    present: number;
    total: number;
};

export type SupervisorCumulative = {
    hadir: number;
    terlambat: number;
    luar_radius: number;
    perlu_koreksi: number;
    izin: number;
    sakit: number;
    present: number;
    total_presensi: number;
    attendance_rate: number;
    total_placements: number;
    active_placements: number;
    total_journals: number;
    validated_journals: number;
    pending_journals: number;
    finalized_assessments: number;
};

export type SupervisorActivity = ActivityData;

type SupervisorDudiCompliance = {
    title: string;
    days: number;
    endDate: string;
    services: UptimeService[];
};

export type SupervisorViewMode = 'all' | 'today' | 'cumulative';

const numberFormat = new Intl.NumberFormat('id-ID', {
    maximumFractionDigits: 1,
});

const formatNumber = (value: number) => numberFormat.format(value);
const clampPercent = (value: number) => Math.min(100, Math.max(0, value));
const percentOf = (value: number, total: number) =>
    total > 0 ? Math.round((value / total) * 100) : 0;
const formatFullDate = (iso: string) =>
    `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}`;

const viewOptions: Array<{ id: SupervisorViewMode; label: string }> = [
    { id: 'all', label: 'Semua Tampilan' },
    { id: 'today', label: 'Hari Ini' },
    { id: 'cumulative', label: 'Kumulatif' },
];

export function SupervisorViewToggle({
    value,
    onChange,
}: {
    value: SupervisorViewMode;
    onChange: (value: SupervisorViewMode) => void;
}) {
    return (
        <DashboardSegmentedToggle<SupervisorViewMode>
            ariaLabel="Mode tampilan statistik"
            value={value}
            onChange={onChange}
            layoutId="supervisor-view-toggle-indicator"
            items={viewOptions}
        />
    );
}

const statusTones = {
    hadir: {
        dot: 'bg-emerald-500',
        value: 'text-emerald-600 dark:text-emerald-400',
        bar: 'bg-emerald-500',
    },
    terlambat: {
        dot: 'bg-amber-500',
        value: 'text-amber-700 dark:text-amber-400',
        bar: 'bg-amber-500',
    },
    izin: {
        dot: 'bg-sky-500',
        value: 'text-sky-700 dark:text-sky-400',
        bar: 'bg-sky-500',
    },
    sakit: {
        dot: 'bg-rose-500',
        value: 'text-rose-700 dark:text-rose-400',
        bar: 'bg-rose-500',
    },
    belum: {
        dot: 'bg-zinc-400 dark:bg-zinc-500',
        value: 'text-muted-foreground',
        bar: 'bg-zinc-400 dark:bg-zinc-600',
    },
} as const;

const quickLinks = [
    { href: '/monitoring', title: 'Monitoring Harian Siswa' },
    {
        href: '/attendance/review',
        title: 'Review Pengajuan Koreksi & Izin',
    },
    { href: '/journals/review', title: 'Review & Validasi Jurnal Kegiatan' },
];

export function SupervisorToday({
    summary,
    students,
    isWeekend,
    date,
    onRekap,
}: {
    summary: Summary;
    students: SupervisorStudent[];
    isWeekend: boolean;
    date?: string;
    onRekap: (student: SupervisorStudent) => void;
}) {
    const belumTercatat = Math.max(summary.total - summary.present, 0);
    const statuses = [
        { key: 'hadir', label: 'Hadir tepat', count: summary.hadir },
        { key: 'terlambat', label: 'Terlambat', count: summary.terlambat },
        { key: 'izin', label: 'Izin', count: summary.izin },
        { key: 'sakit', label: 'Sakit', count: summary.sakit },
        { key: 'belum', label: 'Belum tercatat', count: belumTercatat },
    ].map((item) => ({
        ...item,
        ...statusTones[item.key as keyof typeof statusTones],
    }));

    return (
        <section aria-labelledby="assigned-today-heading" className="space-y-3">
            <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                    <h2
                        id="assigned-today-heading"
                        className="text-base font-semibold tracking-tight text-foreground sm:text-lg"
                    >
                        Ringkasan Hari Ini
                    </h2>
                    {date ? (
                        <span className="text-xs text-muted-foreground tabular-nums sm:text-sm">
                            {formatFullDate(date)}
                        </span>
                    ) : null}
                </div>
                {isWeekend ? (
                    <p className="text-xs leading-relaxed text-amber-700 dark:text-amber-400">
                        Hari libur akhir pekan: siswa tidak dijadwalkan hadir.
                    </p>
                ) : null}
            </div>

            <div className="rounded-xl bg-muted/40">
                <div className="grid gap-x-6 gap-y-4 p-3 sm:p-4 lg:grid-cols-12">
                    <div className="lg:col-span-3">
                        <p className="text-xs text-muted-foreground">
                            Penempatan aktif
                        </p>
                        <p className="mt-1 text-2xl leading-none font-semibold tracking-tight text-foreground tabular-nums sm:text-3xl">
                            {summary.total}
                        </p>
                        <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">
                            Dihitung hadir{' '}
                            <span className="font-medium text-foreground tabular-nums">
                                {summary.present}
                            </span>{' '}
                            siswa
                        </p>
                    </div>

                    <div className="min-w-0 lg:col-span-9">
                        <dl className="grid grid-cols-3 gap-x-4 gap-y-3 sm:grid-cols-5">
                            {statuses.map((status) => (
                                <div key={status.key} className="min-w-0">
                                    <dt className="flex items-center gap-1.5 text-xs text-muted-foreground">
                                        <span
                                            aria-hidden="true"
                                            className={cn(
                                                'size-1.5 shrink-0 rounded-full',
                                                status.dot,
                                            )}
                                        />
                                        {status.label}
                                    </dt>
                                    <dd
                                        className={cn(
                                            'mt-0.5 text-lg leading-none font-semibold tracking-tight tabular-nums sm:text-xl',
                                            status.value,
                                        )}
                                    >
                                        {status.count}
                                    </dd>
                                </div>
                            ))}
                        </dl>

                        <div
                            aria-hidden="true"
                            className="mt-3 flex h-1.5 overflow-hidden rounded-full bg-background"
                        >
                            {summary.total > 0 &&
                                statuses.map((status) =>
                                    status.count > 0 ? (
                                        <span
                                            key={status.key}
                                            className={cn('h-full', status.bar)}
                                            style={{
                                                width: `${(status.count / summary.total) * 100}%`,
                                            }}
                                        />
                                    ) : null,
                                )}
                        </div>
                        {summary.present === 0 ? (
                            <p className="mt-2.5 text-xs text-muted-foreground">
                                Belum ada presensi tercatat hari ini.
                            </p>
                        ) : null}
                    </div>
                </div>
            </div>

            <div className="grid gap-x-8 gap-y-4 lg:grid-cols-12">
                <section
                    aria-labelledby="assigned-students-heading"
                    className="min-w-0 lg:col-span-7"
                >
                    <div className="flex items-baseline justify-between gap-3">
                        <h3
                            id="assigned-students-heading"
                            className="text-sm font-semibold text-foreground"
                        >
                            Siswa Binaan Terbaru
                        </h3>
                        <span className="text-xs text-muted-foreground tabular-nums">
                            {students.length} siswa
                        </span>
                    </div>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                        Daftar penempatan aktif siswa bimbingan Anda.
                    </p>
                    {students.length === 0 ? (
                        <p className="mt-4 border-t border-border pt-4 text-sm text-muted-foreground">
                            Belum ada siswa binaan aktif.
                        </p>
                    ) : (
                        <ul className="mt-2 divide-y divide-border border-y border-border">
                            {students.map((student) => (
                                <li
                                    key={student.id}
                                    className="flex items-center justify-between gap-3 py-2"
                                >
                                    <div className="min-w-0">
                                        <p className="truncate text-sm font-medium text-foreground">
                                            {student.student_name}
                                        </p>
                                        <p className="mt-0.5 truncate text-xs text-muted-foreground">
                                            {student.place_name}
                                        </p>
                                    </div>
                                    <Tooltip>
                                        <TooltipTrigger asChild>
                                            <Button
                                                type="button"
                                                size="icon"
                                                variant="ghost"
                                                className="size-9 shrink-0 text-muted-foreground hover:text-foreground"
                                                aria-haspopup="dialog"
                                                aria-label={`Rekap ${student.student_name}`}
                                                onClick={() => onRekap(student)}
                                            >
                                                <Eye
                                                    aria-hidden="true"
                                                    className="size-4"
                                                />
                                            </Button>
                                        </TooltipTrigger>
                                        <TooltipContent side="left">
                                            Rekap peserta
                                        </TooltipContent>
                                    </Tooltip>
                                </li>
                            ))}
                        </ul>
                    )}
                </section>

                <section
                    aria-labelledby="assigned-quick-heading"
                    className="min-w-0 lg:col-span-5"
                >
                    <h3
                        id="assigned-quick-heading"
                        className="text-sm font-semibold text-foreground"
                    >
                        Tautan Aksi Cepat
                    </h3>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                        Menu pengawasan dan review kegiatan.
                    </p>
                    <ul className="mt-2 divide-y divide-border border-y border-border">
                        {quickLinks.map((link) => (
                            <li key={link.href}>
                                <Link
                                    href={link.href}
                                    className="group flex items-center justify-between gap-3 rounded-sm py-2 text-[13px] font-medium text-foreground transition-colors outline-none hover:text-primary focus-visible:ring-2 focus-visible:ring-ring/50"
                                >
                                    <span>{link.title}</span>
                                    <ArrowUpRight
                                        aria-hidden="true"
                                        className="size-4 shrink-0 text-muted-foreground transition-colors group-hover:text-primary"
                                    />
                                </Link>
                            </li>
                        ))}
                    </ul>
                </section>
            </div>
        </section>
    );
}

function Meter({ value }: { value: number }) {
    return (
        <div
            aria-hidden="true"
            className="mt-3 h-1 overflow-hidden rounded-full bg-muted"
        >
            <div
                className="h-full rounded-full bg-primary"
                style={{ width: `${clampPercent(value)}%` }}
            />
        </div>
    );
}

function Kpi({
    label,
    value,
    hint,
    children,
}: {
    label: string;
    value: ReactNode;
    hint: ReactNode;
    children?: ReactNode;
}) {
    return (
        <div className="bg-background px-3 py-3 sm:px-4">
            <dt className="text-xs text-muted-foreground">{label}</dt>
            <dd className="mt-1 text-xl leading-none font-semibold tracking-tight text-foreground tabular-nums">
                {value}
            </dd>
            <dd className="mt-1.5 text-xs leading-relaxed text-muted-foreground">
                {hint}
            </dd>
            {children}
        </div>
    );
}

export function SupervisorAnalytics({
    cumulative,
    activities,
    placementDistribution,
    attendanceTrend,
    dudiCompliance,
}: {
    cumulative?: SupervisorCumulative;
    activities: SupervisorActivity[];
    placementDistribution: SpendingCategory[];
    attendanceTrend: MetricPoint[];
    dudiCompliance?: SupervisorDudiCompliance;
}) {
    const c = cumulative;
    const journalPct = percentOf(
        c?.validated_journals ?? 0,
        c?.total_journals ?? 0,
    );
    const assessmentActivity = activities.find((activity) =>
        /penilaian/i.test(activity.label),
    );
    const anomalies = (c?.luar_radius ?? 0) + (c?.perlu_koreksi ?? 0);

    return (
        <section
            aria-labelledby="assigned-analytics-heading"
            className="space-y-3"
        >
            <div className="flex flex-wrap items-end justify-between gap-x-4 gap-y-1">
                <div className="min-w-0">
                    <h2
                        id="assigned-analytics-heading"
                        className="text-base leading-tight font-semibold tracking-tight text-foreground sm:text-lg"
                    >
                        Data Kumulatif &amp; Analitik Binaan
                    </h2>
                    <p className="mt-1 max-w-[68ch] text-xs leading-relaxed text-muted-foreground sm:text-sm">
                        Akumulasi seluruh presensi, kepatuhan, dan capaian siswa
                        binaan.
                    </p>
                </div>
                <span className="text-xs text-muted-foreground">
                    Akumulasi periode
                </span>
            </div>

            <dl className="grid grid-cols-2 gap-px overflow-hidden border-y border-border bg-border lg:grid-cols-4">
                <Kpi
                    label="Tingkat kehadiran"
                    value={`${formatNumber(c?.attendance_rate ?? 0)}%`}
                    hint={`${formatNumber(c?.present ?? 0)} dari ${formatNumber(c?.total_presensi ?? 0)} presensi tercatat`}
                >
                    <Meter value={c?.attendance_rate ?? 0} />
                </Kpi>
                <Kpi
                    label="Jurnal tervalidasi"
                    value={
                        <>
                            {formatNumber(c?.validated_journals ?? 0)}
                            <span className="text-base font-normal text-muted-foreground">
                                /{formatNumber(c?.total_journals ?? 0)}
                            </span>
                        </>
                    }
                    hint={`${formatNumber(c?.pending_journals ?? 0)} menunggu verifikasi`}
                >
                    <Meter value={journalPct} />
                </Kpi>
                <Kpi
                    label="Penilaian selesai"
                    value={
                        assessmentActivity ? (
                            <>
                                {formatNumber(assessmentActivity.current)}
                                <span className="text-base font-normal text-muted-foreground">
                                    /{formatNumber(assessmentActivity.target)}
                                </span>
                            </>
                        ) : (
                            formatNumber(c?.finalized_assessments ?? 0)
                        )
                    }
                    hint={
                        assessmentActivity
                            ? 'siswa dengan penilaian lengkap'
                            : 'penilaian final tercatat'
                    }
                >
                    {assessmentActivity ? (
                        <Meter
                            value={percentOf(
                                assessmentActivity.current,
                                assessmentActivity.target,
                            )}
                        />
                    ) : null}
                </Kpi>
                <Kpi
                    label="Anomali presensi"
                    value={
                        <span
                            className={
                                anomalies > 0
                                    ? 'text-rose-600 dark:text-rose-400'
                                    : undefined
                            }
                        >
                            {formatNumber(anomalies)}
                        </span>
                    }
                    hint={`${formatNumber(c?.luar_radius ?? 0)} luar radius · ${formatNumber(c?.perlu_koreksi ?? 0)} perlu koreksi`}
                />
            </dl>

            {/* KokonutUI Cards Grid (same chart components as admin) */}
            <div className="grid grid-cols-2 gap-2 sm:gap-3 lg:grid-cols-12">
                {/* Apple Activity Rings */}
                {activities && activities.length > 0 && (
                    <div className="flex min-w-0 justify-center lg:col-span-5">
                        <AppleActivityCard
                            title="Capaian Target Siswa Binaan"
                            activities={activities}
                            className="h-full w-full"
                        />
                    </div>
                )}

                {/* Spending Ring (Placement Distribution) */}
                {placementDistribution && placementDistribution.length > 0 && (
                    <div className="flex min-w-0 justify-center lg:col-span-7">
                        <SpendingRing
                            title="Distribusi Status Penempatan"
                            categories={placementDistribution}
                            format="number"
                            unit="siswa"
                            className="h-full w-full max-w-none"
                        />
                    </div>
                )}

                {/* Metric Card (Daily Attendance Trend) */}
                {attendanceTrend && attendanceTrend.length > 0 && (
                    <div className="min-w-0 lg:col-span-5">
                        <MetricCard
                            label="Tren Kehadiran Kumulatif Harian"
                            segments={[
                                'Hadir Tepat',
                                'Terlambat',
                                'Izin & Sakit',
                            ]}
                            data={attendanceTrend}
                            events={[]}
                            periods={[7, 14, 30]}
                            defaultPeriod={30}
                            format="number"
                            className="h-full w-full max-w-none"
                        />
                    </div>
                )}

                {/* Uptime Card (DUDI Compliance) */}
                {dudiCompliance &&
                    dudiCompliance.services &&
                    dudiCompliance.services.length > 0 && (
                        <div className="min-w-0 lg:col-span-7">
                            <UptimeCard
                                title={dudiCompliance.title}
                                services={dudiCompliance.services}
                                days={dudiCompliance.days}
                                endDate={dudiCompliance.endDate}
                                className="h-full w-full max-w-none"
                            />
                        </div>
                    )}
            </div>
        </section>
    );
}
