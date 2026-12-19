import { useMemo, useState } from 'react';
import { Head, router, useForm } from '@inertiajs/react';
import {
    AlertCircle,
    Loader2,
    Lock,
    Pencil,
    Plus,
    School,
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
    Tooltip,
    TooltipContent,
    TooltipTrigger,
} from '@/components/ui/tooltip';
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

export type ClassroomRow = {
    id: number;
    name: string;
    is_active: boolean;
    students_count: number;
};

type Props = {
    classrooms: ClassroomRow[];
    can: {
        manage: boolean;
    };
};

export default function ClassroomsIndex({ classrooms, can }: Props) {
    const [dialogOpen, setDialogOpen] = useState(false);
    const [editingClassroom, setEditingClassroom] =
        useState<ClassroomRow | null>(null);
    const [query, setQuery] = useState('');

    const form = useForm({
        name: '',
        is_active: true,
    });

    const filtered = useMemo(() => {
        const q = query.trim().toLowerCase();
        if (!q) {
            return classrooms;
        }
        return classrooms.filter((item) => item.name.toLowerCase().includes(q));
    }, [classrooms, query]);

    const activeCount = classrooms.filter((item) => item.is_active).length;
    const inactiveCount = classrooms.length - activeCount;
    const totalStudents = classrooms.reduce(
        (sum, item) => sum + item.students_count,
        0,
    );
    const inactiveStudents = classrooms
        .filter((item) => !item.is_active)
        .reduce((sum, item) => sum + item.students_count, 0);
    const activeStudents = totalStudents - inactiveStudents;
    const activeSharePct =
        totalStudents > 0
            ? Math.round((activeStudents / totalStudents) * 100)
            : 0;
    const activePct =
        classrooms.length > 0
            ? Math.round((activeCount / classrooms.length) * 100)
            : 0;

    const openCreateDialog = () => {
        setEditingClassroom(null);
        form.setData({ name: '', is_active: true });
        form.clearErrors();
        setDialogOpen(true);
    };

    const openEditDialog = (classroom: ClassroomRow) => {
        setEditingClassroom(classroom);
        form.setData({
            name: classroom.name,
            is_active: Boolean(classroom.is_active),
        });
        form.clearErrors();
        setDialogOpen(true);
    };

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        if (editingClassroom) {
            form.patch(`/classrooms/${editingClassroom.id}`, {
                onSuccess: () => setDialogOpen(false),
            });
        } else {
            form.post('/classrooms', {
                onSuccess: () => setDialogOpen(false),
            });
        }
    };

    const handleDelete = (classroom: ClassroomRow) => {
        router.delete(`/classrooms/${classroom.id}`);
    };

    return (
        <>
            <Head title="Master Kelas" />

            <div className="flex min-w-0 flex-1 flex-col gap-4 p-4 md:p-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="max-w-[68ch]">
                        <h1 className="text-xl font-semibold tracking-tight">
                            <MaskReveal>Master Kelas</MaskReveal>
                        </h1>
                        <p className="mt-0.5 text-sm text-muted-foreground">
                            Kelola rombongan belajar / kelas untuk pengelompokan
                            peserta PKL.
                        </p>
                    </div>

                    {can.manage && (
                        <Button
                            onClick={openCreateDialog}
                            size="sm"
                        >
                            <Plus className="size-4" />
                            Tambah Kelas
                        </Button>
                    )}
                </div>

                <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
                    <KpiStatCard
                        label="Total Kelas"
                        tip={`Total seluruh kelas yang terdaftar di sistem, aktif maupun nonaktif. Saat ini ada ${classrooms.length} kelas (${activeCount} aktif, ${inactiveCount} nonaktif). Grafik garis di bawah mengikuti data tabel: satu titik untuk setiap kelas sesuai urutannya di tabel, dan tinggi titik menunjukkan jumlah siswa pada kelas tersebut.`}
                        value={classrooms.length}
                        unit="kelas"
                        variant="sparkline"
                        bars={classrooms.map((item) => item.students_count)}
                        footerNote="semua kelas"
                        footerValue={`${activeCount} aktif`}
                        footerTone={activeCount > 0 ? 'good' : 'muted'}
                    />
                    <KpiStatCard
                        label="Kelas Aktif"
                        tip={`Kelas yang berstatus aktif dan dapat digunakan untuk penempatan peserta. Saat ini ${activeCount} dari ${classrooms.length} kelas aktif (${activePct}%). Cincin di kanan menunjukkan proporsi kelas aktif dari seluruh kelas.`}
                        value={activeCount}
                        variant="donut"
                        chartTone="good"
                        percent={activePct}
                        bars={classrooms
                            .filter((item) => item.is_active)
                            .map((item) => item.students_count)}
                        footerNote="untuk penempatan siswa"
                        footerValue={`${activePct}% dari total`}
                    />
                    <KpiStatCard
                        label="Nonaktif"
                        tip={`Kelas nonaktif tidak dapat dipilih untuk peserta baru atau saat memindahkan peserta, tetapi peserta yang sudah terdaftar tetap tercatat di kelas ini. Ada ${inactiveCount} kelas nonaktif dengan total ${inactiveStudents} siswa. Grafik bar di kanan: satu bar untuk setiap kelas nonaktif sesuai urutan di tabel, tingginya jumlah siswa pada kelas tersebut.`}
                        value={inactiveCount}
                        variant="bars"
                        bars={classrooms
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
                        tip={`Total peserta yang terdaftar di semua kelas, baik aktif maupun nonaktif. ${activeStudents} siswa berada di kelas aktif dan ${inactiveStudents} siswa di kelas nonaktif. Bar proporsi di bawah menunjukkan bagian siswa yang berada di kelas aktif dari seluruh siswa.`}
                        value={totalStudents}
                        variant="share"
                        percent={activeSharePct}
                        unit="siswa"
                        bars={classrooms.map((item) => item.students_count)}
                        footerNote="terdaftar"
                        footerValue={`${activeStudents} di kelas aktif`}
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
                                        {classrooms.length}
                                    </span>{' '}
                                    data
                                </span>
                            ) : (
                                <>
                                    <span>
                                        <span className="font-medium text-foreground tabular-nums">
                                            {classrooms.length}
                                        </span>{' '}
                                        kelas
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
                                aria-label="Cari kelas"
                                placeholder="Cari kelas..."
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
                                    Nama Kelas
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
                            {classrooms.length === 0 ? (
                                <TableRow>
                                    <TableCell
                                        colSpan={can.manage ? 4 : 3}
                                        className="px-4 py-2"
                                    >
                                        <Empty className="gap-3 p-6 md:p-6">
                                            <EmptyHeader>
                                                <EmptyMedia variant="icon">
                                                    <School />
                                                </EmptyMedia>
                                                <EmptyTitle className="text-sm">
                                                    Belum ada kelas
                                                </EmptyTitle>
                                                <EmptyDescription className="text-xs whitespace-normal">
                                                    Tambahkan kelas pertama
                                                    untuk mengelompokkan peserta
                                                    PKL.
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
                                                        Tambah Kelas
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
                                                    Tidak ada kelas yang cocok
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
                                {editingClassroom
                                    ? 'Ubah Kelas'
                                    : 'Tambah Kelas'}
                            </DialogTitle>
                            <DialogDescription>
                                Masukkan nama kelas baru seperti XII RPL 1 atau
                                XI TKJ 2.
                            </DialogDescription>
                        </DialogHeader>

                        <div className="space-y-3">
                            <div className="space-y-1.5">
                                <Label htmlFor="name">Nama Kelas</Label>
                                <Input
                                    id="name"
                                    placeholder="Contoh: XII RPL 1"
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
                                        htmlFor="classroom_is_active"
                                        className="cursor-pointer text-sm font-medium"
                                    >
                                        Status Aktif
                                    </Label>
                                    <p className="text-xs text-muted-foreground">
                                        Kelas nonaktif tidak akan muncul di form
                                        pendaftaran siswa baru.
                                    </p>
                                </div>
                                <SmoothSwitch
                                    id="classroom_is_active"
                                    checked={form.data.is_active}
                                    onCheckedChange={(checked) =>
                                        form.setData('is_active', checked)
                                    }
                                />
                            </div>

                            {editingClassroom &&
                                editingClassroom.students_count > 0 &&
                                !form.data.is_active && (
                                    <Alert className="border-amber-500/30 bg-amber-500/10 px-3 py-2 text-amber-800 dark:text-amber-300">
                                        <AlertCircle />
                                        <AlertDescription className="text-xs text-amber-800 dark:text-amber-200">
                                            Kelas ini masih digunakan{' '}
                                            {editingClassroom.students_count}{' '}
                                            siswa. Menonaktifkan hanya mencegah
                                            kelas ini dipilih untuk siswa baru;
                                            data siswa lama tidak berubah.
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

ClassroomsIndex.layout = {
    breadcrumbs: [
        {
            title: 'Master Kelas',
            href: '/classrooms',
        },
    ],
};
