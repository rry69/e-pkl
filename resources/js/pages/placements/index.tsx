import { FormEvent, useId, useMemo, useState } from 'react';
import { Head, router, useForm } from '@inertiajs/react';
import {
    AlertCircle,
    Check,
    CheckCircle2,
    ChevronDown,
    ChevronLeft,
    ChevronRight,
    ClipboardList,
    Eye,
    Filter,
    Loader2,
    Pencil,
    Plus,
    RotateCcw,
    Search,
    Target,
    X,
} from 'lucide-react';
import { StatusBadge } from '@/components/kokonutui/status-badge';
import { UserAvatar } from '@/components/user-avatar';
import { MaskReveal } from '@/components/animata/text/mask-reveal';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import {
    Collapsible,
    CollapsibleContent,
    CollapsibleTrigger,
} from '@/components/ui/collapsible';
import {
    Empty,
    EmptyContent,
    EmptyDescription,
    EmptyHeader,
    EmptyMedia,
    EmptyTitle,
} from '@/components/ui/empty';
import {
    Pagination,
    PaginationContent,
    PaginationEllipsis,
    PaginationItem,
    PaginationLink,
} from '@/components/ui/pagination';
import {
    Tooltip,
    TooltipContent,
    TooltipTrigger,
} from '@/components/ui/tooltip';
import {
    Dialog,
    DialogClose,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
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
import InputError from '@/components/input-error';
import {
    useDebouncedValue,
    useInstantFilters,
} from '@/hooks/use-instant-filters';
import { useIsCompact } from '@/hooks/use-mobile';
import { cn } from '@/lib/utils';

const fieldInputClass =
    'h-11 border-foreground/50 bg-background text-base shadow-none focus-visible:border-ring focus-visible:ring-ring/40 sm:h-10 sm:text-sm dark:border-foreground/40 dark:bg-background';
const selectTriggerClass =
    fieldInputClass +
    ' w-full data-[size=default]:h-11 sm:data-[size=default]:h-10';

type Person = { id: number; name: string };
type Student = Person & {
    academic_year_id: number;
    academic_year?: { name: string };
};
type Place = {
    id: number;
    name: string;
    quota: number;
    remaining_quota: number;
};
type Supervisor = Person & { place_id: number | null };
export type PlacementRow = {
    id: number;
    status: string;
    start_date: string;
    end_date: string;
    note: string | null;
    decision_note: string | null;
    student: Person & { avatar?: string | null };
    place: Place;
    teacher: Person | null;
    supervisor: Person | null;
    academic_year: { name: string };
};
type Props = {
    placements: {
        data: PlacementRow[];
        current_page: number;
        last_page: number;
        per_page: number;
        total: number;
        links: { url: string | null; label: string; active: boolean }[];
    };
    filters: { search: string; status: string; academic_year_id: string };
    academicYears: { id: number; name: string }[];
    students: Student[];
    places: Place[];
    teachers: Person[];
    supervisors: Supervisor[];
    journalTargets: Record<string, number>;
    canApprove: boolean;
    canManage: boolean;
    canManageTarget: boolean;
    stats?: {
        diajukan: number;
        aktif: number;
        selesai: number;
        ditolak: number;
        trends?: Record<string, number[]>;
    };
};

const statusLabel: Record<string, string> = {
    diajukan: 'Diajukan',
    aktif: 'Aktif',
    ditolak: 'Ditolak',
    ditarik: 'Ditarik',
    selesai: 'Selesai',
};
const badgeStatus = (status: string): 'active' | 'inactive' | 'warning' =>
    status === 'aktif' || status === 'selesai'
        ? 'active'
        : status === 'diajukan'
          ? 'warning'
          : 'inactive';

const formatDate = (val: string): string => {
    const date = new Date(val);
    return Number.isNaN(date.getTime())
        ? val.slice(0, 10)
        : new Intl.DateTimeFormat('id-ID', {
              day: 'numeric',
              month: 'short',
              year: 'numeric',
          }).format(date);
};

const toDateInputValue = (val: string): string => {
    const date = new Date(val);
    if (Number.isNaN(date.getTime())) return val.slice(0, 10);
    const pad = (n: number) => String(n).padStart(2, '0');
    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
};

export default function PlacementsIndex({
    placements,
    filters,
    academicYears,
    students,
    places,
    teachers,
    supervisors,
    journalTargets,
    canApprove,
    canManage,
    canManageTarget,
    stats,
}: Props) {
    const [open, setOpen] = useState<
        'create' | 'approve' | 'reject' | 'edit' | 'target' | 'detail' | null
    >(null);
    const [selected, setSelected] = useState<PlacementRow | null>(null);
    const [rejectNote, setRejectNote] = useState('');
    const create = useForm({
        student_id: '',
        place_id: '',
        start_date: '',
        end_date: '',
        note: '',
    });
    const decision = useForm({
        teacher_id: '',
        supervisor_id: '',
        decision_note: '',
    });
    const edit = useForm({
        start_date: '',
        end_date: '',
        teacher_id: '',
        supervisor_id: '',
    });
    const targetForm = useForm({ target: '0' });
    const [search, setSearch] = useState(filters.search || '');
    const [statusFilter, setStatusFilter] = useState(filters.status || 'all');
    const [yearFilter, setYearFilter] = useState(
        filters.academic_year_id || 'all',
    );
    const isCompact = useIsCompact();
    const [filterPanel, setFilterPanel] = useState<boolean | null>(null);
    const filterOpen = filterPanel ?? !isCompact;
    const debouncedSearch = useDebouncedValue(search);
    useInstantFilters(
        '/placements',
        {
            ...(debouncedSearch ? { search: debouncedSearch } : {}),
            ...(statusFilter !== 'all' ? { status: statusFilter } : {}),
            ...(yearFilter !== 'all' ? { academic_year_id: yearFilter } : {}),
        },
        ['placements', 'filters', 'journalTargets'],
    );

    const selectedSupervisors = useMemo(
        () =>
            supervisors.filter((item) => item.place_id === selected?.place.id),
        [selected, supervisors],
    );
    const openApproval = (placement: PlacementRow) => {
        setSelected(placement);
        decision.setData({
            teacher_id: placement.teacher?.id.toString() ?? '',
            supervisor_id: placement.supervisor?.id.toString() ?? '',
            decision_note: '',
        });
        decision.clearErrors();
        setOpen('approve');
    };
    const openEdit = (placement: PlacementRow) => {
        setSelected(placement);
        edit.setData({
            start_date: toDateInputValue(placement.start_date),
            end_date: toDateInputValue(placement.end_date),
            teacher_id: placement.teacher?.id.toString() ?? '',
            supervisor_id: placement.supervisor?.id.toString() ?? '',
        });
        edit.clearErrors();
        setOpen('edit');
    };
    const openTarget = (placement: PlacementRow) => {
        setSelected(placement);
        targetForm.setData('target', String(journalTargets[placement.id] ?? 0));
        targetForm.clearErrors();
        setOpen('target');
    };
    const close = () => {
        setOpen(null);
        setSelected(null);
    };
    const submitCreate = (event: FormEvent) => {
        event.preventDefault();
        create.post('/placements', { onSuccess: close });
    };
    const submitApprove = (event: FormEvent) => {
        event.preventDefault();
        if (selected)
            decision.patch(`/placements/${selected.id}/approve`, {
                onSuccess: close,
            });
    };
    const submitEdit = (event: FormEvent) => {
        event.preventDefault();
        if (selected)
            edit.patch(`/placements/${selected.id}`, { onSuccess: close });
    };
    const submitReject = (event: FormEvent) => {
        event.preventDefault();
        if (selected)
            router.patch(
                `/placements/${selected.id}/reject`,
                { decision_note: rejectNote },
                { onSuccess: close },
            );
    };
    const submitTarget = (event: FormEvent) => {
        event.preventDefault();
        if (selected)
            targetForm.patch(`/placements/${selected.id}/journal-target`, {
                preserveScroll: true,
                onSuccess: close,
            });
    };
    const statsTotal =
        (stats?.diajukan ?? 0) +
        (stats?.aktif ?? 0) +
        (stats?.selesai ?? 0) +
        (stats?.ditolak ?? 0);

    const shareOfTotal = (value: number) =>
        statsTotal > 0 ? Math.round((value / statsTotal) * 100) : 0;

    const activeFilterCount = [statusFilter, yearFilter].filter(
        (value) => value !== 'all',
    ).length;

    const hasFilters = Boolean(
        search.trim() || statusFilter !== 'all' || yearFilter !== 'all',
    );

    const resetFilters = () => {
        setSearch('');
        setStatusFilter('all');
        setYearFilter('all');
    };

    const summaryItems = stats
        ? [
              {
                  key: 'diajukan',
                  label: 'Menunggu Persetujuan',
                  value: stats.diajukan,
                  note: shareOfTotal(stats.diajukan) + '% dari total',
                  dot: 'bg-amber-500',
                  tip: 'Pengajuan penempatan yang masih menunggu persetujuan. Klik untuk memfilter status.',
              },
              {
                  key: 'aktif',
                  label: 'Penempatan Aktif',
                  value: stats.aktif,
                  note: shareOfTotal(stats.aktif) + '% dari total',
                  dot: 'bg-emerald-500',
                  tip: 'Penempatan yang sedang berjalan aktif. Klik untuk memfilter status.',
              },
              {
                  key: 'selesai',
                  label: 'Selesai Magang',
                  value: stats.selesai,
                  note: shareOfTotal(stats.selesai) + '% dari total',
                  dot: 'bg-sky-500',
                  tip: 'Penempatan yang telah menyelesaikan masa magang. Klik untuk memfilter status.',
              },
              {
                  key: 'ditolak',
                  label: 'Ditolak / Ditarik',
                  value: stats.ditolak,
                  note: shareOfTotal(stats.ditolak) + '% dari total',
                  dot: 'bg-rose-500',
                  tip: 'Total pengajuan yang ditolak atau ditarik. Klik untuk memfilter status ditolak.',
              },
          ]
        : [];

    const renderActions = (placement: PlacementRow) => (
        <>
            <Tooltip>
                <TooltipTrigger asChild>
                    <Button
                        size="icon"
                        variant="ghost"
                        className="size-8 shrink-0"
                        aria-label={'Detail ' + placement.student.name}
                        onClick={() => {
                            setSelected(placement);
                            setOpen('detail');
                        }}
                    >
                        <Eye className="size-3.5 text-sky-600" />
                    </Button>
                </TooltipTrigger>
                <TooltipContent>Detail penempatan</TooltipContent>
            </Tooltip>
            {canApprove && placement.status === 'diajukan' && (
                <>
                    <Tooltip>
                        <TooltipTrigger asChild>
                            <Button
                                size="icon"
                                variant="ghost"
                                className="size-8 shrink-0"
                                aria-label={'Setujui ' + placement.student.name}
                                onClick={() => openApproval(placement)}
                            >
                                <Check className="size-3.5 text-emerald-600" />
                            </Button>
                        </TooltipTrigger>
                        <TooltipContent>Setujui</TooltipContent>
                    </Tooltip>
                    <Tooltip>
                        <TooltipTrigger asChild>
                            <Button
                                size="icon"
                                variant="ghost"
                                className="size-8 shrink-0"
                                aria-label={'Tolak ' + placement.student.name}
                                onClick={() => {
                                    setSelected(placement);
                                    setRejectNote('');
                                    setOpen('reject');
                                }}
                            >
                                <X className="size-3.5 text-destructive" />
                            </Button>
                        </TooltipTrigger>
                        <TooltipContent>Tolak</TooltipContent>
                    </Tooltip>
                </>
            )}
            {canApprove && placement.status === 'aktif' && (
                <Tooltip>
                    <TooltipTrigger asChild>
                        <Button
                            size="icon"
                            variant="ghost"
                            className="size-8 shrink-0"
                            aria-label={
                                'Tandai selesai ' + placement.student.name
                            }
                            onClick={() =>
                                router.patch(
                                    '/placements/' + placement.id + '/complete',
                                )
                            }
                        >
                            <CheckCircle2 className="size-3.5" />
                        </Button>
                    </TooltipTrigger>
                    <TooltipContent>Tandai selesai</TooltipContent>
                </Tooltip>
            )}
            {canManage && placement.status === 'aktif' && (
                <Tooltip>
                    <TooltipTrigger asChild>
                        <Button
                            size="icon"
                            variant="ghost"
                            className="size-8 shrink-0"
                            aria-label={'Koreksi ' + placement.student.name}
                            onClick={() => openEdit(placement)}
                        >
                            <Pencil className="size-3.5" />
                        </Button>
                    </TooltipTrigger>
                    <TooltipContent>Koreksi</TooltipContent>
                </Tooltip>
            )}
            {canManageTarget && placement.status === 'aktif' && (
                <Tooltip>
                    <TooltipTrigger asChild>
                        <Button
                            size="icon"
                            variant="ghost"
                            className="size-8 shrink-0"
                            aria-label={
                                'Atur target jurnal ' + placement.student.name
                            }
                            onClick={() => openTarget(placement)}
                        >
                            <Target className="size-3.5" />
                        </Button>
                    </TooltipTrigger>
                    <TooltipContent>Target jurnal</TooltipContent>
                </Tooltip>
            )}
        </>
    );

    return (
        <>
            <Head title="Penempatan PKL" />
            <div className="flex min-w-0 flex-1 flex-col gap-4 p-3 sm:p-4 md:p-5">
                <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
                    <div className="min-w-0 flex-1">
                        <h1 className="text-xl font-semibold tracking-tight sm:text-2xl">
                            <MaskReveal>Penempatan PKL</MaskReveal>
                        </h1>
                        <p className="mt-1 max-w-[75ch] text-xs leading-relaxed text-muted-foreground sm:text-sm">
                            Kelola pengajuan, persetujuan, dan penyelesaian
                            penempatan.
                        </p>
                    </div>

                    {canApprove && (
                        <Tooltip>
                            <TooltipTrigger asChild>
                                <Button
                                    size="icon"
                                    className="size-8"
                                    aria-label="Ajukan penempatan"
                                    onClick={() => {
                                        create.reset();
                                        create.clearErrors();
                                        setOpen('create');
                                    }}
                                >
                                    <Plus className="size-4" />
                                </Button>
                            </TooltipTrigger>
                            <TooltipContent>Ajukan penempatan</TooltipContent>
                        </Tooltip>
                    )}
                </div>

                <Card className="gap-0 overflow-hidden rounded-xl border border-border bg-card py-0 shadow-xs">
                    {stats && (
                        <div className="bg-muted px-3.5 py-3.5 sm:px-4">
                            <ul
                                aria-label="Ringkasan penempatan PKL"
                                className="grid grid-cols-2 gap-x-3 gap-y-3 min-[480px]:grid-cols-4 sm:gap-x-4"
                            >
                                {summaryItems.map((item) => (
                                    <li key={item.key} className="min-w-0">
                                        <Tooltip>
                                            <TooltipTrigger asChild>
                                                <button
                                                    type="button"
                                                    aria-pressed={
                                                        statusFilter ===
                                                        item.key
                                                    }
                                                    onClick={() =>
                                                        setStatusFilter(
                                                            statusFilter ===
                                                                item.key
                                                                ? 'all'
                                                                : item.key,
                                                        )
                                                    }
                                                    className={cn(
                                                        '-mx-1.5 -my-1 flex h-[calc(100%+0.5rem)] w-[calc(100%+0.75rem)] flex-col rounded-lg px-1.5 py-1 text-left transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring/50',
                                                        statusFilter ===
                                                            item.key
                                                            ? 'bg-background shadow-xs ring-1 ring-border'
                                                            : 'hover:bg-background/50',
                                                    )}
                                                >
                                                    <span className="flex min-w-0 items-center gap-1.5 text-[11px] font-medium text-muted-foreground">
                                                        <span
                                                            className={cn(
                                                                'size-1.5 shrink-0 rounded-full',
                                                                item.dot,
                                                            )}
                                                            aria-hidden="true"
                                                        />
                                                        <span className="min-w-0">
                                                            {item.label}
                                                        </span>
                                                    </span>
                                                    <span className="mt-1 flex min-w-0 flex-wrap items-baseline gap-x-1.5">
                                                        <span className="text-xl leading-none font-semibold tracking-tight text-foreground tabular-nums sm:text-2xl">
                                                            {item.value}
                                                        </span>
                                                        <span className="text-[11px] text-muted-foreground">
                                                            penempatan
                                                        </span>
                                                    </span>
                                                    <span className="mt-1 block text-[11px] leading-snug text-muted-foreground tabular-nums">
                                                        {item.note}
                                                    </span>
                                                </button>
                                            </TooltipTrigger>
                                            <TooltipContent
                                                side="top"
                                                className="max-w-xs"
                                            >
                                                {item.tip}
                                            </TooltipContent>
                                        </Tooltip>
                                    </li>
                                ))}
                            </ul>
                        </div>
                    )}

                    <Collapsible
                        open={filterOpen}
                        onOpenChange={setFilterPanel}
                    >
                        <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2 px-3.5 pt-3 pb-2.5 sm:px-4">
                            <p className="text-[11px] text-muted-foreground sm:text-xs">
                                <span className="font-medium text-foreground tabular-nums">
                                    {placements.total}
                                </span>{' '}
                                penempatan
                            </p>
                            <div className="flex min-w-0 flex-1 basis-56 items-center gap-2 sm:flex-none sm:basis-auto">
                                <div className="relative min-w-0 flex-1 sm:w-56 sm:flex-none">
                                    <Search
                                        className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground"
                                        aria-hidden="true"
                                    />
                                    <Input
                                        value={search}
                                        onChange={(event) =>
                                            setSearch(event.target.value)
                                        }
                                        aria-label="Cari penempatan"
                                        placeholder="Cari peserta atau tempat..."
                                        className="h-8 pr-8 pl-8 text-xs sm:text-sm"
                                    />
                                    {search && (
                                        <button
                                            type="button"
                                            onClick={() => setSearch('')}
                                            aria-label="Hapus pencarian"
                                            className="absolute top-1/2 right-1 inline-flex size-6 -translate-y-1/2 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50 focus-visible:outline-none"
                                        >
                                            <X
                                                className="size-3.5"
                                                aria-hidden="true"
                                            />
                                        </button>
                                    )}
                                </div>

                                <CollapsibleTrigger asChild>
                                    <Button
                                        type="button"
                                        variant="ghost"
                                        size="sm"
                                        className="h-8 shrink-0 gap-1 px-2 text-xs text-muted-foreground hover:text-foreground"
                                    >
                                        <Filter
                                            className="size-3.5"
                                            aria-hidden="true"
                                        />
                                        Filter
                                        {activeFilterCount > 0 && (
                                            <Badge
                                                variant="secondary"
                                                className="h-4 min-w-4 justify-center px-1 text-[10px] tabular-nums"
                                            >
                                                {activeFilterCount}
                                            </Badge>
                                        )}
                                        <ChevronDown
                                            aria-hidden="true"
                                            className={cn(
                                                'size-3.5 transition-transform motion-reduce:transition-none',
                                                filterOpen && 'rotate-180',
                                            )}
                                        />
                                    </Button>
                                </CollapsibleTrigger>
                            </div>
                        </div>

                        <CollapsibleContent className="overflow-hidden data-[state=closed]:animate-collapsible-up data-[state=open]:animate-collapsible-down motion-reduce:animate-none">
                            <div className="grid grid-cols-2 gap-2.5 px-3.5 pb-3 sm:max-w-md sm:gap-3 sm:px-4">
                                <div className="min-w-0 space-y-1">
                                    <label
                                        htmlFor="placements-filter-status"
                                        className="text-[11px] font-medium text-muted-foreground"
                                    >
                                        Status
                                    </label>
                                    <Select
                                        value={statusFilter}
                                        onValueChange={(value) =>
                                            setStatusFilter(value)
                                        }
                                    >
                                        <SelectTrigger
                                            id="placements-filter-status"
                                            className="w-full gap-1 px-2 text-xs min-[380px]:gap-2 min-[380px]:px-3 min-[380px]:text-sm"
                                        >
                                            <SelectValue placeholder="Status" />
                                        </SelectTrigger>
                                        <SelectContent className="max-w-[calc(100vw-2rem)]">
                                            <SelectItem value="all">
                                                Semua Status
                                            </SelectItem>
                                            {Object.entries(statusLabel).map(
                                                ([value, label]) => (
                                                    <SelectItem
                                                        key={value}
                                                        value={value}
                                                    >
                                                        {label}
                                                    </SelectItem>
                                                ),
                                            )}
                                        </SelectContent>
                                    </Select>
                                </div>

                                <div className="min-w-0 space-y-1">
                                    <label
                                        htmlFor="placements-filter-year"
                                        className="text-[11px] font-medium text-muted-foreground"
                                    >
                                        Tahun Ajaran
                                    </label>
                                    <Select
                                        value={yearFilter}
                                        onValueChange={(value) =>
                                            setYearFilter(value)
                                        }
                                    >
                                        <SelectTrigger
                                            id="placements-filter-year"
                                            className="w-full gap-1 px-2 text-xs min-[380px]:gap-2 min-[380px]:px-3 min-[380px]:text-sm"
                                        >
                                            <SelectValue placeholder="Tahun Ajaran" />
                                        </SelectTrigger>
                                        <SelectContent className="max-w-[calc(100vw-2rem)]">
                                            <SelectItem value="all">
                                                Semua T.A.
                                            </SelectItem>
                                            {academicYears.map((year) => (
                                                <SelectItem
                                                    key={year.id}
                                                    value={String(year.id)}
                                                >
                                                    {year.name}
                                                </SelectItem>
                                            ))}
                                        </SelectContent>
                                    </Select>
                                </div>

                                {activeFilterCount > 0 && (
                                    <div className="col-span-2 flex justify-end">
                                        <Button
                                            type="button"
                                            variant="ghost"
                                            size="sm"
                                            onClick={resetFilters}
                                            className="h-7 gap-1 px-2 text-xs text-muted-foreground hover:text-foreground"
                                        >
                                            <RotateCcw
                                                className="size-3.5"
                                                aria-hidden="true"
                                            />
                                            Atur ulang filter
                                        </Button>
                                    </div>
                                )}
                            </div>
                        </CollapsibleContent>
                    </Collapsible>

                    {placements.data.length === 0 ? (
                        <Empty className="gap-3 rounded-none border-0 px-4 py-10 md:py-12">
                            <EmptyHeader>
                                <EmptyMedia variant="icon">
                                    {hasFilters ? (
                                        <Search />
                                    ) : (
                                        <ClipboardList />
                                    )}
                                </EmptyMedia>
                                <EmptyTitle className="text-base">
                                    {hasFilters
                                        ? 'Tidak ada hasil'
                                        : 'Belum ada penempatan'}
                                </EmptyTitle>
                                <EmptyDescription className="text-xs leading-relaxed sm:text-sm">
                                    {hasFilters
                                        ? 'Tidak ada penempatan yang cocok dengan pencarian atau filter.'
                                        : 'Ajukan penempatan pertama untuk peserta PKL.'}
                                </EmptyDescription>
                            </EmptyHeader>
                            {hasFilters ? (
                                <EmptyContent>
                                    <Button
                                        variant="ghost"
                                        size="sm"
                                        onClick={resetFilters}
                                    >
                                        <RotateCcw
                                            className="size-3.5"
                                            aria-hidden="true"
                                        />
                                        Reset filter
                                    </Button>
                                </EmptyContent>
                            ) : (
                                canApprove && (
                                    <EmptyContent>
                                        <Tooltip>
                                            <TooltipTrigger asChild>
                                                <Button
                                                    size="icon"
                                                    className="size-8"
                                                    aria-label="Ajukan penempatan"
                                                    onClick={() => {
                                                        create.reset();
                                                        create.clearErrors();
                                                        setOpen('create');
                                                    }}
                                                >
                                                    <Plus className="size-4" />
                                                </Button>
                                            </TooltipTrigger>
                                            <TooltipContent>
                                                Ajukan penempatan
                                            </TooltipContent>
                                        </Tooltip>
                                    </EmptyContent>
                                )
                            )}
                        </Empty>
                    ) : (
                        <>
                            <div className="hidden lg:block">
                                <Table className="table-fixed text-[13px]">
                                    <caption className="sr-only">
                                        Daftar penempatan PKL
                                    </caption>
                                    <colgroup>
                                        <col className="w-[17%]" />
                                        <col className="w-[16%]" />
                                        <col className="w-[12%]" />
                                        <col className="w-[14%]" />
                                        <col className="w-[9%]" />
                                        <col className="w-[12%]" />
                                        <col className="w-[20%]" />
                                    </colgroup>
                                    <TableHeader>
                                        <TableRow className="border-b-0! bg-muted/40 hover:bg-muted/40">
                                            <TableHead className="h-8 pr-2 pl-4 text-xs">
                                                Peserta
                                            </TableHead>
                                            <TableHead className="h-8 px-2.5 text-xs">
                                                Tempat
                                            </TableHead>
                                            <TableHead className="h-8 px-2.5 text-xs">
                                                Periode
                                            </TableHead>
                                            <TableHead className="h-8 px-2.5 text-xs">
                                                Pembimbing
                                            </TableHead>
                                            <TableHead className="h-8 px-2.5 text-xs">
                                                Target
                                            </TableHead>
                                            <TableHead className="h-8 px-2.5 text-xs">
                                                Status
                                            </TableHead>
                                            <TableHead className="h-8 pr-4 pl-2.5 text-right text-xs">
                                                <span className="sr-only">
                                                    Aksi
                                                </span>
                                            </TableHead>
                                        </TableRow>
                                    </TableHeader>
                                    <TableBody>
                                        {placements.data.map((placement) => (
                                            <TableRow
                                                key={placement.id}
                                                className="border-b-0 transition-colors hover:bg-muted/40"
                                            >
                                                <TableCell className="py-2.5 pr-2 pl-4">
                                                    <div className="flex items-center gap-2.5">
                                                        <UserAvatar
                                                            photoOnly
                                                            user={{
                                                                name: placement
                                                                    .student
                                                                    .name,
                                                                avatar: placement
                                                                    .student
                                                                    .avatar,
                                                            }}
                                                            className="size-8 shrink-0"
                                                        />
                                                        <div className="min-w-0 flex-1">
                                                            <div
                                                                className="truncate font-medium"
                                                                title={
                                                                    placement
                                                                        .student
                                                                        .name
                                                                }
                                                            >
                                                                {
                                                                    placement
                                                                        .student
                                                                        .name
                                                                }
                                                            </div>
                                                            <div
                                                                className="truncate text-xs text-muted-foreground"
                                                                title={
                                                                    placement
                                                                        .academic_year
                                                                        .name
                                                                }
                                                            >
                                                                {
                                                                    placement
                                                                        .academic_year
                                                                        .name
                                                                }
                                                            </div>
                                                        </div>
                                                    </div>
                                                </TableCell>
                                                <TableCell className="px-2.5 py-2.5 whitespace-normal">
                                                    <span
                                                        className="block break-words"
                                                        title={
                                                            placement.place.name
                                                        }
                                                    >
                                                        {placement.place.name}
                                                    </span>
                                                </TableCell>
                                                <TableCell className="px-2.5 py-2.5 whitespace-normal">
                                                    <div>
                                                        {formatDate(
                                                            placement.start_date,
                                                        )}
                                                    </div>
                                                    <div className="text-xs text-muted-foreground">
                                                        s/d{' '}
                                                        {formatDate(
                                                            placement.end_date,
                                                        )}
                                                    </div>
                                                </TableCell>
                                                <TableCell className="px-2.5 py-2.5">
                                                    <div
                                                        className="truncate"
                                                        title={
                                                            placement.teacher
                                                                ?.name
                                                        }
                                                    >
                                                        {placement.teacher
                                                            ?.name ?? '-'}
                                                    </div>
                                                    <div
                                                        className="truncate text-xs text-muted-foreground"
                                                        title={
                                                            placement.supervisor
                                                                ?.name
                                                        }
                                                    >
                                                        {placement.supervisor
                                                            ?.name ?? '-'}
                                                    </div>
                                                </TableCell>
                                                <TableCell className="px-2.5 py-2.5 whitespace-normal tabular-nums">
                                                    <span
                                                        className={cn(
                                                            'leading-snug',
                                                            journalTargets[
                                                                placement.id
                                                            ]
                                                                ? undefined
                                                                : 'text-muted-foreground',
                                                        )}
                                                    >
                                                        {journalTargets[
                                                            placement.id
                                                        ]
                                                            ? journalTargets[
                                                                  placement.id
                                                              ] + ' jurnal'
                                                            : 'Belum diatur'}
                                                    </span>
                                                </TableCell>
                                                <TableCell className="px-2.5 py-2.5">
                                                    <StatusBadge
                                                        status={badgeStatus(
                                                            placement.status,
                                                        )}
                                                        label={
                                                            statusLabel[
                                                                placement.status
                                                            ] ??
                                                            placement.status
                                                        }
                                                        showDot={false}
                                                    />
                                                </TableCell>
                                                <TableCell className="py-2.5 pr-4 pl-2.5 text-right">
                                                    <div className="flex flex-wrap items-center justify-end gap-0.5">
                                                        {renderActions(
                                                            placement,
                                                        )}
                                                    </div>
                                                </TableCell>
                                            </TableRow>
                                        ))}
                                    </TableBody>
                                </Table>
                            </div>

                            <ul className="grid gap-2 px-3 pb-3 sm:grid-cols-2 lg:hidden">
                                {placements.data.map((placement) => (
                                    <li
                                        key={placement.id}
                                        className="min-w-0 rounded-lg bg-muted p-3"
                                    >
                                        <div className="flex items-start gap-2.5">
                                            <UserAvatar
                                                photoOnly
                                                user={{
                                                    name: placement.student
                                                        .name,
                                                    avatar: placement.student
                                                        .avatar,
                                                }}
                                                className="size-9 shrink-0"
                                            />
                                            <div className="min-w-0 flex-1">
                                                <div className="flex flex-wrap items-start justify-between gap-x-2 gap-y-1">
                                                    <div className="min-w-0">
                                                        <p className="text-sm leading-snug font-medium break-words">
                                                            {
                                                                placement
                                                                    .student
                                                                    .name
                                                            }
                                                        </p>
                                                        <p className="mt-0.5 text-xs text-muted-foreground">
                                                            {
                                                                placement
                                                                    .academic_year
                                                                    .name
                                                            }
                                                        </p>
                                                    </div>
                                                    <StatusBadge
                                                        status={badgeStatus(
                                                            placement.status,
                                                        )}
                                                        label={
                                                            statusLabel[
                                                                placement.status
                                                            ] ??
                                                            placement.status
                                                        }
                                                        showDot={false}
                                                        className="shrink-0"
                                                    />
                                                </div>
                                            </div>
                                        </div>
                                        <dl className="mt-2.5 grid grid-cols-2 gap-x-3 gap-y-2 text-xs">
                                            <div className="col-span-2 min-w-0">
                                                <dt className="text-[11px] font-medium text-muted-foreground">
                                                    Tempat
                                                </dt>
                                                <dd className="mt-0.5 font-medium break-words">
                                                    {placement.place.name}
                                                </dd>
                                            </div>
                                            <div className="min-w-0">
                                                <dt className="text-[11px] font-medium text-muted-foreground">
                                                    Periode
                                                </dt>
                                                <dd className="mt-0.5 tabular-nums">
                                                    {formatDate(
                                                        placement.start_date,
                                                    )}
                                                </dd>
                                                <dd className="text-[11px] text-muted-foreground tabular-nums">
                                                    s/d{' '}
                                                    {formatDate(
                                                        placement.end_date,
                                                    )}
                                                </dd>
                                            </div>
                                            <div className="min-w-0">
                                                <dt className="text-[11px] font-medium text-muted-foreground">
                                                    Target Jurnal
                                                </dt>
                                                <dd
                                                    className={cn(
                                                        'mt-0.5 tabular-nums',
                                                        journalTargets[
                                                            placement.id
                                                        ]
                                                            ? undefined
                                                            : 'text-muted-foreground',
                                                    )}
                                                >
                                                    {journalTargets[
                                                        placement.id
                                                    ]
                                                        ? journalTargets[
                                                              placement.id
                                                          ] + ' jurnal'
                                                        : 'Belum diatur'}
                                                </dd>
                                            </div>
                                            <div className="min-w-0">
                                                <dt className="text-[11px] font-medium text-muted-foreground">
                                                    Guru Pembimbing
                                                </dt>
                                                <dd
                                                    className="mt-0.5 break-words"
                                                    title={
                                                        placement.teacher?.name
                                                    }
                                                >
                                                    {placement.teacher?.name ??
                                                        '-'}
                                                </dd>
                                            </div>
                                            <div className="min-w-0">
                                                <dt className="text-[11px] font-medium text-muted-foreground">
                                                    Pembimbing Lapangan
                                                </dt>
                                                <dd
                                                    className="mt-0.5 break-words"
                                                    title={
                                                        placement.supervisor
                                                            ?.name
                                                    }
                                                >
                                                    {placement.supervisor
                                                        ?.name ?? '-'}
                                                </dd>
                                            </div>
                                        </dl>
                                        <div className="mt-2.5 flex flex-wrap items-center justify-end gap-1">
                                            {renderActions(placement)}
                                        </div>
                                    </li>
                                ))}
                            </ul>
                        </>
                    )}

                    {placements.last_page > 1 && (
                        <div className="flex items-center justify-between gap-2 px-3 pt-1 pb-3 sm:px-4 sm:pb-4">
                            <p
                                className="min-w-0 text-[11px] text-muted-foreground tabular-nums sm:text-xs"
                                aria-live="polite"
                            >
                                Halaman{' '}
                                <span className="font-medium text-foreground">
                                    {placements.current_page}
                                </span>{' '}
                                dari {placements.last_page}
                                <span className="hidden sm:inline">
                                    {' '}
                                    · {placements.total} penempatan
                                </span>
                                <span className="sr-only sm:hidden">
                                    , {placements.total} penempatan
                                </span>
                            </p>
                            <Pagination
                                aria-label="Navigasi halaman penempatan"
                                className="mx-0 w-auto shrink-0 justify-end"
                            >
                                <PaginationContent className="flex-nowrap gap-1">
                                    <PaginationItem>
                                        <PaginationLink
                                            href="#"
                                            aria-label="Halaman sebelumnya"
                                            aria-disabled={
                                                !placements.links[0].url
                                            }
                                            className={cn(
                                                'size-8',
                                                !placements.links[0].url &&
                                                    'pointer-events-none opacity-50',
                                            )}
                                            onClick={(event) => {
                                                event.preventDefault();
                                                if (placements.links[0].url) {
                                                    router.get(
                                                        placements.links[0].url,
                                                        {},
                                                        {
                                                            preserveState: true,
                                                            only: [
                                                                'placements',
                                                                'filters',
                                                                'journalTargets',
                                                            ],
                                                        },
                                                    );
                                                }
                                            }}
                                        >
                                            <ChevronLeft aria-hidden="true" />
                                        </PaginationLink>
                                    </PaginationItem>
                                    {placements.links
                                        .slice(1, -1)
                                        .map((link, idx) => {
                                            const label = link.label
                                                .replace(/<[^>]*>/g, '')
                                                .trim();
                                            return label.includes('...') ||
                                                label.includes('…') ? (
                                                <PaginationItem
                                                    key={idx}
                                                    className="hidden sm:block"
                                                >
                                                    <PaginationEllipsis className="size-8" />
                                                </PaginationItem>
                                            ) : (
                                                <PaginationItem
                                                    key={idx}
                                                    className="hidden sm:block"
                                                >
                                                    <PaginationLink
                                                        href="#"
                                                        isActive={link.active}
                                                        aria-label={
                                                            'Halaman ' + label
                                                        }
                                                        className="size-8 tabular-nums"
                                                        onClick={(event) => {
                                                            event.preventDefault();
                                                            if (link.url) {
                                                                router.get(
                                                                    link.url,
                                                                    {},
                                                                    {
                                                                        preserveState: true,
                                                                        only: [
                                                                            'placements',
                                                                            'filters',
                                                                            'journalTargets',
                                                                        ],
                                                                    },
                                                                );
                                                            }
                                                        }}
                                                    >
                                                        {label}
                                                    </PaginationLink>
                                                </PaginationItem>
                                            );
                                        })}
                                    <PaginationItem>
                                        <PaginationLink
                                            href="#"
                                            aria-label="Halaman berikutnya"
                                            aria-disabled={
                                                !placements.links[
                                                    placements.links.length - 1
                                                ].url
                                            }
                                            className={cn(
                                                'size-8',
                                                !placements.links[
                                                    placements.links.length - 1
                                                ].url &&
                                                    'pointer-events-none opacity-50',
                                            )}
                                            onClick={(event) => {
                                                event.preventDefault();
                                                const url =
                                                    placements.links[
                                                        placements.links
                                                            .length - 1
                                                    ].url;
                                                if (url) {
                                                    router.get(
                                                        url,
                                                        {},
                                                        {
                                                            preserveState: true,
                                                            only: [
                                                                'placements',
                                                                'filters',
                                                                'journalTargets',
                                                            ],
                                                        },
                                                    );
                                                }
                                            }}
                                        >
                                            <ChevronRight aria-hidden="true" />
                                        </PaginationLink>
                                    </PaginationItem>
                                </PaginationContent>
                            </Pagination>
                        </div>
                    )}
                </Card>
            </div>

            <Dialog
                open={open === 'create'}
                onOpenChange={(value) => !value && close()}
            >
                <DialogContent className="max-h-[calc(100dvh-2rem)] gap-0 overflow-y-auto border-0 bg-card p-0 shadow-xl motion-reduce:animate-none! sm:max-w-md [&>button]:hidden">
                    <form onSubmit={submitCreate} className="flex flex-col">
                        <DialogHeader className="gap-1.5 px-5 pt-5 pr-14 pb-4 text-left sm:px-6 sm:pt-6 sm:pr-16">
                            <DialogTitle className="text-base leading-tight font-semibold tracking-tight sm:text-lg">
                                Ajukan penempatan
                            </DialogTitle>
                            <DialogDescription className="text-[13px] leading-relaxed">
                                Ajukan penempatan atas nama peserta.
                            </DialogDescription>
                        </DialogHeader>

                        <DialogClose asChild>
                            <Button
                                type="button"
                                variant="ghost"
                                size="icon"
                                aria-label="Tutup dialog"
                                className="absolute top-2 right-2 size-11 rounded-lg text-muted-foreground hover:bg-accent hover:text-foreground sm:top-3 sm:right-3 sm:size-9"
                            >
                                <X className="size-4" aria-hidden="true" />
                            </Button>
                        </DialogClose>

                        <div className="space-y-4 px-5 sm:px-6">
                            <div className="space-y-1.5">
                                <Label
                                    htmlFor="create-student"
                                    className="text-[13px] font-medium"
                                >
                                    Peserta
                                </Label>
                                <Select
                                    value={create.data.student_id}
                                    onValueChange={(value) =>
                                        create.setData('student_id', value)
                                    }
                                >
                                    <SelectTrigger
                                        id="create-student"
                                        className={selectTriggerClass}
                                        aria-invalid={Boolean(
                                            create.errors.student_id,
                                        )}
                                        aria-describedby={
                                            create.errors.student_id
                                                ? 'create-student-error'
                                                : undefined
                                        }
                                    >
                                        <SelectValue placeholder="Pilih peserta" />
                                    </SelectTrigger>
                                    <SelectContent className="max-w-[calc(100vw-2rem)]">
                                        {students.map((item) => (
                                            <SelectItem
                                                key={item.id}
                                                value={String(item.id)}
                                            >
                                                {item.name}
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                                {create.errors.student_id && (
                                    <div className="flex items-start gap-1.5">
                                        <AlertCircle
                                            className="mt-px size-3.5 shrink-0 text-destructive"
                                            aria-hidden="true"
                                        />
                                        <InputError
                                            id="create-student-error"
                                            message={create.errors.student_id}
                                        />
                                    </div>
                                )}
                            </div>

                            <div className="space-y-1.5">
                                <Label
                                    htmlFor="create-place"
                                    className="text-[13px] font-medium"
                                >
                                    Tempat
                                </Label>
                                <Select
                                    value={create.data.place_id}
                                    onValueChange={(value) =>
                                        create.setData('place_id', value)
                                    }
                                >
                                    <SelectTrigger
                                        id="create-place"
                                        className={selectTriggerClass}
                                        aria-invalid={Boolean(
                                            create.errors.place_id,
                                        )}
                                        aria-describedby={
                                            create.errors.place_id
                                                ? 'create-place-error'
                                                : undefined
                                        }
                                    >
                                        <SelectValue placeholder="Pilih tempat" />
                                    </SelectTrigger>
                                    <SelectContent className="max-w-[calc(100vw-2rem)]">
                                        {places.map((item) => {
                                            const isFull =
                                                item.remaining_quota <= 0;
                                            return (
                                                <SelectItem
                                                    key={item.id}
                                                    value={String(item.id)}
                                                    disabled={isFull}
                                                >
                                                    {item.name}{' '}
                                                    {isFull
                                                        ? '(Kuota Penuh)'
                                                        : `(${item.remaining_quota} tersisa)`}
                                                </SelectItem>
                                            );
                                        })}
                                    </SelectContent>
                                </Select>
                                {create.errors.place_id && (
                                    <div className="flex items-start gap-1.5">
                                        <AlertCircle
                                            className="mt-px size-3.5 shrink-0 text-destructive"
                                            aria-hidden="true"
                                        />
                                        <InputError
                                            id="create-place-error"
                                            message={create.errors.place_id}
                                        />
                                    </div>
                                )}
                            </div>

                            <DateFields
                                data={create.data}
                                setData={create.setData}
                                errors={create.errors}
                            />

                            <div className="space-y-1.5">
                                <Label
                                    htmlFor="create-note"
                                    className="text-[13px] font-medium"
                                >
                                    Catatan
                                </Label>
                                <Input
                                    id="create-note"
                                    value={create.data.note}
                                    onChange={(event) =>
                                        create.setData(
                                            'note',
                                            event.target.value,
                                        )
                                    }
                                    aria-invalid={Boolean(create.errors.note)}
                                    aria-describedby={
                                        create.errors.note
                                            ? 'create-note-error'
                                            : undefined
                                    }
                                    className={fieldInputClass}
                                />
                                {create.errors.note && (
                                    <div className="flex items-start gap-1.5">
                                        <AlertCircle
                                            className="mt-px size-3.5 shrink-0 text-destructive"
                                            aria-hidden="true"
                                        />
                                        <InputError
                                            id="create-note-error"
                                            message={create.errors.note}
                                        />
                                    </div>
                                )}
                            </div>
                        </div>

                        <DialogFooter className="flex-row items-center justify-end gap-2 px-5 pt-6 pb-5 sm:px-6 sm:pb-6">
                            <Tooltip>
                                <TooltipTrigger asChild>
                                    <Button
                                        type="submit"
                                        size="icon"
                                        disabled={create.processing}
                                        aria-label={
                                            create.processing
                                                ? 'Menyimpan...'
                                                : 'Kirim pengajuan'
                                        }
                                        className="size-11 sm:size-10"
                                    >
                                        {create.processing ? (
                                            <Loader2
                                                className="size-4 animate-spin motion-reduce:animate-none!"
                                                aria-hidden="true"
                                            />
                                        ) : (
                                            <Check
                                                className="size-4"
                                                aria-hidden="true"
                                            />
                                        )}
                                    </Button>
                                </TooltipTrigger>
                                <TooltipContent>Kirim pengajuan</TooltipContent>
                            </Tooltip>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>

            <Dialog
                open={open === 'approve'}
                onOpenChange={(value) => !value && close()}
            >
                <DialogContent className="max-h-[calc(100dvh-2rem)] gap-0 overflow-y-auto border-0 bg-card p-0 shadow-xl motion-reduce:animate-none! sm:max-w-md [&>button]:hidden">
                    <form onSubmit={submitApprove} className="flex flex-col">
                        <DialogHeader className="gap-1.5 px-5 pt-5 pr-14 pb-4 text-left sm:px-6 sm:pt-6 sm:pr-16">
                            <DialogTitle className="text-base leading-tight font-semibold tracking-tight sm:text-lg">
                                Setujui Penempatan Magang
                            </DialogTitle>
                            <DialogDescription className="text-[13px] leading-relaxed">
                                Tinjau ringkasan konfirmasi dan kapasitas kuota
                                tempat sebelum menyetujui.
                            </DialogDescription>
                        </DialogHeader>

                        <DialogClose asChild>
                            <Button
                                type="button"
                                variant="ghost"
                                size="icon"
                                aria-label="Tutup dialog"
                                className="absolute top-2 right-2 size-11 rounded-lg text-muted-foreground hover:bg-accent hover:text-foreground sm:top-3 sm:right-3 sm:size-9"
                            >
                                <X className="size-4" aria-hidden="true" />
                            </Button>
                        </DialogClose>

                        <div className="space-y-4 px-5 sm:px-6">
                            {selected &&
                                (() => {
                                    const targetPlace = places.find(
                                        (p) => p.id === selected.place.id,
                                    );
                                    const remaining = targetPlace
                                        ? targetPlace.remaining_quota
                                        : (selected.place.remaining_quota ?? 0);
                                    const quotaAfter = Math.max(
                                        0,
                                        remaining - 1,
                                    );
                                    const isFull = remaining <= 0;
                                    const isLast = remaining === 1;

                                    return (
                                        <div className="space-y-3 rounded-lg bg-muted/60 px-3.5 py-3 text-xs">
                                            <p className="text-[13px] font-semibold text-foreground">
                                                Ringkasan Konfirmasi Penempatan
                                            </p>
                                            <dl className="grid grid-cols-2 gap-x-3 gap-y-2.5">
                                                <div className="min-w-0">
                                                    <dt className="text-[11px] font-medium text-muted-foreground">
                                                        Nama Siswa
                                                    </dt>
                                                    <dd className="font-medium break-words text-foreground">
                                                        {selected.student.name}
                                                    </dd>
                                                </div>
                                                <div className="min-w-0">
                                                    <dt className="text-[11px] font-medium text-muted-foreground">
                                                        Tahun Ajaran
                                                    </dt>
                                                    <dd className="font-medium break-words text-foreground">
                                                        {
                                                            selected
                                                                .academic_year
                                                                .name
                                                        }
                                                    </dd>
                                                </div>
                                                <div className="min-w-0">
                                                    <dt className="text-[11px] font-medium text-muted-foreground">
                                                        Tempat PKL
                                                    </dt>
                                                    <dd className="font-medium break-words text-foreground">
                                                        {selected.place.name}
                                                    </dd>
                                                </div>
                                                <div className="min-w-0">
                                                    <dt className="text-[11px] font-medium text-muted-foreground">
                                                        Periode
                                                    </dt>
                                                    <dd className="font-medium break-words text-foreground">
                                                        {formatDate(
                                                            selected.start_date,
                                                        )}{' '}
                                                        s/d{' '}
                                                        {formatDate(
                                                            selected.end_date,
                                                        )}
                                                    </dd>
                                                </div>
                                            </dl>

                                            <div className="space-y-1.5">
                                                <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                                                    <span className="text-muted-foreground">
                                                        Kapasitas kuota
                                                    </span>
                                                    <span className="font-medium tabular-nums">
                                                        <span
                                                            className={
                                                                remaining <= 1
                                                                    ? 'font-semibold text-amber-700 dark:text-amber-300'
                                                                    : 'text-foreground'
                                                            }
                                                        >
                                                            {remaining}
                                                        </span>
                                                        {' → '}
                                                        <span
                                                            className={
                                                                quotaAfter === 0
                                                                    ? 'font-semibold text-rose-700 dark:text-rose-300'
                                                                    : 'text-emerald-700 dark:text-emerald-300'
                                                            }
                                                        >
                                                            {quotaAfter} sisa
                                                        </span>
                                                        <span className="font-normal text-muted-foreground">
                                                            {' '}
                                                            (Total:{' '}
                                                            {targetPlace?.quota ??
                                                                selected.place
                                                                    .quota}
                                                            )
                                                        </span>
                                                    </span>
                                                </div>
                                                {isFull && (
                                                    <div className="flex items-start gap-1.5 text-xs font-medium text-destructive">
                                                        <AlertCircle
                                                            className="mt-px size-3.5 shrink-0"
                                                            aria-hidden="true"
                                                        />
                                                        <span>
                                                            Kuota tempat magang
                                                            sudah penuh.
                                                        </span>
                                                    </div>
                                                )}
                                                {!isFull && isLast && (
                                                    <div className="flex items-start gap-1.5 text-xs font-medium text-amber-700 dark:text-amber-300">
                                                        <AlertCircle
                                                            className="mt-px size-3.5 shrink-0"
                                                            aria-hidden="true"
                                                        />
                                                        <span>
                                                            Perhatian: Ini
                                                            adalah kuota
                                                            terakhir tempat
                                                            magang ini.
                                                        </span>
                                                    </div>
                                                )}
                                            </div>

                                            {selected.note && (
                                                <div className="space-y-0.5">
                                                    <p className="text-[11px] font-medium text-muted-foreground">
                                                        Catatan Pengajuan Siswa
                                                    </p>
                                                    <p className="break-words whitespace-pre-wrap text-foreground">
                                                        {selected.note}
                                                    </p>
                                                </div>
                                            )}
                                        </div>
                                    );
                                })()}

                            <PersonSelect
                                label="Guru pembimbing"
                                value={decision.data.teacher_id}
                                items={teachers}
                                onChange={(value) =>
                                    decision.setData('teacher_id', value)
                                }
                                error={decision.errors.teacher_id}
                            />
                            <PersonSelect
                                label="Pembimbing lapangan"
                                value={decision.data.supervisor_id}
                                items={selectedSupervisors}
                                onChange={(value) =>
                                    decision.setData('supervisor_id', value)
                                }
                                error={decision.errors.supervisor_id}
                            />
                            <div className="space-y-1.5">
                                <Label
                                    htmlFor="decision-note"
                                    className="text-[13px] font-medium"
                                >
                                    Catatan Keputusan (Opsional)
                                </Label>
                                <Input
                                    id="decision-note"
                                    placeholder="Mis. Disetujui sesuai kuota"
                                    value={decision.data.decision_note}
                                    onChange={(event) =>
                                        decision.setData(
                                            'decision_note',
                                            event.target.value,
                                        )
                                    }
                                    className={fieldInputClass}
                                />
                            </div>
                        </div>

                        <DialogFooter className="flex-row items-center justify-end gap-2 px-5 pt-6 pb-5 sm:px-6 sm:pb-6">
                            <Tooltip>
                                <TooltipTrigger asChild>
                                    <Button
                                        type="submit"
                                        size="icon"
                                        disabled={decision.processing}
                                        aria-label={
                                            decision.processing
                                                ? 'Menyimpan...'
                                                : 'Setujui penempatan'
                                        }
                                        className="size-11 sm:size-10"
                                    >
                                        {decision.processing ? (
                                            <Loader2
                                                className="size-4 animate-spin motion-reduce:animate-none!"
                                                aria-hidden="true"
                                            />
                                        ) : (
                                            <Check
                                                className="size-4"
                                                aria-hidden="true"
                                            />
                                        )}
                                    </Button>
                                </TooltipTrigger>
                                <TooltipContent>
                                    Setujui penempatan
                                </TooltipContent>
                            </Tooltip>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>

            <Dialog
                open={open === 'reject'}
                onOpenChange={(value) => !value && close()}
            >
                <DialogContent className="max-h-[calc(100dvh-2rem)] gap-0 overflow-y-auto border-0 bg-card p-0 shadow-xl motion-reduce:animate-none! sm:max-w-sm [&>button]:hidden">
                    <form onSubmit={submitReject} className="flex flex-col">
                        <DialogHeader className="gap-1.5 px-5 pt-5 pr-14 pb-4 text-left sm:px-6 sm:pt-6 sm:pr-16">
                            <DialogTitle className="text-base leading-tight font-semibold tracking-tight sm:text-lg">
                                Tolak pengajuan
                            </DialogTitle>
                            <DialogDescription className="text-[13px] leading-relaxed">
                                Catatan penolakan wajib diisi.
                            </DialogDescription>
                        </DialogHeader>

                        <DialogClose asChild>
                            <Button
                                type="button"
                                variant="ghost"
                                size="icon"
                                aria-label="Tutup dialog"
                                className="absolute top-2 right-2 size-11 rounded-lg text-muted-foreground hover:bg-accent hover:text-foreground sm:top-3 sm:right-3 sm:size-9"
                            >
                                <X className="size-4" aria-hidden="true" />
                            </Button>
                        </DialogClose>

                        <div className="space-y-4 px-5 sm:px-6">
                            <div className="space-y-1.5">
                                <Label
                                    htmlFor="reject-note"
                                    className="text-[13px] font-medium"
                                >
                                    Alasan
                                </Label>
                                <Input
                                    id="reject-note"
                                    value={rejectNote}
                                    onChange={(event) =>
                                        setRejectNote(event.target.value)
                                    }
                                    className={fieldInputClass}
                                />
                            </div>
                        </div>

                        <DialogFooter className="flex-row items-center justify-end gap-2 px-5 pt-6 pb-5 sm:px-6 sm:pb-6">
                            <Tooltip>
                                <TooltipTrigger asChild>
                                    <Button
                                        type="submit"
                                        size="icon"
                                        variant="destructive"
                                        disabled={!rejectNote.trim()}
                                        aria-label="Tolak pengajuan"
                                        className="size-11 sm:size-10"
                                    >
                                        <X
                                            className="size-4"
                                            aria-hidden="true"
                                        />
                                    </Button>
                                </TooltipTrigger>
                                <TooltipContent>Tolak pengajuan</TooltipContent>
                            </Tooltip>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>

            <Dialog
                open={open === 'edit'}
                onOpenChange={(value) => !value && close()}
            >
                <DialogContent className="max-h-[calc(100dvh-2rem)] gap-0 overflow-y-auto border-0 bg-card p-0 shadow-xl motion-reduce:animate-none! sm:max-w-md [&>button]:hidden">
                    <form onSubmit={submitEdit} className="flex flex-col">
                        <DialogHeader className="gap-1.5 px-5 pt-5 pr-14 pb-4 text-left sm:px-6 sm:pt-6 sm:pr-16">
                            <DialogTitle className="text-base leading-tight font-semibold tracking-tight sm:text-lg">
                                Koreksi penempatan
                            </DialogTitle>
                            <DialogDescription className="text-[13px] leading-relaxed">
                                Tempat magang tidak dapat diubah. Pergantian
                                guru/pembimbing berlaku untuk seluruh jurnal
                                pada penempatan ini, termasuk yang sudah
                                terkirim.
                            </DialogDescription>
                        </DialogHeader>

                        <DialogClose asChild>
                            <Button
                                type="button"
                                variant="ghost"
                                size="icon"
                                aria-label="Tutup dialog"
                                className="absolute top-2 right-2 size-11 rounded-lg text-muted-foreground hover:bg-accent hover:text-foreground sm:top-3 sm:right-3 sm:size-9"
                            >
                                <X className="size-4" aria-hidden="true" />
                            </Button>
                        </DialogClose>

                        <div className="space-y-4 px-5 sm:px-6">
                            <DateFields
                                data={edit.data}
                                setData={edit.setData}
                                errors={edit.errors}
                            />
                            <PersonSelect
                                label="Guru pembimbing"
                                value={edit.data.teacher_id}
                                items={teachers}
                                onChange={(value) =>
                                    edit.setData('teacher_id', value)
                                }
                                error={edit.errors.teacher_id}
                            />
                            <PersonSelect
                                label="Pembimbing lapangan"
                                value={edit.data.supervisor_id}
                                items={supervisors.filter(
                                    (item) =>
                                        item.place_id === selected?.place.id,
                                )}
                                onChange={(value) =>
                                    edit.setData('supervisor_id', value)
                                }
                                error={edit.errors.supervisor_id}
                            />
                        </div>

                        <DialogFooter className="flex-row items-center justify-end gap-2 px-5 pt-6 pb-5 sm:px-6 sm:pb-6">
                            <Tooltip>
                                <TooltipTrigger asChild>
                                    <Button
                                        type="submit"
                                        size="icon"
                                        disabled={edit.processing}
                                        aria-label={
                                            edit.processing
                                                ? 'Menyimpan...'
                                                : 'Simpan koreksi'
                                        }
                                        className="size-11 sm:size-10"
                                    >
                                        {edit.processing ? (
                                            <Loader2
                                                className="size-4 animate-spin motion-reduce:animate-none!"
                                                aria-hidden="true"
                                            />
                                        ) : (
                                            <Check
                                                className="size-4"
                                                aria-hidden="true"
                                            />
                                        )}
                                    </Button>
                                </TooltipTrigger>
                                <TooltipContent>Simpan koreksi</TooltipContent>
                            </Tooltip>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>

            <Dialog
                open={open === 'target'}
                onOpenChange={(value) => !value && close()}
            >
                <DialogContent className="max-h-[calc(100dvh-2rem)] gap-0 overflow-y-auto border-0 bg-card p-0 shadow-xl motion-reduce:animate-none! sm:max-w-sm [&>button]:hidden">
                    <form onSubmit={submitTarget} className="flex flex-col">
                        <DialogHeader className="gap-1.5 px-5 pt-5 pr-14 pb-4 text-left sm:px-6 sm:pt-6 sm:pr-16">
                            <DialogTitle className="text-base leading-tight font-semibold tracking-tight sm:text-lg">
                                Target jurnal
                            </DialogTitle>
                            <DialogDescription className="text-[13px] leading-relaxed">
                                {selected?.student.name} · target jumlah jurnal
                                tervalidasi. Progres bersifat informatif dan
                                tidak memblokir jurnal atau penilaian.
                            </DialogDescription>
                        </DialogHeader>

                        <DialogClose asChild>
                            <Button
                                type="button"
                                variant="ghost"
                                size="icon"
                                aria-label="Tutup dialog"
                                className="absolute top-2 right-2 size-11 rounded-lg text-muted-foreground hover:bg-accent hover:text-foreground sm:top-3 sm:right-3 sm:size-9"
                            >
                                <X className="size-4" aria-hidden="true" />
                            </Button>
                        </DialogClose>

                        <div className="space-y-4 px-5 sm:px-6">
                            <div className="space-y-1.5">
                                <Label
                                    htmlFor="journal-target"
                                    className="text-[13px] font-medium"
                                >
                                    Target jurnal
                                </Label>
                                <Input
                                    id="journal-target"
                                    type="number"
                                    inputMode="numeric"
                                    min={0}
                                    max={1000}
                                    value={targetForm.data.target}
                                    onChange={(event) =>
                                        targetForm.setData(
                                            'target',
                                            event.target.value,
                                        )
                                    }
                                    aria-invalid={Boolean(
                                        targetForm.errors.target,
                                    )}
                                    aria-describedby={
                                        targetForm.errors.target
                                            ? 'journal-target-error journal-target-help'
                                            : 'journal-target-help'
                                    }
                                    className={fieldInputClass}
                                />
                                {targetForm.errors.target && (
                                    <div className="flex items-start gap-1.5">
                                        <AlertCircle
                                            className="mt-px size-3.5 shrink-0 text-destructive"
                                            aria-hidden="true"
                                        />
                                        <InputError
                                            id="journal-target-error"
                                            message={targetForm.errors.target}
                                        />
                                    </div>
                                )}
                                <p
                                    id="journal-target-help"
                                    className="text-xs leading-relaxed text-muted-foreground"
                                >
                                    Isi 0 bila target belum ditetapkan.
                                </p>
                            </div>
                        </div>

                        <DialogFooter className="flex-row items-center justify-end gap-2 px-5 pt-6 pb-5 sm:px-6 sm:pb-6">
                            <Tooltip>
                                <TooltipTrigger asChild>
                                    <Button
                                        type="submit"
                                        size="icon"
                                        disabled={targetForm.processing}
                                        aria-label={
                                            targetForm.processing
                                                ? 'Menyimpan...'
                                                : 'Simpan target'
                                        }
                                        className="size-11 sm:size-10"
                                    >
                                        {targetForm.processing ? (
                                            <Loader2
                                                className="size-4 animate-spin motion-reduce:animate-none!"
                                                aria-hidden="true"
                                            />
                                        ) : (
                                            <Check
                                                className="size-4"
                                                aria-hidden="true"
                                            />
                                        )}
                                    </Button>
                                </TooltipTrigger>
                                <TooltipContent>Simpan target</TooltipContent>
                            </Tooltip>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>

            <Dialog
                open={open === 'detail'}
                onOpenChange={(value) => !value && close()}
            >
                <DialogContent className="max-h-[calc(100dvh-2rem)] gap-0 overflow-y-auto border-0 bg-card p-0 shadow-xl motion-reduce:animate-none! sm:max-w-md [&>button]:hidden">
                    <DialogHeader className="gap-1.5 px-5 pt-5 pr-14 pb-4 text-left sm:px-6 sm:pt-6 sm:pr-16">
                        <DialogTitle className="text-base leading-tight font-semibold tracking-tight sm:text-lg">
                            Detail penempatan
                        </DialogTitle>
                        <DialogDescription className="text-[13px] leading-relaxed">
                            Ringkasan penempatan {selected?.student.name}.
                        </DialogDescription>
                        <DialogClose asChild>
                            <Button
                                type="button"
                                variant="ghost"
                                size="icon"
                                aria-label="Tutup dialog"
                                className="absolute top-2 right-2 size-11 rounded-lg text-muted-foreground hover:bg-accent hover:text-foreground sm:top-3 sm:right-3 sm:size-9"
                            >
                                <X className="size-4" aria-hidden="true" />
                            </Button>
                        </DialogClose>
                    </DialogHeader>

                    {selected && (
                        <div className="space-y-4 px-5 pb-5 sm:px-6 sm:pb-6">
                            <div className="flex items-center gap-3">
                                <UserAvatar
                                    photoOnly
                                    user={{
                                        name: selected.student.name,
                                        avatar: selected.student.avatar,
                                    }}
                                    className="size-10 shrink-0"
                                />
                                <div className="min-w-0 flex-1">
                                    <p
                                        className="truncate text-[13px] font-medium"
                                        title={selected.student.name}
                                    >
                                        {selected.student.name}
                                    </p>
                                    <p
                                        className="truncate text-xs text-muted-foreground"
                                        title={selected.academic_year.name}
                                    >
                                        {selected.academic_year.name}
                                    </p>
                                </div>
                                <StatusBadge
                                    status={badgeStatus(selected.status)}
                                    label={
                                        statusLabel[selected.status] ??
                                        selected.status
                                    }
                                    showDot={false}
                                    className="shrink-0"
                                />
                            </div>

                            <dl className="grid grid-cols-2 gap-x-3 gap-y-3 rounded-lg bg-muted/60 px-3.5 py-3 text-xs">
                                <div className="min-w-0">
                                    <dt className="text-[11px] font-medium text-muted-foreground">
                                        Tempat PKL
                                    </dt>
                                    <dd
                                        className="font-medium break-words text-foreground"
                                        title={selected.place.name}
                                    >
                                        {selected.place.name}
                                    </dd>
                                </div>
                                <div className="min-w-0">
                                    <dt className="text-[11px] font-medium text-muted-foreground">
                                        Periode
                                    </dt>
                                    <dd className="font-medium break-words text-foreground">
                                        {formatDate(selected.start_date)} s/d{' '}
                                        {formatDate(selected.end_date)}
                                    </dd>
                                </div>
                                <div className="min-w-0">
                                    <dt className="text-[11px] font-medium text-muted-foreground">
                                        Guru pembimbing
                                    </dt>
                                    <dd className="font-medium break-words text-foreground">
                                        {selected.teacher?.name ?? '-'}
                                    </dd>
                                </div>
                                <div className="min-w-0">
                                    <dt className="text-[11px] font-medium text-muted-foreground">
                                        Pembimbing lapangan
                                    </dt>
                                    <dd className="font-medium break-words text-foreground">
                                        {selected.supervisor?.name ?? '-'}
                                    </dd>
                                </div>
                                <div className="min-w-0">
                                    <dt className="text-[11px] font-medium text-muted-foreground">
                                        Target jurnal
                                    </dt>
                                    <dd className="font-medium break-words text-foreground">
                                        {journalTargets[selected.id]
                                            ? `${journalTargets[selected.id]} jurnal`
                                            : 'Belum diatur'}
                                    </dd>
                                </div>
                            </dl>

                            {selected.note && (
                                <div className="space-y-0.5">
                                    <p className="text-[11px] font-medium text-muted-foreground">
                                        Catatan pengajuan
                                    </p>
                                    <p className="text-[13px] break-words whitespace-pre-wrap text-foreground">
                                        {selected.note}
                                    </p>
                                </div>
                            )}
                            {selected.decision_note && (
                                <div className="space-y-0.5">
                                    <p className="text-[11px] font-medium text-muted-foreground">
                                        Catatan keputusan
                                    </p>
                                    <p className="text-[13px] break-words whitespace-pre-wrap text-foreground">
                                        {selected.decision_note}
                                    </p>
                                </div>
                            )}
                        </div>
                    )}
                </DialogContent>
            </Dialog>
        </>
    );
}

function DateFields({
    data,
    setData,
    errors,
}: {
    data: { start_date: string; end_date: string };
    setData: (key: 'start_date' | 'end_date', value: string) => void;
    errors: Record<string, string | undefined>;
}) {
    return (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
                <Label htmlFor="start-date" className="text-[13px] font-medium">
                    Mulai
                </Label>
                <Input
                    id="start-date"
                    type="date"
                    value={data.start_date}
                    onChange={(event) =>
                        setData('start_date', event.target.value)
                    }
                    aria-invalid={Boolean(errors.start_date)}
                    aria-describedby={
                        errors.start_date ? 'start-date-error' : undefined
                    }
                    className={fieldInputClass}
                />
                {errors.start_date && (
                    <div className="flex items-start gap-1.5">
                        <AlertCircle
                            className="mt-px size-3.5 shrink-0 text-destructive"
                            aria-hidden="true"
                        />
                        <InputError
                            id="start-date-error"
                            message={errors.start_date}
                        />
                    </div>
                )}
            </div>
            <div className="space-y-1.5">
                <Label htmlFor="end-date" className="text-[13px] font-medium">
                    Selesai
                </Label>
                <Input
                    id="end-date"
                    type="date"
                    value={data.end_date}
                    onChange={(event) =>
                        setData('end_date', event.target.value)
                    }
                    aria-invalid={Boolean(errors.end_date)}
                    aria-describedby={
                        errors.end_date ? 'end-date-error' : undefined
                    }
                    className={fieldInputClass}
                />
                {errors.end_date && (
                    <div className="flex items-start gap-1.5">
                        <AlertCircle
                            className="mt-px size-3.5 shrink-0 text-destructive"
                            aria-hidden="true"
                        />
                        <InputError
                            id="end-date-error"
                            message={errors.end_date}
                        />
                    </div>
                )}
            </div>
        </div>
    );
}

function PersonSelect({
    label,
    value,
    items,
    onChange,
    error,
}: {
    label: string;
    value: string;
    items: Person[];
    onChange: (value: string) => void;
    error?: string;
}) {
    const id = useId();
    const errorId = `${id}-error`;

    return (
        <div className="space-y-1.5">
            <Label htmlFor={id} className="text-[13px] font-medium">
                {label}
            </Label>
            <Select value={value} onValueChange={onChange}>
                <SelectTrigger
                    id={id}
                    className={selectTriggerClass}
                    aria-invalid={Boolean(error)}
                    aria-describedby={error ? errorId : undefined}
                >
                    <SelectValue placeholder={`Pilih ${label.toLowerCase()}`} />
                </SelectTrigger>
                <SelectContent className="max-w-[calc(100vw-2rem)]">
                    {items.map((item) => (
                        <SelectItem key={item.id} value={String(item.id)}>
                            {item.name}
                        </SelectItem>
                    ))}
                </SelectContent>
            </Select>
            {error && (
                <div className="flex items-start gap-1.5">
                    <AlertCircle
                        className="mt-px size-3.5 shrink-0 text-destructive"
                        aria-hidden="true"
                    />
                    <InputError id={errorId} message={error} />
                </div>
            )}
        </div>
    );
}
