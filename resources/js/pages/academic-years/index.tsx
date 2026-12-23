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
import { RefreshDouble, Xmark } from 'iconoir-react';
import { MaskReveal } from '@/components/animata/text/mask-reveal';
import { HoldButton } from '@/components/kokonutui/hold-button';
import { StatusBadge } from '@/components/kokonutui/status-badge';
import { SmoothSwitch } from '@/components/kokonutui/smooth-switch';
import { DateWheelPicker } from '@/components/ui/date-wheel-picker';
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

    const renderYearActions = (year: AcademicYearRow) => {
        const isReferenced = year.students_count > 0;

        return (
            <>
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
                            aria-label={'Ubah ' + year.name + ' (terarsip)'}
                        >
                            <Pencil className="size-3.5" />
                        </Button>
                    </span>
                ) : (
                    <Tooltip>
                        <TooltipTrigger asChild>
                            <Button
                                variant="ghost"
                                size="icon"
                                className="size-8"
                                onClick={() => openEditDialog(year)}
                                aria-label={'Ubah ' + year.name}
                            >
                                <Pencil className="size-3.5" />
                            </Button>
                        </TooltipTrigger>
                        <TooltipContent>Ubah</TooltipContent>
                    </Tooltip>
                )}

                {year.archived_at ? (
                    <Tooltip>
                        <TooltipTrigger asChild>
                            <Button
                                variant="ghost"
                                size="icon"
                                className="size-8"
                                onClick={() => openAction('reopen', year)}
                                aria-label={'Buka arsip ' + year.name}
                            >
                                <ArchiveRestore className="size-3.5" />
                            </Button>
                        </TooltipTrigger>
                        <TooltipContent>Buka Arsip</TooltipContent>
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
                                'Arsipkan ' + year.name + ' (nonaktifkan dulu)'
                            }
                        >
                            <Archive className="size-3.5" />
                        </Button>
                    </span>
                ) : (
                    <Tooltip>
                        <TooltipTrigger asChild>
                            <Button
                                variant="ghost"
                                size="icon"
                                className="size-8"
                                onClick={() => openAction('archive', year)}
                                aria-label={'Arsipkan ' + year.name}
                            >
                                <Archive className="size-3.5" />
                            </Button>
                        </TooltipTrigger>
                        <TooltipContent>Arsipkan</TooltipContent>
                    </Tooltip>
                )}

                {isReferenced || year.archived_at ? (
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
                        onHoldComplete={() => handleDelete(year)}
                    >
                        Hapus
                    </HoldButton>
                )}
            </>
        );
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

                    {academicYears.length === 0 ? (
                        <div className="px-4 pb-4">
                            <Empty className="gap-3 p-6 md:p-6">
                                <EmptyHeader>
                                    <EmptyMedia variant="icon">
                                        <Calendar />
                                    </EmptyMedia>
                                    <EmptyTitle className="text-sm">
                                        Belum ada tahun ajaran
                                    </EmptyTitle>
                                    <EmptyDescription className="text-xs whitespace-normal">
                                        Tambahkan tahun ajaran pertama untuk
                                        mulai mengelola periode dan penempatan
                                        peserta.
                                    </EmptyDescription>
                                </EmptyHeader>
                                {can.manage && (
                                    <EmptyContent>
                                        <Tooltip>
                                            <TooltipTrigger asChild>
                                                <Button
                                                    size="icon"
                                                    className="size-8"
                                                    onClick={openCreateDialog}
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
                        </div>
                    ) : filtered.length === 0 ? (
                        <div className="px-4 pb-4">
                            <Empty className="gap-3 p-6 md:p-6">
                                <EmptyHeader>
                                    <EmptyMedia variant="icon">
                                        <Search />
                                    </EmptyMedia>
                                    <EmptyTitle className="text-sm">
                                        Tidak ada hasil
                                    </EmptyTitle>
                                    <EmptyDescription className="text-xs whitespace-normal">
                                        Tidak ada tahun ajaran yang cocok dengan
                                        &ldquo;{query}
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
                        </div>
                    ) : (
                        <>
                            <div className="hidden lg:block">
                                <Table>
                                    <TableHeader>
                                        <TableRow className="border-b-0! bg-muted/40 hover:bg-muted/40">
                                            <TableHead className="pl-4">
                                                Tahun Ajaran
                                            </TableHead>
                                            <TableHead>Periode</TableHead>
                                            <TableHead>Status</TableHead>
                                            <TableHead>Jumlah Siswa</TableHead>
                                            {can.manage && (
                                                <TableHead className="pr-4 text-right">
                                                    <span className="sr-only">
                                                        Aksi
                                                    </span>
                                                </TableHead>
                                            )}
                                        </TableRow>
                                    </TableHeader>
                                    <TableBody>
                                        {filtered.map((year) => {
                                            return (
                                                <TableRow
                                                    key={year.id}
                                                    className="border-b-0 transition-colors hover:bg-muted/40"
                                                >
                                                    <TableCell className="py-3 pl-4">
                                                        <span
                                                            className={
                                                                'block max-w-[200px] truncate font-medium' +
                                                                (year.archived_at
                                                                    ? ' text-muted-foreground'
                                                                    : '')
                                                            }
                                                            title={year.name}
                                                        >
                                                            {year.name}
                                                        </span>
                                                    </TableCell>
                                                    <TableCell className="py-3">
                                                        <div className="min-w-0">
                                                            {formatDate(
                                                                year.start_date,
                                                            )}{' '}
                                                            —{' '}
                                                            {formatDate(
                                                                year.end_date,
                                                            )}
                                                        </div>
                                                    </TableCell>
                                                    <TableCell className="py-3">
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
                                                    <TableCell className="py-3">
                                                        <div className="min-w-0">
                                                            <span className="tabular-nums">
                                                                {
                                                                    year.students_count
                                                                }
                                                            </span>{' '}
                                                            <span className="text-xs text-muted-foreground">
                                                                siswa
                                                            </span>
                                                        </div>
                                                    </TableCell>
                                                    {can.manage && (
                                                        <TableCell className="py-3 pr-4 text-right">
                                                            <div className="flex flex-wrap items-center justify-end gap-1">
                                                                {renderYearActions(
                                                                    year,
                                                                )}
                                                            </div>
                                                        </TableCell>
                                                    )}
                                                </TableRow>
                                            );
                                        })}
                                    </TableBody>
                                </Table>
                            </div>

                            <ul className="grid gap-3 md:grid-cols-2 lg:hidden">
                                {filtered.map((year) => (
                                    <li
                                        key={year.id}
                                        className="rounded-xl border border-border/60 bg-card p-3.5 sm:p-4"
                                    >
                                        <div className="flex items-start justify-between gap-2">
                                            <div className="min-w-0">
                                                <p
                                                    className={
                                                        year.archived_at
                                                            ? 'text-sm leading-snug font-semibold break-words text-muted-foreground'
                                                            : 'text-sm leading-snug font-semibold break-words'
                                                    }
                                                    title={year.name}
                                                >
                                                    {year.name}
                                                </p>
                                                <p className="mt-0.5 text-[11px] text-muted-foreground tabular-nums">
                                                    {formatDate(
                                                        year.start_date,
                                                    )}{' '}
                                                    —{' '}
                                                    {formatDate(year.end_date)}
                                                </p>
                                            </div>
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
                                                className="shrink-0"
                                            />
                                        </div>
                                        <div className="mt-3 rounded-lg bg-muted/30 p-2.5">
                                            <p className="text-[10px] font-medium tracking-wide text-muted-foreground uppercase">
                                                Jumlah siswa
                                            </p>
                                            <p className="mt-0.5 text-sm font-semibold tabular-nums">
                                                {year.students_count}{' '}
                                                <span className="text-xs font-normal text-muted-foreground">
                                                    siswa
                                                </span>
                                            </p>
                                        </div>
                                        {can.manage && (
                                            <div className="mt-3 flex flex-wrap items-center justify-end gap-1 border-t border-border/50 pt-3">
                                                {renderYearActions(year)}
                                            </div>
                                        )}
                                    </li>
                                ))}
                            </ul>
                        </>
                    )}
                </Card>
            </div>

            {/* Create / Edit Dialog */}
            <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
                <DialogContent className="flex max-h-[calc(100dvh-2rem)] flex-col gap-0 overflow-hidden rounded-xl border border-border/60 bg-card p-0 shadow-sm motion-reduce:animate-none! sm:max-w-[480px] [&>button]:hidden">
                    <form
                        onSubmit={handleSubmit}
                        className="flex min-h-0 flex-1 flex-col"
                    >
                        <DialogHeader className="shrink-0 gap-1 px-5 py-4 pr-14 text-left sm:px-6">
                            <DialogTitle className="text-base leading-tight font-semibold tracking-tight">
                                {editingYear
                                    ? 'Ubah Tahun Ajaran'
                                    : 'Tambah Tahun Ajaran'}
                            </DialogTitle>
                            <DialogDescription className="text-xs leading-relaxed text-muted-foreground">
                                {editingYear && editingYear.students_count > 0
                                    ? 'Tahun ajaran ini sudah memiliki relasi siswa. Nama dan periode terkunci.'
                                    : 'Atur periode tahun akademik untuk penempatan peserta.'}
                            </DialogDescription>
                        </DialogHeader>

                        <button
                            type="button"
                            aria-label="Tutup dialog"
                            onClick={() => setDialogOpen(false)}
                            className="absolute top-3 right-3 inline-flex size-8 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50 focus-visible:outline-none sm:top-3.5 sm:right-4"
                        >
                            <Xmark className="size-4" aria-hidden="true" />
                        </button>

                        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-5 pb-5 sm:px-6 sm:pb-6">
                            <div className="space-y-1.5">
                                <Label
                                    htmlFor="name"
                                    className="text-[13px] font-medium"
                                >
                                    Nama Tahun Ajaran{' '}
                                    <span className="text-destructive">*</span>
                                </Label>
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
                                    aria-invalid={Boolean(form.errors.name)}
                                    aria-describedby={
                                        form.errors.name
                                            ? 'ay-name-error'
                                            : undefined
                                    }
                                    className="h-10 border-foreground/50 bg-background text-sm shadow-none focus-visible:border-ring focus-visible:ring-ring/40 dark:border-foreground/40"
                                    required
                                    autoFocus
                                />
                                <InputError
                                    id="ay-name-error"
                                    message={form.errors.name}
                                />
                            </div>

                            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                                <div className="min-w-0 space-y-1.5">
                                    <Label
                                        htmlFor="start_date"
                                        className="text-[13px] font-medium"
                                    >
                                        Tanggal Mulai{' '}
                                        <span className="text-destructive">
                                            *
                                        </span>
                                    </Label>
                                    <DateWheelPicker
                                        id="start_date"
                                        value={form.data.start_date}
                                        onChange={(value) =>
                                            form.setData('start_date', value)
                                        }
                                        placeholder="Pilih tanggal mulai"
                                        disabled={Boolean(
                                            editingYear &&
                                            editingYear.students_count > 0,
                                        )}
                                        aria-invalid={Boolean(
                                            form.errors.start_date,
                                        )}
                                        aria-describedby={
                                            form.errors.start_date
                                                ? 'ay-start-error'
                                                : undefined
                                        }
                                        className="h-10 border-foreground/50 bg-background text-sm shadow-none focus-visible:border-ring focus-visible:ring-ring/40 data-[state=open]:border-ring data-[state=open]:ring-[3px] data-[state=open]:ring-ring/40 dark:border-foreground/40"
                                    />
                                    <InputError
                                        id="ay-start-error"
                                        message={form.errors.start_date}
                                    />
                                </div>
                                <div className="min-w-0 space-y-1.5">
                                    <Label
                                        htmlFor="end_date"
                                        className="text-[13px] font-medium"
                                    >
                                        Tanggal Selesai{' '}
                                        <span className="text-destructive">
                                            *
                                        </span>
                                    </Label>
                                    <DateWheelPicker
                                        id="end_date"
                                        value={form.data.end_date}
                                        onChange={(value) =>
                                            form.setData('end_date', value)
                                        }
                                        placeholder="Pilih tanggal selesai"
                                        min={form.data.start_date || undefined}
                                        disabled={Boolean(
                                            editingYear &&
                                            editingYear.students_count > 0,
                                        )}
                                        aria-invalid={Boolean(
                                            form.errors.end_date,
                                        )}
                                        aria-describedby={
                                            form.errors.end_date
                                                ? 'ay-end-error'
                                                : undefined
                                        }
                                        className="h-10 border-foreground/50 bg-background text-sm shadow-none focus-visible:border-ring focus-visible:ring-ring/40 data-[state=open]:border-ring data-[state=open]:ring-[3px] data-[state=open]:ring-ring/40 dark:border-foreground/40"
                                    />
                                    <InputError
                                        id="ay-end-error"
                                        message={form.errors.end_date}
                                    />
                                </div>
                            </div>

                            <div className="flex items-center justify-between gap-4 rounded-lg border border-border/60 bg-muted/20 px-3.5 py-3">
                                <div className="min-w-0 space-y-0.5">
                                    <Label
                                        htmlFor="is_active"
                                        className="cursor-pointer text-[13px] font-medium text-foreground"
                                    >
                                        Jadikan Tahun Ajaran Aktif
                                    </Label>
                                    <p className="text-xs leading-relaxed text-muted-foreground">
                                        Hanya satu tahun ajaran yang aktif dalam
                                        satu waktu.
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

                        <div className="flex shrink-0 items-center justify-end gap-2 border-t border-border/60 bg-background px-5 py-4 sm:px-6">
                            <Button
                                type="button"
                                variant="ghost"
                                disabled={form.processing}
                                onClick={() => setDialogOpen(false)}
                                className="h-9 px-3 text-sm text-muted-foreground hover:text-foreground"
                            >
                                Batal
                            </Button>
                            <Button
                                type="submit"
                                disabled={form.processing}
                                className="h-9 gap-2 px-4 text-sm"
                            >
                                {form.processing ? (
                                    <RefreshDouble
                                        className="size-4 animate-spin motion-reduce:animate-none"
                                        aria-hidden="true"
                                    />
                                ) : (
                                    <Check
                                        className="size-4"
                                        aria-hidden="true"
                                    />
                                )}
                                {form.processing ? 'Menyimpan...' : 'Simpan'}
                            </Button>
                        </div>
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
