import { useMemo, useState } from 'react';
import { Head, router } from '@inertiajs/react';
import {
    ChevronDown,
    ChevronLeft,
    ChevronRight,
    Eye,
    FileSpreadsheet,
    Filter,
    KeyRound,
    Pencil,
    Plus,
    RotateCcw,
    Search,
    Users,
    X,
} from 'lucide-react';
import { HoldButton } from '@/components/kokonutui/hold-button';
import { StatusBadge } from '@/components/kokonutui/status-badge';
import { UserAvatar } from '@/components/user-avatar';
import { GeneratedPasswordBanner } from '@/components/kokonutui/generated-password-banner';
import {
    AccountDetailDialog,
    type AccountDetailData,
} from '@/components/kokonutui/account-detail-dialog';
import { CreateStudentDialog } from '@/components/kokonutui/create-student-dialog';
import {
    ImportStudentsDialog,
    type ImportResult,
} from '@/components/kokonutui/import-students-dialog';
import { StudentForm, type StudentDetail } from '@/components/student-form';
import {
    useDebouncedValue,
    useInstantFilters,
} from '@/hooks/use-instant-filters';
import { useIsCompact } from '@/hooks/use-mobile';
import { cn } from '@/lib/utils';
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
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from '@/components/ui/table';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';

export type StudentItem = {
    id: number;
    name: string;
    nisn: string;
    nis: string | null;
    gender: 'L' | 'P';
    phone: string | null;
    avatar?: string | null;
    academic_year: { id: number; name: string; is_active: boolean };
    classroom: { id: number; name: string };
    major: { id: number; name: string };
    user: {
        id: number;
        username: string;
        email?: string | null;
        is_active: boolean;
        must_change_password?: boolean;
    } | null;
    placements?: Array<{
        id: number;
        status: string;
        start_date?: string;
        end_date?: string;
        place?: { id: number; name: string };
        teacher?: { id: number; name: string } | null;
        supervisor?: { id: number; name: string } | null;
    }>;
};

type PaginatedData<T> = {
    data: T[];
    current_page: number;
    last_page: number;
    per_page: number;
    total: number;
    links: { url: string | null; label: string; active: boolean }[];
};

type OptionItem = {
    id: number;
    name: string;
    is_active?: boolean;
};

type Props = {
    students: PaginatedData<StudentItem>;
    filters: {
        search: string;
        academic_year_id: string;
        classroom_id: string;
        major_id: string;
        placement_status?: string;
    };
    academicYears: OptionItem[];
    classrooms: OptionItem[];
    majors: OptionItem[];
    defaultAcademicYearId?: number;
    importResult?: ImportResult | null;
    can: {
        manage: boolean;
    };
    stats?: {
        belum_ditempatkan: number;
        diajukan: number;
        aktif: number;
        selesai: number;
        trends?: Record<
            'belum_ditempatkan' | 'diajukan' | 'aktif' | 'selesai',
            number[]
        >;
    };
};

