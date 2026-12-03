import { useState } from 'react';
import { Head, router, useForm } from '@inertiajs/react';
import { Plus, Pencil, Calendar, Settings as SettingsIcon, AlertCircle } from 'lucide-react';
import { HoldButton } from '@/components/kokonutui/hold-button';
import { StatusBadge } from '@/components/kokonutui/status-badge';
import { SmoothSwitch } from '@/components/kokonutui/smooth-switch';
import { Button } from '@/components/ui/button';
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

export type AcademicYearRow = {
    id: number;
    name: string;
    start_date: string;
    end_date: string;
    is_active: boolean;
    students_count: number;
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

export default function AcademicYearsIndex({ academicYears, settings, can }: Props) {
    const [dialogOpen, setDialogOpen] = useState(false);
    const [editingYear, setEditingYear] = useState<AcademicYearRow | null>(null);

    const form = useForm({
        name: '',
        start_date: '',
        end_date: '',
        is_active: false,
    });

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

    const handleToggleSetting = (checked: boolean) => {
        router.patch('/academic-years/settings', {
            auto_deactivate: checked,
        });
    };

    const handleDelete = (year: AcademicYearRow) => {
        router.delete(`/academic-years/${year.id}`);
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

            <div className="flex flex-1 flex-col gap-6 p-4 md:p-6">
                <div className="flex flex-wrap items-center justify-between gap-4">
                    <div>
                        <h1 className="text-2xl font-bold tracking-tight">Tahun Ajaran</h1>
                        <p className="text-sm text-muted-foreground">
                            Kelola periode akademik dan status aktif untuk penempatan peserta.
                        </p>
                    </div>

                    {can.manage && (
                        <Button onClick={openCreateDialog} className="gap-2 shadow-sm">
                            <Plus className="size-4" />
                            Tambah Tahun Ajaran
                        </Button>
                    )}
                </div>

                {can.manage && (
                    <div className="rounded-xl border bg-card p-4 shadow-xs">
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                            <div className="flex items-start gap-3">
                                <div className="mt-0.5 rounded-lg bg-emerald-500/10 p-2 text-emerald-600 dark:text-emerald-400">
                                    <SettingsIcon className="size-4" />
                                </div>
                                <div>
                                    <div className="font-medium text-sm">
                                        Otomatis Nonaktifkan Periode Lama
                                    </div>
                                    <div className="text-xs text-muted-foreground">
                                        Saat periode baru diaktifkan, periode yang sedang aktif akan otomatis dinonaktifkan.
                                    </div>
                                </div>
                            </div>
                            <div className="flex items-center gap-2 self-end sm:self-auto">
                                <SmoothSwitch
                                    checked={settings.auto_deactivate}
                                    onCheckedChange={handleToggleSetting}
                                    id="auto-deactivate-toggle"
                                />
                            </div>
                        </div>
                    </div>
                )}

                <div className="rounded-xl border bg-card shadow-xs overflow-hidden">
                    <Table>
                        <TableHeader>
                            <TableRow>
                                <TableHead>Tahun Ajaran</TableHead>
                                <TableHead>Periode</TableHead>
                                <TableHead>Status</TableHead>
                                <TableHead>Jumlah Peserta</TableHead>
                                {can.manage && <TableHead className="text-right">Aksi</TableHead>}
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {academicYears.length === 0 ? (
                                <TableRow>
                                    <TableCell colSpan={can.manage ? 5 : 4} className="h-32 text-center text-muted-foreground">
                                        Belum ada data tahun ajaran.
                                    </TableCell>
                                </TableRow>
                            ) : (
                                academicYears.map((year) => {
                                    const isReferenced = year.students_count > 0;
                                    return (
                                        <TableRow key={year.id} className="transition-colors hover:bg-muted/50">
                                            <TableCell className="font-semibold">
                                                <div className="flex items-center gap-2">
                                                    <Calendar className="size-4 text-muted-foreground" />
                                                    <span>{year.name}</span>
                                                </div>
                                            </TableCell>
                                            <TableCell className="text-sm">
                                                {formatDate(year.start_date)} — {formatDate(year.end_date)}
                                            </TableCell>
                                            <TableCell>
                                                <StatusBadge
                                                    status={year.is_active ? 'active' : 'inactive'}
                                                    label={year.is_active ? 'Aktif' : 'Tidak Aktif'}
                                                />
                                            </TableCell>
                                            <TableCell>
                                                <span className="inline-flex items-center rounded-md bg-zinc-100 dark:bg-zinc-800 px-2.5 py-0.5 text-xs font-medium">
                                                    {year.students_count} Siswa
                                                </span>
                                            </TableCell>
                                            {can.manage && (
                                                <TableCell className="text-right">
                                                    <div className="flex items-center justify-end gap-2">
                                                        <Button
                                                            variant="ghost"
                                                            size="icon"
                                                            onClick={() => openEditDialog(year)}
                                                            title="Ubah"
                                                            className="size-8"
                                                        >
                                                            <Pencil className="size-4" />
                                                        </Button>

                                                        {isReferenced ? (
                                                            <span
                                                                className="inline-flex items-center gap-1 text-xs text-amber-600 dark:text-amber-400 font-medium px-2 py-1 bg-amber-500/10 rounded-md"
                                                                title="Data terkait ada, histori terkunci"
                                                            >
                                                                <AlertCircle className="size-3" />
                                                                Terkunci
                                                            </span>
                                                        ) : (
                                                            <HoldButton
                                                                size="sm"
                                                                variant="red"
                                                                holdingLabel="Tahan..."
                                                                completeLabel="Dihapus"
                                                                onHoldComplete={() => handleDelete(year)}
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
                </div>
            </div>

            {/* Create / Edit Dialog */}
            <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
                <DialogContent className="sm:max-w-md">
                    <form onSubmit={handleSubmit} className="space-y-4">
                        <DialogHeader>
                            <DialogTitle>
                                {editingYear ? 'Ubah Tahun Ajaran' : 'Tambah Tahun Ajaran'}
                            </DialogTitle>
                            <DialogDescription>
                                {editingYear && editingYear.students_count > 0
                                    ? 'Tahun ajaran ini sudah memiliki data relasi siswa. Nama dan rentang tanggal terkunci.'
                                    : 'Isi periode tahun akademik sekolah.'}
                            </DialogDescription>
                        </DialogHeader>

                        <div className="space-y-4 py-2">
                            <div className="space-y-2">
                                <Label htmlFor="name">Nama Tahun Ajaran</Label>
                                <Input
                                    id="name"
                                    placeholder="Contoh: 2026/2027"
                                    value={form.data.name}
                                    onChange={(e) => form.setData('name', e.target.value)}
                                    disabled={Boolean(editingYear && editingYear.students_count > 0)}
                                    required
                                />
                                <InputError message={form.errors.name} />
                            </div>

                            <div className="grid grid-cols-2 gap-3">
                                <div className="space-y-2">
                                    <Label htmlFor="start_date">Tanggal Mulai</Label>
                                    <Input
                                        id="start_date"
                                        type="date"
                                        value={form.data.start_date}
                                        onChange={(e) => form.setData('start_date', e.target.value)}
                                        disabled={Boolean(editingYear && editingYear.students_count > 0)}
                                        required
                                    />
                                    <InputError message={form.errors.start_date} />
                                </div>
                                <div className="space-y-2">
                                    <Label htmlFor="end_date">Tanggal Selesai</Label>
                                    <Input
                                        id="end_date"
                                        type="date"
                                        value={form.data.end_date}
                                        onChange={(e) => form.setData('end_date', e.target.value)}
                                        disabled={Boolean(editingYear && editingYear.students_count > 0)}
                                        required
                                    />
                                    <InputError message={form.errors.end_date} />
                                </div>
                            </div>

                            <div className="flex items-center justify-between rounded-lg border p-3 bg-muted/30">
                                <div>
                                    <Label htmlFor="is_active" className="cursor-pointer font-medium">
                                        Jadikan Tahun Ajaran Aktif
                                    </Label>
                                    <p className="text-xs text-muted-foreground">
                                        Hanya satu tahun ajaran yang boleh aktif dalam satu waktu.
                                    </p>
                                </div>
                                <SmoothSwitch
                                    id="is_active"
                                    checked={form.data.is_active}
                                    onCheckedChange={(checked) => form.setData('is_active', checked)}
                                />
                            </div>
                            <InputError message={form.errors.is_active} />
                        </div>

                        <DialogFooter className="gap-2 sm:gap-0">
                            <Button
                                type="button"
                                variant="outline"
                                onClick={() => setDialogOpen(false)}
                            >
                                Batal
                            </Button>
                            <Button type="submit" disabled={form.processing}>
                                {form.processing ? 'Menyimpan...' : 'Simpan'}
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
