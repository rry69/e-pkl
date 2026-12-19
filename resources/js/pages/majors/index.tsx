import { useMemo, useState } from 'react';
import { Head, router, useForm } from '@inertiajs/react';
import {
    GraduationCap,
    Loader2,
    Pencil,
    Plus,
    Search,
    X,
    AlertCircle,
    Lock,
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

export type MajorRow = {
    id: number;
    name: string;
    is_active: boolean;
    students_count: number;
};

type Props = {
    majors: MajorRow[];
    can: {
        manage: boolean;
    };
};

export default function MajorsIndex({ majors, can }: Props) {
    const [dialogOpen, setDialogOpen] = useState(false);
    const [editingMajor, setEditingMajor] = useState<MajorRow | null>(null);
    const [query, setQuery] = useState('');

    const form = useForm({
        name: '',
        is_active: true,
    });

    const filtered = useMemo(() => {
        const q = query.trim().toLowerCase();
        if (!q) {
            return majors;
        }
        return majors.filter((item) => item.name.toLowerCase().includes(q));
    }, [majors, query]);

    const activeCount = majors.filter((item) => item.is_active).length;
    const inactiveCount = majors.length - activeCount;
    const totalStudents = majors.reduce(
        (sum, item) => sum + item.students_count,
        0,
    );
    const inactiveStudents = majors
        .filter((item) => !item.is_active)
        .reduce((sum, item) => sum + item.students_count, 0);
    const activeStudents = totalStudents - inactiveStudents;
    const activeSharePct =
        totalStudents > 0
            ? Math.round((activeStudents / totalStudents) * 100)
            : 0;
    const activePct =
        majors.length > 0 ? Math.round((activeCount / majors.length) * 100) : 0;

    const openCreateDialog = () => {
        setEditingMajor(null);
        form.setData({ name: '', is_active: true });
        form.clearErrors();
        setDialogOpen(true);
    };

    const openEditDialog = (major: MajorRow) => {
        setEditingMajor(major);
        form.setData({
            name: major.name,
            is_active: Boolean(major.is_active),
        });
        form.clearErrors();
        setDialogOpen(true);
    };

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        if (editingMajor) {
            form.patch(`/majors/${editingMajor.id}`, {
                onSuccess: () => setDialogOpen(false),
            });
        } else {
            form.post('/majors', {
                onSuccess: () => setDialogOpen(false),
            });
        }
    };

    const handleDelete = (major: MajorRow) => {
        router.delete(`/majors/${major.id}`);
    };

    return (
        <>
            <Head title="Master Jurusan" />

            <div className="flex min-w-0 flex-1 flex-col gap-4 p-4 md:p-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="max-w-[68ch]">
                        <h1 className="text-xl font-semibold tracking-tight">
                            <MaskReveal>Master Jurusan</MaskReveal>
                        </h1>
                        <p className="mt-0.5 text-sm text-muted-foreground">
                            Kelola program keahlian / kompetensi keahlian
                            sekolah.
                        </p>
                    </div>

                    {can.manage && (
                        <Button
                            onClick={openCreateDialog}
                            size="sm"
                        >
                            <Plus className="size-4" />
                            Tambah Jurusan
                        </Button>
                    )}
                </div>

                <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
                    <KpiStatCard
                        label="Total Jurusan"
                        tip={`Total seluruh jurusan yang terdaftar di sistem, aktif maupun nonaktif. Saat ini ada ${majors.length} jurusan (${activeCount} aktif, ${inactiveCount} nonaktif). Grafik garis di bawah mengikuti data tabel: satu titik untuk setiap jurusan sesuai urutannya di tabel, dan tinggi titik menunjukkan jumlah siswa pada jurusan tersebut.`}
                        value={majors.length}
                        unit="jurusan"
                        variant="sparkline"
                        bars={majors.map((item) => item.students_count)}
                        footerNote="semua jurusan"
                        footerValue={`${activeCount} aktif`}
                        footerTone={activeCount > 0 ? 'good' : 'muted'}
                    />
                    <KpiStatCard
                        label="Jurusan Aktif"
                        tip={`Jurusan yang berstatus aktif dan dapat dipilih untuk peserta. Saat ini ${activeCount} dari ${majors.length} jurusan aktif (${activePct}%). Cincin di kanan menunjukkan proporsi jurusan aktif dari seluruh jurusan.`}
                        value={activeCount}
                        variant="donut"
                        chartTone="good"
                        percent={activePct}
                        bars={majors
                            .filter((item) => item.is_active)
                            .map((item) => item.students_count)}
                        footerNote="dapat dipilih siswa"
                        footerValue={`${activePct}% dari total`}
                    />
                    <KpiStatCard
                        label="Nonaktif"
                        tip={`Jurusan nonaktif tidak dapat dipilih untuk peserta baru atau saat memindahkan peserta, tetapi peserta yang sudah terdaftar tetap tercatat di jurusan ini. Ada ${inactiveCount} jurusan nonaktif dengan total ${inactiveStudents} siswa. Grafik bar di kanan: satu bar untuk setiap jurusan nonaktif sesuai urutan di tabel, tingginya jumlah siswa pada jurusan tersebut.`}
                        value={inactiveCount}
                        variant="bars"
                        bars={majors
                            .filter((item) => !item.is_active)
                            .map((item) => item.students_count)}
                        footerNote="tidak dapat dipilih"
                        footerValue={
                            inactiveStudents > 0
                                ? `${inactiveStudents} siswa`
                                : 'tidak ada siswa'
                        }
                        footerTone={inactiveStudents > 0 ? 'warn' : 'muted'}
                    />
                    <KpiStatCard
                        label="Total Siswa"
                        tip={`Total peserta yang terdaftar di semua jurusan, baik aktif maupun nonaktif. ${activeStudents} siswa berada di jurusan aktif dan ${inactiveStudents} siswa di jurusan nonaktif. Bar proporsi di bawah menunjukkan bagian siswa yang berada di jurusan aktif dari seluruh siswa.`}
                        value={totalStudents}
                        variant="share"
                        percent={activeSharePct}
                        unit="siswa"
                        bars={majors.map((item) => item.students_count)}
                        footerNote="terdaftar"
                        footerValue={`${activeStudents} di jurusan aktif`}
                        footerTone={activeStudents > 0 ? 'good' : 'muted'}
                    />
                </div>

                <Card className="gap-0 overflow-hidden rounded-xl border border-border bg-card py-0 shadow-xs">
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-4 py-2">
                        <p className="flex flex-wrap items-center gap-x-5 gap-y-1 text-xs text-muted-foreground">
                            {query.trim() ? (
                                <span>
                                    <span className="font-medium text-foreground tabular-nums">
                                        {filtered.length}
                                    </span>{' '}
                                    dari{' '}
                                    <span className="font-medium text-foreground tabular-nums">
                                        {majors.length}
                                    </span>{' '}
                                    data
                                </span>
                            ) : (
                                <>
                                    <span>
                                        <span className="font-medium text-foreground tabular-nums">
                                            {majors.length}
                                        </span>{' '}
                                        jurusan
                                    </span>
                                    <span>
                                        <span className="font-medium text-foreground tabular-nums">
                                            {activeCount}
                                        </span>{' '}
                                        aktif
                                    </span>
                                </>
                            )}
                        </p>
                        <div className="relative w-full sm:w-56">
                            <Search className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground" />
                            <Input
                                value={query}
                                onChange={(e) => setQuery(e.target.value)}
                                aria-label="Cari jurusan"
                                placeholder="Cari jurusan..."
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

                    <Table>
                        <TableHeader>
                            <TableRow className="border-b border-border bg-muted/40 hover:bg-muted/40">
                                <TableHead className="pl-4">
                                    Nama Jurusan
                                </TableHead>
                                <TableHead>Status</TableHead>
                                <TableHead>Jumlah Siswa</TableHead>
                                {can.manage && (
                                    <TableHead className="pr-4 text-right">
                                        <span className="sr-only">Aksi</span>
                                    </TableHead>
                                )}
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {majors.length === 0 ? (
                                <TableRow>
                                    <TableCell
                                        colSpan={can.manage ? 4 : 3}
                                        className="px-4 py-2"
                                    >
                                        <Empty className="gap-3 p-6 md:p-6">
                                            <EmptyHeader>
                                                <EmptyMedia variant="icon">
                                                    <GraduationCap />
                                                </EmptyMedia>
                                                <EmptyTitle className="text-sm">
                                                    Belum ada jurusan
                                                </EmptyTitle>
                                                <EmptyDescription className="text-xs whitespace-normal">
                                                    Tambahkan jurusan pertama
                                                    untuk mulai mengelompokkan
                                                    siswa.
                                                </EmptyDescription>
                                            </EmptyHeader>
                                            {can.manage && (
                                                <EmptyContent>
                                                    <Button
                                                        size="sm"
                                                        onClick={
                                                            openCreateDialog
                                                        }
                                                    >
                                                        <Plus className="size-4" />
                                                        Tambah Jurusan
                                                    </Button>
                                                </EmptyContent>
                                            )}
                                        </Empty>
                                    </TableCell>
                                </TableRow>
                            ) : filtered.length === 0 ? (
                                <TableRow>
                                    <TableCell
                                        colSpan={can.manage ? 4 : 3}
                                        className="px-4 py-2"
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
                                                    Tidak ada jurusan yang cocok
                                                    dengan &ldquo;{query}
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
                                filtered.map((item) => {
                                    const isReferenced =
                                        item.students_count > 0;
                                    return (
                                        <TableRow key={item.id} className="transition-colors hover:bg-muted/30">
                                            <TableCell className="pl-4">
                                                <span
                                                    className="block max-w-[320px] truncate font-medium"
                                                    title={item.name}
                                                >
                                                    {item.name}
                                                </span>
                                            </TableCell>
                                            <TableCell>
                                                <StatusBadge
                                                    status={
                                                        item.is_active
                                                            ? 'active'
                                                            : 'inactive'
                                                    }
                                                    label={
                                                        item.is_active
                                                            ? 'Aktif'
                                                            : 'Nonaktif'
                                                    }
                                                    showDot={false}
                                                />
                                            </TableCell>
                                            <TableCell>
                                                <span className="tabular-nums">
                                                    {item.students_count}
                                                </span>{' '}
                                                <span className="text-xs text-muted-foreground">
                                                    siswa
                                                </span>
                                            </TableCell>
                                            {can.manage && (
                                                <TableCell className="pr-4 text-right">
                                                    <div className="flex items-center justify-end gap-1">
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
                                                                            item,
                                                                        )
                                                                    }
                                                                    aria-label={
                                                                        'Ubah ' +
                                                                        item.name
                                                                    }
                                                                >
                                                                    <Pencil className="size-3.5" />
                                                                </Button>
                                                            </TooltipTrigger>
                                                            <TooltipContent>
                                                                Ubah
                                                            </TooltipContent>
                                                        </Tooltip>

                                                        {isReferenced ? (
                                                            <span
                                                                className="inline-flex h-8 w-28 shrink-0 items-center justify-center gap-1 text-xs font-medium text-amber-600 dark:text-amber-400"
                                                                title="Data terkait ada, tidak dapat dihapus"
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
                                                                        item,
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
                <DialogContent className="sm:max-w-sm">
                    <form onSubmit={handleSubmit} className="space-y-3">
                        <DialogHeader>
                            <DialogTitle>
                                {editingMajor
                                    ? 'Ubah Jurusan'
                                    : 'Tambah Jurusan'}
                            </DialogTitle>
                            <DialogDescription>
                                Masukkan nama kompetensi keahlian/jurusan
                                seperti Rekayasa Perangkat Lunak.
                            </DialogDescription>
                        </DialogHeader>

                        <div className="space-y-3">
                            <div className="space-y-1.5">
                                <Label htmlFor="major_name">Nama Jurusan</Label>
                                <Input
                                    id="major_name"
                                    placeholder="Contoh: Rekayasa Perangkat Lunak"
                                    value={form.data.name}
                                    onChange={(e) =>
                                        form.setData('name', e.target.value)
                                    }
                                    required
                                    autoFocus
                                />
                                <InputError message={form.errors.name} />
                            </div>

                            <div className="flex items-center justify-between gap-4 rounded-md border border-border bg-muted/30 px-3 py-2.5">
                                <div className="space-y-0.5">
                                    <Label
                                        htmlFor="major_is_active"
                                        className="cursor-pointer text-sm font-medium"
                                    >
                                        Status Aktif
                                    </Label>
                                    <p className="text-xs text-muted-foreground">
                                        Jurusan nonaktif tidak akan muncul di
                                        form pendaftaran siswa baru.
                                    </p>
                                </div>
                                <SmoothSwitch
                                    id="major_is_active"
                                    checked={form.data.is_active}
                                    onCheckedChange={(checked) =>
                                        form.setData('is_active', checked)
                                    }
                                />
                            </div>

                            {editingMajor &&
                                editingMajor.students_count > 0 &&
                                !form.data.is_active && (
                                    <Alert className="border-amber-500/30 bg-amber-500/10 px-3 py-2 text-amber-800 dark:text-amber-300">
                                        <AlertCircle />
                                        <AlertDescription className="text-xs text-amber-800 dark:text-amber-200">
                                            Jurusan ini masih digunakan{' '}
                                            {editingMajor.students_count} siswa.
                                            Menonaktifkan hanya mencegah jurusan
                                            ini dipilih untuk siswa baru; data
                                            siswa lama tidak berubah.
                                        </AlertDescription>
                                    </Alert>
                                )}
                        </div>

                        <DialogFooter className="gap-2 sm:gap-0">
                            <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                onClick={() => setDialogOpen(false)}
                            >
                                Batal
                            </Button>
                            <Button
                                type="submit"
                                size="sm"
                                disabled={form.processing}
                            >
                                {form.processing ? (
                                    <>
                                        <Loader2 className="size-4 animate-spin" />
                                        Menyimpan...
                                    </>
                                ) : (
                                    'Simpan'
                                )}
                            </Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>
        </>
    );
}

MajorsIndex.layout = {
    breadcrumbs: [
        {
            title: 'Master Jurusan',
            href: '/majors',
        },
    ],
};