export default function StudentsIndex({
    students,
    filters,
    academicYears,
    classrooms,
    majors,
    defaultAcademicYearId,
    importResult,
    can,
    stats,
}: Props) {
    const [search, setSearch] = useState(filters.search || '');
    const [academicYearId, setAcademicYearId] = useState(
        filters.academic_year_id || 'all',
    );
    const [classroomId, setClassroomId] = useState(
        filters.classroom_id || 'all',
    );
    const [majorId, setMajorId] = useState(filters.major_id || 'all');
    const [placementStatus, setPlacementStatus] = useState(
        filters.placement_status || 'all',
    );
    const [selectedAccount, setSelectedAccount] =
        useState<AccountDetailData | null>(null);
    const [accountDialogOpen, setAccountDialogOpen] = useState(false);
    const [createDialogOpen, setCreateDialogOpen] = useState(false);
    const [importDialogOpen, setImportDialogOpen] = useState(false);
    const [editingStudent, setEditingStudent] = useState<StudentDetail | null>(
        null,
    );

    const isCompact = useIsCompact();
    const [filterPanel, setFilterPanel] = useState<boolean | null>(null);
    const filterOpen = filterPanel ?? !isCompact;

    const statsTotalStudents = useMemo(() => {
        if (!stats) return 0;
        return (
            (stats.belum_ditempatkan ?? 0) +
            (stats.diajukan ?? 0) +
            (stats.aktif ?? 0) +
            (stats.selesai ?? 0)
        );
    }, [stats]);

    const handleShowAccount = (item: StudentItem) => {
        setSelectedAccount({
            name: item.name,
            avatar: item.avatar,
            username: item.user?.username ?? item.nisn,
            email: item.user?.email ?? null,
            role: 'Peserta PKL',
            is_active: item.user?.is_active ?? true,
            must_change_password: item.user?.must_change_password ?? false,
            nisn: item.nisn,
            nis: item.nis,
            gender: item.gender,
            phone: item.phone,
            classroom: item.classroom?.name,
            major: item.major?.name,
            academic_year: item.academic_year?.name,
            placements: item.placements,
        });
        setAccountDialogOpen(true);
    };

    const debouncedSearch = useDebouncedValue(search);
    useInstantFilters(
        '/students',
        {
            ...(debouncedSearch ? { search: debouncedSearch } : {}),
            ...(academicYearId !== 'all'
                ? { academic_year_id: academicYearId }
                : {}),
            ...(classroomId !== 'all' ? { classroom_id: classroomId } : {}),
            ...(majorId !== 'all' ? { major_id: majorId } : {}),
            ...(placementStatus !== 'all'
                ? { placement_status: placementStatus }
                : {}),
        },
        ['students', 'filters'],
    );

    const handleDelete = (student: StudentItem) => {
        router.delete(`/students/${student.id}`);
    };

    const handleResetPassword = (student: StudentItem) => {
        router.post(`/students/${student.id}/reset-password`);
    };

    const shareOfTotal = (value: number) =>
        statsTotalStudents > 0
            ? Math.round((value / statsTotalStudents) * 100)
            : 0;

    const activeFilterCount = [
        academicYearId,
        classroomId,
        majorId,
        placementStatus,
    ].filter((value) => value !== 'all').length;

    const hasFilters = Boolean(
        search.trim() ||
        academicYearId !== 'all' ||
        classroomId !== 'all' ||
        majorId !== 'all' ||
        placementStatus !== 'all',
    );

    const resetFilters = () => {
        setSearch('');
        setAcademicYearId('all');
        setClassroomId('all');
        setMajorId('all');
        setPlacementStatus('all');
    };

    const summaryItems = stats
        ? [
              {
                  key: 'belum_ditempatkan',
                  label: 'Belum Ditempatkan',
                  value: stats.belum_ditempatkan,
                  note: shareOfTotal(stats.belum_ditempatkan) + '% dari total',
                  dot: 'bg-amber-500',
                  tip: 'Peserta pada tahun ajaran terpilih yang belum memiliki pengajuan atau penempatan aktif.',
              },
              {
                  key: 'diajukan',
                  label: 'Menunggu Approval',
                  value: stats.diajukan,
                  note: shareOfTotal(stats.diajukan) + '% dari total',
                  dot: 'bg-sky-500',
                  tip: 'Pengajuan penempatan yang masih menunggu persetujuan.',
              },
              {
                  key: 'aktif',
                  label: 'Sedang Aktif',
                  value: stats.aktif,
                  note: shareOfTotal(stats.aktif) + '% dari total',
                  dot: 'bg-emerald-500',
                  tip: 'Peserta dengan penempatan yang sedang berjalan aktif.',
              },
              {
                  key: 'selesai',
                  label: 'Selesai Magang',
                  value: stats.selesai,
                  note: shareOfTotal(stats.selesai) + '% dari total',
                  dot: 'bg-indigo-500',
                  tip: 'Peserta yang telah menyelesaikan masa magang.',
              },
          ]
        : [];

    const renderPlacement = (item: StudentItem, mobile = false) => {
        const latest = item.placements?.[0];
        if (!latest) {
            return (
                <span className="text-xs text-muted-foreground">Belum ada</span>
            );
        }

        let badge;
        if (latest.status === 'aktif') {
            badge = (
                <StatusBadge status="active" label="Aktif" showDot={false} />
            );
        } else if (latest.status === 'diajukan') {
            badge = (
                <StatusBadge
                    status="warning"
                    label="Diajukan"
                    showDot={false}
                />
            );
        } else if (latest.status === 'selesai') {
            badge = (
                <StatusBadge
                    status="inactive"
                    label="Selesai"
                    showDot={false}
                />
            );
        } else {
            badge = (
                <StatusBadge
                    status="danger"
                    label={latest.status === 'ditolak' ? 'Ditolak' : 'Ditarik'}
                    showDot={false}
                />
            );
        }

        const placeName = latest.place?.name;
        return (
            <div className="flex min-w-0 flex-col items-start gap-0.5">
                {badge}
                {placeName && (
                    <span
                        className={cn(
                            'block truncate text-xs',
                            mobile ? 'max-w-full' : 'max-w-[140px]',
                            latest.status === 'aktif'
                                ? 'font-medium text-foreground'
                                : 'text-muted-foreground',
                        )}
                        title={placeName}
                    >
                        {placeName}
                    </span>
                )}
            </div>
        );
    };

    const renderActions = (item: StudentItem, mobile = false) => {
        const iconClass = mobile ? 'size-10' : 'size-8';
        const holdClass = mobile ? 'h-10 w-24 min-w-24' : 'h-8 w-24 min-w-24';

        return (
            <>
                <Tooltip>
                    <TooltipTrigger asChild>
                        <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => handleShowAccount(item)}
                            aria-label={'Lihat detail akun ' + item.name}
                            className={cn(
                                'text-sky-600 hover:bg-sky-500/10 hover:text-sky-700 dark:text-sky-400 dark:hover:bg-sky-500/10 dark:hover:text-sky-300',
                                iconClass,
                            )}
                        >
                            <Eye className="size-3.5" aria-hidden="true" />
                        </Button>
                    </TooltipTrigger>
                    <TooltipContent>Lihat detail akun</TooltipContent>
                </Tooltip>

                {can.manage && (
                    <>
                        <Tooltip>
                            <TooltipTrigger asChild>
                                <Button
                                    variant="ghost"
                                    size="icon"
                                    onClick={() => handleResetPassword(item)}
                                    aria-label={'Reset password ' + item.name}
                                    className={cn(
                                        'text-amber-600 hover:bg-amber-500/10 hover:text-amber-700 dark:text-amber-400 dark:hover:bg-amber-500/10 dark:hover:text-amber-300',
                                        iconClass,
                                    )}
                                >
                                    <KeyRound
                                        className="size-3.5"
                                        aria-hidden="true"
                                    />
                                </Button>
                            </TooltipTrigger>
                            <TooltipContent>Reset password</TooltipContent>
                        </Tooltip>

                        <Tooltip>
                            <TooltipTrigger asChild>
                                <Button
                                    variant="ghost"
                                    size="icon"
                                    aria-label={'Ubah ' + item.name}
                                    className={iconClass}
                                    onClick={() =>
                                        setEditingStudent({
                                            id: item.id,
                                            name: item.name,
                                            nisn: item.nisn,
                                            nis: item.nis,
                                            gender: item.gender,
                                            phone: item.phone,
                                            academic_year_id:
                                                item.academic_year.id,
                                            classroom_id: item.classroom.id,
                                            major_id: item.major.id,
                                            is_active:
                                                item.user?.is_active ?? true,
                                        })
                                    }
                                >
                                    <Pencil
                                        className="size-3.5"
                                        aria-hidden="true"
                                    />
                                </Button>
                            </TooltipTrigger>
                            <TooltipContent>Ubah data</TooltipContent>
                        </Tooltip>

                        <HoldButton
                            size="sm"
                            variant="red"
                            holdingLabel="..."
                            completeLabel="Dihapus"
                            className={holdClass}
                            onHoldComplete={() => handleDelete(item)}
                        >
                            Hapus
                        </HoldButton>
                    </>
                )}
            </>
        );
    };

    return (
        <>
            <Head title="Data Peserta PKL" />

            <div className="flex min-w-0 flex-1 flex-col gap-4 p-3 sm:p-4 md:p-5">
                <GeneratedPasswordBanner />

                <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
                    <div className="min-w-0 flex-1">
                        <h1 className="text-xl font-semibold tracking-tight sm:text-2xl">
                            <MaskReveal>Data Peserta PKL</MaskReveal>
                        </h1>
                        <p className="mt-1 max-w-[75ch] text-xs leading-relaxed text-muted-foreground sm:text-sm">
                            Kelola data siswa magang, status akun login, dan
                            pembagian kelas.
                        </p>
                    </div>

                    {can.manage && (
                        <div className="flex shrink-0 flex-wrap items-center gap-2">
                            <Tooltip>
                                <TooltipTrigger asChild>
                                    <Button
                                        type="button"
                                        variant="outline"
                                        size="icon"
                                        className="size-8"
                                        onClick={() =>
                                            setImportDialogOpen(true)
                                        }
                                        aria-label="Import Excel"
                                    >
                                        <FileSpreadsheet className="size-4" />
                                    </Button>
                                </TooltipTrigger>
                                <TooltipContent>Import Excel</TooltipContent>
                            </Tooltip>
                            <Tooltip>
                                <TooltipTrigger asChild>
                                    <Button
                                        type="button"
                                        size="icon"
                                        className="size-8"
                                        onClick={() =>
                                            setCreateDialogOpen(true)
                                        }
                                        aria-label="Tambah Peserta"
                                    >
                                        <Plus className="size-4" />
                                    </Button>
                                </TooltipTrigger>
                                <TooltipContent>Tambah Peserta</TooltipContent>
                            </Tooltip>
                        </div>
                    )}
                </div>

                <Card className="gap-0 overflow-hidden rounded-xl border border-border bg-card py-0 shadow-xs">
                    {stats && (
                        <div className="bg-muted px-3.5 py-3.5 sm:px-4">
                            <ul
                                aria-label="Ringkasan peserta PKL"
                                className="grid grid-cols-2 gap-x-3 gap-y-3 min-[480px]:grid-cols-4 sm:gap-x-4"
                            >
                                {summaryItems.map((item) => (
                                    <li key={item.key} className="min-w-0">
                                        <Tooltip>
                                            <TooltipTrigger asChild>
                                                <button
                                                    type="button"
                                                    aria-pressed={
                                                        placementStatus ===
                                                        item.key
                                                    }
                                                    onClick={() =>
                                                        setPlacementStatus(
                                                            placementStatus ===
                                                                item.key
                                                                ? 'all'
                                                                : item.key,
                                                        )
                                                    }
                                                    className={cn(
                                                        '-mx-1.5 -my-1 flex h-[calc(100%+0.5rem)] w-[calc(100%+0.75rem)] flex-col rounded-lg px-1.5 py-1 text-left transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring/50',
                                                        placementStatus ===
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
                                                            siswa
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
                                    {students.total}
                                </span>{' '}
                                peserta
                            </p>
                            <div className="flex min-w-0 flex-1 basis-56 items-center gap-2 sm:flex-none sm:basis-auto">
                                <div className="relative min-w-0 flex-1 sm:w-56 sm:flex-none">
                                    <Search
                                        className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground"
                                        aria-hidden="true"
                                    />
                                    <Input
                                        value={search}
                                        onChange={(e) =>
                                            setSearch(e.target.value)
                                        }
                                        aria-label="Cari peserta"
                                        placeholder="Cari nama, NISN, NIS..."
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
                            <div className="grid grid-cols-2 gap-2.5 px-3.5 pb-3 sm:gap-3 sm:px-4 lg:grid-cols-4">
                                <div className="min-w-0 space-y-1">
                                    <label
                                        htmlFor="students-filter-academic-year"
                                        className="text-[11px] font-medium text-muted-foreground"
                                    >
                                        Tahun Ajaran
                                    </label>
                                    <Select
                                        value={academicYearId}
                                        onValueChange={(val) =>
                                            setAcademicYearId(val)
                                        }
                                    >
                                        <SelectTrigger
                                            id="students-filter-academic-year"
                                            className="w-full gap-1 px-2 text-xs min-[380px]:gap-2 min-[380px]:px-3 min-[380px]:text-sm"
                                        >
                                            <SelectValue placeholder="Tahun Ajaran" />
                                        </SelectTrigger>
                                        <SelectContent>
                                            <SelectItem value="all">
                                                Semua T.A.
                                            </SelectItem>
                                            {academicYears.map((ay) => (
                                                <SelectItem
                                                    key={ay.id}
                                                    value={String(ay.id)}
                                                >
                                                    {ay.name}
                                                </SelectItem>
                                            ))}
                                        </SelectContent>
                                    </Select>
                                </div>

                                <div className="min-w-0 space-y-1">
                                    <label
                                        htmlFor="students-filter-classroom"
                                        className="text-[11px] font-medium text-muted-foreground"
                                    >
                                        Kelas
                                    </label>
                                    <Select
                                        value={classroomId}
                                        onValueChange={(val) =>
                                            setClassroomId(val)
                                        }
                                    >
                                        <SelectTrigger
                                            id="students-filter-classroom"
                                            className="w-full gap-1 px-2 text-xs min-[380px]:gap-2 min-[380px]:px-3 min-[380px]:text-sm"
                                        >
                                            <SelectValue placeholder="Kelas" />
                                        </SelectTrigger>
                                        <SelectContent>
                                            <SelectItem value="all">
                                                Semua Kelas
                                            </SelectItem>
                                            {classrooms.map((c) => (
                                                <SelectItem
                                                    key={c.id}
                                                    value={String(c.id)}
                                                >
                                                    {c.name}
                                                </SelectItem>
                                            ))}
                                        </SelectContent>
                                    </Select>
                                </div>

                                <div className="min-w-0 space-y-1">
                                    <label
                                        htmlFor="students-filter-major"
                                        className="text-[11px] font-medium text-muted-foreground"
                                    >
                                        Jurusan
                                    </label>
                                    <Select
                                        value={majorId}
                                        onValueChange={(val) => setMajorId(val)}
                                    >
                                        <SelectTrigger
                                            id="students-filter-major"
                                            className="w-full gap-1 px-2 text-xs min-[380px]:gap-2 min-[380px]:px-3 min-[380px]:text-sm"
                                        >
                                            <SelectValue placeholder="Jurusan" />
                                        </SelectTrigger>
                                        <SelectContent>
                                            <SelectItem value="all">
                                                Semua Jurusan
                                            </SelectItem>
                                            {majors.map((m) => (
                                                <SelectItem
                                                    key={m.id}
                                                    value={String(m.id)}
                                                >
                                                    {m.name}
                                                </SelectItem>
                                            ))}
                                        </SelectContent>
                                    </Select>
                                </div>

                                <div className="min-w-0 space-y-1">
                                    <label
                                        htmlFor="students-filter-placement"
                                        className="text-[11px] font-medium text-muted-foreground"
                                    >
                                        Status Penempatan
                                    </label>
                                    <Select
                                        value={placementStatus}
                                        onValueChange={(val) =>
                                            setPlacementStatus(val)
                                        }
                                    >
                                        <SelectTrigger
                                            id="students-filter-placement"
                                            className="w-full gap-1 px-2 text-xs min-[380px]:gap-2 min-[380px]:px-3 min-[380px]:text-sm"
                                        >
                                            <SelectValue placeholder="Status Penempatan" />
                                        </SelectTrigger>
                                        <SelectContent>
                                            <SelectItem value="all">
                                                Semua Status
                                            </SelectItem>
                                            <SelectItem value="belum_ditempatkan">
                                                Belum Ditempatkan
                                            </SelectItem>
                                            <SelectItem value="aktif">
                                                Sedang Aktif
                                            </SelectItem>
                                            <SelectItem value="diajukan">
                                                Menunggu Approval
                                            </SelectItem>
                                            <SelectItem value="selesai">
                                                Selesai Magang
                                            </SelectItem>
                                            <SelectItem value="ditolak">
                                                Ditolak / Ditarik
                                            </SelectItem>
                                        </SelectContent>
                                    </Select>
                                </div>

                                {activeFilterCount > 0 && (
                                    <div className="col-span-2 flex justify-end lg:col-span-4">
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

                    {students.data.length === 0 ? (
                        <Empty className="gap-3 rounded-none border-0 px-4 py-10 md:py-12">
                            <EmptyHeader>
                                <EmptyMedia variant="icon">
                                    {hasFilters ? <Search /> : <Users />}
                                </EmptyMedia>
                                <EmptyTitle className="text-base">
                                    {hasFilters
                                        ? 'Tidak ada hasil'
                                        : 'Belum ada peserta'}
                                </EmptyTitle>
                                <EmptyDescription className="text-xs leading-relaxed sm:text-sm">
                                    {hasFilters
                                        ? 'Tidak ada peserta yang cocok dengan pencarian atau filter.'
                                        : 'Tambahkan peserta PKL pertama atau impor dari Excel.'}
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
                                can.manage && (
                                    <EmptyContent>
                                        <Tooltip>
                                            <TooltipTrigger asChild>
                                                <Button
                                                    size="icon"
                                                    className="size-8"
                                                    onClick={() =>
                                                        setCreateDialogOpen(
                                                            true,
                                                        )
                                                    }
                                                    aria-label="Tambah Peserta"
                                                >
                                                    <Plus className="size-4" />
                                                </Button>
                                            </TooltipTrigger>
                                            <TooltipContent>
                                                Tambah Peserta
                                            </TooltipContent>
                                        </Tooltip>
                                    </EmptyContent>
                                )
                            )}
                        </Empty>
                    ) : (
                        <>
                            <div className="hidden lg:block">
                                <Table className="text-[13px]">
                                    <caption className="sr-only">
                                        Daftar peserta PKL
                                    </caption>
                                    <TableHeader>
                                        <TableRow className="border-b-0! bg-muted/40 hover:bg-muted/40">
                                            <TableHead className="h-8 pr-2 pl-4 text-xs">
                                                Peserta
                                            </TableHead>
                                            <TableHead className="h-8 px-2.5 text-xs">
                                                NISN / NIS
                                            </TableHead>
                                            <TableHead className="h-8 px-2.5 text-xs">
                                                Kelas & Jurusan
                                            </TableHead>
                                            <TableHead className="h-8 px-2.5 text-xs">
                                                Tahun Ajaran
                                            </TableHead>
                                            <TableHead className="h-8 px-2.5 text-xs">
                                                Status Penempatan
                                            </TableHead>
                                            <TableHead className="h-8 px-2.5 text-xs">
                                                Status Akun
                                            </TableHead>
                                            <TableHead className="h-8 pr-4 pl-2.5 text-right text-xs">
                                                <span className="sr-only">
                                                    Aksi
                                                </span>
                                            </TableHead>
                                        </TableRow>
                                    </TableHeader>
                                    <TableBody>
                                        {students.data.map((item) => {
                                            const userActive =
                                                item.user?.is_active ?? true;
                                            return (
                                                <TableRow
                                                    key={item.id}
                                                    className="border-b-0 transition-colors hover:bg-muted/40"
                                                >
                                                    <TableCell className="py-2.5 pr-2 pl-4">
                                                        <div className="flex items-center gap-2.5">
                                                            <UserAvatar
                                                                photoOnly
                                                                user={{
                                                                    name: item.name,
                                                                    avatar: item.avatar,
                                                                }}
                                                                className="size-8 shrink-0"
                                                            />
                                                            <div className="min-w-0">
                                                                <div className="font-medium break-words">
                                                                    {item.name}
                                                                </div>
                                                                <div className="text-xs text-muted-foreground">
                                                                    {item.gender ===
                                                                    'L'
                                                                        ? 'Laki-laki'
                                                                        : 'Perempuan'}
                                                                    {item.phone
                                                                        ? ' • ' +
                                                                          item.phone
                                                                        : ''}
                                                                </div>
                                                            </div>
                                                        </div>
                                                    </TableCell>
                                                    <TableCell className="px-2.5 py-2.5">
                                                        <div className="font-mono text-xs font-medium tabular-nums">
                                                            {item.nisn}
                                                        </div>
                                                        {item.nis && (
                                                            <div className="font-mono text-[11px] text-muted-foreground tabular-nums">
                                                                NIS {item.nis}
                                                            </div>
                                                        )}
                                                    </TableCell>
                                                    <TableCell className="px-2.5 py-2.5">
                                                        <div className="font-medium break-words">
                                                            {
                                                                item.classroom
                                                                    ?.name
                                                            }
                                                        </div>
                                                        <div className="text-xs break-words text-muted-foreground">
                                                            {item.major?.name}
                                                        </div>
                                                    </TableCell>
                                                    <TableCell className="px-2.5 py-2.5 text-xs text-muted-foreground tabular-nums">
                                                        {
                                                            item.academic_year
                                                                ?.name
                                                        }
                                                    </TableCell>
                                                    <TableCell className="px-2.5 py-2.5">
                                                        {renderPlacement(item)}
                                                    </TableCell>
                                                    <TableCell className="px-2.5 py-2.5">
                                                        <StatusBadge
                                                            status={
                                                                userActive
                                                                    ? 'active'
                                                                    : 'inactive'
                                                            }
                                                            label={
                                                                userActive
                                                                    ? 'Aktif'
                                                                    : 'Nonaktif'
                                                            }
                                                            showDot={false}
                                                        />
                                                    </TableCell>
                                                    <TableCell className="py-2.5 pr-4 pl-2.5 text-right">
                                                        <div className="flex items-center justify-end gap-1">
                                                            {renderActions(
                                                                item,
                                                            )}
                                                        </div>
                                                    </TableCell>
                                                </TableRow>
                                            );
                                        })}
                                    </TableBody>
                                </Table>
                            </div>

                            <ul className="grid gap-2 px-3 pb-3 sm:grid-cols-2 lg:hidden">
                                {students.data.map((item) => {
                                    const userActive =
                                        item.user?.is_active ?? true;
                                    return (
                                        <li
                                            key={item.id}
                                            className="min-w-0 rounded-lg bg-muted p-3"
                                        >
                                            <div className="flex items-start gap-2.5">
                                                <UserAvatar
                                                    photoOnly
                                                    user={{
                                                        name: item.name,
                                                        avatar: item.avatar,
                                                    }}
                                                    className="size-9 shrink-0"
                                                />
                                                <div className="min-w-0 flex-1">
                                                    <div className="flex flex-wrap items-start justify-between gap-x-2 gap-y-1">
                                                        <p className="min-w-0 text-sm leading-snug font-medium break-words">
                                                            {item.name}
                                                        </p>
                                                        <StatusBadge
                                                            status={
                                                                userActive
                                                                    ? 'active'
                                                                    : 'inactive'
                                                            }
                                                            label={
                                                                userActive
                                                                    ? 'Aktif'
                                                                    : 'Nonaktif'
                                                            }
                                                            showDot={false}
                                                            className="shrink-0"
                                                        />
                                                    </div>
                                                    <p className="mt-0.5 font-mono text-[11px] break-words text-muted-foreground tabular-nums">
                                                        NISN {item.nisn}
                                                        {item.nis
                                                            ? ' · NIS ' +
                                                              item.nis
                                                            : ''}
                                                    </p>
                                                    <p className="mt-0.5 text-xs text-muted-foreground">
                                                        {item.gender === 'L'
                                                            ? 'Laki-laki'
                                                            : 'Perempuan'}
                                                        {item.phone
                                                            ? ' • ' + item.phone
                                                            : ''}
                                                    </p>
                                                </div>
                                            </div>
                                            <dl className="mt-2.5 grid grid-cols-2 gap-x-3 gap-y-2 text-xs">
                                                <div className="min-w-0">
                                                    <dt className="text-[11px] font-medium text-muted-foreground">
                                                        Kelas & Jurusan
                                                    </dt>
                                                    <dd className="mt-0.5 font-medium break-words">
                                                        {item.classroom?.name}
                                                    </dd>
                                                    <dd className="break-words text-muted-foreground">
                                                        {item.major?.name}
                                                    </dd>
                                                </div>
                                                <div className="min-w-0">
                                                    <dt className="text-[11px] font-medium text-muted-foreground">
                                                        Tahun Ajaran
                                                    </dt>
                                                    <dd className="mt-0.5 tabular-nums">
                                                        {
                                                            item.academic_year
                                                                ?.name
                                                        }
                                                    </dd>
                                                </div>
                                                <div className="col-span-2 min-w-0">
                                                    <dt className="text-[11px] font-medium text-muted-foreground">
                                                        Status Penempatan
                                                    </dt>
                                                    <dd className="mt-1">
                                                        {renderPlacement(
                                                            item,
                                                            true,
                                                        )}
                                                    </dd>
                                                </div>
                                            </dl>
                                            <div className="mt-2.5 flex flex-wrap items-center justify-end gap-1">
                                                {renderActions(item, true)}
                                            </div>
                                        </li>
                                    );
                                })}
                            </ul>
                        </>
                    )}

                    {students.last_page > 1 && (
                        <div className="flex items-center justify-between gap-2 px-3 pt-1 pb-3 sm:px-4 sm:pb-4">
                            <p
                                className="min-w-0 text-[11px] text-muted-foreground tabular-nums sm:text-xs"
                                aria-live="polite"
                            >
                                Halaman{' '}
                                <span className="font-medium text-foreground">
                                    {students.current_page}
                                </span>{' '}
                                dari {students.last_page}
                                <span className="hidden sm:inline">
                                    {' '}
                                    · {students.total} peserta
                                </span>
                                <span className="sr-only sm:hidden">
                                    , {students.total} peserta
                                </span>
                            </p>
                            <Pagination
                                aria-label="Navigasi halaman peserta"
                                className="mx-0 w-auto shrink-0 justify-end"
                            >
                                <PaginationContent className="flex-nowrap gap-1">
                                    <PaginationItem>
                                        <PaginationLink
                                            href="#"
                                            aria-label="Halaman sebelumnya"
                                            aria-disabled={
                                                !students.links[0].url
                                            }
                                            className={cn(
                                                'size-8',
                                                !students.links[0].url &&
                                                    'pointer-events-none opacity-50',
                                            )}
                                            onClick={(event) => {
                                                event.preventDefault();
                                                if (students.links[0].url) {
                                                    router.get(
                                                        students.links[0].url,
                                                        {},
                                                        {
                                                            preserveState: true,
                                                            only: [
                                                                'students',
                                                                'filters',
                                                            ],
                                                        },
                                                    );
                                                }
                                            }}
                                        >
                                            <ChevronLeft aria-hidden="true" />
                                        </PaginationLink>
                                    </PaginationItem>
                                    {students.links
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
                                                                            'students',
                                                                            'filters',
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
                                                !students.links[
                                                    students.links.length - 1
                                                ].url
                                            }
                                            className={cn(
                                                'size-8',
                                                !students.links[
                                                    students.links.length - 1
                                                ].url &&
                                                    'pointer-events-none opacity-50',
                                            )}
                                            onClick={(event) => {
                                                event.preventDefault();
                                                const url =
                                                    students.links[
                                                        students.links.length -
                                                            1
                                                    ].url;
                                                if (url) {
                                                    router.get(
                                                        url,
                                                        {},
                                                        {
                                                            preserveState: true,
                                                            only: [
                                                                'students',
                                                                'filters',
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

            {/* Account Detail Dialog */}
            <AccountDetailDialog
                open={accountDialogOpen}
                onOpenChange={setAccountDialogOpen}
                account={selectedAccount}
            />

            {/* Import Students Dialog */}
            <ImportStudentsDialog
                open={importDialogOpen}
                onOpenChange={setImportDialogOpen}
                academicYears={academicYears}
                classrooms={classrooms}
                majors={majors}
                defaultAcademicYearId={defaultAcademicYearId}
                importResult={importResult}
            />

            {/* Create Student Dialog */}
            <CreateStudentDialog
                open={createDialogOpen}
                onOpenChange={setCreateDialogOpen}
                academicYears={academicYears}
                classrooms={classrooms}
                majors={majors}
                defaultAcademicYearId={defaultAcademicYearId}
            />

            <Dialog
                open={editingStudent !== null}
                onOpenChange={(open) => !open && setEditingStudent(null)}
            >
                <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
                    <DialogHeader>
                        <DialogTitle>Ubah peserta</DialogTitle>
                        <DialogDescription>
                            Perubahan nama dan NISN otomatis memperbarui akun
                            login siswa.
                        </DialogDescription>
                    </DialogHeader>
                    {editingStudent && (
                        <StudentForm
                            key={editingStudent.id}
                            student={editingStudent}
                            academicYears={academicYears}
                            classrooms={classrooms}
                            majors={majors}
                            onSuccess={() => setEditingStudent(null)}
                            onCancel={() => setEditingStudent(null)}
                        />
                    )}
                </DialogContent>
            </Dialog>
        </>
    );
}

StudentsIndex.layout = {
    breadcrumbs: [
        {
            title: 'Peserta PKL',
            href: '/students',
        },
    ],
};
