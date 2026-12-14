import { useState } from 'react';
import { Head, Link, router } from '@inertiajs/react';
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
import DashboardStatCards from '@/components/dashboard/dashboard-stat-cards';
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
    ParticipantDetailBody,
    type ParticipantFilters,
    type ParticipantOptions,
    type ParticipantPage,
} from '@/components/dashboard/participant-monitoring';
import ParticipantDetailDialog from '@/components/dashboard/participant-detail-dialog';
import SectionHeader from '@/components/dashboard/section-header';
import { Badge } from '@/components/ui/badge';
import { StatusBadge } from '@/components/kokonutui/status-badge';
import UptimeCard, {
    type UptimeService,
} from '@/components/kokonutui/uptime-card';
import SmoothTab from '@/components/kokonutui/smooth-tab';
import { Button } from '@/components/ui/button';
import {
    Card,
    CardContent,
    CardDescription,
    CardHeader,
    CardTitle,
} from '@/components/ui/card';

type Scope = 'all' | 'assigned' | 'own' | null;

type DashboardTab = 'cumulative' | 'action' | 'monitoring' | 'development';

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
        placements?: Array<{
            id: number;
            place_name: string | null;
            academic_year_name: string | null;
            status: string;
            start_date: string | null;
            end_date: string | null;
        }>;
        selected_placement_id?: number;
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
    const [activeTab, setActiveTab] = useState<DashboardTab>('cumulative');
    const [rekapStudent, setRekapStudent] = useState<{
        id: number;
        student_name: string;
        place_name: string;
    } | null>(null);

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
    const rekapRow =
        rekapStudent && participants
            ? participants.data.find(
                  (row) => row.placement_id === rekapStudent.id,
              )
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

    const viewModeSwitcher = (
        <SmoothTab
            label="Mode tampilan statistik"
            className="max-w-none [&>div]:justify-start"
            activeColor="bg-background"
            activeTextColor="text-foreground"
            trackClassName="bg-muted dark:bg-muted rounded-xl"
            indicatorRadius={8}
            showPanel={false}
            value={viewMode}
            onChange={(id) => setViewMode(id as 'all' | 'today' | 'cumulative')}
            items={[
                {
                    id: 'all',
                    title: 'Semua Tampilan',
                    icon: LayoutDashboard,
                },
                { id: 'today', title: 'Hari Ini', icon: CalendarCheck },
                { id: 'cumulative', title: 'Kumulatif', icon: Layers },
            ]}
        />
    );

    const tabLabels =
        scope === 'own'
            ? {
                  cumulative: 'Akumulasi Capaian PKL Anda',
                  action: 'Kewajiban Saya',
                  monitoring: 'Progres PKL Saya',
                  development: 'Analisis Perkembangan Saya',
              }
            : {
                  cumulative:
                      scope === 'assigned'
                          ? 'Data Kumulatif & Analitik Binaan'
                          : 'Data Kumulatif & Analitik Sekolah',
                  action: 'Pusat Tindakan',
                  monitoring: 'Monitoring Progres Peserta',
                  development: 'Analisis Perkembangan Peserta',
              };

    const isWeekend = today_meta?.is_weekend ?? false;
    const formattedDate =
        today_meta?.formatted ?? (date ? formatDate(date) : '');

    const cumulativeSection = (
        <div className="space-y-6">
            {viewModeSwitcher}
            {/* Scope: OWN (Peserta Magang) */}
            {scope === 'own' && (
                <div className="space-y-6">
                    {(viewMode === 'all' || viewMode === 'today') && (
                        <div className="grid gap-6 md:grid-cols-3">
                            <Card>
                                <CardHeader className="pb-3">
                                    <CardTitle className="flex items-center gap-2 text-base">
                                        <CalendarCheck className="h-4 w-4 text-primary" />
                                        Kehadiran Hari Ini ({formatDate(date)})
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
                                            Anda belum memiliki penempatan PKL
                                            aktif.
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
                                                    {own.journal_count} entri
                                                    kegiatan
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
                                                            own.journal_progress
                                                                .validated_count
                                                        }
                                                        /
                                                        {
                                                            own.journal_progress
                                                                .target
                                                        }{' '}
                                                        (
                                                        {
                                                            own.journal_progress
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
                                    {own?.placements && own.placements.length > 1 && (
                                        <div className="grid gap-2">
                                            <label htmlFor="own-placement" className="text-sm text-muted-foreground">
                                                Penempatan / tahun ajaran
                                            </label>
                                            <select
                                                id="own-placement"
                                                className="rounded-md border bg-background px-2 py-1.5 text-sm"
                                                value={own.selected_placement_id ?? own.placement.id}
                                                onChange={(event) =>
                                                    router.get(
                                                        '/dashboard',
                                                        { placement_id: event.target.value },
                                                        { preserveState: true, replace: true },
                                                    )
                                                }
                                            >
                                                {own.placements.map((placement) => (
                                                    <option key={placement.id} value={placement.id}>
                                                        {placement.place_name ?? 'Tempat magang'}
                                                        {placement.academic_year_name ? ' · ' + placement.academic_year_name : ''}
                                                    </option>
                                                ))}
                                            </select>
                                        </div>
                                    )}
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
                                        <Info className="size-3.5" /> Hari libur
                                        akhir pekan: siswa tidak dijadwalkan
                                        hadir.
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
                                                Belum ada siswa binaan aktif.
                                            </p>
                                        ) : (
                                            <div className="space-y-3">
                                                {assigned.students.map((st) => (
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
                                                                {st.place_name}
                                                            </div>
                                                        </div>
                                                        <Button
                                                            type="button"
                                                            size="sm"
                                                            variant="ghost"
                                                            className="h-7 text-xs"
                                                            aria-haspopup="dialog"
                                                            onClick={() =>
                                                                setRekapStudent(
                                                                    st,
                                                                )
                                                            }
                                                        >
                                                            Rekap
                                                            <span className="sr-only">
                                                                {' '}
                                                                {
                                                                    st.student_name
                                                                }
                                                            </span>
                                                        </Button>
                                                    </div>
                                                ))}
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
                                            Menu pengawasan dan review kegiatan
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
                                                Review Pengajuan Koreksi & Izin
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
                            <SectionHeader
                                className="border-t pt-6"
                                title="Data Kumulatif & Analitik Binaan"
                                description="Akumulasi seluruh presensi, kepatuhan, dan capaian siswa binaan"
                                meta={
                                    <Badge
                                        variant="secondary"
                                        className="shrink-0 rounded-full px-2.5 py-1"
                                    >
                                        Akumulasi Periode
                                    </Badge>
                                }
                            />

                            <DashboardStatCards
                                summary={summary}
                                cumulative={cumulative}
                                isWeekend={isWeekend}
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
                                {placementDist && placementDist.length > 0 && (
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
                                                endDate={dudiCompliance.endDate}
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
                    {viewMode === 'today' && (
                        <DashboardStatCards
                            summary={summary}
                            cumulative={cumulative}
                            isWeekend={isWeekend}
                            onlyToday
                        />
                    )}

                    {/* Data Kumulatif & KokonutUI Visualizations */}
                    {(viewMode === 'all' || viewMode === 'cumulative') && (
                        <div className="space-y-6">
                            <SectionHeader
                                title="Data Kumulatif & Analitik Sekolah"
                                description="Akumulasi seluruh presensi, kepatuhan mitra DUDI, dan progres PKL sekolah"
                                meta={
                                    <Badge
                                        variant="secondary"
                                        className="shrink-0 rounded-full px-2.5 py-1"
                                    >
                                        Akumulasi Keseluruhan
                                    </Badge>
                                }
                            />

                            <DashboardStatCards
                                summary={summary}
                                cumulative={cumulative}
                                isWeekend={isWeekend}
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
                                {placementDist && placementDist.length > 0 && (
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
                                                endDate={dudiCompliance.endDate}
                                                className="h-full w-full max-w-none"
                                            />
                                        </div>
                                    )}
                            </div>
                        </div>
                    )}
                </div>
            )}
        </div>
    );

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
                                <Badge
                                    variant="secondary"
                                    className="gap-1.5 rounded-full px-2.5 py-1"
                                >
                                    <Clock className="size-3 text-amber-600 dark:text-amber-400" />{' '}
                                    Akhir Pekan (Libur)
                                </Badge>
                            ) : (
                                <Badge
                                    variant="secondary"
                                    className="gap-1.5 rounded-full px-2.5 py-1"
                                >
                                    <span className="size-1.5 animate-pulse rounded-full bg-emerald-500" />{' '}
                                    Hari Kerja Efektif
                                </Badge>
                            )}
                        </div>
                        <p className="mt-1.5 text-sm text-muted-foreground">
                            <span className="font-medium text-foreground tabular-nums">
                                {formattedDate}
                            </span>{' '}
                            <span aria-hidden="true">&bull;</span> Monitoring
                            dan analitik kegiatan praktik kerja lapangan.
                        </p>
                    </div>
                </div>

                {scope !== null && (
                    <>
                        <SmoothTab
                            label="Bagian dashboard PKL"
                            className="max-w-none"
                            activeColor="bg-background"
                            activeTextColor="text-foreground"
                            trackClassName="bg-muted dark:bg-muted rounded-xl"
                            indicatorRadius={8}
                            value={activeTab}
                            onChange={(id) => setActiveTab(id as DashboardTab)}
                            items={[
                                {
                                    id: 'cumulative',
                                    title: tabLabels.cumulative,
                                    content: cumulativeSection,
                                },
                                {
                                    id: 'action',
                                    title: tabLabels.action,
                                    content: actionCenterSection,
                                },
                                {
                                    id: 'monitoring',
                                    title: tabLabels.monitoring,
                                    content: monitoringSection,
                                },
                                {
                                    id: 'development',
                                    title: tabLabels.development,
                                    content: developmentSection,
                                },
                            ]}
                        />
                    </>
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

            <ParticipantDetailDialog
                open={rekapStudent !== null}
                onOpenChange={(open) => {
                    if (!open) {
                        setRekapStudent(null);
                    }
                }}
                title={rekapStudent?.student_name ?? 'Detail peserta'}
                description={rekapStudent?.place_name ?? ''}
                detailUrl={rekapStudent ? `/monitoring/${rekapStudent.id}` : ''}
            >
                {rekapRow ? (
                    <ParticipantDetailBody row={rekapRow} />
                ) : (
                    <p className="text-sm text-muted-foreground">
                        Ringkasan peserta ini tidak tersedia di daftar
                        Monitoring Progres Peserta saat ini. Rekap 30 hari
                        peserta dimuat di bawah.
                    </p>
                )}
            </ParticipantDetailDialog>
        </>
    );
}
