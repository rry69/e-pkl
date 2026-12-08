import { useState, useMemo } from 'react';
import { Head, Link } from '@inertiajs/react';
import {
    Activity,
    BookOpen,
    CalendarCheck,
    ChevronRight,
    ClipboardCheck,
    Clock,
    Info,
    LayoutDashboard,
    Layers,
} from 'lucide-react';
import AppleActivityCard, {
    type ActivityData,
} from '@/components/kokonutui/apple-activity-card';
import WidgetGrid, {
    type WidgetGridItem,
} from '@/components/kokonutui/bento-grid';
import MetricCard, {
    type MetricPoint,
} from '@/components/kokonutui/metric-card';
import SpendingRing, {
    type SpendingCategory,
} from '@/components/kokonutui/spending-ring';
import ActionCenter, {
    type ActionItem,
} from '@/components/dashboard/action-center';
import DevelopmentAnalysis, {
    type DevelopmentData,
} from '@/components/dashboard/development-analysis';
import ParticipantMonitoring, {
    type ParticipantFilters,
    type ParticipantOptions,
    type ParticipantPage,
} from '@/components/dashboard/participant-monitoring';
import { StatusBadge } from '@/components/kokonutui/status-badge';
import UptimeCard, {
    type UptimeService,
} from '@/components/kokonutui/uptime-card';
import { Button } from '@/components/ui/button';
import {
    Card,
    CardContent,
    CardDescription,
    CardHeader,
    CardTitle,
} from '@/components/ui/card';

type Scope = 'all' | 'assigned' | 'own' | null;

type Summary = {
    hadir: number;
    terlambat: number;
    izin: number;
    sakit: number;
    present: number;
    total: number;
};

