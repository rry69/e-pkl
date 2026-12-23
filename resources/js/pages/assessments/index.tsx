import {
    FormEvent,
    Fragment,
    useDeferredValue,
    useEffect,
    useLayoutEffect,
    useMemo,
    useRef,
    useState,
} from 'react';
import { Head, router, useForm } from '@inertiajs/react';
import {
    ClipboardCheck,
    Filter,
    FloppyDisk,
    Lock,
    NavArrowDown,
    NavArrowLeft,
    NavArrowRight,
    Search,
    Xmark,
} from 'iconoir-react';
import { MaskReveal } from '@/components/animata/text/mask-reveal';
import { HoldButton } from '@/components/kokonutui/hold-button';
import { StatusBadge } from '@/components/kokonutui/status-badge';
import { UserAvatar } from '@/components/user-avatar';
import {
    AlertDialog,
    AlertDialogCancel,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogFooter,
    AlertDialogHeader,
    AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import {
    Collapsible,
    CollapsibleContent,
    CollapsibleTrigger,
} from '@/components/ui/collapsible';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import {
    Empty,
    EmptyContent,
    EmptyDescription,
    EmptyHeader,
    EmptyMedia,
    EmptyTitle,
} from '@/components/ui/empty';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
    Pagination,
    PaginationContent,
    PaginationEllipsis,
    PaginationItem,
    PaginationLink,
} from '@/components/ui/pagination';
import { Progress } from '@/components/ui/progress';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from '@/components/ui/table';
import { Textarea } from '@/components/ui/textarea';
import {
    Tooltip,
    TooltipContent,
    TooltipTrigger,
} from '@/components/ui/tooltip';
import InputError from '@/components/input-error';
import { usePermissions } from '@/hooks/use-permissions';
import { useIsCompact } from '@/hooks/use-mobile';
import { cn } from '@/lib/utils';
type ComponentKey = 'lapangan' | 'sekolah';
type AspectKey = 'kedisiplinan' | 'keterampilan' | 'tanggung_jawab' | 'sikap';
type AssessmentComponent = {
    name: string;
    weight: number;
    score: string | null;
    aspects: Record<AspectKey, string> | null;
    note: string | null;
    status: 'draft' | 'final';
    finalized_at: string | null;
    evaluator: string | null;
    can_edit: boolean;
    can_correct: boolean;
};
type Audit = {
    key: string;
    source: string;
    id: number;
    action: string;
    user: string | null;
    old_score: string | null;
    new_score: string | null;
    old_status: string | null;
    new_status: string | null;
    note: string | null;
    created_at: string | null;
};
type Row = {
    placement_id: number;
    student: {
        id: number;
        name: string;
        nis: string | null;
        classroom: string;
        major: string;
        avatar: string | null;
    };
    place: string;
    academic_year: string | null;
    status: string;
    teacher_name: string | null;
    supervisor_name: string | null;
    components: Record<ComponentKey, AssessmentComponent>;
    final: { raw: number; display: number } | null;
    progress: {
        final_count: number;
        total: number;
        percent: number;
        label: string;
    };
    audits: Audit[];
    audits_total: number;
};
type Summary = {
    total: number;
    belum: number;
    sebagian: number;
    lengkap: number;
    lapangan_final: number;
    sekolah_final: number;
    aktif: number;
    selesai: number;
    my_lapangan_pending: number | null;
    my_sekolah_pending: number | null;
};
type Props = {
    rows: Row[];
    canManage: boolean;
    summary?: Summary;
    pagination: {
        current_page: number;
        last_page: number;
        per_page: number;
        total: number;
    };
    filters: {
        search: string;
        assessment_status: string;
        placement_status: string;
        teacher_id: number;
        supervisor_id: number;
    };
    filterOptions: {
        teachers: Array<{ id: number; name: string }>;
        supervisors: Array<{ id: number; name: string }>;
    };
};
// Cermin AssessmentRubric di server: bobot aspek tetap dan total 100%.
const RUBRIC: Array<{ key: AspectKey; label: string; weight: number }> = [
    { key: 'kedisiplinan', label: 'Kedisiplinan', weight: 20 },
    { key: 'keterampilan', label: 'Keterampilan', weight: 40 },
    { key: 'tanggung_jawab', label: 'Tanggung Jawab', weight: 20 },
    { key: 'sikap', label: 'Sikap', weight: 20 },
];
const componentLabel: Record<ComponentKey, string> = {
    lapangan: 'Pembimbing Lapangan',
    sekolah: 'Guru Pembimbing',
};
const shortLabel: Record<ComponentKey, string> = {
    lapangan: 'Lapangan',
    sekolah: 'Sekolah',
};
const auditLabel = (action: string): string =>
    action === 'finalized'
        ? 'Difinalkan'
        : action === 'corrected'
          ? 'Dikoreksi'
          : action === 'weights_updated'
            ? 'Bobot diperbarui'
            : 'Draft disimpan';
const formatScore = (value: string | number | null): string =>
    value === null || value === ''
        ? '-'
        : new Intl.NumberFormat('id-ID', {
              minimumFractionDigits: 2,
              maximumFractionDigits: 2,
          }).format(Number(value));
