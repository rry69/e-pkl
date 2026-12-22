import { useMemo, useState } from 'react';
import { Head, router, useForm } from '@inertiajs/react';
import {
    AlertCircle,
    Archive,
    ArchiveRestore,
    Calendar,
    Check,
    Loader2,
    Lock,
    Pencil,
    Plus,
    Search,
    X,
} from 'lucide-react';
import { MaskReveal } from '@/components/animata/text/mask-reveal';
import { HoldButton } from '@/components/kokonutui/hold-button';
import { StatusBadge } from '@/components/kokonutui/status-badge';
import { SmoothSwitch } from '@/components/kokonutui/smooth-switch';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import {
    Empty,
    EmptyContent,
    EmptyDescription,
    EmptyHeader,
    EmptyMedia,
    EmptyTitle,
} from '@/components/ui/empty';
import {
    Tooltip,
    TooltipContent,
    TooltipTrigger,
} from '@/components/ui/tooltip';
import { Card } from '@/components/ui/card';
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from '@/components/ui/table';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import InputError from '@/components/input-error';
import { KpiStatCard } from '@/components/kpi-stat-strip';

export type AcademicYearRow = {
    id: number;
    name: string;
    start_date: string;
    end_date: string;
    is_active: boolean;
    archived_at: string | null;
    students_count: number;
    active_placements_count: number;
};

type Props = {
    academicYears: AcademicYearRow[];
    settings: {
        auto_deactivate: boolean;
    };
    can: {
        manage: boolean;
    };
};

