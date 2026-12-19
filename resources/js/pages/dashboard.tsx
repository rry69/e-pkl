import {
    useRef,
    useState,
    type KeyboardEvent as ReactKeyboardEvent,
} from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Head, Link, router } from '@inertiajs/react';
import {
    CalendarCheck,
    Clock,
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
import {
    SupervisorAnalytics,
    SupervisorToday,
    SupervisorViewToggle,
} from '@/components/dashboard/supervisor-dashboard';
import { cn } from '@/lib/utils';
import { Badge } from '@/components/ui/badge';
import UptimeCard, {
    type UptimeService,
} from '@/components/kokonutui/uptime-card';
import { DashboardSegmentedToggle } from '@/components/dashboard/dashboard-segmented-toggle';
import { Button } from '@/components/ui/button';
import {
    Card,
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

const badgeMap = (variant: string): 'active' | 'inactive' | 'warning' => {
    if (variant === 'success') return 'active';
    if (variant === 'danger') return 'inactive';
    return 'warning';
};

const statusDotByTone: Record<'active' | 'inactive' | 'warning', string> = {
    active: 'bg-emerald-500',
    warning: 'bg-amber-500',
    inactive: 'bg-zinc-400 dark:bg-zinc-500',
};

const formatDate = (val?: string): string => {
    if (!val) return '';
    return `${val.slice(8, 10)}/${val.slice(5, 7)}/${val.slice(0, 4)}`;
};

function DashboardTabList({
    tabs,
    value,
    onChange,
}: {
    tabs: Array<{ id: DashboardTab; title: string }>;
    value: DashboardTab;
    onChange: (tab: DashboardTab) => void;
}) {
    const listRef = useRef<HTMLDivElement>(null);
    const handleKeyDown = (
        event: ReactKeyboardEvent<HTMLButtonElement>,
        index: number,
    ) => {
        const last = tabs.length - 1;
        let next: number | null = null;
        if (event.key === 'ArrowRight') {
            next = index === last ? 0 : index + 1;
        } else if (event.key === 'ArrowLeft') {
            next = index === 0 ? last : index - 1;
        } else if (event.key === 'Home') {
            next = 0;
        } else if (event.key === 'End') {
            next = last;
        }
        if (next === null) {
            return;
        }
        event.preventDefault();
        onChange(tabs[next].id);
        listRef.current
            ?.querySelectorAll<HTMLButtonElement>('[role="tab"]')
            [next]?.focus();
    };

    return (
        <div
            ref={listRef}
            role="tablist"
            aria-label="Bagian dashboard PKL"
            className="flex gap-6 overflow-x-auto border-b border-border [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
            {tabs.map((tab, index) => {
                const active = tab.id === value;

                return (
                    <button
                        key={tab.id}
                        type="button"
                        role="tab"
                        id={`dashboard-tab-${tab.id}`}
                        aria-selected={active}
                        aria-controls={
                            active
                                ? `dashboard-panel-${tab.id}`
                                : undefined
                        }
                        tabIndex={active ? 0 : -1}
                        onClick={() => onChange(tab.id)}
                        onKeyDown={(event) => handleKeyDown(event, index)}
                        className="relative -mb-px shrink-0 px-0 pb-2.5 text-sm font-medium whitespace-nowrap outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
                    >
                        <span
                            className={cn(
                                'transition-colors duration-150',
                                active
                                    ? 'text-foreground font-semibold'
                                    : 'text-muted-foreground hover:text-foreground',
                            )}
                        >
                            {tab.title}
                        </span>
                        {active && (
                            <motion.div
                                layoutId="dashboard-tab-active-indicator"
                                className="absolute inset-x-0 bottom-0 h-0.5 bg-foreground"
                                transition={{
                                    type: 'spring',
                                    stiffness: 450,
                                    damping: 35,
                                }}
                            />
                        )}
                    </button>
                );
            })}
        </div>
    );
}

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
        <DashboardSegmentedToggle<'all' | 'today' | 'cumulative'>
            ariaLabel="Mode tampilan statistik"
            value={viewMode}
            onChange={(id) => setViewMode(id)}
            layoutId="dashboard-view-mode-indicator"
            items={[
                {
                    id: 'all',
                    label: 'Semua Tampilan',
                    icon: LayoutDashboard,
                },
                { id: 'today', label: 'Hari Ini', icon: CalendarCheck },
                { id: 'cumulative', label: 'Kumulatif', icon: Layers },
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

    const dashboardTabs: Array<{ id: DashboardTab; title: string }> = [
        { id: 'cumulative', title: tabLabels.cumulative },
        { id: 'action', title: tabLabels.action },
        { id: 'monitoring', title: tabLabels.monitoring },
        { id: 'development', title: tabLabels.development },
    ];

    const isWeekend = today_meta?.is_weekend ?? false;
    const formattedDate =
        today_meta?.formatted ?? (date ? formatDate(date) : '');
    const journalPercentage = own
        ? Math.min(100, Math.max(0, own.journal_progress.percentage))
        : 0;

    const cumulativeSection = (
        <div className="space-y-6">
            {scope !== 'assigned' && viewModeSwitcher}
            {/* Scope: OWN (Peserta Magang) */}
            {scope === 'own' && (
                <div className="space-y-6">
                    {(viewMode === 'all' || viewMode === 'today') && (
                        <section
                            aria-labelledby="today-summary-heading"
                            className="space-y-4"
                        >
                            <div className="flex flex-wrap items-center gap-2">
                                <h2
                                    id="today-summary-heading"
                                    className="text-lg font-semibold tracking-tight"
                                >
                                    Ringkasan Hari Ini
                                </h2>
                                {date ? (
                                    <span className="rounded-md bg-muted px-2 py-0.5 text-xs text-muted-foreground tabular-nums">
                                        {formatDate(date)}
                                    </span>
                                ) : null}
                            </div>

                            {own ? (
                                <div className="grid gap-px overflow-hidden rounded-xl border border-border bg-border md:grid-cols-2 lg:grid-cols-12">
                                    <div className="flex min-w-0 flex-col bg-muted p-5 sm:p-6 md:col-span-2 lg:col-span-5">
                                        <h3 className="text-sm font-medium text-muted-foreground">
                                            Kehadiran hari ini
                                        </h3>
                                        <div className="mt-5 flex min-w-0 items-center gap-2.5">
                                            <span
                                                aria-hidden="true"
                                                className={
                                                    'size-2.5 shrink-0 rounded-full ' +
                                                    statusDotByTone[
                                                        badgeMap(
                                                            own.badge_variant,
                                                        )
                                                    ]
                                                }
                                            />
                                            <p className="text-2xl leading-tight font-semibold tracking-tight text-foreground sm:text-3xl">
                                                {own.status_label}
                                            </p>
                                        </div>
                                        <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
                                            Status absensi harian berbasis GPS.
                                        </p>
                                        <div className="mt-auto pt-5">
                                            <Button
                                                asChild
                                                className="w-full sm:w-fit"
                                            >
                                                <Link href="/attendance">
                                                    Buka Menu Absensi
                                                </Link>
                                            </Button>
                                        </div>
                                    </div>

                                    <div className="flex min-w-0 flex-col bg-card p-5 sm:p-6 lg:col-span-4">
                                        <h3 className="text-sm font-medium text-muted-foreground">
                                            Jurnal kegiatan
                                        </h3>
                                        <div className="mt-5 flex flex-wrap items-baseline gap-x-2 gap-y-1">
                                            <p className="text-3xl leading-none font-semibold tracking-tight text-foreground tabular-nums">
                                                {own.journal_count}
                                            </p>
                                            <p className="text-sm text-muted-foreground">
                                                entri hari ini
                                            </p>
                                        </div>
                                        {own.journal_progress.target > 0 && (
                                            <div className="mt-4 space-y-2">
                                                <div className="flex items-baseline justify-between gap-3 text-sm">
                                                    <span className="text-muted-foreground">
                                                        Total tervalidasi
                                                    </span>
                                                    <span className="font-medium text-foreground tabular-nums">
                                                        {
                                                            own.journal_progress
                                                                .validated_count
                                                        }
                                                        /
                                                        {
                                                            own.journal_progress
                                                                .target
                                                        }
                                                        <span className="ml-1.5 font-normal text-muted-foreground">
                                                            {
                                                                own
                                                                    .journal_progress
                                                                    .percentage
                                                            }
                                                            %
                                                        </span>
                                                    </span>
                                                </div>
                                                <div
                                                    role="progressbar"
                                                    aria-label="Jurnal tervalidasi"
                                                    aria-valuemin={0}
                                                    aria-valuemax={100}
                                                    aria-valuenow={
                                                        journalPercentage
                                                    }
                                                    aria-valuetext={
                                                        own.journal_progress
                                                            .validated_count +
                                                        ' dari ' +
                                                        own.journal_progress
                                                            .target +
                                                        ' jurnal tervalidasi (' +
                                                        own.journal_progress
                                                            .percentage +
                                                        '%)'
                                                    }
                                                    className="h-1.5 overflow-hidden rounded-full bg-secondary"
                                                >
                                                    <div
                                                        className="h-full rounded-full bg-primary transition-[width] duration-300 ease-out motion-reduce:transition-none"
                                                        style={{
                                                            width:
                                                                journalPercentage +
                                                                '%',
                                                        }}
                                                    />
                                                </div>
                                            </div>
                                        )}
                                        <div className="mt-auto pt-5">
                                            <Button
                                                asChild
                                                variant="outline"
                                                className="w-full"
                                            >
                                                <Link href="/journals">
                                                    Tulis Jurnal Harian
                                                </Link>
                                            </Button>
                                        </div>
                                    </div>

                                    <div className="flex min-w-0 flex-col bg-card p-5 sm:p-6 lg:col-span-3">
                                        <h3 className="text-sm font-medium text-muted-foreground">
                                            Nilai akhir PKL
                                        </h3>
                                        {own.assessment ? (
                                            <div className="mt-5">
                                                <p className="text-3xl leading-none font-semibold tracking-tight text-foreground tabular-nums">
                                                    {own.assessment.display}
                                                </p>
                                                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                                                    Gabungan nilai lapangan dan
                                                    sekolah.
                                                </p>
                                            </div>
                                        ) : (
                                            <div className="mt-5">
                                                <div className="flex items-center gap-2.5">
                                                    <span
                                                        aria-hidden="true"
                                                        className="size-2.5 shrink-0 rounded-full border border-muted-foreground/60"
                                                    />
                                                    <p className="text-base font-medium text-foreground">
                                                        Belum final
                                                    </p>
                                                </div>
                                                <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
                                                    Nilai akhir tampil setelah
                                                    penilaian lapangan dan
                                                    sekolah difinalkan.
                                                </p>
                                            </div>
                                        )}
                                        {own.placements &&
                                            own.placements.length > 1 && (
                                                <div className="mt-auto space-y-1.5 pt-5">
                                                    <label
                                                        htmlFor="own-placement"
                                                        className="block text-xs font-medium text-muted-foreground"
                                                    >
                                                        Penempatan / tahun
                                                        ajaran
                                                    </label>
                                                    <select
                                                        id="own-placement"
                                                        className="h-9 w-full rounded-md border border-input bg-background px-2.5 text-sm text-foreground outline-none transition-[border-color,box-shadow] focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50"
                                                        value={
                                                            own.selected_placement_id ??
                                                            own.placement.id
                                                        }
                                                        onChange={(event) =>
                                                            router.get(
                                                                '/dashboard',
                                                                {
                                                                    placement_id:
                                                                        event
                                                                            .target
                                                                            .value,
                                                                },
                                                                {
                                                                    preserveState: true,
                                                                    replace: true,
                                                                },
                                                            )
                                                        }
                                                    >
                                                        {own.placements.map(
                                                            (placement) => (
                                                                <option
                                                                    key={
                                                                        placement.id
                                                                    }
                                                                    value={
                                                                        placement.id
                                                                    }
                                                                >
                                                                    {placement.place_name ??
                                                                        'Tempat magang'}
                                                                    {placement.academic_year_name
                                                                        ? ' · ' +
                                                                          placement.academic_year_name
                                                                        : ''}
                                                                </option>
                                                            ),
                                                        )}
                                                    </select>
                                                </div>
                                            )}
                                    </div>
                                </div>
                            ) : (
                                <div className="rounded-xl border border-border bg-card px-5 py-8 sm:px-6">
                                    <p className="text-sm font-medium text-foreground">
                                        Belum ada penempatan PKL aktif
                                    </p>
                                    <p className="mt-1 max-w-[60ch] text-sm leading-relaxed text-muted-foreground">
                                        Ringkasan kehadiran, jurnal, dan nilai
                                        akhir tampil setelah penempatan PKL
                                        terdaftar.
                                    </p>
                                </div>
                            )}
                        </section>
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
                    <SupervisorViewToggle value={viewMode} onChange={setViewMode} />

                    <AnimatePresence mode="wait" initial={false}>
                        <motion.div
                            key={viewMode}
                            initial={{ opacity: 0, y: 8 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={{ opacity: 0, y: -8 }}
                            transition={{
                                duration: 0.2,
                                ease: 'easeOut',
                            }}
                            className="space-y-8"
                        >
                            {(viewMode === 'all' || viewMode === 'today') && (
                                <SupervisorToday
                                    summary={assigned.summary}
                                    students={assigned.students}
                                    isWeekend={isWeekend}
                                    date={date}
                                    onRekap={(student) => setRekapStudent(student)}
                                />
                            )}

                            {(viewMode === 'all' || viewMode === 'cumulative') && (
                                <SupervisorAnalytics
                                    cumulative={assigned.cumulative}
                                    activities={assigned.activities ?? []}
                                    placementDistribution={
                                        assigned.placement_distribution ?? []
                                    }
                                    attendanceTrend={assigned.attendance_trend ?? []}
                                    dudiCompliance={assigned.dudi_compliance}
                                />
                            )}
                        </motion.div>
                    </AnimatePresence>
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
                    <div className="min-w-0 space-y-6">
                        <DashboardTabList
                            tabs={dashboardTabs}
                            value={activeTab}
                            onChange={setActiveTab}
                        />
                        <AnimatePresence mode="wait" initial={false}>
                            <motion.div
                                key={activeTab}
                                role="tabpanel"
                                id={`dashboard-panel-${activeTab}`}
                                aria-labelledby={`dashboard-tab-${activeTab}`}
                                initial={{ opacity: 0, y: 6 }}
                                animate={{ opacity: 1, y: 0 }}
                                exit={{ opacity: 0, y: -6 }}
                                transition={{
                                    duration: 0.18,
                                    ease: 'easeOut',
                                }}
                                className="min-w-0"
                            >
                                {activeTab === 'cumulative'
                                    ? cumulativeSection
                                    : activeTab === 'action'
                                      ? actionCenterSection
                                      : activeTab === 'monitoring'
                                        ? monitoringSection
                                        : developmentSection}
                            </motion.div>
                        </AnimatePresence>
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