function StudentIdentity({ student }: { student: Row['student'] }) {
    return (
        <div className="flex min-w-0 items-start gap-2.5">
            <UserAvatar
                photoOnly
                user={{ name: student.name, avatar: student.avatar }}
                className="size-8 shrink-0"
            />
            <div className="min-w-0 flex-1">
                <p className="text-sm leading-snug font-semibold whitespace-normal text-foreground">
                    {student.name}
                </p>
                <p className="mt-0.5 text-[11px] leading-snug whitespace-normal text-muted-foreground">
                    <span>{student.major}</span>
                    <span aria-hidden="true"> · </span>
                    <span>{student.classroom}</span>
                    {student.nis && (
                        <>
                            <span aria-hidden="true"> · </span>
                            <span className="tabular-nums">
                                NIS {student.nis}
                            </span>
                        </>
                    )}
                </p>
            </div>
        </div>
    );
}
function AssessmentStatCard({
    label,
    value,
    hint,
    valueClass,
    tip,
    variant,
    percent = 0,
    bars = [],
    tone,
}: {
    label: string;
    value: number;
    hint: string;
    valueClass?: string;
    tip: string;
    variant: 'sparkline' | 'donut' | 'bars' | 'share';
    percent?: number;
    bars?: number[];
    tone?: 'good' | 'warn' | 'danger' | 'muted';
}) {
    const barTone =
        tone === 'good'
            ? 'bg-emerald-500/80'
            : tone === 'warn'
              ? 'bg-amber-500/80'
              : tone === 'danger'
                ? 'bg-rose-500/80'
                : 'bg-muted-foreground/40';
    const barsTotal = bars.reduce((sum, item) => sum + item, 0);
    return (
        <div className="flex min-w-0 flex-col rounded-xl border border-border/60 bg-card p-3.5 sm:p-4">
            <Tooltip>
                <TooltipTrigger asChild>
                    <span
                        tabIndex={0}
                        className="cursor-help text-[11px] font-medium text-muted-foreground"
                    >
                        {label}
                    </span>
                </TooltipTrigger>
                <TooltipContent side="top" className="max-w-xs">
                    {tip}
                </TooltipContent>
            </Tooltip>
            <span
                className={cn(
                    'mt-2 text-2xl leading-none font-semibold tracking-tight tabular-nums',
                    valueClass,
                )}
            >
                {value}
            </span>
            {variant === 'bars' ? (
                <div
                    aria-hidden="true"
                    className="mt-3 flex h-1 gap-px overflow-hidden rounded-full bg-muted"
                >
                    {barsTotal > 0 &&
                        bars.map((item, index) =>
                            item > 0 ? (
                                <span
                                    key={index}
                                    className={
                                        index === 0
                                            ? 'bg-muted-foreground/40'
                                            : index === 1
                                              ? 'bg-amber-500/80'
                                              : 'bg-emerald-500/80'
                                    }
                                    style={{
                                        width: `${(item / barsTotal) * 100}%`,
                                    }}
                                />
                            ) : null,
                        )}
                </div>
            ) : (
                <div
                    aria-hidden="true"
                    className="mt-3 h-1 overflow-hidden rounded-full bg-muted"
                >
                    <span
                        className={cn('block h-full rounded-full', barTone)}
                        style={{
                            width: `${Math.min(100, Math.max(0, percent))}%`,
                        }}
                    />
                </div>
            )}
            <p className="mt-2 text-[11px] leading-snug text-muted-foreground">
                {hint}
            </p>
        </div>
    );
}
export default function AssessmentsIndex({
    rows,
    canManage,
    summary,
    pagination,
    filters,
    filterOptions,
}: Props) {
    const { can } = usePermissions();
    const isCompact = useIsCompact();
    const canField = can('assessments.field');
    const canSchool = can('assessments.school');
    // Filter penilai hanya relevan jika daftar bisa memuat penilai lain:
    // guru hanya melihat penempatan binaannya sendiri, pembimbing lapangan
    // hanya penempatan yang ia bimbing di tempatnya.
    const showTeacherFilter = canManage || canField;
    const showSupervisorFilter = canManage || canSchool;
    const filterGridClass =
        showTeacherFilter && showSupervisorFilter
            ? 'grid-cols-2 lg:grid-cols-4'
            : 'grid-cols-2 lg:grid-cols-3';
    // Komponen utama per role: guru melihat Sekolah dulu, pembimbing lapangan
    // melihat Lapangan dulu. Admin dan pemegang dua izin tidak diprioritaskan.
    const primary: ComponentKey | null =
        canManage || (canField && canSchool)
            ? null
            : canSchool
              ? 'sekolah'
              : canField
                ? 'lapangan'
                : null;
    const orderedKeys: ComponentKey[] =
        primary === 'sekolah'
            ? ['sekolah', 'lapangan']
            : ['lapangan', 'sekolah'];
    const effectiveSummary: Summary = summary ?? {
        total: rows.length,
        belum: rows.filter((row) => row.progress.final_count === 0).length,
        sebagian: rows.filter((row) => row.progress.final_count === 1).length,
        lengkap: rows.filter((row) => row.progress.final_count === 2).length,
        lapangan_final: rows.filter(
            (row) => row.components.lapangan.status === 'final',
        ).length,
        sekolah_final: rows.filter(
            (row) => row.components.sekolah.status === 'final',
        ).length,
        aktif: rows.filter((row) => row.status === 'aktif').length,
        selesai: rows.filter((row) => row.status === 'selesai').length,
        my_lapangan_pending: null,
        my_sekolah_pending: null,
    };
    const myPending =
        primary === 'sekolah'
            ? effectiveSummary.my_sekolah_pending
            : primary === 'lapangan'
              ? effectiveSummary.my_lapangan_pending
              : null;
    const [search, setSearch] = useState(filters.search);
    const [filterPanel, setFilterPanel] = useState<boolean | null>(null);
    const filterOpen = filterPanel ?? !isCompact;
    const deferredSearch = useDeferredValue(search);
    const normalizedSearch = deferredSearch.trim().toLowerCase();
    const [expandedId, setExpandedId] = useState<number | null>(null);
    const [dirtyKey, setDirtyKey] = useState<string | null>(null);
    const [pendingExpand, setPendingExpand] = useState<
        number | null | undefined
    >(undefined);
    const [clientPage, setClientPage] = useState(1);
    const [renderPage, setRenderPage] = useState(1);
    const [pagePhase, setPagePhase] = useState<'idle' | 'out' | 'in'>('idle');
    const [pageDirection, setPageDirection] = useState(1);
    const pageTimerRef = useRef<number | null>(null);
    const pendingScrollRef = useRef<number | null>(null);
    // Search and paging run over the rows already shipped for the active
    // server filters: typing filters instantly with no request per keystroke.
    const filteredRows = useMemo(
        () =>
            normalizedSearch === ''
                ? rows
                : rows.filter((row) =>
                      [row.student.name, row.student.nis ?? '', row.place].some(
                          (value) =>
                              value.toLowerCase().includes(normalizedSearch),
                      ),
                  ),
        [rows, normalizedSearch],
    );
    const perPage = pagination.per_page || 25;
    const lastPage = Math.max(1, Math.ceil(filteredRows.length / perPage));
    const currentPage = Math.min(
        Math.max(clientPage, 1),
        Math.max(lastPage, 1),
    );
    const renderCurrentPage = Math.min(
        Math.max(renderPage, 1),
        Math.max(lastPage, 1),
    );
    const visibleRows = filteredRows.slice(
        (renderCurrentPage - 1) * perPage,
        renderCurrentPage * perPage,
    );
    const expandedRow =
        rows.find((row) => row.placement_id === expandedId) ?? null;
    const actionableRow =
        filteredRows.find((row) =>
            primary
                ? row.components[primary].can_edit
                : row.components.lapangan.can_edit ||
                  row.components.sekolah.can_edit,
        ) ?? null;
    // Filter/halaman berubah: buka tugas yang dapat dikerjakan pertama.
    const filterSignature = [
        filters.search,
        filters.assessment_status,
        filters.placement_status,
        filters.teacher_id,
        filters.supervisor_id,
    ].join('|');
    const firstFilterRender = useRef(true);
    useEffect(() => {
        if (firstFilterRender.current) {
            firstFilterRender.current = false;
            return;
        }
        setDirtyKey(null);
        setExpandedId(null);
    }, [filterSignature]);
    useEffect(() => {
        setClientPage(1);
        setRenderPage(1);
        setPagePhase('idle');
        setPageDirection(1);
        if (pageTimerRef.current !== null) {
            window.clearTimeout(pageTimerRef.current);
            pageTimerRef.current = null;
        }
    }, [
        normalizedSearch,
        filters.assessment_status,
        filters.placement_status,
        filters.teacher_id,
        filters.supervisor_id,
    ]);
    useEffect(
        () => () => {
            if (pageTimerRef.current !== null) {
                window.clearTimeout(pageTimerRef.current);
            }
        },
        [],
    );
    useLayoutEffect(() => {
        if (pendingScrollRef.current === null) {
            return;
        }
        window.scrollTo(0, pendingScrollRef.current);
        pendingScrollRef.current = null;
    }, [renderCurrentPage]);
    const handleDirty = (key: string, dirty: boolean) => {
        setDirtyKey((prev) => (dirty ? key : prev === key ? null : prev));
    };
    const closeRow = () => {
        if (dirtyKey) {
            setPendingExpand(null);
            return;
        }
        setExpandedId(null);
    };
    const confirmDiscard = () => {
        setDirtyKey(null);
        setExpandedId(pendingExpand ?? null);
        setPendingExpand(undefined);
    };
    const visit = (overrides: Record<string, string | number | undefined>) => {
        router.get(
            '/assessments',
            {
                assessment_status: filters.assessment_status || undefined,
                placement_status: filters.placement_status || undefined,
                teacher_id: filters.teacher_id || undefined,
                supervisor_id: filters.supervisor_id || undefined,
                ...overrides,
            },
            { preserveState: true, replace: true },
        );
    };
    // Deep link ?search= is still honoured by the server; reload once without
    // it so the client filter can broaden back beyond the initial match.
    const hadInitialSearch = useRef(Boolean(filters.search));
    useEffect(() => {
        if (!hadInitialSearch.current) {
            return;
        }
        hadInitialSearch.current = false;
        visit({});
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);
    const clearFilters = () => {
        setSearch('');
        router.get('/assessments', {}, { preserveState: true, replace: true });
    };
    const hasFilters = Boolean(
        search.trim() ||
        filters.assessment_status ||
        filters.placement_status ||
        filters.teacher_id ||
        filters.supervisor_id,
    );
    const activeFilterCount = [
        filters.assessment_status,
        filters.placement_status,
        filters.teacher_id,
        filters.supervisor_id,
    ].filter(Boolean).length;
    const paginationItems: Array<number | null> = (() => {
        if (lastPage <= 7) {
            return Array.from({ length: lastPage }, (_, i) => i + 1);
        }
        const pages = [
            1,
            lastPage,
            currentPage - 1,
            currentPage,
            currentPage + 1,
        ]
            .filter((p, i, a) => p >= 1 && p <= lastPage && a.indexOf(p) === i)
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
    const goToPage = (next: number) => {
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
    const subtitle = canManage
        ? 'Pantau dan kelola penilaian seluruh penempatan. Nilai akhir tampil setelah kedua komponen final.'
        : primary === 'sekolah'
          ? 'Nilai komponen Sekolah untuk siswa binaan Anda. Komponen Lapangan bersifat read-only.'
          : primary === 'lapangan'
            ? 'Nilai komponen Lapangan di tempat magang Anda. Komponen Sekolah bersifat read-only.'
            : 'Nilai komponen sesuai peran Anda. Nilai akhir tampil setelah kedua komponen final.';
    const completePercent =
        effectiveSummary.total > 0
            ? Math.round(
                  (effectiveSummary.lengkap / effectiveSummary.total) * 100,
              )
            : 0;
    const stats: Array<{
        label: string;
        value: number;
        hint: string;
        valueClass?: string;
        tip: string;
        variant: 'sparkline' | 'donut' | 'bars' | 'share';
        percent?: number;
        bars?: number[];
        tone?: 'good' | 'warn' | 'danger' | 'muted';
    }> = [
        {
            label: 'Total penempatan',
            value: effectiveSummary.total,
            hint: `${effectiveSummary.aktif} aktif dan ${effectiveSummary.selesai} selesai`,
            variant: 'bars',
            bars: [
                effectiveSummary.belum,
                effectiveSummary.sebagian,
                effectiveSummary.lengkap,
            ],
            tip: 'Seluruh penempatan yang cocok dengan filter saat ini. Indikator di bawah menunjukkan proporsi penempatan per kategori kelengkapan penilaian (belum final, sebagian final, lengkap).',
        },
        {
            label: 'Belum ada final',
            value: effectiveSummary.belum,
            hint: 'Belum satu pun komponen dikunci',
            variant: 'share',
            percent:
                effectiveSummary.total > 0
                    ? Math.round(
                          (effectiveSummary.belum / effectiveSummary.total) *
                              100,
                      )
                    : 0,
            tip: 'Penempatan yang belum punya komponen penilaian final. Bar proporsi di bawah menunjukkan bagian penempatan yang belum ada final dari seluruh penempatan pada filter ini.',
        },
        {
            label: 'Sebagian final',
            value: effectiveSummary.sebagian,
            hint: `Lapangan final ${effectiveSummary.lapangan_final} dan sekolah final ${effectiveSummary.sekolah_final}`,
            valueClass:
                effectiveSummary.sebagian > 0
                    ? 'text-amber-700 dark:text-amber-400'
                    : undefined,
            variant: 'donut',
            percent:
                effectiveSummary.total > 0
                    ? Math.round(
                          (effectiveSummary.sebagian / effectiveSummary.total) *
                              100,
                      )
                    : 0,
            tone: effectiveSummary.sebagian > 0 ? 'warn' : 'muted',
            tip: 'Satu komponen sudah final, komponen lainnya belum. Indikator di bawah menunjukkan proporsi penempatan sebagian final dari seluruh penempatan.',
        },
        myPending !== null
            ? {
                  label: `Menunggu ${shortLabel[primary as ComponentKey]} Anda`,
                  value: myPending,
                  hint: 'Belum final pada binaan Anda',
                  variant: 'share',
                  percent:
                      effectiveSummary.total > 0
                          ? Math.round(
                                (myPending / effectiveSummary.total) * 100,
                            )
                          : 0,
                  tip: 'Penilaian pada penempatan binaan Anda yang belum final. Bar proporsi di bawah menunjukkan bagian dari seluruh penempatan pada filter ini.',
              }
            : {
                  label: 'Kedua komponen final',
                  value: effectiveSummary.lengkap,
                  hint: `${completePercent}% dari total penempatan`,
                  variant: 'donut',
                  percent: completePercent,
                  tone: effectiveSummary.lengkap > 0 ? 'good' : 'muted',
                  tip: 'Nilai akhir sudah dapat dihitung untuk penempatan ini. Indikator di bawah menunjukkan proporsi penempatan dengan kedua komponen final dari seluruh penempatan.',
              },
    ];
    const panelProps = {
        primary,
        orderedKeys,
        canManage,
        onDirtyChange: handleDirty,
    };
    const componentCell = (row: Row, key: ComponentKey) => {
        const component = row.components[key];
        const isPrimary = primary === key;
        const isFinal = component.status === 'final';
        return (
            <div className="grid gap-1">
                <span className="flex flex-wrap items-center gap-1.5 text-[11px] font-medium text-muted-foreground">
                    {shortLabel[key]}
                    {isPrimary && component.can_edit && (
                        <span className="rounded-full bg-primary/10 px-1.5 py-px text-[10px] font-medium text-primary">
                            Tugas Anda
                        </span>
                    )}
                </span>
                <span className="flex flex-wrap items-center gap-1.5">
                    <span className="text-sm leading-none font-semibold text-foreground tabular-nums">
                        {formatScore(component.score)}
                    </span>
                    <span
                        className={cn(
                            'rounded-full px-1.5 py-px text-[10px] leading-tight font-medium',
                            isFinal
                                ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400'
                                : 'bg-amber-500/10 text-amber-700 dark:text-amber-400',
                        )}
                    >
                        {isFinal ? 'Final' : 'Draft'}
                    </span>
                </span>
                <span className="text-[11px] text-muted-foreground tabular-nums">
                    Bobot {component.weight}%
                </span>
            </div>
        );
    };
    const finalCell = (row: Row) => (
        <div className="grid gap-1">
            {row.final ? (
                <>
                    <span className="flex flex-wrap items-baseline gap-x-1.5 gap-y-0.5 tabular-nums">
                        <span className="text-lg leading-none font-semibold tracking-tight text-foreground">
                            {row.final.display}
                        </span>
                        <span className="text-[11px] text-muted-foreground">
                            mentah {row.final.raw}
                        </span>
                    </span>
                    <span className="inline-flex w-fit items-center rounded-full bg-emerald-500/10 px-1.5 py-px text-[10px] leading-tight font-medium text-emerald-700 dark:text-emerald-400">
                        Kedua komponen final
                    </span>
                </>
            ) : (
                <>
                    <span className="text-lg leading-none font-semibold text-muted-foreground/50">
                        —
                    </span>
                    <span className="inline-flex w-fit items-center rounded-full bg-muted px-1.5 py-px text-[10px] leading-tight font-medium text-muted-foreground tabular-nums">
                        {row.progress.final_count}/2 final
                    </span>
                </>
            )}
        </div>
    );
    const openButton = (row: Row) => {
        const mine = primary ? row.components[primary].can_edit : false;
        return (
            <Button
                type="button"
                size="sm"
                className="justify-self-start"
                aria-haspopup="dialog"
                onClick={() => setExpandedId(row.placement_id)}
            >
                {mine ? 'Nilai' : 'Buka'}
            </Button>
        );
    };
    return (
        <>
            <Head title="Penilaian PKL" />
            <div className="flex min-w-0 flex-1 flex-col gap-4 p-4 md:p-6">
                <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0">
                        <h1 className="text-2xl font-bold tracking-tight">
                            <MaskReveal>Penilaian PKL</MaskReveal>
                        </h1>
                        <p className="mt-1 max-w-2xl text-sm text-muted-foreground">
                            {subtitle}
                        </p>
                    </div>
                </div>
                <div
                    role="group"
                    aria-label="Ringkasan penilaian"
                    className="grid grid-cols-1 gap-3 min-[360px]:grid-cols-2 lg:grid-cols-4"
                >
                    {stats.map((stat) => (
                        <AssessmentStatCard
                            key={stat.label}
                            label={stat.label}
                            tip={stat.tip}
                            value={stat.value}
                            variant={stat.variant}
                            percent={stat.percent}
                            bars={stat.bars}
                            valueClass={stat.valueClass}
                            hint={stat.hint}
                            tone={stat.tone}
                        />
                    ))}
                </div>
                {myPending !== null && myPending > 0 && actionableRow && (
                    <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-primary/30 bg-primary/5 p-3.5">
                        <p className="text-sm">
                            <span className="font-semibold">
                                {myPending} penilaian{' '}
                                {shortLabel[primary as ComponentKey]} menunggu
                                Anda.
                            </span>{' '}
                            <span className="text-muted-foreground">
                                Mulai dari {actionableRow.student.name}.
                            </span>
                        </p>
                        <Button
                            type="button"
                            size="sm"
                            onClick={() =>
                                setExpandedId(actionableRow.placement_id)
                            }
                        >
                            Buka tugas pertama
                        </Button>
                    </div>
                )}
                <Card className="gap-0 rounded-xl border border-border/60 bg-card py-0 shadow-none">
                    <CardContent className="p-3 sm:p-3.5">
                        <Collapsible
                            open={filterOpen}
                            onOpenChange={setFilterPanel}
                        >
                            <div
                                className={cn(
                                    'flex flex-wrap items-center justify-between gap-2',
                                    filterOpen &&
                                        'mb-2.5 border-b border-border/50 pb-2.5',
                                )}
                            >
                                <h2 className="text-sm font-semibold text-foreground">
                                    Cari &amp; Filter Penilaian
                                </h2>
                                <div className="flex items-center gap-2">
                                    <CollapsibleTrigger asChild>
                                        <Button
                                            type="button"
                                            variant="ghost"
                                            size="sm"
                                            className="h-7 text-xs text-muted-foreground hover:text-foreground"
                                        >
                                            <Filter className="mr-1 size-3.5" />
                                            Filter
                                            {activeFilterCount > 0 && (
                                                <Badge
                                                    variant="secondary"
                                                    className="ml-1 h-5 min-w-5 justify-center px-1.5 text-[11px] tabular-nums"
                                                >
                                                    {activeFilterCount}
                                                </Badge>
                                            )}
                                            <NavArrowDown
                                                aria-hidden
                                                className={cn(
                                                    'size-3.5 transition-transform motion-reduce:transition-none',
                                                    filterOpen && 'rotate-180',
                                                )}
                                            />
                                        </Button>
                                    </CollapsibleTrigger>
                                    {filterOpen && hasFilters && (
                                        <Button
                                            type="button"
                                            variant="ghost"
                                            size="sm"
                                            onClick={clearFilters}
                                            className="h-7 text-xs text-muted-foreground hover:text-foreground"
                                        >
                                            <Xmark className="mr-1 size-3.5" />
                                            Reset
                                        </Button>
                                    )}
                                </div>
                            </div>
                            <CollapsibleContent className="overflow-hidden data-[state=closed]:animate-collapsible-up data-[state=open]:animate-collapsible-down motion-reduce:animate-none">
                                <div className="grid gap-2.5">
                                    <div className="grid flex-1 gap-1">
                                        <Label htmlFor="assessment-search">
                                            Cari siswa atau tempat
                                        </Label>
                                        <div className="relative">
                                            <Search
                                                className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
                                                aria-hidden
                                            />
                                            <Input
                                                id="assessment-search"
                                                value={search}
                                                onChange={(event) =>
                                                    setSearch(
                                                        event.target.value,
                                                    )
                                                }
                                                placeholder="Nama siswa, NIS, atau tempat magang"
                                                className="pl-9"
                                            />
                                        </div>
                                    </div>
                                    <div
                                        className={`grid gap-2.5 ${filterGridClass}`}
                                    >
                                        <div className="grid gap-1.5">
                                            <Label htmlFor="assessment-status">
                                                Status penilaian
                                            </Label>
                                            <Select
                                                value={
                                                    filters.assessment_status ||
                                                    'all'
                                                }
                                                onValueChange={(value) =>
                                                    visit({
                                                        assessment_status:
                                                            value === 'all'
                                                                ? undefined
                                                                : value,
                                                    })
                                                }
                                            >
                                                <SelectTrigger
                                                    id="assessment-status"
                                                    className="w-full"
                                                >
                                                    <SelectValue placeholder="Semua status" />
                                                </SelectTrigger>
                                                <SelectContent>
                                                    <SelectItem value="all">
                                                        Semua status penilaian
                                                    </SelectItem>
                                                    <SelectItem value="belum">
                                                        Belum ada final
                                                    </SelectItem>
                                                    <SelectItem value="sebagian">
                                                        Sebagian final
                                                    </SelectItem>
                                                    <SelectItem value="lengkap">
                                                        Kedua komponen final
                                                    </SelectItem>
                                                </SelectContent>
                                            </Select>
                                        </div>
                                        <div className="grid gap-1.5">
                                            <Label htmlFor="placement-status">
                                                Status penempatan
                                            </Label>
                                            <Select
                                                value={
                                                    filters.placement_status ||
                                                    'all'
                                                }
                                                onValueChange={(value) =>
                                                    visit({
                                                        placement_status:
                                                            value === 'all'
                                                                ? undefined
                                                                : value,
                                                    })
                                                }
                                            >
                                                <SelectTrigger
                                                    id="placement-status"
                                                    className="w-full"
                                                >
                                                    <SelectValue placeholder="Semua status" />
                                                </SelectTrigger>
                                                <SelectContent>
                                                    <SelectItem value="all">
                                                        Semua status penempatan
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
                                        {showTeacherFilter && (
                                            <div className="grid gap-1.5">
                                                <Label htmlFor="teacher-filter">
                                                    Guru pembimbing
                                                </Label>
                                                <Select
                                                    value={
                                                        filters.teacher_id
                                                            ? String(
                                                                  filters.teacher_id,
                                                              )
                                                            : 'all'
                                                    }
                                                    onValueChange={(value) =>
                                                        visit({
                                                            teacher_id:
                                                                value === 'all'
                                                                    ? undefined
                                                                    : value,
                                                        })
                                                    }
                                                >
                                                    <SelectTrigger
                                                        id="teacher-filter"
                                                        className="w-full"
                                                    >
                                                        <SelectValue placeholder="Semua guru" />
                                                    </SelectTrigger>
                                                    <SelectContent>
                                                        <SelectItem value="all">
                                                            Semua guru
                                                            pembimbing
                                                        </SelectItem>
                                                        {filterOptions.teachers.map(
                                                            (teacher) => (
                                                                <SelectItem
                                                                    key={
                                                                        teacher.id
                                                                    }
                                                                    value={String(
                                                                        teacher.id,
                                                                    )}
                                                                >
                                                                    {
                                                                        teacher.name
                                                                    }
                                                                </SelectItem>
                                                            ),
                                                        )}
                                                    </SelectContent>
                                                </Select>
                                            </div>
                                        )}
                                        {showSupervisorFilter && (
                                            <div className="grid gap-1.5">
                                                <Label htmlFor="supervisor-filter">
                                                    Pembimbing lapangan
                                                </Label>
                                                <Select
                                                    value={
                                                        filters.supervisor_id
                                                            ? String(
                                                                  filters.supervisor_id,
                                                              )
                                                            : 'all'
                                                    }
                                                    onValueChange={(value) =>
                                                        visit({
                                                            supervisor_id:
                                                                value === 'all'
                                                                    ? undefined
                                                                    : value,
                                                        })
                                                    }
                                                >
                                                    <SelectTrigger
                                                        id="supervisor-filter"
                                                        className="w-full"
                                                    >
                                                        <SelectValue placeholder="Semua pembimbing" />
                                                    </SelectTrigger>
                                                    <SelectContent>
                                                        <SelectItem value="all">
                                                            Semua pembimbing
                                                            lapangan
                                                        </SelectItem>
                                                        {filterOptions.supervisors.map(
                                                            (supervisor) => (
                                                                <SelectItem
                                                                    key={
                                                                        supervisor.id
                                                                    }
                                                                    value={String(
                                                                        supervisor.id,
                                                                    )}
                                                                >
                                                                    {
                                                                        supervisor.name
                                                                    }
                                                                </SelectItem>
                                                            ),
                                                        )}
                                                    </SelectContent>
                                                </Select>
                                            </div>
                                        )}
                                    </div>
                                </div>
                            </CollapsibleContent>
                        </Collapsible>
                    </CardContent>
                </Card>
                {filteredRows.length === 0 ? (
                    <Empty className="rounded-xl border border-border bg-card">
                        <EmptyHeader>
                            <EmptyMedia variant="icon">
                                <ClipboardCheck className="size-8" />
                            </EmptyMedia>
                            <EmptyTitle>
                                {hasFilters
                                    ? 'Tidak ditemukan untuk filter ini'
                                    : 'Belum ada penempatan yang dapat dinilai'}
                            </EmptyTitle>
                            <EmptyDescription>
                                {hasFilters
                                    ? 'Coba longgarkan pencarian atau bersihkan filter untuk melihat penempatan lain.'
                                    : 'Penilaian tersedia untuk penempatan aktif atau selesai.'}
                            </EmptyDescription>
                        </EmptyHeader>
                        {hasFilters && (
                            <EmptyContent>
                                <Button
                                    type="button"
                                    variant="outline"
                                    onClick={clearFilters}
                                >
                                    Bersihkan filter
                                </Button>
                            </EmptyContent>
                        )}
                    </Empty>
                ) : isCompact ? (
                    <div
                        key={renderCurrentPage}
                        className={`grid gap-3 [--tw-ease:cubic-bezier(0.16,1,0.3,1)] [overflow-anchor:none] motion-reduce:animate-none md:grid-cols-2 ${pageAnimClass}`}
                    >
                        {visibleRows.map((row) => {
                            return (
                                <Card
                                    key={row.placement_id}
                                    className="gap-0 rounded-xl border border-border/60 bg-card py-0 shadow-none"
                                >
                                    <CardContent className="p-4">
                                        <div className="grid gap-3">
                                            <div className="flex items-start justify-between gap-2">
                                                <div className="min-w-0">
                                                    <StudentIdentity
                                                        student={row.student}
                                                    />
                                                    <p className="mt-1 text-[11px] leading-snug break-words text-muted-foreground">
                                                        <span className="font-medium text-foreground">
                                                            {row.place}
                                                        </span>
                                                        {row.academic_year
                                                            ? ` · Periode ${row.academic_year}`
                                                            : ''}
                                                    </p>
                                                </div>
                                                <div className="shrink-0">
                                                    <StatusBadge
                                                        status={
                                                            row.status ===
                                                            'selesai'
                                                                ? 'active'
                                                                : 'warning'
                                                        }
                                                        label={
                                                            row.status ===
                                                            'selesai'
                                                                ? 'Selesai'
                                                                : 'Aktif'
                                                        }
                                                        showDot={false}
                                                    />
                                                </div>
                                            </div>
                                            <div className="grid grid-cols-2 gap-2">
                                                {orderedKeys.map((key) => (
                                                    <div
                                                        key={key}
                                                        className="min-w-0 rounded-lg bg-muted/30 p-2.5"
                                                    >
                                                        {componentCell(
                                                            row,
                                                            key,
                                                        )}
                                                    </div>
                                                ))}
                                            </div>
                                            <div className="flex items-end justify-between gap-3 border-t border-border/50 pt-2.5">
                                                <div className="grid min-w-0 flex-1 gap-1">
                                                    <Progress
                                                        value={
                                                            row.progress.percent
                                                        }
                                                        aria-label={
                                                            row.progress.label
                                                        }
                                                        className="h-1"
                                                    />
                                                    <span className="text-[11px] leading-snug text-muted-foreground">
                                                        {row.progress.label}
                                                    </span>
                                                </div>
                                                <div className="shrink-0 text-right">
                                                    {finalCell(row)}
                                                </div>
                                            </div>
                                            {openButton(row)}
                                        </div>
                                    </CardContent>
                                </Card>
                            );
                        })}
                    </div>
                ) : (
                    <Card
                        key={renderCurrentPage}
                        className={`gap-0 overflow-hidden rounded-xl border border-border/60 bg-card py-0 shadow-none [--tw-ease:cubic-bezier(0.16,1,0.3,1)] [overflow-anchor:none] motion-reduce:animate-none ${pageAnimClass}`}
                    >
                        <Table>
                            <TableHeader>
                                <TableRow className="border-b border-border/50 bg-muted/30 hover:bg-muted/30">
                                    <TableHead className="h-9 pl-4 text-[11px] font-semibold">
                                        Siswa
                                    </TableHead>
                                    <TableHead className="h-9 text-[11px] font-semibold">
                                        Tempat PKL
                                    </TableHead>
                                    <TableHead className="h-9 text-[11px] font-semibold">
                                        Lapangan
                                    </TableHead>
                                    <TableHead className="h-9 text-[11px] font-semibold">
                                        Sekolah
                                    </TableHead>
                                    <TableHead className="h-9 text-[11px] font-semibold">
                                        Nilai akhir
                                    </TableHead>
                                    <TableHead className="h-9 pr-4 text-right">
                                        <span className="sr-only">Aksi</span>
                                    </TableHead>
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {visibleRows.map((row) => {
                                    return (
                                        <TableRow
                                            key={row.placement_id}
                                            className="border-b border-border/50 transition-colors hover:bg-muted/30"
                                        >
                                            <TableCell className="py-3 pl-4 align-top">
                                                <StudentIdentity
                                                    student={row.student}
                                                />
                                            </TableCell>
                                            <TableCell className="py-3 align-top whitespace-normal">
                                                <div className="grid justify-items-start gap-1">
                                                    <p className="text-sm leading-snug font-medium text-foreground">
                                                        {row.place}
                                                    </p>
                                                    <p className="text-[11px] text-muted-foreground tabular-nums">
                                                        Periode{' '}
                                                        {row.academic_year ??
                                                            '-'}
                                                    </p>
                                                    <StatusBadge
                                                        status={
                                                            row.status ===
                                                            'selesai'
                                                                ? 'active'
                                                                : 'warning'
                                                        }
                                                        label={
                                                            row.status ===
                                                            'selesai'
                                                                ? 'Selesai'
                                                                : 'Aktif'
                                                        }
                                                        showDot={false}
                                                        className="px-2 py-0 text-[11px]"
                                                    />
                                                </div>
                                            </TableCell>
                                            <TableCell className="py-3 align-top">
                                                {componentCell(row, 'lapangan')}
                                            </TableCell>
                                            <TableCell className="py-3 align-top">
                                                {componentCell(row, 'sekolah')}
                                            </TableCell>
                                            <TableCell className="py-3 align-top">
                                                {finalCell(row)}
                                                <Progress
                                                    value={row.progress.percent}
                                                    aria-label={
                                                        row.progress.label
                                                    }
                                                    className="mt-2 h-1 w-24"
                                                />
                                            </TableCell>
                                            <TableCell className="py-3 pr-4 text-right align-top">
                                                {openButton(row)}
                                            </TableCell>
                                        </TableRow>
                                    );
                                })}
                            </TableBody>
                        </Table>
                    </Card>
                )}
                {lastPage > 1 && (
                    <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-xs text-muted-foreground tabular-nums">
                            {filteredRows.length} penempatan
                            <span className="sr-only" aria-live="polite">
                                , halaman {currentPage} dari {lastPage}
                            </span>
                        </span>
                        <Pagination
                            aria-label="Navigasi halaman penilaian"
                            className="mx-0 w-auto justify-end max-sm:w-full max-sm:justify-center"
                        >
                            <PaginationContent className="flex-wrap">
                                <PaginationItem>
                                    <PaginationLink
                                        href="#"
                                        aria-label="Halaman sebelumnya"
                                        aria-disabled={currentPage <= 1}
                                        className={
                                            currentPage <= 1
                                                ? 'pointer-events-none size-8 opacity-50'
                                                : 'size-8'
                                        }
                                        onClick={(event) => {
                                            event.preventDefault();
                                            goToPage(currentPage - 1);
                                        }}
                                    >
                                        <NavArrowLeft aria-hidden="true" />
                                    </PaginationLink>
                                </PaginationItem>
                                {paginationItems.map((item, i) =>
                                    item === null ? (
                                        <PaginationItem key={`ellipsis-${i}`}>
                                            <PaginationEllipsis />
                                        </PaginationItem>
                                    ) : (
                                        <PaginationItem key={item}>
                                            <PaginationLink
                                                href="#"
                                                isActive={item === currentPage}
                                                aria-label={`Halaman ${item}`}
                                                className="size-8 tabular-nums"
                                                onClick={(event) => {
                                                    event.preventDefault();
                                                    goToPage(item);
                                                }}
                                            >
                                                {item}
                                            </PaginationLink>
                                        </PaginationItem>
                                    ),
                                )}
                                <PaginationItem>
                                    <PaginationLink
                                        href="#"
                                        aria-label="Halaman berikutnya"
                                        aria-disabled={currentPage >= lastPage}
                                        className={
                                            currentPage >= lastPage
                                                ? 'pointer-events-none size-8 opacity-50'
                                                : 'size-8'
                                        }
                                        onClick={(event) => {
                                            event.preventDefault();
                                            goToPage(currentPage + 1);
                                        }}
                                    >
                                        <NavArrowRight aria-hidden="true" />
                                    </PaginationLink>
                                </PaginationItem>
                            </PaginationContent>
                        </Pagination>
                    </div>
                )}
                <Dialog
                    open={expandedRow !== null}
                    onOpenChange={(open) => {
                        if (!open) closeRow();
                    }}
                >
                    <DialogContent className="flex max-h-[90dvh] w-[calc(100%-2rem)] flex-col gap-0 overflow-hidden p-0 sm:max-w-4xl">
                        {expandedRow && (
                            <>
                                <DialogHeader className="shrink-0 gap-2 border-b border-border/60 px-4 py-3.5 pr-11 sm:px-5">
                                    <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2.5">
                                        <div className="flex min-w-0 items-start gap-3">
                                            <UserAvatar
                                                photoOnly
                                                user={{
                                                    name: expandedRow.student
                                                        .name,
                                                    avatar: expandedRow.student
                                                        .avatar,
                                                }}
                                                className="size-10 shrink-0"
                                            />
                                            <div className="grid min-w-0 gap-1">
                                                <div className="flex flex-wrap items-center gap-1.5">
                                                    <DialogTitle className="text-base leading-snug font-semibold sm:text-lg">
                                                        Penilaian{' '}
                                                        {
                                                            expandedRow.student
                                                                .name
                                                        }
                                                    </DialogTitle>
                                                    <StatusBadge
                                                        status={
                                                            expandedRow.status ===
                                                            'selesai'
                                                                ? 'active'
                                                                : 'warning'
                                                        }
                                                        label={
                                                            expandedRow.status ===
                                                            'selesai'
                                                                ? 'Selesai'
                                                                : 'Aktif'
                                                        }
                                                        showDot={false}
                                                        className="px-2 py-0 text-[11px]"
                                                    />
                                                </div>
                                                <DialogDescription asChild>
                                                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-muted-foreground">
                                                        <span>
                                                            {
                                                                expandedRow
                                                                    .student
                                                                    .classroom
                                                            }
                                                        </span>
                                                        <span aria-hidden="true">
                                                            ·
                                                        </span>
                                                        <span>
                                                            {
                                                                expandedRow
                                                                    .student
                                                                    .major
                                                            }
                                                        </span>
                                                        {expandedRow.student
                                                            .nis && (
                                                            <>
                                                                <span aria-hidden="true">
                                                                    ·
                                                                </span>
                                                                <span className="tabular-nums">
                                                                    NIS{' '}
                                                                    {
                                                                        expandedRow
                                                                            .student
                                                                            .nis
                                                                    }
                                                                </span>
                                                            </>
                                                        )}
                                                    </div>
                                                </DialogDescription>
                                            </div>
                                        </div>
                                        <div className="grid min-w-0 gap-1.5 sm:justify-items-end">
                                            <span className="text-[11px] font-medium text-muted-foreground">
                                                {expandedRow.progress.label}
                                            </span>
                                            <div className="flex items-center gap-2">
                                                <Progress
                                                    value={
                                                        expandedRow.progress
                                                            .percent
                                                    }
                                                    aria-label={
                                                        expandedRow.progress
                                                            .label
                                                    }
                                                    className="h-1 w-24 shrink-0"
                                                />
                                                <span className="text-[11px] font-medium text-foreground tabular-nums">
                                                    {
                                                        expandedRow.progress
                                                            .percent
                                                    }
                                                    %
                                                </span>
                                            </div>
                                        </div>
                                    </div>
                                </DialogHeader>
                                <div className="min-h-0 flex-1 overflow-y-auto px-4 py-4 sm:px-5">
                                    <Panel row={expandedRow} {...panelProps} />
                                </div>
                            </>
                        )}
                    </DialogContent>
                </Dialog>
                <AlertDialog
                    open={pendingExpand !== undefined}
                    onOpenChange={(open) => {
                        if (!open) setPendingExpand(undefined);
                    }}
                >
                    <AlertDialogContent>
                        <AlertDialogHeader>
                            <AlertDialogTitle>
                                Buang perubahan yang belum disimpan?
                            </AlertDialogTitle>
                            <AlertDialogDescription>
                                Form yang sedang Anda isi memiliki perubahan
                                yang belum disimpan. Menutup panel penilaian
                                akan menghilangkan perubahan tersebut.
                            </AlertDialogDescription>
                        </AlertDialogHeader>
                        <AlertDialogFooter>
                            <AlertDialogCancel type="button">
                                Tetap di sini
                            </AlertDialogCancel>
                            <Button
                                type="button"
                                variant="destructive"
                                onClick={confirmDiscard}
                            >
                                Buang perubahan
                            </Button>
                        </AlertDialogFooter>
                    </AlertDialogContent>
                </AlertDialog>
            </div>
        </>
    );
}
function Panel({
    row,
    primary,
    orderedKeys,
    canManage,
    onDirtyChange,
}: {
    row: Row;
    primary: ComponentKey | null;
    orderedKeys: ComponentKey[];
    canManage: boolean;
    onDirtyChange: (key: string, dirty: boolean) => void;
}) {
    return (
        <div className="grid gap-3">
            <div className="grid gap-2.5 rounded-lg bg-muted/30 px-3.5 py-3 sm:grid-cols-[1.3fr_1fr_1fr]">
                <div className="grid gap-0.5">
                    <span className="text-[10px] font-semibold tracking-wider text-muted-foreground uppercase">
                        Tempat PKL
                    </span>
                    <span className="text-[13px] leading-snug font-semibold text-foreground">
                        {row.place}
                    </span>
                    <span className="text-[11px] text-muted-foreground tabular-nums">
                        Periode {row.academic_year ?? '-'}
                    </span>
                </div>
                <div className="grid gap-0.5">
                    <span className="text-[10px] font-semibold tracking-wider text-muted-foreground uppercase">
                        Guru pembimbing
                    </span>
                    <span className="text-[13px] leading-snug text-foreground">
                        {row.teacher_name ?? '-'}
                    </span>
                </div>
                <div className="grid gap-0.5">
                    <span className="text-[10px] font-semibold tracking-wider text-muted-foreground uppercase">
                        Pembimbing lapangan
                    </span>
                    <span className="text-[13px] leading-snug text-foreground">
                        {row.supervisor_name ?? '-'}
                    </span>
                </div>
            </div>
            <AssessmentGrid
                key={row.placement_id}
                row={row}
                primary={primary}
                orderedKeys={orderedKeys}
                onDirtyChange={onDirtyChange}
            />
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-primary/5 px-3.5 py-2.5">
                <div className="grid min-w-0 gap-0.5">
                    <span className="text-xs font-semibold text-foreground">
                        Nilai akhir
                    </span>
                    <span className="text-[11px] text-muted-foreground">
                        {row.final
                            ? `Gabungan ${row.components.lapangan.weight}% lapangan dan ${row.components.sekolah.weight}% sekolah`
                            : 'Menunggu kedua komponen final'}
                    </span>
                </div>
                {row.final ? (
                    <span className="flex items-baseline gap-2 tabular-nums">
                        <span className="text-xl leading-none font-semibold tracking-tight text-foreground">
                            {row.final.display}
                        </span>
                        <span className="text-[11px] text-muted-foreground">
                            mentah {row.final.raw}
                        </span>
                    </span>
                ) : (
                    <span className="inline-flex items-center rounded-full bg-background/80 px-2 py-0.5 text-[11px] font-medium text-muted-foreground tabular-nums">
                        {row.progress.final_count}/2 final
                    </span>
                )}
            </div>
            {canManage && (
                <WeightsForm row={row} onDirtyChange={onDirtyChange} />
            )}
            {row.audits_total > 0 && (
                <AuditHistory
                    placementId={row.placement_id}
                    initial={row.audits}
                    total={row.audits_total}
                />
            )}
        </div>
    );
}
function AuditHistory({
    placementId,
    initial,
    total,
}: {
    placementId: number;
    initial: Audit[];
    total: number;
}) {
    const [open, setOpen] = useState(false);
    const [audits, setAudits] = useState<Audit[]>(initial);
    const [page, setPage] = useState(1);
    const [loading, setLoading] = useState(false);
    const loadMore = async () => {
        const next = page + 1;
        setLoading(true);
        try {
            const response = await fetch(
                `/placements/${placementId}/assessment-audits?page=${next}`,
                {
                    headers: { Accept: 'application/json' },
                },
            );
            if (!response.ok) {
                return;
            }
            const payload = await response.json();
            const seen = new Set(audits.map((audit) => audit.key));
            setAudits([
                ...audits,
                ...payload.data.filter((audit: Audit) => !seen.has(audit.key)),
            ]);
            setPage(next);
        } finally {
            setLoading(false);
        }
    };
    return (
        <Collapsible open={open} onOpenChange={setOpen} className="rounded-lg">
            <CollapsibleTrigger asChild>
                <button
                    type="button"
                    className="flex w-full cursor-pointer items-center gap-2 rounded-lg py-1.5 text-left text-xs font-medium text-muted-foreground hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                >
                    <span>
                        Riwayat penilaian ({audits.length}
                        {total > audits.length ? ` dari ${total}` : ''})
                    </span>
                    <NavArrowDown
                        aria-hidden
                        className={cn(
                            'ml-auto size-3.5 transition-transform motion-reduce:transition-none',
                            open && 'rotate-180',
                        )}
                    />
                </button>
            </CollapsibleTrigger>
            <CollapsibleContent className="overflow-hidden data-[state=closed]:animate-collapsible-up data-[state=open]:animate-collapsible-down motion-reduce:animate-none">
                <div className="pt-1">
                    <ul className="divide-y divide-border/50">
                        {audits.map((audit) => (
                            <li
                                key={audit.key}
                                className="grid gap-1 py-2.5 text-xs first:pt-1.5 last:pb-0"
                            >
                                <div className="flex flex-wrap items-start justify-between gap-x-3 gap-y-0.5">
                                    <div className="min-w-0">
                                        <span className="font-medium text-foreground">
                                            {auditLabel(audit.action)}
                                        </span>
                                        <span className="text-muted-foreground">
                                            {' '}
                                            · {audit.user ?? 'Sistem'}
                                        </span>
                                    </div>
                                    <div className="grid justify-items-end gap-0.5 text-right">
                                        <span className="font-medium text-foreground tabular-nums">
                                            {audit.action === 'corrected' &&
                                            audit.old_score !== null
                                                ? `${audit.old_score} → ${audit.new_score ?? '-'}`
                                                : (audit.new_score ?? '-')}
                                        </span>
                                        <span className="text-[11px] text-muted-foreground tabular-nums">
                                            {audit.created_at ?? '-'}
                                        </span>
                                    </div>
                                </div>
                                {audit.note && (
                                    <p className="text-[11px] leading-relaxed text-muted-foreground">
                                        {audit.action === 'corrected'
                                            ? 'Alasan'
                                            : 'Catatan'}
                                        : {audit.note}
                                    </p>
                                )}
                            </li>
                        ))}
                    </ul>
                    {audits.length < total && (
                        <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            className="mt-2.5 h-7 text-xs"
                            disabled={loading}
                            onClick={loadMore}
                        >
                            {loading ? 'Memuat...' : 'Muat riwayat lebih lama'}
                        </Button>
                    )}
                </div>
            </CollapsibleContent>
        </Collapsible>
    );
}
function useComponentForm({
    placementId,
    component,
    data,
    onDirtyChange,
}: {
    placementId: number;
    component: ComponentKey;
    data: AssessmentComponent;
    onDirtyChange?: (key: string, dirty: boolean) => void;
}) {
    const form = useForm({
        aspects: {
            kedisiplinan: data.aspects?.kedisiplinan ?? '',
            keterampilan: data.aspects?.keterampilan ?? '',
            tanggung_jawab: data.aspects?.tanggung_jawab ?? '',
            sikap: data.aspects?.sikap ?? '',
        },
        note: data.note ?? '',
    });
    const correctionForm = useForm({ score: data.score ?? '', reason: '' });
    const [confirmOpen, setConfirmOpen] = useState(false);
    const [correctOpen, setCorrectOpen] = useState(false);
    const dirtyCallback = useRef(onDirtyChange);
    dirtyCallback.current = onDirtyChange;
    const isDirty = form.isDirty;
    useEffect(() => {
        dirtyCallback.current?.(`${placementId}-${component}`, isDirty);
    }, [isDirty, placementId, component]);
    const aspectIsValid = (value: string): boolean => {
        const raw = String(value).trim();
        const parsed = Number(raw);
        return (
            raw !== '' &&
            Number.isFinite(parsed) &&
            parsed >= 0 &&
            parsed <= 100 &&
            (raw.split('.')[1]?.length ?? 0) <= 2
        );
    };
    const allAspectsValid = RUBRIC.every((aspect) =>
        aspectIsValid(form.data.aspects[aspect.key]),
    );
    const computedScore = allAspectsValid
        ? RUBRIC.reduce(
              (sum, aspect) =>
                  sum +
                  (Number(form.data.aspects[aspect.key]) * aspect.weight) / 100,
              0,
          )
        : null;
    const save = (status: 'draft' | 'final') => {
        form.transform((values) => ({
            score: computedScore !== null ? computedScore.toFixed(2) : '',
            status,
            expected_score: data.score,
            aspects: values.aspects,
            note: values.note.trim() === '' ? null : values.note,
        }));
        form.patch(`/placements/${placementId}/assessments/${component}`, {
            preserveScroll: true,
        });
    };
    const submitDraft = (event: FormEvent) => {
        event.preventDefault();
        save('draft');
    };
    const scoreIsValid = computedScore !== null;
    const formattedScore = new Intl.NumberFormat('id-ID', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
    }).format(computedScore ?? 0);
    const formattedCurrentScore = new Intl.NumberFormat('id-ID', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
    }).format(Number(data.score ?? 0));
    const openFinalizeConfirm = () => {
        if (!scoreIsValid) {
            save('final');
            return;
        }
        setConfirmOpen(true);
    };
    const confirmFinalize = () => {
        setConfirmOpen(false);
        save('final');
    };
    const submitCorrection = (event: FormEvent) => {
        event.preventDefault();
        correctionForm.transform((values) => ({
            ...values,
            expected_score: data.score,
        }));
        correctionForm.patch(
            `/placements/${placementId}/assessments/${component}/correct`,
            {
                preserveScroll: true,
                onSuccess: () => setCorrectOpen(false),
            },
        );
    };
    return {
        form,
        correctionForm,
        formId: `assessment-${placementId}-${component}`,
        confirmOpen,
        setConfirmOpen,
        correctOpen,
        setCorrectOpen,
        computedScore,
        formattedScore,
        formattedCurrentScore,
        submitDraft,
        openFinalizeConfirm,
        confirmFinalize,
        submitCorrection,
    };
}
type ComponentController = ReturnType<typeof useComponentForm>;
function AssessmentGrid({
    row,
    primary,
    orderedKeys,
    onDirtyChange,
}: {
    row: Row;
    primary: ComponentKey | null;
    orderedKeys: ComponentKey[];
    onDirtyChange: (key: string, dirty: boolean) => void;
}) {
    const lapangan = useComponentForm({
        placementId: row.placement_id,
        component: 'lapangan',
        data: row.components.lapangan,
        onDirtyChange,
    });
    const sekolah = useComponentForm({
        placementId: row.placement_id,
        component: 'sekolah',
        data: row.components.sekolah,
        onDirtyChange,
    });
    const controllers: Record<ComponentKey, ComponentController> = {
        lapangan,
        sekolah,
    };
    const cell = 'border-t border-l border-border/50 p-2.5 sm:p-3';
    const labelCell =
        'border-t border-border/50 p-2.5 text-[11px] leading-snug font-medium text-muted-foreground max-sm:col-span-2 sm:p-3 sm:text-xs';
    return (
        <div className="overflow-hidden rounded-xl border border-border/60 bg-background">
            <div className="grid grid-cols-[minmax(0,4.75rem)_minmax(0,1fr)_minmax(0,1fr)] max-sm:grid-cols-2 sm:grid-cols-[minmax(0,8.5rem)_minmax(0,1fr)_minmax(0,1fr)]">
                <div className="bg-muted/30 p-2.5 text-[11px] font-semibold text-muted-foreground max-sm:col-span-2 sm:p-3">
                    Aspek
                </div>
                {orderedKeys.map((key, index) => {
                    const data = row.components[key];
                    const isPrimary = primary === key;
                    return (
                        <div
                            key={key}
                            className={cn(
                                'grid content-start gap-1 border-l border-border/50 bg-muted/30 p-2.5 sm:p-3',
                                index === 0 && 'max-sm:border-l-0',
                                isPrimary &&
                                    data.can_edit &&
                                    'bg-primary/[0.04]',
                            )}
                        >
                            <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
                                <p className="flex flex-wrap items-center gap-1.5 text-xs leading-snug font-semibold text-foreground sm:text-sm">
                                    {data.name}
                                    {isPrimary && data.can_edit && (
                                        <span className="rounded-full bg-primary/10 px-1.5 py-px text-[10px] font-medium text-primary">
                                            Tugas Anda
                                        </span>
                                    )}
                                </p>
                                <StatusBadge
                                    status={
                                        data.status === 'final'
                                            ? 'active'
                                            : 'warning'
                                    }
                                    label={
                                        data.status === 'final'
                                            ? 'Final'
                                            : 'Draft'
                                    }
                                    showDot={false}
                                    className="px-2 py-0 text-[11px]"
                                />
                            </div>
                            <p className="text-[11px] leading-snug text-muted-foreground sm:text-xs">
                                {componentLabel[key]} ·{' '}
                                {data.evaluator ?? 'Belum ada penilai'}
                            </p>
                            <p className="text-[10px] font-medium tracking-wide text-muted-foreground uppercase">
                                Bobot {data.weight}%
                            </p>
                        </div>
                    );
                })}
                {RUBRIC.map((aspect) => (
                    <Fragment key={aspect.key}>
                        <div className={labelCell}>
                            <span className="block text-foreground">
                                {aspect.label}
                            </span>
                            <span>{aspect.weight}%</span>
                        </div>
                        {orderedKeys.map((key, index) => {
                            const data = row.components[key];
                            const controller = controllers[key];
                            return (
                                <div
                                    key={key}
                                    className={cn(
                                        cell,
                                        index === 0 && 'max-sm:border-l-0',
                                    )}
                                >
                                    {data.status === 'final' ? (
                                        <div className="flex h-9 items-center rounded-md bg-muted/50 px-3 text-sm font-medium tabular-nums">
                                            {data.aspects?.[aspect.key] ?? '-'}
                                        </div>
                                    ) : data.can_edit ? (
                                        <div className="grid gap-1">
                                            <Input
                                                aria-label={`${aspect.label} ${data.name}`}
                                                form={controller.formId}
                                                type="number"
                                                min={0}
                                                max={100}
                                                step="0.01"
                                                inputMode="decimal"
                                                className="h-9 tabular-nums"
                                                value={
                                                    controller.form.data
                                                        .aspects[aspect.key]
                                                }
                                                onChange={(event) =>
                                                    controller.form.setData(
                                                        'aspects',
                                                        {
                                                            ...controller.form
                                                                .data.aspects,
                                                            [aspect.key]:
                                                                event.target
                                                                    .value,
                                                        },
                                                    )
                                                }
                                            />
                                            <InputError
                                                message={
                                                    (
                                                        controller.form
                                                            .errors as Record<
                                                            string,
                                                            string
                                                        >
                                                    )[`aspects.${aspect.key}`]
                                                }
                                            />
                                        </div>
                                    ) : (
                                        <div className="flex h-9 items-center rounded-md bg-muted/50 px-3 text-sm text-muted-foreground">
                                            -
                                        </div>
                                    )}
                                </div>
                            );
                        })}
                    </Fragment>
                ))}
                <div className={labelCell}>Nilai komponen (otomatis)</div>
                {orderedKeys.map((key, index) => {
                    const data = row.components[key];
                    const controller = controllers[key];
                    return (
                        <div
                            key={key}
                            className={cn(
                                cell,
                                'flex items-center justify-between gap-2 bg-muted/30',
                                index === 0 && 'max-sm:border-l-0',
                            )}
                        >
                            <span className="text-[11px] text-muted-foreground sm:text-xs">
                                Bobot {data.weight}%
                            </span>
                            <span className="text-sm font-semibold tabular-nums">
                                {data.status === 'final'
                                    ? formatScore(data.score)
                                    : data.can_edit
                                      ? controller.computedScore !== null
                                          ? controller.formattedScore
                                          : '-'
                                      : '-'}
                            </span>
                        </div>
                    );
                })}
                <div className={labelCell}>Catatan penilai</div>
                {orderedKeys.map((key, index) => {
                    const data = row.components[key];
                    const controller = controllers[key];
                    return (
                        <div
                            key={key}
                            className={cn(
                                cell,
                                index === 0 && 'max-sm:border-l-0',
                            )}
                        >
                            {data.status === 'final' ? (
                                data.note ? (
                                    <p className="text-xs text-muted-foreground">
                                        {data.note}
                                    </p>
                                ) : (
                                    <span className="text-xs text-muted-foreground">
                                        -
                                    </span>
                                )
                            ) : data.can_edit ? (
                                <div className="grid gap-1">
                                    <Textarea
                                        aria-label={`Catatan penilai ${data.name}`}
                                        form={controller.formId}
                                        maxLength={1000}
                                        rows={2}
                                        value={controller.form.data.note}
                                        onChange={(event) =>
                                            controller.form.setData(
                                                'note',
                                                event.target.value,
                                            )
                                        }
                                    />
                                    <InputError
                                        message={controller.form.errors.note}
                                    />
                                </div>
                            ) : (
                                <span className="text-xs text-muted-foreground">
                                    -
                                </span>
                            )}
                        </div>
                    );
                })}
                <div className="border-t border-border/50 p-2.5 max-sm:hidden sm:p-3" />
                {orderedKeys.map((key, index) => {
                    const data = row.components[key];
                    const controller = controllers[key];
                    return (
                        <div
                            key={key}
                            className={cn(
                                cell,
                                'grid content-start gap-2',
                                index === 0 && 'max-sm:border-l-0',
                            )}
                        >
                            {data.status === 'final' ? (
                                <>
                                    <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
                                        <Lock className="size-3.5 shrink-0" />
                                        <span>
                                            {formatScore(data.score)} final,
                                            tidak dapat diubah
                                        </span>
                                    </p>
                                    {data.can_correct && (
                                        <Button
                                            type="button"
                                            size="sm"
                                            variant="outline"
                                            onClick={() =>
                                                controller.setCorrectOpen(true)
                                            }
                                        >
                                            Koreksi nilai
                                        </Button>
                                    )}
                                </>
                            ) : data.can_edit ? (
                                <>
                                    <form
                                        id={controller.formId}
                                        onSubmit={controller.submitDraft}
                                    />
                                    <InputError
                                        message={
                                            (
                                                controller.form
                                                    .errors as Record<
                                                    string,
                                                    string
                                                >
                                            ).score
                                        }
                                    />
                                    <div className="flex gap-2 max-sm:flex-col">
                                        <Button
                                            type="submit"
                                            form={controller.formId}
                                            size="sm"
                                            variant="outline"
                                            className="h-8 flex-1 text-xs"
                                            disabled={
                                                controller.form.processing
                                            }
                                        >
                                            <FloppyDisk className="mr-1.5 size-3.5" />
                                            Draft
                                        </Button>
                                        <Button
                                            type="button"
                                            size="sm"
                                            className="h-8 flex-1 text-xs"
                                            disabled={
                                                controller.form.processing
                                            }
                                            onClick={
                                                controller.openFinalizeConfirm
                                            }
                                        >
                                            Finalkan
                                        </Button>
                                    </div>
                                </>
                            ) : (
                                <p className="text-xs text-muted-foreground">
                                    Menunggu penilaian{' '}
                                    {data.evaluator ?? 'penilai'}.
                                </p>
                            )}
                        </div>
                    );
                })}
            </div>
            {orderedKeys.map((key) => (
                <ComponentDialogs
                    key={key}
                    placementId={row.placement_id}
                    component={key}
                    studentName={row.student.name}
                    data={row.components[key]}
                    controller={controllers[key]}
                />
            ))}
        </div>
    );
}
function ComponentDialogs({
    placementId,
    component,
    studentName,
    data,
    controller,
}: {
    placementId: number;
    component: ComponentKey;
    studentName: string;
    data: AssessmentComponent;
    controller: ComponentController;
}) {
    const {
        form,
        correctionForm,
        confirmOpen,
        setConfirmOpen,
        correctOpen,
        setCorrectOpen,
        formattedScore,
        formattedCurrentScore,
        confirmFinalize,
        submitCorrection,
    } = controller;
    return (
        <>
            <AlertDialog open={confirmOpen} onOpenChange={setConfirmOpen}>
                <AlertDialogContent className="max-h-[85dvh] overflow-y-auto">
                    <AlertDialogHeader>
                        <AlertDialogTitle className="flex flex-wrap items-center gap-2">
                            Konfirmasi Finalisasi Nilai
                            <Badge variant="destructive">
                                Tidak dapat dibatalkan
                            </Badge>
                        </AlertDialogTitle>
                        <AlertDialogDescription>
                            Periksa kembali nilai yang akan dikunci sebelum
                            melanjutkan.
                        </AlertDialogDescription>
                    </AlertDialogHeader>
                    <dl className="grid gap-2 text-sm max-sm:break-words max-sm:[&>div]:grid max-sm:[&>div]:gap-0.5">
                        <div className="flex justify-between gap-4">
                            <dt className="text-muted-foreground">
                                Nama siswa
                            </dt>
                            <dd className="font-medium">{studentName}</dd>
                        </div>
                        <div className="flex justify-between gap-4">
                            <dt className="text-muted-foreground">Komponen</dt>
                            <dd className="font-medium">{data.name}</dd>
                        </div>
                        <div className="flex justify-between gap-4">
                            <dt className="text-muted-foreground">Bobot</dt>
                            <dd className="font-medium">{data.weight}%</dd>
                        </div>
                        <div className="flex justify-between gap-4">
                            <dt className="text-muted-foreground">Nilai</dt>
                            <dd className="font-semibold">{formattedScore}</dd>
                        </div>
                        {RUBRIC.map((aspect) => (
                            <div
                                key={aspect.key}
                                className="flex justify-between gap-4"
                            >
                                <dt className="text-muted-foreground">
                                    {aspect.label} ({aspect.weight}%)
                                </dt>
                                <dd className="font-medium">
                                    {String(
                                        form.data.aspects[aspect.key] || '-',
                                    )}
                                </dd>
                            </div>
                        ))}
                        {form.data.note.trim() !== '' && (
                            <div className="flex justify-between gap-4">
                                <dt className="text-muted-foreground">
                                    Catatan penilai
                                </dt>
                                <dd className="text-right font-medium">
                                    {form.data.note}
                                </dd>
                            </div>
                        )}
                    </dl>
                    <p className="rounded-md bg-destructive/10 p-3 text-sm font-medium text-destructive">
                        Nilai final tidak dapat diubah kembali, termasuk oleh
                        Admin melalui form penilaian biasa. Satu-satunya
                        pengecualian adalah koreksi resmi oleh Admin dengan
                        alasan wajib yang tercatat di riwayat.
                    </p>
                    <AlertDialogFooter>
                        <AlertDialogCancel type="button">
                            Batal
                        </AlertDialogCancel>
                        <HoldButton
                            variant="red"
                            holdingLabel="Tahan untuk finalkan..."
                            completeLabel="Difinalkan"
                            disabled={form.processing}
                            onHoldComplete={confirmFinalize}
                        >
                            Finalkan Nilai
                        </HoldButton>
                    </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>
            {data.can_correct && (
                <AlertDialog open={correctOpen} onOpenChange={setCorrectOpen}>
                    <AlertDialogContent className="max-h-[85dvh] overflow-y-auto">
                        <form
                            onSubmit={submitCorrection}
                            className="grid gap-4"
                        >
                            <AlertDialogHeader>
                                <AlertDialogTitle className="flex flex-wrap items-center gap-2">
                                    Koreksi Nilai Final
                                    <Badge variant="outline">
                                        Khusus Admin
                                    </Badge>
                                </AlertDialogTitle>
                                <AlertDialogDescription>
                                    Nilai tetap berstatus final. Riwayat
                                    finalisasi asli tidak dihapus; koreksi ini
                                    tercatat sebagai entri baru di riwayat
                                    penilaian.
                                </AlertDialogDescription>
                            </AlertDialogHeader>
                            <dl className="grid gap-2 text-sm max-sm:break-words max-sm:[&>div]:grid max-sm:[&>div]:gap-0.5">
                                <div className="flex justify-between gap-4">
                                    <dt className="text-muted-foreground">
                                        Nama siswa
                                    </dt>
                                    <dd className="font-medium">
                                        {studentName}
                                    </dd>
                                </div>
                                <div className="flex justify-between gap-4">
                                    <dt className="text-muted-foreground">
                                        Komponen
                                    </dt>
                                    <dd className="font-medium">{data.name}</dd>
                                </div>
                                <div className="flex justify-between gap-4">
                                    <dt className="text-muted-foreground">
                                        Bobot
                                    </dt>
                                    <dd className="font-medium">
                                        {data.weight}%
                                    </dd>
                                </div>
                                <div className="flex justify-between gap-4">
                                    <dt className="text-muted-foreground">
                                        Nilai sekarang
                                    </dt>
                                    <dd className="font-medium">
                                        {formattedCurrentScore}
                                    </dd>
                                </div>
                            </dl>
                            <p className="text-xs text-muted-foreground">
                                Koreksi mengubah nilai total komponen. Detail
                                aspek rubrik dan catatan penilai asli tetap
                                tersimpan apa adanya.
                            </p>
                            <div className="grid gap-2">
                                <Label
                                    htmlFor={`correct-score-${placementId}-${component}`}
                                >
                                    Nilai koreksi (0-100)
                                </Label>
                                <Input
                                    id={`correct-score-${placementId}-${component}`}
                                    type="number"
                                    min={0}
                                    max={100}
                                    step="0.01"
                                    inputMode="decimal"
                                    required
                                    value={correctionForm.data.score}
                                    onChange={(event) =>
                                        correctionForm.setData(
                                            'score',
                                            event.target.value,
                                        )
                                    }
                                />
                                <InputError
                                    message={correctionForm.errors.score}
                                />
                            </div>
                            <div className="grid gap-2">
                                <Label
                                    htmlFor={`correct-reason-${placementId}-${component}`}
                                >
                                    Alasan koreksi
                                </Label>
                                <Textarea
                                    id={`correct-reason-${placementId}-${component}`}
                                    required
                                    maxLength={500}
                                    placeholder="Contoh: salah input, seharusnya 80 bukan 8"
                                    value={correctionForm.data.reason}
                                    onChange={(event) =>
                                        correctionForm.setData(
                                            'reason',
                                            event.target.value,
                                        )
                                    }
                                />
                                <InputError
                                    message={correctionForm.errors.reason}
                                />
                            </div>
                            <p className="rounded-md bg-destructive/10 p-3 text-sm font-medium text-destructive">
                                Koreksi mengubah nilai akhir yang tampil di
                                dashboard, laporan, dan sertifikat. Alasan wajib
                                dan akan tampil di riwayat penilaian.
                            </p>
                            <AlertDialogFooter>
                                <AlertDialogCancel type="button">
                                    Batal
                                </AlertDialogCancel>
                                <Button
                                    type="submit"
                                    disabled={correctionForm.processing}
                                >
                                    Simpan Koreksi
                                </Button>
                            </AlertDialogFooter>
                        </form>
                    </AlertDialogContent>
                </AlertDialog>
            )}
        </>
    );
}
function WeightsForm({
    row,
    onDirtyChange,
}: {
    row: Row;
    onDirtyChange?: (key: string, dirty: boolean) => void;
}) {
    const form = useForm({
        lapangan: String(row.components.lapangan.weight),
        sekolah: String(row.components.sekolah.weight),
    });
    const dirtyCallback = useRef(onDirtyChange);
    dirtyCallback.current = onDirtyChange;
    const isDirty = form.isDirty;
    useEffect(() => {
        dirtyCallback.current?.(`${row.placement_id}-weights`, isDirty);
    }, [isDirty, row.placement_id]);
    const submit = (event: FormEvent) => {
        event.preventDefault();
        form.patch(`/placements/${row.placement_id}/assessment-weights`, {
            preserveScroll: true,
        });
    };
    const lapanganWeight = Number(form.data.lapangan) || 0;
    const sekolahWeight = Number(form.data.sekolah) || 0;
    const totalWeight = lapanganWeight + sekolahWeight;
    const hasBothScores =
        row.components.lapangan.score !== null &&
        row.components.sekolah.score !== null;
    const lapanganScore = hasBothScores
        ? Number(row.components.lapangan.score)
        : 80;
    const sekolahScore = hasBothScores
        ? Number(row.components.sekolah.score)
        : 90;
    const preview =
        (lapanganScore * lapanganWeight + sekolahScore * sekolahWeight) / 100;
    const formatNumber = new Intl.NumberFormat('id-ID', {
        maximumFractionDigits: 2,
    });
    return (
        <form
            onSubmit={submit}
            className="grid gap-3 rounded-lg bg-muted/30 px-3.5 py-3 sm:px-4"
        >
            <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs font-semibold tracking-wide text-foreground">
                    Bobot penilaian
                </p>
                <span
                    className={cn(
                        'inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-medium tabular-nums',
                        totalWeight === 100
                            ? 'bg-background/70 text-muted-foreground'
                            : 'bg-destructive/10 text-destructive',
                    )}
                >
                    Total {totalWeight}%
                </span>
            </div>
            <div className="grid gap-2.5 sm:grid-cols-[minmax(0,7.5rem)_minmax(0,7.5rem)_minmax(0,1fr)] sm:items-end">
                <div className="grid gap-1">
                    <Label
                        htmlFor={`weight-lapangan-${row.placement_id}`}
                        className="text-[11px] text-muted-foreground"
                    >
                        Lapangan (%)
                    </Label>
                    <Input
                        id={`weight-lapangan-${row.placement_id}`}
                        type="number"
                        min={0}
                        max={100}
                        className="h-9 bg-background tabular-nums"
                        value={form.data.lapangan}
                        onChange={(event) =>
                            form.setData('lapangan', event.target.value)
                        }
                    />
                </div>
                <div className="grid gap-1">
                    <Label
                        htmlFor={`weight-sekolah-${row.placement_id}`}
                        className="text-[11px] text-muted-foreground"
                    >
                        Sekolah (%)
                    </Label>
                    <Input
                        id={`weight-sekolah-${row.placement_id}`}
                        type="number"
                        min={0}
                        max={100}
                        className="h-9 bg-background tabular-nums"
                        value={form.data.sekolah}
                        onChange={(event) =>
                            form.setData('sekolah', event.target.value)
                        }
                    />
                </div>
                <Button
                    type="submit"
                    variant="outline"
                    size="sm"
                    className="h-9 sm:justify-self-end"
                    disabled={form.processing}
                >
                    Simpan bobot
                </Button>
            </div>
            <div className="border-t border-border/50 pt-3">
                {totalWeight === 100 ? (
                    <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="min-w-0">
                            <p className="text-[10px] font-semibold tracking-wider text-muted-foreground uppercase">
                                Simulasi nilai akhir
                            </p>
                            <p className="mt-0.5 text-[11px] text-muted-foreground">
                                {hasBothScores
                                    ? 'Dengan skor tersimpan siswa ini:'
                                    : 'Contoh skor Lapangan 80 dan Sekolah 90:'}
                            </p>
                            <p className="mt-1 text-[11px] text-muted-foreground tabular-nums">
                                {formatNumber.format(lapanganScore)} ×{' '}
                                {lapanganWeight}% +{' '}
                                {formatNumber.format(sekolahScore)} ×{' '}
                                {sekolahWeight}% =
                            </p>
                        </div>
                        <span className="rounded-md bg-primary/10 px-2.5 py-1 text-lg leading-none font-semibold text-primary tabular-nums">
                            {formatNumber.format(preview)}
                        </span>
                    </div>
                ) : (
                    <p className="text-xs font-medium text-destructive">
                        Total bobot saat ini {totalWeight}% — harus 100% untuk
                        disimpan.
                    </p>
                )}
            </div>
            <InputError message={form.errors.lapangan ?? form.errors.sekolah} />
        </form>
    );
}