export default function AcademicYearsIndex({
    academicYears,
    settings,
    can,
}: Props) {
    const [dialogOpen, setDialogOpen] = useState(false);
    const [editingYear, setEditingYear] = useState<AcademicYearRow | null>(
        null,
    );
    const [actionYear, setActionYear] = useState<AcademicYearRow | null>(null);
    const [actionMode, setActionMode] = useState<'archive' | 'reopen'>(
        'archive',
    );
    const [query, setQuery] = useState('');
    const reasonForm = useForm({ reason: '' });

    const form = useForm({
        name: '',
        start_date: '',
        end_date: '',
        is_active: false,
    });

    const filtered = useMemo(() => {
        const q = query.trim().toLowerCase();
        if (!q) {
            return academicYears;
        }
        return academicYears.filter((item) =>
            item.name.toLowerCase().includes(q),
        );
    }, [academicYears, query]);

    const activeCount = academicYears.filter(
        (item) => item.is_active && !item.archived_at,
    ).length;
    const archivedCount = academicYears.filter(
        (item) => item.archived_at,
    ).length;
    const activeYear =
        academicYears.find((item) => item.is_active && !item.archived_at) ??
        null;
    const totalActivePlacements = academicYears.reduce(
        (sum, item) => sum + item.active_placements_count,
        0,
    );
    const archivedActivePlacements = academicYears
        .filter((item) => item.archived_at)
        .reduce((sum, item) => sum + item.active_placements_count, 0);
    const activeYearSharePct =
        totalActivePlacements > 0 && activeYear
            ? Math.round(
                  (activeYear.active_placements_count / totalActivePlacements) *
                      100,
              )
            : 0;

    const openCreateDialog = () => {
        setEditingYear(null);
        form.reset();
        form.clearErrors();
        setDialogOpen(true);
    };

    const openEditDialog = (year: AcademicYearRow) => {
        setEditingYear(year);
        form.setData({
            name: year.name,
            start_date: year.start_date.substring(0, 10),
            end_date: year.end_date.substring(0, 10),
            is_active: Boolean(year.is_active),
        });
        form.clearErrors();
        setDialogOpen(true);
    };

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        if (editingYear) {
            form.patch(`/academic-years/${editingYear.id}`, {
                onSuccess: () => setDialogOpen(false),
            });
        } else {
            form.post('/academic-years', {
                onSuccess: () => setDialogOpen(false),
            });
        }
    };

    const handleDelete = (year: AcademicYearRow) => {
        router.delete(`/academic-years/${year.id}`);
    };

    const openAction = (mode: 'archive' | 'reopen', year: AcademicYearRow) => {
        setActionMode(mode);
        setActionYear(year);
        reasonForm.reset();
        reasonForm.clearErrors();
    };

    const submitAction = (e: React.FormEvent) => {
        e.preventDefault();
        if (!actionYear) {
            return;
        }
        reasonForm.patch(`/academic-years/${actionYear.id}/${actionMode}`, {
            preserveScroll: true,
            onSuccess: () => {
                setActionYear(null);
                reasonForm.reset();
            },
        });
    };

    const handleAutoDeactivate = (checked: boolean) => {
        router.patch(
            '/academic-years/settings',
            { auto_deactivate: checked },
            { preserveScroll: true },
        );
    };

    const formatDate = (dateStr: string) => {
        try {
            return new Intl.DateTimeFormat('id-ID', {
                day: 'numeric',
                month: 'short',
                year: 'numeric',
            }).format(new Date(dateStr));
        } catch {
            return dateStr;
        }
    };

    return (
        <>
            <Head title="Manajemen Tahun Ajaran" />

            <div className="flex min-w-0 flex-1 flex-col gap-4 p-4 md:p-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="max-w-[68ch]">
                        <h1 className="text-xl font-semibold tracking-tight">
                            <MaskReveal>Tahun Ajaran</MaskReveal>
                        </h1>
                        <p className="mt-0.5 text-sm text-muted-foreground">
                            Kelola periode akademik dan status aktif untuk
                            penempatan peserta.
                        </p>
                    </div>

                    {can.manage && (
                        <Tooltip>
                            <TooltipTrigger asChild>
                                <Button
                                    onClick={openCreateDialog}
                                    size="icon"
                                    className="size-8"
                                    aria-label="Tambah Tahun Ajaran"
                                >
                                    <Plus className="size-4" />
                                </Button>
                            </TooltipTrigger>
                            <TooltipContent>Tambah Tahun Ajaran</TooltipContent>
                        </Tooltip>
                    )}
                </div>

                <div className="grid grid-cols-1 gap-3 min-[480px]:grid-cols-2 xl:grid-cols-4">
                    <KpiStatCard
                        label="Total Tahun Ajaran"
                        tip={`Total seluruh tahun ajaran yang terdaftar di sistem. Saat ini ada ${academicYears.length} tahun ajaran: ${activeCount} sedang berjalan dan ${archivedCount} sudah diarsipkan. Grafik garis di bawah: satu titik untuk setiap tahun ajaran sesuai urutan di tabel, dan tinggi titik menunjukkan penempatan berstatus Diajukan atau Aktif pada tahun ajaran tersebut.`}
                        value={academicYears.length}
                        unit="tahun"
                        variant="sparkline"
                        bars={academicYears.map(
                            (item) => item.active_placements_count,
                        )}
                        footerNote="semua tahun ajaran"
                        footerValue={`${activeCount} berjalan`}
                        footerTone={activeCount > 0 ? 'good' : 'muted'}
                    />
                    <KpiStatCard
                        label="Tahun Berjalan"
                        tip={`Tahun ajaran yang sedang berstatus aktif dan menjadi acuan penempatan peserta: ${activeYear?.name ?? 'belum ada tahun ajaran aktif'}. Cincin di kanan menunjukkan proporsi penempatan aktif pada tahun berjalan dari seluruh penempatan aktif.`}
                        value={activeYear?.name ?? '—'}
                        variant="donut"
                        chartTone="good"
                        percent={activeYearSharePct}
                        bars={academicYears
                            .filter((item) => !item.archived_at)
                            .map((item) => item.active_placements_count)}
                        footerNote="tahun ajaran aktif"
                        footerValue={
                            activeYear ? 'sedang berjalan' : 'belum diatur'
                        }
                        footerTone={activeYear ? 'good' : 'warn'}
                    />
                    <KpiStatCard
                        label="Terarsip"
                        tip={`Tahun ajaran yang sudah diarsipkan dan tidak lagi dipakai untuk penempatan baru. Ada ${archivedCount} tahun ajaran terarsip, dan ${archivedActivePlacements} penempatan di dalamnya masih berstatus Diajukan atau Aktif. Grafik bar di kanan: satu bar untuk setiap tahun ajaran terarsip sesuai urutan di tabel, tingginya penempatan berstatus Diajukan atau Aktif pada tahun tersebut.`}
                        value={archivedCount}
                        variant="bars"
                        bars={academicYears
                            .filter((item) => item.archived_at)
                            .map((item) => item.active_placements_count)}
                        footerNote="tahun diarsipkan"
                        footerValue={
                            archivedActivePlacements > 0
                                ? `${archivedActivePlacements} penempatan aktif`
                                : 'tidak ada penempatan aktif'
                        }
                        footerTone={
                            archivedActivePlacements > 0 ? 'warn' : 'muted'
                        }
                    />
                    <KpiStatCard
                        label="Penempatan Aktif"
                        tip={`Total penempatan berstatus Diajukan atau Aktif di semua tahun ajaran. ${activeYear?.active_placements_count ?? 0} di antaranya berada di tahun berjalan (${activeYear?.name ?? 'belum ada tahun aktif'}). Bar proporsi di bawah menunjukkan bagian penempatan aktif yang berada di tahun berjalan dari seluruh penempatan aktif.`}
                        value={totalActivePlacements}
                        variant="share"
                        percent={activeYearSharePct}
                        unit="penempatan"
                        bars={academicYears.map(
                            (item) => item.active_placements_count,
                        )}
                        footerNote="diajukan + aktif"
                        footerValue={`${activeYear?.active_placements_count ?? 0} di tahun berjalan`}
                        footerTone={
                            activeYear && activeYear.active_placements_count > 0
                                ? 'good'
                                : 'muted'
                        }
                    />
                </div>

                {can.manage && (
                    <div className="flex items-center justify-between gap-4 rounded-lg bg-muted/50 px-4 py-3">
                        <div className="min-w-0 space-y-0.5">
                            <Label
                                htmlFor="auto_deactivate"
                                className="cursor-pointer text-sm font-medium"
                            >
                                Nonaktifkan tahun ajaran sebelumnya secara
                                otomatis
                            </Label>
                            <p className="max-w-2xl text-xs text-muted-foreground">
                                Saat tahun ajaran lain diaktifkan, tahun ajaran
                                yang sedang aktif dinonaktifkan otomatis. Jika
                                dimatikan, tahun ajaran lain harus dinonaktifkan
                                manual terlebih dulu.
                            </p>
                        </div>
                        <div className="shrink-0">
                            <SmoothSwitch
                                id="auto_deactivate"
                                checked={settings.auto_deactivate}
                                onCheckedChange={handleAutoDeactivate}
                            />
                        </div>
                    </div>
                )}

                <Card className="gap-0 overflow-hidden rounded-xl border border-border bg-card py-0 shadow-xs">
                    <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3">
                        <p className="flex flex-wrap items-center gap-x-5 gap-y-1 text-xs text-muted-foreground">
                            {query.trim() ? (
                                <span>
                                    <span className="font-medium text-foreground tabular-nums">
                                        {filtered.length}
                                    </span>{' '}
                                    dari{' '}
                                    <span className="font-medium text-foreground tabular-nums">
                                        {academicYears.length}
                                    </span>{' '}
                                    data
                                </span>
                            ) : (
                                <>
                                    <span>
                                        <span className="font-medium text-foreground tabular-nums">
                                            {academicYears.length}
                                        </span>{' '}
                                        tahun ajaran
                                    </span>
                                    <span>
                                        <span className="font-medium text-foreground tabular-nums">
                                            {activeCount}
                                        </span>{' '}
                                        aktif
                                    </span>
                                    <span>
                                        <span className="font-medium text-foreground tabular-nums">
                                            {archivedCount}
                                        </span>{' '}
                                        arsip
                                    </span>
                                </>
                            )}
                        </p>
                        <div className="relative w-full sm:w-56">
                            <Search className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground" />
                            <Input
                                value={query}
                                onChange={(e) => setQuery(e.target.value)}
                                aria-label="Cari tahun ajaran"
                                placeholder="Cari tahun ajaran..."
                                className="h-8 pr-8 pl-8"
                            />
                            {query && (
                                <button
                                    type="button"
                                    onClick={() => setQuery('')}
                                    aria-label="Hapus pencarian"
                                    className="absolute top-1/2 right-1 inline-flex size-6 -translate-y-1/2 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50 focus-visible:outline-none"
                                >
                                    <X className="size-3.5" />
                                </button>
                            )}
                        </div>
                    </div>

                    <Table className="max-lg:block">
                        <TableHeader className="max-lg:hidden">
                            <TableRow className="border-b-0! bg-muted/40 hover:bg-muted/40">
                                <TableHead className="pl-4">
                                    Tahun Ajaran
                                </TableHead>
                                <TableHead>Periode</TableHead>
                                <TableHead>Status</TableHead>
                                <TableHead>Jumlah Siswa</TableHead>
                                {can.manage && (
                                    <TableHead className="pr-4 text-right">
                                        <span className="sr-only">Aksi</span>
                                    </TableHead>
                                )}
                            </TableRow>
                        </TableHeader>
                        <TableBody className="max-lg:block">
                            {academicYears.length === 0 ? (
                                <TableRow className="border-b-0 max-lg:block">
                                    <TableCell
                                        colSpan={can.manage ? 5 : 4}
                                        className="px-4 py-3 max-lg:block max-lg:w-full max-lg:py-2"
                                    >
                                        <Empty className="gap-3 p-6 md:p-6">
                                            <EmptyHeader>
                                                <EmptyMedia variant="icon">
                                                    <Calendar />
                                                </EmptyMedia>
                                                <EmptyTitle className="text-sm">
                                                    Belum ada tahun ajaran
                                                </EmptyTitle>
                                                <EmptyDescription className="text-xs whitespace-normal">
                                                    Tambahkan tahun ajaran
                                                    pertama untuk mulai
                                                    mengelola periode dan
                                                    penempatan peserta.
                                                </EmptyDescription>
                                            </EmptyHeader>
                                            {can.manage && (
                                                <EmptyContent>
                                                    <Tooltip>
                                                        <TooltipTrigger asChild>
                                                            <Button
                                                                size="icon"
                                                                className="size-8"
                                                                onClick={
                                                                    openCreateDialog
                                                                }
                                                                aria-label="Tambah Tahun Ajaran"
                                                            >
                                                                <Plus className="size-4" />
                                                            </Button>
                                                        </TooltipTrigger>
                                                        <TooltipContent>
                                                            Tambah Tahun Ajaran
                                                        </TooltipContent>
                                                    </Tooltip>
                                                </EmptyContent>
                                            )}
                                        </Empty>
                                    </TableCell>
                                </TableRow>
                            ) : filtered.length === 0 ? (
                                <TableRow className="border-b-0 max-lg:block">
                                    <TableCell
                                        colSpan={can.manage ? 5 : 4}
                                        className="px-4 py-3 max-lg:block max-lg:w-full max-lg:py-2"
                                    >
                                        <Empty className="gap-3 p-6 md:p-6">
                                            <EmptyHeader>
                                                <EmptyMedia variant="icon">
                                                    <Search />
                                                </EmptyMedia>
                                                <EmptyTitle className="text-sm">
                                                    Tidak ada hasil
                                                </EmptyTitle>
                                                <EmptyDescription className="text-xs whitespace-normal">
                                                    Tidak ada tahun ajaran yang
                                                    cocok dengan &ldquo;{query}
                                                    &rdquo;.
                                                </EmptyDescription>
                                            </EmptyHeader>
                                            <EmptyContent>
                                                <Button
                                                    variant="ghost"
                                                    size="sm"
                                                    onClick={() => setQuery('')}
                                                >
                                                    Hapus pencarian
                                                </Button>
                                            </EmptyContent>
                                        </Empty>
                                    </TableCell>
                                </TableRow>
                            ) : (
                                filtered.map((year) => {
                                    const isReferenced =
                                        year.students_count > 0;
                                    return (
                                        <TableRow
                                            key={year.id}
                                            className="border-b-0 transition-colors hover:bg-muted/40 max-lg:mx-2 max-lg:my-2 max-lg:block max-lg:rounded-lg max-lg:bg-muted max-lg:px-2 max-lg:py-3 max-lg:hover:bg-muted"
                                        >
                                            <TableCell className="py-3 pl-4 max-lg:block max-lg:w-full max-lg:px-0 max-lg:pt-0 max-lg:pb-1">
                                                <span
                                                    className={
                                                        'block max-w-[200px] truncate font-medium max-lg:max-w-none max-lg:break-words max-lg:whitespace-normal' +
                                                        (year.archived_at
                                                            ? ' text-muted-foreground'
                                                            : '')
                                                    }
                                                    title={year.name}
                                                >
                                                    {year.name}
                                                </span>
                                            </TableCell>
                                            <TableCell className="py-3 max-lg:grid max-lg:grid-cols-[5.5rem_minmax(0,1fr)] max-lg:items-start max-lg:gap-x-3 max-lg:px-0 max-lg:py-1.5 max-lg:whitespace-normal">
                                                <span className="text-xs font-medium text-muted-foreground lg:hidden">
                                                    Periode
                                                </span>
                                                <div className="min-w-0">
                                                    {formatDate(
                                                        year.start_date,
                                                    )}{' '}
                                                    —{' '}
                                                    {formatDate(year.end_date)}
                                                </div>
                                            </TableCell>
                                            <TableCell className="py-3 max-lg:grid max-lg:grid-cols-[5.5rem_minmax(0,1fr)] max-lg:items-start max-lg:gap-x-3 max-lg:px-0 max-lg:py-1.5 max-lg:whitespace-normal">
                                                <span className="text-xs font-medium text-muted-foreground lg:hidden">
                                                    Status
                                                </span>
                                                <div className="min-w-0">
                                                    <StatusBadge
                                                        status={
                                                            year.archived_at
                                                                ? 'warning'
                                                                : year.is_active
                                                                  ? 'active'
                                                                  : 'inactive'
                                                        }
                                                        label={
                                                            year.archived_at
                                                                ? 'Arsip'
                                                                : year.is_active
                                                                  ? 'Aktif'
                                                                  : 'Nonaktif'
                                                        }
                                                        showDot={false}
                                                    />
                                                </div>
                                            </TableCell>
                                            <TableCell className="py-3 max-lg:grid max-lg:grid-cols-[5.5rem_minmax(0,1fr)] max-lg:items-start max-lg:gap-x-3 max-lg:px-0 max-lg:py-1.5 max-lg:whitespace-normal">
                                                <span className="text-xs font-medium text-muted-foreground lg:hidden">
                                                    Jumlah siswa
                                                </span>
                                                <div className="min-w-0">
                                                    <span className="tabular-nums">
                                                        {year.students_count}
                                                    </span>{' '}
                                                    <span className="text-xs text-muted-foreground">
                                                        siswa
                                                    </span>
                                                </div>
                                            </TableCell>
                                            {can.manage && (
                                                <TableCell className="py-3 pr-4 text-right max-lg:mt-3 max-lg:flex max-lg:flex-wrap max-lg:items-center max-lg:gap-2 max-lg:px-0 max-lg:pt-0 max-lg:pb-0 max-lg:text-left">
                                                    <div className="flex flex-wrap items-center justify-end gap-1 max-lg:justify-start">
                                                        {year.archived_at ? (
                                                            <span
                                                                className="inline-flex"
                                                                title="Tahun ajaran terarsip tidak dapat diubah — buka arsip terlebih dahulu"
                                                            >
                                                                <Button
                                                                    variant="ghost"
                                                                    size="icon"
                                                                    className="size-8"
                                                                    disabled
                                                                    aria-label={
                                                                        'Ubah ' +
                                                                        year.name +
                                                                        ' (terarsip)'
                                                                    }
                                                                >
                                                                    <Pencil className="size-3.5" />
                                                                </Button>
                                                            </span>
                                                        ) : (
                                                            <Tooltip>
                                                                <TooltipTrigger
                                                                    asChild
                                                                >
                                                                    <Button
                                                                        variant="ghost"
                                                                        size="icon"
                                                                        className="size-8"
                                                                        onClick={() =>
                                                                            openEditDialog(
                                                                                year,
                                                                            )
                                                                        }
                                                                        aria-label={
                                                                            'Ubah ' +
                                                                            year.name
                                                                        }
                                                                    >
                                                                        <Pencil className="size-3.5" />
                                                                    </Button>
                                                                </TooltipTrigger>
                                                                <TooltipContent>
                                                                    Ubah
                                                                </TooltipContent>
                                                            </Tooltip>
                                                        )}

                                                        {year.archived_at ? (
                                                            <Tooltip>
                                                                <TooltipTrigger
                                                                    asChild
                                                                >
                                                                    <Button
                                                                        variant="ghost"
                                                                        size="icon"
                                                                        className="size-8"
                                                                        onClick={() =>
                                                                            openAction(
                                                                                'reopen',
                                                                                year,
                                                                            )
                                                                        }
                                                                        aria-label={
                                                                            'Buka arsip ' +
                                                                            year.name
                                                                        }
                                                                    >
                                                                        <ArchiveRestore className="size-3.5" />
                                                                    </Button>
                                                                </TooltipTrigger>
                                                                <TooltipContent>
                                                                    Buka Arsip
                                                                </TooltipContent>
                                                            </Tooltip>
                                                        ) : year.is_active ? (
                                                            <span
                                                                className="inline-flex"
                                                                title="Nonaktifkan tahun ajaran sebelum diarsipkan"
                                                            >
                                                                <Button
                                                                    variant="ghost"
                                                                    size="icon"
                                                                    className="size-8"
                                                                    disabled
                                                                    aria-label={
                                                                        'Arsipkan ' +
                                                                        year.name +
                                                                        ' (nonaktifkan dulu)'
                                                                    }
                                                                >
                                                                    <Archive className="size-3.5" />
                                                                </Button>
                                                            </span>
                                                        ) : (
                                                            <Tooltip>
                                                                <TooltipTrigger
                                                                    asChild
                                                                >
                                                                    <Button
                                                                        variant="ghost"
                                                                        size="icon"
                                                                        className="size-8"
                                                                        onClick={() =>
                                                                            openAction(
                                                                                'archive',
                                                                                year,
                                                                            )
                                                                        }
                                                                        aria-label={
                                                                            'Arsipkan ' +
                                                                            year.name
                                                                        }
                                                                    >
                                                                        <Archive className="size-3.5" />
                                                                    </Button>
                                                                </TooltipTrigger>
                                                                <TooltipContent>
                                                                    Arsipkan
                                                                </TooltipContent>
                                                            </Tooltip>
                                                        )}

                                                        {isReferenced ||
                                                        year.archived_at ? (
                                                            <span
                                                                className="inline-flex h-8 w-28 shrink-0 items-center justify-center gap-1 text-xs font-medium text-amber-600 dark:text-amber-400"
                                                                title={
                                                                    year.archived_at
                                                                        ? 'Tahun ajaran terarsip tidak dapat dihapus'
                                                                        : 'Data terkait ada, histori terkunci'
                                                                }
                                                            >
                                                                <Lock className="size-3.5" />
                                                                Terkunci
                                                            </span>
                                                        ) : (
                                                            <HoldButton
                                                                className="w-28 shrink-0"
                                                                size="sm"
                                                                variant="red"
                                                                holdingLabel="Tahan..."
                                                                completeLabel="Dihapus"
                                                                onHoldComplete={() =>
                                                                    handleDelete(
                                                                        year,
                                                                    )
                                                                }
                                                            >
                                                                Hapus
                                                            </HoldButton>
                                                        )}
                                                    </div>
                                                </TableCell>
                                            )}
                                        </TableRow>
                                    );
                                })
                            )}
                        </TableBody>
                    </Table>
                </Card>
            </div>

            {/* Create / Edit Dialog */}
            <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
                <DialogContent className="sm:max-w-md">
                    <form onSubmit={handleSubmit} className="space-y-3">
                        <DialogHeader>
                            <DialogTitle>
                                {editingYear
                                    ? 'Ubah Tahun Ajaran'
                                    : 'Tambah Tahun Ajaran'}
                            </DialogTitle>
                            <DialogDescription>
                                {editingYear && editingYear.students_count > 0
                                    ? 'Tahun ajaran ini sudah memiliki data relasi siswa. Nama dan rentang tanggal terkunci.'
                                    : 'Isi periode tahun akademik sekolah.'}
                            </DialogDescription>
                        </DialogHeader>

                        <div className="space-y-3">
                            <div className="space-y-1.5">
                                <Label htmlFor="name">Nama Tahun Ajaran</Label>
                                <Input
                                    id="name"
                                    placeholder="Contoh: 2026/2027"
                                    value={form.data.name}
                                    onChange={(e) =>
                                        form.setData('name', e.target.value)
                                    }
                                    disabled={Boolean(
                                        editingYear &&
                                        editingYear.students_count > 0,
                                    )}
                                    required
                                    autoFocus
                                />
                                <InputError message={form.errors.name} />
                            </div>

                            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                                <div className="space-y-1.5">
                                    <Label htmlFor="start_date">
                                        Tanggal Mulai
                                    </Label>
                                    <Input
                                        id="start_date"
                                        type="date"
                                        value={form.data.start_date}
                                        onChange={(e) =>
                                            form.setData(
                                                'start_date',
                                                e.target.value,
                                            )
                                        }
                                        disabled={Boolean(
                                            editingYear &&
                                            editingYear.students_count > 0,
                                        )}
                                        required
                                    />
                                    <InputError
                                        message={form.errors.start_date}
                                    />
                                </div>
                                <div className="space-y-1.5">
                                    <Label htmlFor="end_date">
                                        Tanggal Selesai
                                    </Label>
                                    <Input
                                        id="end_date"
                                        type="date"
                                        value={form.data.end_date}
                                        onChange={(e) =>
                                            form.setData(
                                                'end_date',
                                                e.target.value,
                                            )
                                        }
                                        disabled={Boolean(
                                            editingYear &&
                                            editingYear.students_count > 0,
                                        )}
                                        required
                                    />
                                    <InputError
                                        message={form.errors.end_date}
                                    />
                                </div>
                            </div>

                            <div className="flex items-center justify-between gap-4 rounded-md bg-muted/40 px-3 py-2.5">
                                <div className="space-y-0.5">
                                    <Label
                                        htmlFor="is_active"
                                        className="cursor-pointer text-sm font-medium"
                                    >
                                        Jadikan Tahun Ajaran Aktif
                                    </Label>
                                    <p className="text-xs text-muted-foreground">
                                        Hanya satu tahun ajaran yang boleh aktif
                                        dalam satu waktu.
                                    </p>
                                </div>
                                <SmoothSwitch
                                    id="is_active"
                                    checked={form.data.is_active}
                                    onCheckedChange={(checked) =>
                                        form.setData('is_active', checked)
                                    }
                                />
                            </div>
                            <InputError message={form.errors.is_active} />
                        </div>

                        <DialogFooter className="flex-row justify-end gap-2">
                            <Tooltip>
                                <TooltipTrigger asChild>
                                    <Button
                                        type="button"
                                        variant="outline"
                                        size="icon"
                                        className="size-8"
                                        onClick={() => setDialogOpen(false)}
                                        aria-label="Batal"
                                    >
                                        <X className="size-4" />
                                    </Button>
                                </TooltipTrigger>
                                <TooltipContent>Batal</TooltipContent>
                            </Tooltip>
                            <Tooltip>
                                <TooltipTrigger asChild>
                                    <Button
                                        type="submit"
                                        size="icon"
                                        className="size-8"
                                        disabled={form.processing}
                                        aria-label={
                                            form.processing
                                                ? 'Menyimpan...'
                                                : 'Simpan'
                                        }
                                    >
                                        {form.processing ? (
                                            <Loader2 className="size-4 animate-spin" />
                                        ) : (
                                            <Check className="size-4" />
                                        )}
                                    </Button>
                                </TooltipTrigger>
                                <TooltipContent>
                                    {form.processing
                                        ? 'Menyimpan...'
                                        : 'Simpan'}
                                </TooltipContent>
                            </Tooltip>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>

            {/* Archive / Reopen Dialog */}
            <Dialog
                open={actionYear !== null}
                onOpenChange={(open) => {
                    if (!open) setActionYear(null);
                }}
            >
                <DialogContent className="sm:max-w-md">
                    <form onSubmit={submitAction} className="space-y-3">
                        <DialogHeader>
                            <DialogTitle>
                                {actionMode === 'archive'
                                    ? 'Arsipkan Tahun Ajaran'
                                    : 'Buka Kembali Arsip'}
                            </DialogTitle>
                            <DialogDescription>
                                {actionMode === 'archive'
                                    ? `Tahun ajaran ${actionYear?.name ?? ''} menjadi read-only dan tidak dapat diubah sampai arsipnya dibuka kembali.`
                                    : `Data tahun ajaran ${actionYear?.name ?? ''} dapat diubah kembali setelah arsipnya dibuka.`}
                            </DialogDescription>
                        </DialogHeader>

                        {actionMode === 'archive' &&
                            actionYear &&
                            actionYear.active_placements_count > 0 && (
                                <Alert className="border-amber-500/30 bg-amber-500/10 px-3 py-2 text-amber-800 dark:text-amber-300">
                                    <AlertCircle />
                                    <AlertDescription className="text-xs text-amber-800 dark:text-amber-200">
                                        Masih ada{' '}
                                        {actionYear.active_placements_count}{' '}
                                        penempatan berstatus diajukan/aktif pada
                                        tahun ajaran ini. Pastikan proses
                                        tersebut sudah selesai sebelum
                                        mengarsipkan.
                                    </AlertDescription>
                                </Alert>
                            )}

                        <div className="space-y-1.5">
                            <Label htmlFor="action_reason">
                                Alasan{' '}
                                {actionMode === 'reopen' ? (
                                    <span className="text-destructive">*</span>
                                ) : (
                                    <span className="font-normal text-muted-foreground">
                                        (opsional)
                                    </span>
                                )}
                            </Label>
                            <Input
                                id="action_reason"
                                value={reasonForm.data.reason}
                                onChange={(e) =>
                                    reasonForm.setData('reason', e.target.value)
                                }
                                placeholder={
                                    actionMode === 'reopen'
                                        ? 'Contoh: koreksi tanggal periode'
                                        : 'Contoh: periode selesai'
                                }
                                autoFocus
                            />
                            <InputError message={reasonForm.errors.reason} />
                        </div>

                        <DialogFooter className="gap-2 sm:gap-0">
                            <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                onClick={() => setActionYear(null)}
                            >
                                Batal
                            </Button>
                            <Button
                                type="submit"
                                size="sm"
                                disabled={
                                    reasonForm.processing ||
                                    (actionMode === 'reopen' &&
                                        !reasonForm.data.reason.trim())
                                }
                            >
                                {reasonForm.processing ? (
                                    <>
                                        <Loader2 className="size-4 animate-spin" />
                                        Menyimpan...
                                    </>
                                ) : actionMode === 'archive' ? (
                                    'Arsipkan'
                                ) : (
                                    'Buka Arsip'
                                )}
                            </Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>
        </>
    );
}

AcademicYearsIndex.layout = {
    breadcrumbs: [
        {
            title: 'Tahun Ajaran',
            href: '/academic-years',
        },
    ],
};
