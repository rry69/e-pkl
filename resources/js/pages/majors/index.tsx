import { useState } from 'react';
import { Head, router, useForm } from '@inertiajs/react';
import { Plus, Pencil, GraduationCap, AlertCircle } from 'lucide-react';
import { HoldButton } from '@/components/kokonutui/hold-button';
import { StatusBadge } from '@/components/kokonutui/status-badge';
import { SmoothSwitch } from '@/components/kokonutui/smooth-switch';
import { Button } from '@/components/ui/button';
import {
    Tooltip,
    TooltipContent,
    TooltipTrigger,
} from '@/components/ui/tooltip';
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

export type MajorRow = {
    id: number;
    name: string;
    is_active: boolean;
    students_count: number;
};

type Props = {
    majors: MajorRow[];
};

export default function MajorsIndex({ majors }: Props) {
    const [dialogOpen, setDialogOpen] = useState(false);
    const [editingMajor, setEditingMajor] = useState<MajorRow | null>(null);

    const form = useForm({
        name: '',
        is_active: true,
    });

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

            <div className="flex flex-1 flex-col gap-6 p-4 md:p-6">
                <div className="flex flex-wrap items-center justify-between gap-4">
                    <div>
                        <h1 className="text-2xl font-bold tracking-tight">Master Jurusan</h1>
                        <p className="text-sm text-muted-foreground">
                            Kelola program keahlian / kompetensi keahlian sekolah.
                        </p>
                    </div>

                    <Tooltip>
                        <TooltipTrigger asChild>
                            <Button
                                onClick={openCreateDialog}
                                size="icon"
                                aria-label="Tambah Jurusan"
                                className="shadow-sm"
                            >
                                <Plus className="size-4" />
                            </Button>
                        </TooltipTrigger>
                        <TooltipContent>Tambah Jurusan</TooltipContent>
                    </Tooltip>
                </div>

                <div className="rounded-xl border bg-card shadow-xs overflow-hidden">
                    <Table>
                        <TableHeader>
                            <TableRow>
                                <TableHead>Nama Jurusan</TableHead>
                                <TableHead>Status</TableHead>
                                <TableHead>Jumlah Siswa</TableHead>
                                <TableHead className="text-right">Aksi</TableHead>
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {majors.length === 0 ? (
                                <TableRow>
                                    <TableCell colSpan={4} className="h-32 text-center text-muted-foreground">
                                        Belum ada data jurusan.
                                    </TableCell>
                                </TableRow>
                            ) : (
                                majors.map((item) => {
                                    const isReferenced = item.students_count > 0;
                                    return (
                                        <TableRow key={item.id} className="transition-colors hover:bg-muted/50">
                                            <TableCell className="font-semibold">
                                                <div className="flex items-center gap-2">
                                                    <GraduationCap className="size-4 text-muted-foreground" />
                                                    <span>{item.name}</span>
                                                </div>
                                            </TableCell>
                                            <TableCell>
                                                <StatusBadge
                                                    status={item.is_active ? 'active' : 'inactive'}
                                                    label={item.is_active ? 'Aktif' : 'Nonaktif'}
                                                    showDot={false}
                                                />
                                            </TableCell>
                                            <TableCell>
                                                <span className="inline-flex items-center rounded-md bg-zinc-100 dark:bg-zinc-800 px-2.5 py-0.5 text-xs font-medium">
                                                    {item.students_count} Siswa
                                                </span>
                                            </TableCell>
                                            <TableCell className="text-right">
                                                <div className="flex items-center justify-end gap-2">
                                                    <Button
                                                        variant="ghost"
                                                        size="icon"
                                                        onClick={() => openEditDialog(item)}
                                                        title="Ubah"
                                                        className="size-8"
                                                    >
                                                        <Pencil className="size-4" />
                                                    </Button>

                                                    {isReferenced ? (
                                                        <span
                                                            className="inline-flex items-center gap-1 text-xs text-amber-600 dark:text-amber-400 font-medium px-2 py-1 bg-amber-500/10 rounded-md"
                                                            title="Data terkait ada, tidak dapat dihapus"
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
                                                            onHoldComplete={() => handleDelete(item)}
                                                        >
                                                            Hapus
                                                        </HoldButton>
                                                    )}
                                                </div>
                                            </TableCell>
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
                                {editingMajor ? 'Ubah Jurusan' : 'Tambah Jurusan'}
                            </DialogTitle>
                            <DialogDescription>
                                Masukkan nama kompetensi keahlian/jurusan seperti Rekayasa Perangkat Lunak.
                            </DialogDescription>
                        </DialogHeader>

                        <div className="space-y-4 py-2">
                            <div className="space-y-2">
                                <Label htmlFor="major_name">Nama Jurusan</Label>
                                <Input
                                    id="major_name"
                                    placeholder="Contoh: Rekayasa Perangkat Lunak"
                                    value={form.data.name}
                                    onChange={(e) => form.setData('name', e.target.value)}
                                    required
                                />
                                <InputError message={form.errors.name} />
                            </div>

                            <div className="flex items-center justify-between rounded-lg border p-3 bg-muted/30">
                                <div>
                                    <Label htmlFor="major_is_active" className="cursor-pointer font-medium">
                                        Status Aktif
                                    </Label>
                                    <p className="text-xs text-muted-foreground">
                                        Jurusan nonaktif tidak akan muncul di form pendaftaran siswa baru.
                                    </p>
                                </div>
                                <SmoothSwitch
                                    id="major_is_active"
                                    checked={form.data.is_active}
                                    onCheckedChange={(checked) => form.setData('is_active', checked)}
                                />
                            </div>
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

MajorsIndex.layout = {
    breadcrumbs: [
        {
            title: 'Master Jurusan',
            href: '/majors',
        },
    ],
};
