import { useMemo, useState } from 'react';
import { Head, router, useForm } from '@inertiajs/react';
import {
    AlertCircle,
    Check,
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
    DialogClose,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import InputError from '@/components/input-error';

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

    const summaryItems: Array<{
        key: string;
        label: string;
        value: number;
        unit: string;
        note: string;
        dot: string;
        tip: string;
    }> = [
        {
            key: 'total',
            label: 'Total Kelas',
            value: classrooms.length,
            unit: 'kelas',
            note: `${activeCount} aktif · ${inactiveCount} nonaktif`,
            dot: 'bg-foreground/70',
            tip: 'Total seluruh kelas yang terdaftar di sistem, aktif maupun nonaktif.',
        },
        {
            key: 'active',
            label: 'Kelas Aktif',
            value: activeCount,
            unit: 'kelas',
            note: `${activePct}% dari total`,
            dot: 'bg-emerald-500',
            tip: 'Kelas aktif dapat dipakai untuk penempatan peserta baru atau saat memindahkan peserta.',
        },
        {
            key: 'inactive',
            label: 'Nonaktif',
            value: inactiveCount,
            unit: 'kelas',
            note:
                inactiveStudents > 0
                    ? `${inactiveStudents} siswa`
                    : 'tidak ada siswa',
            dot: 'bg-muted-foreground/50',
            tip: 'Kelas nonaktif tidak dapat dipilih untuk peserta baru atau saat memindahkan peserta, tetapi peserta yang sudah terdaftar tetap tercatat di kelas ini.',
        },
        {
            key: 'students',
            label: 'Total Siswa',
            value: totalStudents,
            unit: 'siswa',
            note: `${activeStudents} di kelas aktif`,
            dot: 'bg-sky-500',
            tip: `Total peserta yang terdaftar di semua kelas, aktif maupun nonaktif. ${activeStudents} siswa (${activeSharePct}%) berada di kelas aktif dan ${inactiveStudents} siswa di kelas nonaktif.`,
        },
    ];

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

    const renderActions = (item: ClassroomRow) => {
        const isReferenced = item.students_count > 0;
        return (
            <>
                <Tooltip>
                    <TooltipTrigger asChild>
                        <Button
                            variant="ghost"
                            size="icon"
                            className="size-8"
                            onClick={() => openEditDialog(item)}
                            aria-label={'Ubah ' + item.name}
                        >
                            <Pencil className="size-3.5" />
                        </Button>
                    </TooltipTrigger>
                    <TooltipContent>Ubah</TooltipContent>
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
                        onHoldComplete={() => handleDelete(item)}
                    >
                        Hapus
                    </HoldButton>
                )}
            </>
        );
    };

    return (
        <>
            <Head title="Master Kelas" />

            <div className="flex min-w-0 flex-1 flex-col gap-4 p-3 sm:p-4 md:p-5">
                <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
                    <div className="min-w-0 flex-1">
                        <h1 className="text-xl font-semibold tracking-tight sm:text-2xl">
                            <MaskReveal>Master Kelas</MaskReveal>
                        </h1>
                        <p className="mt-1 max-w-[75ch] text-xs leading-relaxed text-muted-foreground sm:text-sm">
                            Kelola rombongan belajar / kelas untuk pengelompokan
                            peserta PKL.
                        </p>
                    </div>

                    {can.manage && (
                        <Tooltip>
                            <TooltipTrigger asChild>
                                <Button
                                    onClick={openCreateDialog}
                                    size="icon"
                                    className="size-8"
                                    aria-label="Tambah Kelas"
                                >
                                    <Plus className="size-4" />
                                </Button>
                            </TooltipTrigger>
                            <TooltipContent>Tambah Kelas</TooltipContent>
                        </Tooltip>
                    )}
                </div>

                <Card className="gap-0 overflow-hidden rounded-xl border border-border bg-card py-0 shadow-xs">
                    <div className="bg-muted px-3.5 py-3.5 sm:px-4">
                        <dl
                            aria-label="Ringkasan kelas"
                            className="grid grid-cols-2 gap-x-3 gap-y-3 min-[480px]:grid-cols-4 sm:gap-x-4"
                        >
                            {summaryItems.map((item) => (
                                <div key={item.key} className="min-w-0">
                                    <dt className="flex items-center gap-1.5 text-[11px] font-medium text-muted-foreground">
                                        <span
                                            className={`size-1.5 shrink-0 rounded-full ${item.dot}`}
                                            aria-hidden="true"
                                        />
                                        <Tooltip>
                                            <TooltipTrigger asChild>
                                                <span
                                                    tabIndex={0}
                                                    className="min-w-0 cursor-help"
                                                >
                                                    {item.label}
                                                </span>
                                            </TooltipTrigger>
                                            <TooltipContent
                                                side="top"
                                                className="max-w-xs"
                                            >
                                                {item.tip}
                                            </TooltipContent>
                                        </Tooltip>
                                    </dt>
                                    <dd className="mt-1">
                                        <span className="flex min-w-0 flex-wrap items-baseline gap-x-1.5">
                                            <span className="text-xl leading-none font-semibold tracking-tight tabular-nums sm:text-2xl">
                                                {item.value}
                                            </span>
                                            <span className="text-[11px] text-muted-foreground">
                                                {item.unit}
                                            </span>
                                        </span>
                                        <span className="mt-1 block text-[11px] leading-snug text-muted-foreground tabular-nums">
                                            {item.note}
                                        </span>
                                    </dd>
                                </div>
                            ))}
                        </dl>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2 px-3.5 pt-3 pb-2.5 sm:px-4">
                        <p className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px] text-muted-foreground sm:text-xs">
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
                                <span>
                                    <span className="font-medium text-foreground tabular-nums">
                                        {classrooms.length}
                                    </span>{' '}
                                    kelas
                                </span>
                            )}
                        </p>
                        <div className="relative min-w-0 flex-1 basis-40 sm:max-w-56 sm:flex-none">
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

                    {filtered.length === 0 ? (
                        <Empty className="gap-3 rounded-none border-0 px-4 py-10 md:py-12">
                            <EmptyHeader>
                                <EmptyMedia variant="icon">
                                    {classrooms.length === 0 ? (
                                        <School />
                                    ) : (
                                        <Search />
                                    )}
                                </EmptyMedia>
                                <EmptyTitle className="text-base">
                                    {classrooms.length === 0
                                        ? 'Belum ada kelas'
                                        : 'Tidak ada hasil'}
                                </EmptyTitle>
                                <EmptyDescription className="text-xs leading-relaxed sm:text-sm">
                                    {classrooms.length === 0 ? (
                                        <>
                                            Tambahkan kelas pertama untuk
                                            mengelompokkan peserta PKL.
                                        </>
                                    ) : (
                                        <>
                                            Tidak ada kelas yang cocok dengan
                                            &ldquo;{query}&rdquo;.
                                        </>
                                    )}
                                </EmptyDescription>
                            </EmptyHeader>
                            {classrooms.length === 0 ? (
                                can.manage && (
                                    <EmptyContent>
                                        <Tooltip>
                                            <TooltipTrigger asChild>
                                                <Button
                                                    size="icon"
                                                    className="size-8"
                                                    onClick={openCreateDialog}
                                                    aria-label="Tambah Kelas"
                                                >
                                                    <Plus className="size-4" />
                                                </Button>
                                            </TooltipTrigger>
                                            <TooltipContent>
                                                Tambah Kelas
                                            </TooltipContent>
                                        </Tooltip>
                                    </EmptyContent>
                                )
                            ) : (
                                <EmptyContent>
                                    <Button
                                        variant="ghost"
                                        size="sm"
                                        onClick={() => setQuery('')}
                                    >
                                        Hapus pencarian
                                    </Button>
                                </EmptyContent>
                            )}
                        </Empty>
                    ) : (
                        <>
                            <div className="hidden md:block">
                                <Table className="text-[13px]">
                                    <caption className="sr-only">
                                        Daftar kelas
                                    </caption>
                                    <TableHeader>
                                        <TableRow className="border-b-0! bg-muted/40 hover:bg-muted/40">
                                            <TableHead className="h-8 pr-2 pl-4 text-xs">
                                                Nama Kelas
                                            </TableHead>
                                            <TableHead className="h-8 px-2.5 text-xs">
                                                Status
                                            </TableHead>
                                            <TableHead className="h-8 px-2.5 text-right text-xs">
                                                Jumlah Siswa
                                            </TableHead>
                                            {can.manage && (
                                                <TableHead className="h-8 pr-4 pl-2.5 text-right text-xs">
                                                    <span className="sr-only">
                                                        Aksi
                                                    </span>
                                                </TableHead>
                                            )}
                                        </TableRow>
                                    </TableHeader>
                                    <TableBody>
                                        {filtered.map((item) => (
                                            <TableRow
                                                key={item.id}
                                                className="border-b-0 transition-colors hover:bg-muted/40"
                                            >
                                                <TableCell className="py-2.5 pr-2 pl-4 font-medium whitespace-normal">
                                                    <span
                                                        className="block max-w-[420px] break-words"
                                                        title={item.name}
                                                    >
                                                        {item.name}
                                                    </span>
                                                </TableCell>
                                                <TableCell className="px-2.5 py-2.5">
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
                                                <TableCell className="px-2.5 py-2.5 text-right tabular-nums">
                                                    <span className="font-medium">
                                                        {item.students_count}
                                                    </span>{' '}
                                                    <span className="text-xs text-muted-foreground">
                                                        siswa
                                                    </span>
                                                </TableCell>
                                                {can.manage && (
                                                    <TableCell className="py-2.5 pr-4 pl-2.5 text-right">
                                                        <div className="flex items-center justify-end gap-1">
                                                            {renderActions(
                                                                item,
                                                            )}
                                                        </div>
                                                    </TableCell>
                                                )}
                                            </TableRow>
                                        ))}
                                    </TableBody>
                                </Table>
                            </div>

                            <ul className="space-y-2 px-3 pb-3 md:hidden">
                                {filtered.map((item) => (
                                    <li
                                        key={item.id}
                                        className="rounded-lg bg-muted p-3"
                                    >
                                        <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
                                            <p className="min-w-0 text-sm leading-snug font-medium break-words">
                                                {item.name}
                                            </p>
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
                                                className="shrink-0"
                                            />
                                        </div>
                                        <div className="mt-2 flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
                                            <p className="text-xs text-muted-foreground">
                                                <span className="font-medium text-foreground tabular-nums">
                                                    {item.students_count}
                                                </span>{' '}
                                                siswa
                                            </p>
                                            {can.manage && (
                                                <div className="flex flex-wrap items-center gap-1">
                                                    {renderActions(item)}
                                                </div>
                                            )}
                                        </div>
                                    </li>
                                ))}
                            </ul>
                        </>
                    )}
                </Card>
            </div>

            {/* Create / Edit Dialog */}
            <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
                <DialogContent className="max-h-[calc(100dvh-2rem)] gap-0 overflow-y-auto border-0 bg-card p-0 shadow-xl motion-reduce:animate-none! sm:max-w-sm [&>button]:hidden">
                    <form onSubmit={handleSubmit} className="flex flex-col">
                        <DialogHeader className="gap-1.5 px-5 pt-5 pr-14 pb-4 text-left sm:px-6 sm:pt-6 sm:pr-16">
                            <DialogTitle className="text-base leading-tight font-semibold tracking-tight sm:text-lg">
                                {editingClassroom
                                    ? 'Ubah Kelas'
                                    : 'Tambah Kelas'}
                            </DialogTitle>
                            <DialogDescription className="text-[13px] leading-relaxed">
                                {editingClassroom
                                    ? 'Perbarui nama atau status kelas ini.'
                                    : 'Lengkapi data kelas baru untuk pengelompokan peserta PKL.'}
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
                                    htmlFor="name"
                                    className="text-[13px] font-medium"
                                >
                                    Nama Kelas{' '}
                                    <span
                                        aria-hidden="true"
                                        className="text-destructive"
                                    >
                                        *
                                    </span>
                                </Label>
                                <Input
                                    id="name"
                                    placeholder="Contoh: XII RPL 1"
                                    value={form.data.name}
                                    onChange={(e) =>
                                        form.setData('name', e.target.value)
                                    }
                                    required
                                    autoFocus
                                    aria-invalid={Boolean(form.errors.name)}
                                    aria-describedby={
                                        form.errors.name
                                            ? 'name_error'
                                            : 'name_help'
                                    }
                                    className="h-11 border-foreground/50 bg-background text-base shadow-none focus-visible:border-ring focus-visible:ring-ring/40 sm:h-10 sm:text-sm dark:border-foreground/40"
                                />
                                {form.errors.name ? (
                                    <div className="flex items-start gap-1.5">
                                        <AlertCircle
                                            className="mt-px size-3.5 shrink-0 text-destructive"
                                            aria-hidden="true"
                                        />
                                        <InputError
                                            id="name_error"
                                            message={form.errors.name}
                                        />
                                    </div>
                                ) : (
                                    <p
                                        id="name_help"
                                        className="text-xs leading-relaxed text-muted-foreground"
                                    >
                                        Nama tampil di daftar kelas dan formulir
                                        peserta.
                                    </p>
                                )}
                            </div>

                            <div className="flex items-center justify-between gap-4 rounded-lg bg-muted px-3.5 py-3">
                                <div className="min-w-0 space-y-1">
                                    <Label
                                        htmlFor="classroom_is_active"
                                        className="cursor-pointer text-[13px] font-medium"
                                    >
                                        Status Aktif
                                    </Label>
                                    <p className="text-xs leading-relaxed text-muted-foreground">
                                        Kelas nonaktif tidak muncul di form
                                        pendaftaran siswa baru.
                                    </p>
                                </div>
                                <div className="flex shrink-0 flex-col items-end gap-1.5">
                                    <SmoothSwitch
                                        id="classroom_is_active"
                                        checked={form.data.is_active}
                                        onCheckedChange={(checked) =>
                                            form.setData('is_active', checked)
                                        }
                                    />
                                    <span className="text-[11px] leading-none font-medium text-foreground">
                                        {form.data.is_active
                                            ? 'Aktif'
                                            : 'Nonaktif'}
                                    </span>
                                </div>
                            </div>

                            {editingClassroom &&
                                editingClassroom.students_count > 0 &&
                                !form.data.is_active && (
                                    <Alert className="rounded-lg border-0 bg-amber-500/10 px-3.5 py-3 text-amber-800 dark:bg-amber-400/10 dark:text-amber-200">
                                        <AlertCircle aria-hidden="true" />
                                        <AlertDescription className="text-xs leading-relaxed text-amber-800 dark:text-amber-200">
                                            Kelas ini masih digunakan{' '}
                                            {editingClassroom.students_count}{' '}
                                            siswa. Menonaktifkan hanya mencegah
                                            kelas ini dipilih untuk siswa baru;
                                            data siswa lama tidak berubah.
                                        </AlertDescription>
                                    </Alert>
                                )}
                        </div>

                        <DialogFooter className="flex-row items-center justify-end gap-2 px-5 pt-6 pb-5 sm:px-6 sm:pb-6">
                            <Button
                                type="button"
                                variant="ghost"
                                onClick={() => setDialogOpen(false)}
                                className="h-11 px-4 text-muted-foreground hover:text-foreground sm:h-10"
                            >
                                Batal
                            </Button>
                            <Button
                                type="submit"
                                disabled={form.processing}
                                className="h-11 px-4 sm:h-10"
                            >
                                {form.processing ? (
                                    <>
                                        <Loader2
                                            className="size-4 animate-spin motion-reduce:animate-none!"
                                            aria-hidden="true"
                                        />
                                        Menyimpan...
                                    </>
                                ) : (
                                    <>
                                        <Check
                                            className="size-4"
                                            aria-hidden="true"
                                        />
                                        {editingClassroom
                                            ? 'Simpan Perubahan'
                                            : 'Tambah Kelas'}
                                    </>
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
