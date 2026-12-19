import { useMemo, useState } from 'react';
import { Head, router } from '@inertiajs/react';
import {
    AlertCircle,
    Briefcase,
    Calendar,
    CheckCircle2,
    ChevronLeft,
    ChevronRight,
    Clock,
    Eye,
    FileSpreadsheet,
    GraduationCap,
    KeyRound,
    Pencil,
    Plus,
    School,
    Search,
    Users,
    X,
} from 'lucide-react';
import { KpiStatCard } from '@/components/kpi-stat-strip';
import { HoldButton } from '@/components/kokonutui/hold-button';
import { StatusBadge } from '@/components/kokonutui/status-badge';
import { UserAvatar } from '@/components/user-avatar';
import { GeneratedPasswordBanner } from '@/components/kokonutui/generated-password-banner';
import { AccountDetailDialog, type AccountDetailData } from '@/components/kokonutui/account-detail-dialog';
import { CreateStudentDialog } from '@/components/kokonutui/create-student-dialog';
import { ImportStudentsDialog, type ImportResult } from '@/components/kokonutui/import-students-dialog';
import { StudentForm, type StudentDetail } from '@/components/student-form';
import { useDebouncedValue, useInstantFilters } from '@/hooks/use-instant-filters';
import { MaskReveal } from '@/components/animata/text/mask-reveal';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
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
    user: { id: number; username: string; email?: string | null; is_active: boolean; must_change_password?: boolean } | null;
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
        trends?: Record<'belum_ditempatkan' | 'diajukan' | 'aktif' | 'selesai', number[]>;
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
    const [academicYearId, setAcademicYearId] = useState(filters.academic_year_id || 'all');
    const [classroomId, setClassroomId] = useState(filters.classroom_id || 'all');
    const [majorId, setMajorId] = useState(filters.major_id || 'all');
    const [placementStatus, setPlacementStatus] = useState(filters.placement_status || 'all');
    const [selectedAccount, setSelectedAccount] = useState<AccountDetailData | null>(null);
    const [accountDialogOpen, setAccountDialogOpen] = useState(false);
    const [createDialogOpen, setCreateDialogOpen] = useState(false);
    const [importDialogOpen, setImportDialogOpen] = useState(false);
    const [editingStudent, setEditingStudent] = useState<StudentDetail | null>(null);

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
            ...(academicYearId !== 'all' ? { academic_year_id: academicYearId } : {}),
            ...(classroomId !== 'all' ? { classroom_id: classroomId } : {}),
            ...(majorId !== 'all' ? { major_id: majorId } : {}),
            ...(placementStatus !== 'all' ? { placement_status: placementStatus } : {}),
        },
        ['students', 'filters'],
    );

    const handleDelete = (student: StudentItem) => {
        router.delete(`/students/${student.id}`);
    };

    const handleResetPassword = (student: StudentItem) => {
        router.post(`/students/${student.id}/reset-password`);
    };

    return (
        <>
            <Head title="Data Peserta PKL" />

            <div className="flex min-w-0 flex-1 flex-col gap-4 p-4 md:p-5">
                <GeneratedPasswordBanner />

                <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="max-w-[68ch]">
                        <h1 className="text-xl font-semibold tracking-tight">
                            <MaskReveal>Data Peserta PKL</MaskReveal>
                        </h1>
                        <p className="mt-0.5 text-sm text-muted-foreground">
                            Kelola data siswa magang, status akun login, dan pembagian kelas.
                        </p>
                    </div>

                    {can.manage && (
                        <div className="flex items-center gap-2">
                            <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                className="gap-2"
                                onClick={() => setImportDialogOpen(true)}
                            >
                                <FileSpreadsheet className="size-4" />
                                Import Excel
                            </Button>
                            <Button
                                type="button"
                                size="sm"
                                onClick={() => setCreateDialogOpen(true)}
                            >
                                <Plus className="size-4" />
                                Tambah Peserta
                            </Button>
                        </div>
                    )}
                </div>

                {stats && (
                    <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
                        {([
                            { key: 'belum_ditempatkan', label: 'Belum Ditempatkan', icon: <AlertCircle className="size-3.5" />, valueClass: 'text-amber-600 dark:text-amber-400', tone: 'warn' as const, ringClass: 'ring-amber-500/40 [&>div]:border-amber-500/70', note: 'Perlu penempatan' },
                            { key: 'diajukan', label: 'Menunggu Approval', icon: <Clock className="size-3.5" />, valueClass: 'text-sky-600 dark:text-sky-400', tone: 'muted' as const, ringClass: 'ring-sky-500/40 [&>div]:border-sky-500/70', note: 'Pengajuan berjalan' },
                            { key: 'aktif', label: 'Sedang Aktif', icon: <Briefcase className="size-3.5" />, valueClass: 'text-emerald-600 dark:text-emerald-400', tone: 'good' as const, ringClass: 'ring-emerald-500/40 [&>div]:border-emerald-500/70', note: 'Tren 6 bulan terakhir' },
                            { key: 'selesai', label: 'Selesai Magang', icon: <CheckCircle2 className="size-3.5" />, valueClass: 'text-indigo-600 dark:text-indigo-400', tone: 'good' as const, ringClass: 'ring-indigo-500/40 [&>div]:border-indigo-500/70', note: 'Telah lulus PKL' },
                        ] as const).map((card) => (
                            <button
                                key={card.key}
                                type="button"
                                aria-pressed={placementStatus === card.key}
                                onClick={() => setPlacementStatus(placementStatus === card.key ? 'all' : card.key)}
                                className={`cursor-pointer rounded-xl text-left transition-shadow focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none [&>div]:h-full [&>div]:transition-colors ${
                                    placementStatus === card.key
                                        ? `ring-2 ${card.ringClass}`
                                        : '[&>div]:hover:bg-muted/40'
                                }`}
                            >
                                <KpiStatCard
                                    label={card.label}
                                    value={stats[card.key]}
                                    icon={card.icon}
                                    valueClass={card.valueClass}
                                    variant="sparkline"
                                    bars={stats.trends?.[card.key] ?? []}
                                    footerNote={card.note}
                                    footerValue={`${statsTotalStudents > 0 ? Math.round((stats[card.key] / statsTotalStudents) * 100) : 0}% dari total`}
                                    footerTone={card.tone}
                                />
                            </button>
                        ))}
                    </div>
                )}

                <Card className="gap-0 overflow-hidden rounded-xl border border-border bg-card py-0 shadow-xs">
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-4 py-2">
                        <p className="text-xs text-muted-foreground">
                            <span className="font-medium text-foreground tabular-nums">
                                {students.total}
                            </span>{' '}
                            peserta
                        </p>
                        <div className="flex flex-wrap items-center gap-2">
                            <div className="relative w-full sm:w-56">
                                <Search className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground" />
                                <Input
                                    value={search}
                                    onChange={(e) => setSearch(e.target.value)}
                                    aria-label="Cari peserta"
                                    placeholder="Cari nama, NISN, atau NIS..."
                                    className="h-8 pr-8 pl-8"
                                />
                                {search && (
                                    <button
                                        type="button"
                                        onClick={() => setSearch('')}
                                        aria-label="Hapus pencarian"
                                        className="absolute top-1/2 right-1 inline-flex size-6 -translate-y-1/2 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50 focus-visible:outline-none"
                                    >
                                        <X className="size-3.5" />
                                    </button>
                                )}
                            </div>
                    <div className="flex flex-wrap items-center gap-2">
                        <Select
                            value={academicYearId}
                            onValueChange={(val) => setAcademicYearId(val)}
                        >
                            <SelectTrigger className="h-8 w-[160px]">
                                <SelectValue placeholder="Tahun Ajaran" />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value="all">Semua T.A.</SelectItem>
                                {academicYears.map((ay) => (
                                    <SelectItem key={ay.id} value={String(ay.id)}>
                                        {ay.name}
                                    </SelectItem>
                                ))}
                            </SelectContent>
                        </Select>

                        <Select
                            value={classroomId}
                            onValueChange={(val) => setClassroomId(val)}
                        >
                            <SelectTrigger className="h-8 w-[150px]">
                                <SelectValue placeholder="Kelas" />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value="all">Semua Kelas</SelectItem>
                                {classrooms.map((c) => (
                                    <SelectItem key={c.id} value={String(c.id)}>
                                        {c.name}
                                    </SelectItem>
                                ))}
                            </SelectContent>
                        </Select>

                        <Select
                            value={majorId}
                            onValueChange={(val) => setMajorId(val)}
                        >
                            <SelectTrigger className="h-8 w-[180px]">
                                <SelectValue placeholder="Jurusan" />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value="all">Semua Jurusan</SelectItem>
                                {majors.map((m) => (
                                    <SelectItem key={m.id} value={String(m.id)}>
                                        {m.name}
                                    </SelectItem>
                                ))}
                            </SelectContent>
                        </Select>

                        <Select
                            value={placementStatus}
                            onValueChange={(val) => setPlacementStatus(val)}
                        >
                            <SelectTrigger className="h-8 w-[185px]">
                                <SelectValue placeholder="Status Penempatan" />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value="all">Semua Penempatan</SelectItem>
                                <SelectItem value="belum_ditempatkan">Belum Ditempatkan</SelectItem>
                                <SelectItem value="aktif">Sedang Aktif</SelectItem>
                                <SelectItem value="diajukan">Menunggu Approval</SelectItem>
                                <SelectItem value="selesai">Selesai Magang</SelectItem>
                                <SelectItem value="ditolak">Ditolak / Ditarik</SelectItem>
                            </SelectContent>
                        </Select>
                    </div>
                </div>

                    </div>
                    <Table>
                        <TableHeader>
                            <TableRow className="border-b border-border bg-muted/40 hover:bg-muted/40">
                                <TableHead className="pl-4">Peserta</TableHead>
                                <TableHead>NISN / NIS</TableHead>
                                <TableHead>Kelas & Jurusan</TableHead>
                                <TableHead>Tahun Ajaran</TableHead>
                                <TableHead className="w-[190px]">Status Penempatan</TableHead>
                                <TableHead>Status Akun</TableHead>
                                <TableHead className="pr-4 text-right">
                                    <span className="sr-only">Aksi</span>
                                </TableHead>
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {students.data.length === 0 ? (
                                <TableRow>
                                    <TableCell
                                        colSpan={7}
                                        className="px-4 py-2"
                                    >
                                        {students.total === 0 ? (
                                            <Empty className="gap-3 p-6 md:p-6">
                                                <EmptyHeader>
                                                    <EmptyMedia variant="icon">
                                                        <Users />
                                                    </EmptyMedia>
                                                    <EmptyTitle className="text-sm">
                                                        Belum ada peserta
                                                    </EmptyTitle>
                                                    <EmptyDescription className="text-xs whitespace-normal">
                                                        Tambahkan peserta PKL pertama atau impor dari Excel.
                                                    </EmptyDescription>
                                                </EmptyHeader>
                                                {can.manage && (
                                                    <EmptyContent>
                                                        <Button
                                                            size="sm"
                                                            onClick={() => setCreateDialogOpen(true)}
                                                        >
                                                            <Plus className="size-4" />
                                                            Tambah Peserta
                                                        </Button>
                                                    </EmptyContent>
                                                )}
                                            </Empty>
                                        ) : (
                                            <Empty className="gap-3 p-6 md:p-6">
                                                <EmptyHeader>
                                                    <EmptyMedia variant="icon">
                                                        <Search />
                                                    </EmptyMedia>
                                                    <EmptyTitle className="text-sm">
                                                        Tidak ada hasil
                                                    </EmptyTitle>
                                                    <EmptyDescription className="text-xs whitespace-normal">
                                                        Tidak ada peserta yang cocok dengan pencarian atau filter.
                                                    </EmptyDescription>
                                                </EmptyHeader>
                                                <EmptyContent>
                                                    <Button
                                                        size="sm"
                                                        variant="outline"
                                                        onClick={() => {
                                                            setSearch('');
                                                            setAcademicYearId('all');
                                                            setClassroomId('all');
                                                            setMajorId('all');
                                                            setPlacementStatus('all');
                                                        }}
                                                    >
                                                        <X className="size-4" />
                                                        Reset filter
                                                    </Button>
                                                </EmptyContent>
                                            </Empty>
                                        )}
                                    </TableCell>
                                </TableRow>
                            ) : (
                                students.data.map((item) => {
                                    const userActive = item.user?.is_active ?? true;
                                    return (
                                        <TableRow key={item.id} className="transition-colors hover:bg-muted/30">
                                            <TableCell className="pl-4">
                                                <div className="flex items-center gap-3">
                                                    <UserAvatar photoOnly user={{ name: item.name, avatar: item.avatar }} className="size-9 shrink-0" />
                                                    <div className="min-w-0">
                                                        <div className="font-semibold text-foreground">
                                                            {item.name}
                                                        </div>
                                                        <div className="text-xs text-muted-foreground">
                                                            {item.gender === 'L' ? 'Laki-laki' : 'Perempuan'}
                                                            {item.phone ? ` • ${item.phone}` : ''}
                                                        </div>
                                                    </div>
                                                </div>
                                            </TableCell>
                                            <TableCell>
                                                <div className="font-mono text-sm font-medium">
                                                    {item.nisn}
                                                </div>
                                                {item.nis && (
                                                    <div className="text-xs text-muted-foreground font-mono">
                                                        NIS: {item.nis}
                                                    </div>
                                                )}
                                            </TableCell>
                                            <TableCell>
                                                <div className="flex items-center gap-1.5 text-sm font-medium">
                                                    <School className="size-3.5 text-muted-foreground" />
                                                    <span>{item.classroom?.name}</span>
                                                </div>
                                                <div className="flex items-center gap-1.5 text-xs text-muted-foreground mt-0.5">
                                                    <GraduationCap className="size-3.5" />
                                                    <span>{item.major?.name}</span>
                                                </div>
                                            </TableCell>
                                            <TableCell>
                                                <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                                                    <Calendar className="size-3.5" />
                                                    <span>{item.academic_year?.name}</span>
                                                </div>
                                            </TableCell>
                                            <TableCell className="w-[190px]">
                                                {(() => {
                                                    const latest = item.placements?.[0];
                                                    if (!latest) {
                                                        return (
                                                            <span className="inline-flex items-center rounded-md border border-dashed border-border px-2 py-0.5 text-xs text-muted-foreground">
                                                                Belum ada
                                                            </span>
                                                        );
                                                    }
                                                    if (latest.status === 'aktif') {
                                                        return (
                                                            <div className="flex flex-col items-start gap-0.5">
                                                                <StatusBadge status="active" label="Aktif" showDot={false} />
                                                                <span className="w-full truncate text-xs font-medium text-foreground" title={latest.place?.name}>
                                                                    {latest.place?.name}
                                                                </span>
                                                            </div>
                                                        );
                                                    }
                                                    if (latest.status === 'diajukan') {
                                                        return (
                                                            <div className="flex flex-col items-start gap-0.5">
                                                                <StatusBadge status="warning" label="Diajukan" showDot={false} />
                                                                <span className="w-full truncate text-xs text-muted-foreground" title={latest.place?.name}>
                                                                    {latest.place?.name}
                                                                </span>
                                                            </div>
                                                        );
                                                    }
                                                    if (latest.status === 'selesai') {
                                                        return (
                                                            <div className="flex flex-col items-start gap-0.5">
                                                                <StatusBadge status="inactive" label="Selesai" showDot={false} />
                                                                <span className="w-full truncate text-xs text-muted-foreground" title={latest.place?.name}>
                                                                    {latest.place?.name}
                                                                </span>
                                                            </div>
                                                        );
                                                    }
                                                    return (
                                                        <div className="flex flex-col items-start gap-0.5">
                                                            <StatusBadge status="danger" label={latest.status === 'ditolak' ? 'Ditolak' : 'Ditarik'} showDot={false} />
                                                            <span className="w-full truncate text-xs text-muted-foreground" title={latest.place?.name}>
                                                                {latest.place?.name}
                                                            </span>
                                                        </div>
                                                    );
                                                })()}
                                            </TableCell>
                                            <TableCell>
                                                <StatusBadge
                                                    status={userActive ? 'active' : 'inactive'}
                                                    label={userActive ? 'Aktif' : 'Nonaktif'}
                                                    showDot={false}
                                                />
                                            </TableCell>
                                            <TableCell className="text-right">
                                                <div className="flex items-center justify-end gap-1.5">
                                                    <Tooltip>
                                                        <TooltipTrigger asChild>
                                                            <Button
                                                                variant="ghost"
                                                                size="icon"
                                                                onClick={() => handleShowAccount(item)}
                                                                aria-label={`Lihat detail akun ${item.name}`}
                                                                className="size-8 text-sky-600 hover:text-sky-700 hover:bg-sky-500/10"
                                                            >
                                                                <Eye className="size-3.5" />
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
                                                                        aria-label={`Reset password ${item.name}`}
                                                                        className="size-8 text-amber-600 hover:text-amber-700 hover:bg-amber-500/10"
                                                                    >
                                                                        <KeyRound className="size-3.5" />
                                                                    </Button>
                                                                </TooltipTrigger>
                                                                <TooltipContent>Reset password</TooltipContent>
                                                            </Tooltip>

                                                            <Tooltip>
                                                                <TooltipTrigger asChild>
                                                                    <Button
                                                                        variant="ghost"
                                                                        size="icon"
                                                                        aria-label={`Ubah ${item.name}`}
                                                                        className="size-8"
                                                                onClick={() =>
                                                                    setEditingStudent({
                                                                        id: item.id,
                                                                        name: item.name,
                                                                        nisn: item.nisn,
                                                                        nis: item.nis,
                                                                        gender: item.gender,
                                                                        phone: item.phone,
                                                                        academic_year_id: item.academic_year.id,
                                                                        classroom_id: item.classroom.id,
                                                                        major_id: item.major.id,
                                                                        is_active: item.user?.is_active ?? true,
                                                                    })
                                                                }
                                                            >
                                                                <Pencil className="size-3.5" />
                                                                    </Button>
                                                                </TooltipTrigger>
                                                                <TooltipContent>Ubah data</TooltipContent>
                                                            </Tooltip>

                                                            <HoldButton
                                                                size="sm"
                                                                variant="red"
                                                                holdingLabel="..."
                                                                completeLabel="Dihapus"
                                                                onHoldComplete={() => handleDelete(item)}
                                                            >
                                                                Hapus
                                                            </HoldButton>
                                                        </>
                                                    )}
                                                </div>
                                            </TableCell>
                                        </TableRow>
                                    );
                                })
                            )}
                        </TableBody>
                    </Table>

                    {students.last_page > 1 && (
                        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border px-4 py-2">
                            <p className="text-xs text-muted-foreground">
                                Menampilkan{' '}
                                <span className="font-medium text-foreground tabular-nums">
                                    {students.data.length}
                                </span>{' '}
                                dari{' '}
                                <span className="font-medium text-foreground tabular-nums">
                                    {students.total}
                                </span>{' '}
                                peserta
                            </p>
                            <Pagination
                                aria-label="Navigasi halaman peserta"
                                className="mx-0 w-auto justify-end"
                            >
                                <PaginationContent>
                                    <PaginationItem>
                                        <PaginationLink
                                            href="#"
                                            aria-label="Halaman sebelumnya"
                                            aria-disabled={!students.links[0].url}
                                            className={
                                                !students.links[0].url
                                                    ? 'pointer-events-none size-8 opacity-50'
                                                    : 'size-8'
                                            }
                                            onClick={(event) => {
                                                event.preventDefault();
                                                if (students.links[0].url) {
                                                    router.get(students.links[0].url, {}, { preserveState: true, only: ['students', 'filters'] });
                                                }
                                            }}
                                        >
                                            <ChevronLeft aria-hidden="true" />
                                        </PaginationLink>
                                    </PaginationItem>
                                    {students.links.slice(1, -1).map((link, idx) => {
                                        const label = link.label.replace(/<[^>]*>/g, '').trim();
                                        return label.includes('...') || label.includes('…') ? (
                                            <PaginationItem key={idx}>
                                                <PaginationEllipsis />
                                            </PaginationItem>
                                        ) : (
                                            <PaginationItem key={idx}>
                                                <PaginationLink
                                                    href="#"
                                                    isActive={link.active}
                                                    aria-label={`Halaman ${label}`}
                                                    className="size-8 tabular-nums"
                                                    onClick={(event) => {
                                                        event.preventDefault();
                                                        if (link.url) {
                                                            router.get(link.url, {}, { preserveState: true, only: ['students', 'filters'] });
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
                                                !students.links[students.links.length - 1].url
                                            }
                                            className={
                                                !students.links[students.links.length - 1].url
                                                    ? 'pointer-events-none size-8 opacity-50'
                                                    : 'size-8'
                                            }
                                            onClick={(event) => {
                                                event.preventDefault();
                                                const url =
                                                    students.links[students.links.length - 1].url;
                                                if (url) {
                                                    router.get(url, {}, { preserveState: true, only: ['students', 'filters'] });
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
                                Perubahan nama dan NISN otomatis memperbarui akun login siswa.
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
            </div>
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