type Cumulative = {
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

type DudiCompliance = {
    title: string;
    days: number;
    endDate: string;
    services: UptimeService[];
};

type Props = {
    scope: Scope;
    date?: string;
    today_meta?: {
        date: string;
        is_weekend: boolean;
        day_name: string;
        formatted: string;
    };
    all?: {
        summary: Summary;
        action_center?: ActionItem[];
        participants?: ParticipantPage;
        participant_filters?: ParticipantFilters;
        participant_options?: ParticipantOptions;
        development?: DevelopmentData;
        cumulative?: Cumulative;
        activities?: ActivityData[];
        placement_distribution?: SpendingCategory[];
        attendance_trend?: MetricPoint[];
        dudi_compliance?: DudiCompliance;
    };
    assigned?: {
        summary: Summary;
        action_center?: ActionItem[];
        participants?: ParticipantPage;
        participant_filters?: ParticipantFilters;
        participant_options?: ParticipantOptions;
        development?: DevelopmentData;
        students: Array<{
            id: number;
            student_name: string;
            place_name: string;
        }>;
        cumulative?: Cumulative;
        activities?: ActivityData[];
        placement_distribution?: SpendingCategory[];
        attendance_trend?: MetricPoint[];
        dudi_compliance?: DudiCompliance;
    };
    own?: {
        placement: { id: number; status: string };
        status: string;
        status_label: string;
        badge_variant: string;
        journal_count: number;
        journal_progress: {
            target: number;
            validated_count: number;
            percentage: number;
            remaining: number;
        };
        assessment: { raw: number; display: number } | null;
        isReadOnly: boolean;
        action_center?: ActionItem[];
        participants?: ParticipantPage;
        participant_filters?: ParticipantFilters;
        participant_options?: ParticipantOptions;
        development?: DevelopmentData;
        cumulative?: Cumulative;
        activities?: ActivityData[];
        placement_distribution?: SpendingCategory[];
        attendance_trend?: MetricPoint[];
    } | null;
};

const summaryItems = [
    { key: 'total', label: 'Penempatan aktif' },
    {
        key: 'hadir',
        label: 'Hadir tepat',
        color: 'text-emerald-600 dark:text-emerald-400',
    },
    {
        key: 'terlambat',
        label: 'Terlambat',
        color: 'text-amber-600 dark:text-amber-400',
    },
    { key: 'izin', label: 'Izin', color: 'text-sky-700 dark:text-sky-400' },
    { key: 'sakit', label: 'Sakit', color: 'text-rose-700 dark:text-rose-400' },
    { key: 'present', label: 'Dihitung hadir' },
] as const;

function AttendanceSummary({ summary }: { summary: Summary }) {
    return (
        <dl className="grid grid-cols-2 gap-x-5 gap-y-4 border-y py-4 sm:grid-cols-3 lg:grid-cols-6">
            {summaryItems.map((item) => (
                <div key={item.key} className="space-y-1">
                    <dt className="text-xs text-muted-foreground">
                        {item.label}
                    </dt>
                    <dd
                        className={`text-2xl font-semibold tabular-nums ${'color' in item ? item.color : ''}`}
                    >
                        {summary[item.key]}
                    </dd>
                </div>
            ))}
        </dl>
    );
}

const badgeMap = (variant: string): 'active' | 'inactive' | 'warning' => {
    if (variant === 'success') return 'active';
    if (variant === 'danger') return 'inactive';
    return 'warning';
};

const formatDate = (val?: string): string => {
    if (!val) return '';
    return `${val.slice(8, 10)}/${val.slice(5, 7)}/${val.slice(0, 4)}`;
};

export default function Dashboard({
    scope,
    date,
    today_meta,
    all,
    assigned,
    own,
}: Props) {
    const [viewMode, setViewMode] = useState<'all' | 'today' | 'cumulative'>(
        'all',
    );

    // Active payload based on role scope
    const currentScopeData =
        scope === 'all' ? all : scope === 'assigned' ? assigned : own;
    const summary =
        currentScopeData && 'summary' in currentScopeData
            ? currentScopeData.summary
            : undefined;
    const cumulative = currentScopeData?.cumulative;
    const activities = currentScopeData?.activities;
    const placementDist = currentScopeData?.placement_distribution;
    const attendanceTrend = currentScopeData?.attendance_trend;
    const dudiCompliance =
        currentScopeData && 'dudi_compliance' in currentScopeData
            ? currentScopeData.dudi_compliance
            : undefined;
    const actionCenter =
        currentScopeData && 'action_center' in currentScopeData
            ? currentScopeData.action_center
            : undefined;
    const participants =
        currentScopeData && 'participants' in currentScopeData
            ? currentScopeData.participants
            : undefined;
    const participantFilters =
        currentScopeData && 'participant_filters' in currentScopeData
            ? currentScopeData.participant_filters
            : undefined;
    const participantOptions =
        currentScopeData && 'participant_options' in currentScopeData
            ? currentScopeData.participant_options
            : undefined;
    const development =
        currentScopeData && 'development' in currentScopeData
            ? currentScopeData.development
            : undefined;

    const actionCenterSection = actionCenter ? (
        <ActionCenter items={actionCenter} own={scope === 'own'} />
    ) : null;
    const developmentSection = development ? (
        <DevelopmentAnalysis development={development} own={scope === 'own'} />
    ) : null;
    const monitoringSection =
        participants && participantFilters && participantOptions ? (
            <ParticipantMonitoring
                page={participants}
                filters={participantFilters}
                options={participantOptions}
                own={scope === 'own'}
            />
        ) : null;

    const isWeekend = today_meta?.is_weekend ?? false;
    const formattedDate =
        today_meta?.formatted ?? (date ? formatDate(date) : '');

    // Bento Widget Grid items configuration
    const bentoItems: WidgetGridItem[] = useMemo(() => {
        const items: WidgetGridItem[] = [
            {
                id: 'today-summary',
                title: 'Presensi Hari Ini',
                icon: <CalendarCheck className="size-4" />,
                defaultSpan: 2,
                render: () => (
                    <div className="flex h-full flex-col justify-between">
                        <div>
                            <div className="flex items-center gap-2">
                                <span className="text-2xl font-semibold tabular-nums">
                                    {summary ? summary.present : 0}
                                </span>
                                <span className="text-xs text-muted-foreground">
                                    / {summary ? summary.total : 0} peserta
                                </span>
                            </div>
                            <p className="mt-1 text-xs text-muted-foreground">
                                {isWeekend
                                    ? 'Hari ini libur akhir pekan.'
                                    : 'Peserta hadir tercatat hari ini.'}
                            </p>
                        </div>
                        <div className="grid grid-cols-3 gap-1 border-t pt-2 text-[11px] text-muted-foreground">
                            <div>
                                Hadir:{' '}
                                <span className="font-medium text-emerald-600 dark:text-emerald-400">
                                    {summary?.hadir ?? 0}
                                </span>
                            </div>
                            <div>
                                Telat:{' '}
                                <span className="font-medium text-amber-600 dark:text-amber-400">
                                    {summary?.terlambat ?? 0}
                                </span>
                            </div>
                            <div>
                                Izin/Skt:{' '}
                                <span className="font-medium text-sky-600 dark:text-sky-400">
                                    {(summary?.izin ?? 0) +
                                        (summary?.sakit ?? 0)}
                                </span>
                            </div>
                        </div>
                    </div>
                ),
            },
            {
                id: 'cumulative-rate',
                title: 'Tingkat Kehadiran',
                icon: <Activity className="size-4" />,
                defaultSpan: 2,
                render: () => (
                    <div className="flex h-full flex-col justify-between">
                        <div>
                            <div className="flex items-baseline gap-1.5">
                                <span className="text-2xl font-semibold text-emerald-600 tabular-nums dark:text-emerald-400">
                                    {cumulative?.attendance_rate ?? 0}%
                                </span>
                                <span className="text-xs text-muted-foreground">
                                    rasio kumulatif
                                </span>
                            </div>
                            <p className="mt-1 text-xs text-muted-foreground">
                                Dari total {cumulative?.total_presensi ?? 0}{' '}
                                presensi tercatat di sistem.
                            </p>
                        </div>
                        <div className="flex items-center justify-between border-t pt-2 text-[11px] text-muted-foreground">
                            <span>Tepat: {cumulative?.hadir ?? 0}</span>
                            <span>Terlambat: {cumulative?.terlambat ?? 0}</span>
                            <span>Izin: {cumulative?.izin ?? 0}</span>
                        </div>
                    </div>
                ),
            },
            {
                id: 'journals-progress',
                title: 'Jurnal & Penilaian',
                icon: <BookOpen className="size-4" />,
                defaultSpan: 2,
                render: () => (
                    <div className="flex h-full flex-col justify-between">
                        <div>
                            <div className="flex items-baseline gap-1.5">
                                <span className="text-2xl font-semibold text-sky-600 tabular-nums dark:text-sky-400">
                                    {cumulative?.validated_journals ?? 0}
                                </span>
                                <span className="text-xs text-muted-foreground">
                                    / {cumulative?.total_journals ?? 0} jurnal
                                    valid
                                </span>
                            </div>
                            <p className="mt-1 text-xs text-muted-foreground">
                                {cumulative?.pending_journals ?? 0} jurnal
                                menunggu verifikasi pembimbing.
                            </p>
                        </div>
                        <div className="flex items-center justify-between border-t pt-2 text-[11px] text-muted-foreground">
                            <span>
                                Nilai Masuk:{' '}
                                {cumulative?.finalized_assessments ?? 0}
                            </span>
                            <span>
                                Peserta Aktif:{' '}
                                {cumulative?.active_placements ?? 0}
                            </span>
                        </div>
                    </div>
                ),
            },
        ];

        return items;
    }, [summary, cumulative, isWeekend]);

    return (
        <>
            <Head title="Dashboard PKL" />

            <div className="flex flex-1 flex-col gap-6 p-4 sm:p-6">
                {/* Header Section with Mode Switcher */}
                <div className="flex flex-col gap-4 border-b pb-5 lg:flex-row lg:items-center lg:justify-between">
                    <div>
                        <div className="flex flex-wrap items-center gap-2.5">
                            <h1 className="text-2xl font-bold tracking-tight">
                                Dashboard PKL
                            </h1>
                            {isWeekend ? (
                                <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-medium text-amber-700 ring-1 ring-amber-600/20 dark:bg-amber-950/40 dark:text-amber-400">
                                    <Clock className="size-3" /> Akhir Pekan
                                    (Libur)
                                </span>
                            ) : (
                                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-medium text-emerald-700 ring-1 ring-emerald-600/20 dark:bg-emerald-950/40 dark:text-emerald-400">
                                    <span className="size-1.5 animate-pulse rounded-full bg-emerald-500" />{' '}
                                    Hari Kerja Efektif
                                </span>
                            )}
                        </div>
                        <p className="mt-1 text-sm text-muted-foreground">
                            {formattedDate} &bull; Monitoring dan analitik
                            kegiatan praktik kerja lapangan.
                        </p>
                    </div>

                    {/* View Switcher: All, Today, Cumulative */}
                    <div className="inline-flex max-w-full flex-wrap items-center rounded-lg border bg-muted/40 p-1 text-xs">
                        <button
                            type="button"
                            onClick={() => setViewMode('all')}
                            className={`flex items-center gap-1.5 rounded-md px-3 py-1.5 font-medium transition-colors ${
                                viewMode === 'all'
                                    ? 'bg-background text-foreground shadow-sm'
                                    : 'text-muted-foreground hover:text-foreground'
                            }`}
                        >
                            <LayoutDashboard className="size-3.5" />
                            Semua Tampilan
                        </button>
                        <button
                            type="button"
                            onClick={() => setViewMode('today')}
                            className={`flex items-center gap-1.5 rounded-md px-3 py-1.5 font-medium transition-colors ${
                                viewMode === 'today'
                                    ? 'bg-background text-foreground shadow-sm'
                                    : 'text-muted-foreground hover:text-foreground'
                            }`}
                        >
                            <CalendarCheck className="size-3.5" />
                            Hari Ini
                        </button>
                        <button
                            type="button"
                            onClick={() => setViewMode('cumulative')}
                            className={`flex items-center gap-1.5 rounded-md px-3 py-1.5 font-medium transition-colors ${
                                viewMode === 'cumulative'
                                    ? 'bg-background text-foreground shadow-sm'
                                    : 'text-muted-foreground hover:text-foreground'
                            }`}
                        >
                            <Layers className="size-3.5" />
                            Kumulatif
                        </button>
                    </div>
                </div>

                {/* Scope: OWN (Peserta Magang) */}
                {scope === 'own' && (
                    <div className="space-y-6">
                        {actionCenterSection}
                        {monitoringSection}
                        {developmentSection}
                        {(viewMode === 'all' || viewMode === 'today') && (
                            <div className="grid gap-6 md:grid-cols-3">
                                <Card>
                                    <CardHeader className="pb-3">
                                        <CardTitle className="flex items-center gap-2 text-base">
                                            <CalendarCheck className="h-4 w-4 text-primary" />
                                            Kehadiran Hari Ini (
                                            {formatDate(date)})
                                        </CardTitle>
                                        <CardDescription>
                                            Status absensi harian berbasis GPS
                                        </CardDescription>
                                    </CardHeader>
                                    <CardContent className="space-y-4">
                                        {own ? (
                                            <>
                                                <div className="flex items-center justify-between">
                                                    <span className="text-sm text-muted-foreground">
                                                        Status kehadiran:
                                                    </span>
                                                    <StatusBadge
                                                        status={badgeMap(
                                                            own.badge_variant,
                                                        )}
                                                        label={own.status_label}
                                                    />
                                                </div>
                                                <Button
                                                    asChild
                                                    size="sm"
                                                    className="w-full gap-2"
                                                >
                                                    <Link href="/attendance">
                                                        Buka Menu Absensi{' '}
                                                        <ChevronRight className="h-4 w-4" />
                                                    </Link>
                                                </Button>
                                            </>
                                        ) : (
                                            <p className="text-sm text-muted-foreground">
                                                Anda belum memiliki penempatan
                                                PKL aktif.
                                            </p>
                                        )}
                                    </CardContent>
                                </Card>

                                <Card>
                                    <CardHeader className="pb-3">
                                        <CardTitle className="flex items-center gap-2 text-base">
                                            <BookOpen className="h-4 w-4 text-primary" />
                                            Jurnal Kegiatan Hari Ini
                                        </CardTitle>
                                        <CardDescription>
                                            Laporan kegiatan PKL yang dikerjakan
                                        </CardDescription>
                                    </CardHeader>
                                    <CardContent className="space-y-4">
                                        {own ? (
                                            <>
                                                <div className="flex items-center justify-between">
                                                    <span className="text-sm text-muted-foreground">
                                                        Jurnal terisi:
                                                    </span>
                                                    <span className="text-sm font-semibold">
                                                        {own.journal_count}{' '}
                                                        entri kegiatan
                                                    </span>
                                                </div>
                                                {own.journal_progress.target >
                                                    0 && (
                                                    <div className="flex items-center justify-between">
                                                        <span className="text-sm text-muted-foreground">
                                                            Jurnal tervalidasi:
                                                        </span>
                                                        <span className="text-sm font-semibold">
                                                            {
                                                                own
                                                                    .journal_progress
                                                                    .validated_count
                                                            }
                                                            /
                                                            {
                                                                own
                                                                    .journal_progress
                                                                    .target
                                                            }{' '}
                                                            (
                                                            {
                                                                own
                                                                    .journal_progress
                                                                    .percentage
                                                            }
                                                            %)
                                                        </span>
                                                    </div>
                                                )}
                                                <Button
                                                    asChild
                                                    variant="outline"
                                                    size="sm"
                                                    className="w-full gap-2"
                                                >
                                                    <Link href="/journals">
                                                        Tulis Jurnal Harian{' '}
                                                        <ChevronRight className="h-4 w-4" />
                                                    </Link>
                                                </Button>
                                            </>
                                        ) : (
                                            <p className="text-sm text-muted-foreground">
                                                Menu jurnal akan aktif setelah
                                                penempatan terdaftar.
                                            </p>
                                        )}
                                    </CardContent>
                                </Card>

                                <Card>
                                    <CardHeader className="pb-3">
                                        <CardTitle className="flex items-center gap-2 text-base">
                                            <ClipboardCheck className="h-4 w-4 text-primary" />
                                            Nilai Akhir PKL
                                        </CardTitle>
                                        <CardDescription>
                                            Hasil penilaian berbobot lapangan &
                                            sekolah
                                        </CardDescription>
                                    </CardHeader>
                                    <CardContent className="space-y-4">
                                        {own?.assessment ? (
                                            <div className="flex items-center justify-between">
                                                <span className="text-sm text-muted-foreground">
                                                    Nilai akhir:
                                                </span>
                                                <span className="text-xl font-bold">
                                                    {own.assessment.display}
                                                </span>
                                            </div>
                                        ) : (
                                            <p className="text-sm text-muted-foreground">
                                                Nilai akhir tampil setelah kedua
                                                komponen penilaian difinalkan.
                                            </p>
                                        )}
                                    </CardContent>
                                </Card>
                            </div>
                        )}

                        {/* Cumulative Analytical View for Student */}
                        {(viewMode === 'all' || viewMode === 'cumulative') && (
                            <div className="space-y-6">
                                <div className="flex items-center justify-between">
                                    <h2 className="text-lg font-semibold tracking-tight">
                                        Akumulasi Capaian PKL Anda
                                    </h2>
                                    <span className="text-xs text-muted-foreground">
                                        Progres sepanjang periode magang
                                    </span>
                                </div>

                                <div className="grid gap-6 lg:grid-cols-3">
                                    {activities && activities.length > 0 && (
                                        <div className="lg:col-span-1">
                                            <AppleActivityCard
                                                title="Capaian Target PKL"
                                                activities={activities}
                                                className="h-full w-full"
                                            />
                                        </div>
                                    )}

                                    {attendanceTrend &&
                                        attendanceTrend.length > 0 && (
                                            <div className="lg:col-span-2">
                                                <MetricCard
                                                    label="Riwayat Kehadiran Presensi"
                                                    segments={[
                                                        'Hadir Tepat',
                                                        'Terlambat',
                                                        'Izin & Sakit',
                                                    ]}
                                                    data={attendanceTrend}
                                                    events={[]}
                                                    periods={[7, 14, 30]}
                                                    defaultPeriod={14}
                                                    format="number"
                                                    className="h-full w-full max-w-none"
                                                />
                                            </div>
                                        )}
                                </div>
                            </div>
                        )}
                    </div>
                )}

                {/* Scope: ASSIGNED (Guru Pembimbing / Pembimbing Lapangan) */}
                {scope === 'assigned' && assigned && (
                    <div className="space-y-8">
                        {actionCenterSection}
                        {monitoringSection}
                        {developmentSection}
                        {/* Section 1: Data Hari Ini */}
                        {(viewMode === 'all' || viewMode === 'today') && (
                            <div className="space-y-4">
                                <div className="flex items-center justify-between">
                                    <div className="flex items-center gap-2">
                                        <h2 className="text-lg font-semibold tracking-tight">
                                            Ringkasan Hari Ini
                                        </h2>
                                        <span className="rounded-md bg-muted px-2 py-0.5 text-xs text-muted-foreground">
                                            {formatDate(date)}
                                        </span>
                                    </div>
                                    {isWeekend && (
                                        <p className="flex items-center gap-1 text-xs text-amber-600 dark:text-amber-400">
                                            <Info className="size-3.5" /> Hari
                                            libur akhir pekan: siswa tidak
                                            dijadwalkan hadir.
                                        </p>
                                    )}
                                </div>

                                <AttendanceSummary summary={assigned.summary} />

                                <div className="grid gap-6 md:grid-cols-2">
                                    <Card className="rounded-none border-0 border-t shadow-none">
                                        <CardHeader>
                                            <CardTitle className="text-base">
                                                Siswa Binaan Terbaru
                                            </CardTitle>
                                            <CardDescription>
                                                Daftar penempatan aktif siswa
                                                bimbingan Anda
                                            </CardDescription>
                                        </CardHeader>
                                        <CardContent>
                                            {assigned.students.length === 0 ? (
                                                <p className="text-xs text-muted-foreground">
                                                    Belum ada siswa binaan
                                                    aktif.
                                                </p>
                                            ) : (
                                                <div className="space-y-3">
                                                    {assigned.students.map(
                                                        (st) => (
                                                            <div
                                                                key={st.id}
                                                                className="flex items-center justify-between gap-3 border-b pb-2 text-sm last:border-0"
                                                            >
                                                                <div>
                                                                    <div className="font-medium">
                                                                        {
                                                                            st.student_name
                                                                        }
                                                                    </div>
                                                                    <div className="text-xs text-muted-foreground">
                                                                        {
                                                                            st.place_name
                                                                        }
                                                                    </div>
                                                                </div>
                                                                <Button
                                                                    asChild
                                                                    size="sm"
                                                                    variant="ghost"
                                                                    className="h-7 text-xs"
                                                                >
                                                                    <Link
                                                                        href={`/monitoring/${st.id}`}
                                                                    >
                                                                        Rekap
                                                                    </Link>
                                                                </Button>
                                                            </div>
                                                        ),
                                                    )}
                                                </div>
                                            )}
                                        </CardContent>
                                    </Card>

                                    <Card className="rounded-none border-0 border-t shadow-none">
                                        <CardHeader>
                                            <CardTitle className="text-base">
                                                Tautan Aksi Cepat
                                            </CardTitle>
                                            <CardDescription>
                                                Menu pengawasan dan review
                                                kegiatan
                                            </CardDescription>
                                        </CardHeader>
                                        <CardContent className="space-y-3">
                                            <Button
                                                asChild
                                                variant="outline"
                                                className="w-full justify-start gap-2"
                                            >
                                                <Link href="/monitoring">
                                                    <Activity className="h-4 w-4" />{' '}
                                                    Monitoring Harian Siswa
                                                </Link>
                                            </Button>
                                            <Button
                                                asChild
                                                variant="outline"
                                                className="w-full justify-start gap-2"
                                            >
                                                <Link href="/attendance/review">
                                                    <CalendarCheck className="h-4 w-4" />{' '}
                                                    Review Pengajuan Koreksi &
                                                    Izin
                                                </Link>
                                            </Button>
                                            <Button
                                                asChild
                                                variant="outline"
                                                className="w-full justify-start gap-2"
                                            >
                                                <Link href="/journals/review">
                                                    <BookOpen className="h-4 w-4" />{' '}
                                                    Review & Validasi Jurnal
                                                    Kegiatan
                                                </Link>
                                            </Button>
                                        </CardContent>
                                    </Card>
                                </div>
                            </div>
                        )}

                        {/* Section 2: Data Kumulatif & KokonutUI Visualizations */}
                        {(viewMode === 'all' || viewMode === 'cumulative') && (
                            <div className="space-y-6 pt-2">
                                <div className="flex items-center justify-between border-t pt-6">
                                    <div>
                                        <h2 className="text-lg font-semibold tracking-tight">
                                            Data Kumulatif & Analitik Binaan
                                        </h2>
                                        <p className="text-xs text-muted-foreground">
                                            Akumulasi seluruh presensi,
                                            kepatuhan, dan capaian siswa binaan
                                        </p>
                                    </div>
                                    <span className="rounded-full bg-primary/10 px-3 py-1 text-xs font-medium text-primary">
                                        Akumulasi Periode
                                    </span>
                                </div>

                                {/* Interactive Bento Grid */}
                                <WidgetGrid
                                    items={bentoItems}
                                    rowHeight={150}
                                    className="w-full max-w-none"
                                />

                                {/* KokonutUI Visual Cards Grid */}
                                <div className="grid gap-6 lg:grid-cols-12">
                                    {/* Apple Activity Rings */}
                                    {activities && activities.length > 0 && (
                                        <div className="flex justify-center lg:col-span-5">
                                            <AppleActivityCard
                                                title="Capaian Target Siswa Binaan"
                                                activities={activities}
                                                className="h-full w-full"
                                            />
                                        </div>
                                    )}

                                    {/* Placement Distribution Spending Ring */}
                                    {placementDist &&
                                        placementDist.length > 0 && (
                                            <div className="flex justify-center lg:col-span-7">
                                                <SpendingRing
                                                    title="Distribusi Status Penempatan"
                                                    categories={placementDist}
                                                    format="number"
                                                    unit="siswa"
                                                    className="h-full w-full max-w-none"
                                                />
                                            </div>
                                        )}

                                    {/* Attendance Trend Metric Card */}
                                    {attendanceTrend &&
                                        attendanceTrend.length > 0 && (
                                            <div className="lg:col-span-5">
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

                                    {/* DUDI Uptime Card */}
                                    {dudiCompliance &&
                                        dudiCompliance.services &&
                                        dudiCompliance.services.length > 0 && (
                                            <div className="lg:col-span-7">
                                                <UptimeCard
                                                    title={dudiCompliance.title}
                                                    services={
                                                        dudiCompliance.services
                                                    }
                                                    days={dudiCompliance.days}
                                                    endDate={
                                                        dudiCompliance.endDate
                                                    }
                                                    className="h-full w-full max-w-none"
                                                />
                                            </div>
                                        )}
                                </div>
                            </div>
                        )}
                    </div>
                )}

                {/* Scope: ALL (Admin / Sekolah) */}
                {scope === 'all' && (
                    <div className="space-y-8">
                        {actionCenterSection}
                        {monitoringSection}
                        {developmentSection}
                        {viewMode === 'today' && (
                            <WidgetGrid
                                items={[bentoItems[0]]}
                                rowHeight={150}
                                className="w-full max-w-none"
                            />
                        )}

                        {/* Data Kumulatif & KokonutUI Visualizations */}
                        {(viewMode === 'all' || viewMode === 'cumulative') && (
                            <div className="space-y-6">
                                <div className="flex items-center justify-between">
                                    <div>
                                        <h2 className="text-lg font-semibold tracking-tight">
                                            Data Kumulatif & Analitik Sekolah
                                        </h2>
                                        <p className="text-xs text-muted-foreground">
                                            Akumulasi seluruh presensi,
                                            kepatuhan mitra DUDI, dan progres
                                            PKL sekolah
                                        </p>
                                    </div>
                                    <span className="rounded-full bg-primary/10 px-3 py-1 text-xs font-medium text-primary">
                                        Akumulasi Keseluruhan
                                    </span>
                                </div>

                                {/* Bento Widget Grid */}
                                <WidgetGrid
                                    items={bentoItems}
                                    rowHeight={150}
                                    className="w-full max-w-none"
                                />

                                {/* KokonutUI Cards Grid */}
                                <div className="grid gap-6 lg:grid-cols-12">
                                    {/* Apple Activity Rings */}
                                    {activities && activities.length > 0 && (
                                        <div className="flex justify-center lg:col-span-5">
                                            <AppleActivityCard
                                                title="Target Capaian Sekolah"
                                                activities={activities}
                                                className="h-full w-full"
                                            />
                                        </div>
                                    )}

                                    {/* Spending Ring (Placement Distribution) */}
                                    {placementDist &&
                                        placementDist.length > 0 && (
                                            <div className="flex justify-center lg:col-span-7">
                                                <SpendingRing
                                                    title="Distribusi Penempatan Siswa"
                                                    categories={placementDist}
                                                    format="number"
                                                    unit="siswa"
                                                    className="h-full w-full max-w-none"
                                                />
                                            </div>
                                        )}

                                    {/* Metric Card (Daily Attendance Trend) */}
                                    {attendanceTrend &&
                                        attendanceTrend.length > 0 && (
                                            <div className="lg:col-span-5">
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
                                            <div className="lg:col-span-7">
                                                <UptimeCard
                                                    title={dudiCompliance.title}
                                                    services={
                                                        dudiCompliance.services
                                                    }
                                                    days={dudiCompliance.days}
                                                    endDate={
                                                        dudiCompliance.endDate
                                                    }
                                                    className="h-full w-full max-w-none"
                                                />
                                            </div>
                                        )}
                                </div>
                            </div>
                        )}
                    </div>
                )}

                {scope === null && (
                    <Card>
                        <CardHeader>
                            <CardTitle>Belum ada akses dashboard</CardTitle>
                            <CardDescription>
                                Akun Anda belum diberi akses dashboard. Hubungi
                                admin sekolah.
                            </CardDescription>
                        </CardHeader>
                    </Card>
                )}
            </div>
        </>
    );
}
