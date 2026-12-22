'use client';

import { useForm } from '@inertiajs/react';
import {
    Dialog,
    DialogContent,
    DialogHeader,
    DialogTitle,
    DialogDescription,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import InputError from '@/components/input-error';
import { SmoothSwitch } from '@/components/kokonutui/smooth-switch';

interface OptionItem {
    id: number;
    name: string;
    is_active?: boolean;
}

interface CreateStudentDialogProps {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    academicYears: OptionItem[];
    classrooms: OptionItem[];
    majors: OptionItem[];
    defaultAcademicYearId?: number;
}

export function CreateStudentDialog({
    open,
    onOpenChange,
    academicYears,
    classrooms,
    majors,
    defaultAcademicYearId,
}: CreateStudentDialogProps) {
    const activeClassrooms = classrooms.filter((c) => c.is_active !== false);
    const activeMajors = majors.filter((m) => m.is_active !== false);

    const form = useForm({
        name: '',
        nisn: '',
        nis: '',
        gender: 'L' as 'L' | 'P',
        phone: '',
        academic_year_id: defaultAcademicYearId
            ? String(defaultAcademicYearId)
            : '',
        classroom_id: '',
        major_id: '',
        is_active: true,
    });

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        form.post('/students', {
            onSuccess: () => {
                form.reset();
                onOpenChange(false);
            },
        });
    };

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="overflow-hidden rounded-2xl border-border/80 p-0 shadow-2xl sm:max-w-xl">
                {/* Header Clean */}
                <div className="border-b px-6 pt-6 pb-4">
                    <DialogHeader className="space-y-1">
                        <DialogTitle className="text-lg font-semibold tracking-tight">
                            Tambah Peserta PKL Baru
                        </DialogTitle>
                        <DialogDescription className="text-xs text-muted-foreground">
                            Akun login akan dibuat otomatis menggunakan nomor
                            NISN.
                        </DialogDescription>
                    </DialogHeader>
                </div>

                {/* Form Body */}
                <form onSubmit={handleSubmit}>
                    <div className="max-h-[70vh] space-y-4 overflow-y-auto p-6">
                        {/* Data Pribadi */}
                        <div className="space-y-2">
                            <Label htmlFor="student-name">Nama Lengkap *</Label>
                            <Input
                                id="student-name"
                                placeholder="Contoh: Muhammad Farhan"
                                value={form.data.name}
                                onChange={(e) =>
                                    form.setData('name', e.target.value)
                                }
                                required
                            />
                            <InputError message={form.errors.name} />
                        </div>

                        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                            <div className="space-y-2">
                                <Label htmlFor="student-nisn">
                                    NISN (10 Digit) *
                                </Label>
                                <Input
                                    id="student-nisn"
                                    placeholder="Contoh: 0051234567"
                                    value={form.data.nisn}
                                    onChange={(e) =>
                                        form.setData('nisn', e.target.value)
                                    }
                                    maxLength={20}
                                    required
                                />
                                <InputError message={form.errors.nisn} />
                            </div>

                            <div className="space-y-2">
                                <Label htmlFor="student-nis">
                                    NIS (Opsional)
                                </Label>
                                <Input
                                    id="student-nis"
                                    placeholder="Contoh: 21221004"
                                    value={form.data.nis}
                                    onChange={(e) =>
                                        form.setData('nis', e.target.value)
                                    }
                                    maxLength={20}
                                />
                                <InputError message={form.errors.nis} />
                            </div>
                        </div>

                        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                            <div className="space-y-2">
                                <Label htmlFor="student-gender">
                                    Jenis Kelamin *
                                </Label>
                                <Select
                                    value={form.data.gender}
                                    onValueChange={(val: 'L' | 'P') =>
                                        form.setData('gender', val)
                                    }
                                >
                                    <SelectTrigger id="student-gender">
                                        <SelectValue placeholder="Pilih Jenis Kelamin" />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="L">
                                            Laki-laki
                                        </SelectItem>
                                        <SelectItem value="P">
                                            Perempuan
                                        </SelectItem>
                                    </SelectContent>
                                </Select>
                                <InputError message={form.errors.gender} />
                            </div>

                            <div className="space-y-2">
                                <Label htmlFor="student-phone">
                                    No. HP / WhatsApp (Opsional)
                                </Label>
                                <Input
                                    id="student-phone"
                                    placeholder="081234567890"
                                    value={form.data.phone}
                                    onChange={(e) =>
                                        form.setData('phone', e.target.value)
                                    }
                                />
                                <InputError message={form.errors.phone} />
                            </div>
                        </div>

                        {/* Penempatan Akademik */}
                        <div className="space-y-3 border-t pt-2">
                            <span className="block text-xs font-semibold tracking-wider text-muted-foreground uppercase">
                                Penempatan Akademik
                            </span>

                            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                                <div className="space-y-2">
                                    <Label htmlFor="student-academic-year">
                                        Tahun Ajaran *
                                    </Label>
                                    <Select
                                        value={form.data.academic_year_id}
                                        onValueChange={(val) =>
                                            form.setData(
                                                'academic_year_id',
                                                val,
                                            )
                                        }
                                    >
                                        <SelectTrigger id="student-academic-year">
                                            <SelectValue placeholder="Pilih Th. Ajaran" />
                                        </SelectTrigger>
                                        <SelectContent>
                                            {academicYears.map((ay) => (
                                                <SelectItem
                                                    key={ay.id}
                                                    value={String(ay.id)}
                                                >
                                                    {ay.name}{' '}
                                                    {ay.is_active
                                                        ? '(Aktif)'
                                                        : ''}
                                                </SelectItem>
                                            ))}
                                        </SelectContent>
                                    </Select>
                                    <InputError
                                        message={form.errors.academic_year_id}
                                    />
                                </div>

                                <div className="space-y-2">
                                    <Label htmlFor="student-classroom">
                                        Kelas *
                                    </Label>
                                    <Select
                                        value={form.data.classroom_id}
                                        onValueChange={(val) =>
                                            form.setData('classroom_id', val)
                                        }
                                    >
                                        <SelectTrigger id="student-classroom">
                                            <SelectValue placeholder="Pilih Kelas" />
                                        </SelectTrigger>
                                        <SelectContent>
                                            {activeClassrooms.map((c) => (
                                                <SelectItem
                                                    key={c.id}
                                                    value={String(c.id)}
                                                >
                                                    {c.name}
                                                </SelectItem>
                                            ))}
                                        </SelectContent>
                                    </Select>
                                    <InputError
                                        message={form.errors.classroom_id}
                                    />
                                </div>

                                <div className="space-y-2">
                                    <Label htmlFor="student-major">
                                        Jurusan *
                                    </Label>
                                    <Select
                                        value={form.data.major_id}
                                        onValueChange={(val) =>
                                            form.setData('major_id', val)
                                        }
                                    >
                                        <SelectTrigger id="student-major">
                                            <SelectValue placeholder="Pilih Jurusan" />
                                        </SelectTrigger>
                                        <SelectContent>
                                            {activeMajors.map((m) => (
                                                <SelectItem
                                                    key={m.id}
                                                    value={String(m.id)}
                                                >
                                                    {m.name}
                                                </SelectItem>
                                            ))}
                                        </SelectContent>
                                    </Select>
                                    <InputError
                                        message={form.errors.major_id}
                                    />
                                </div>
                            </div>
                        </div>

                        {/* Status Akun */}
                        <div className="flex items-center justify-between rounded-xl border border-border bg-muted/20 p-3.5">
                            <div className="space-y-0.5">
                                <Label
                                    htmlFor="student-active"
                                    className="cursor-pointer text-xs font-medium"
                                >
                                    Status Akun Aktif
                                </Label>
                                <p className="text-[11px] text-muted-foreground">
                                    Peserta aktif dapat login untuk absen dan
                                    mengisi jurnal.
                                </p>
                            </div>
                            <SmoothSwitch
                                id="student-active"
                                checked={form.data.is_active}
                                onCheckedChange={(checked) =>
                                    form.setData('is_active', checked)
                                }
                            />
                        </div>
                    </div>

                    {/* Footer Modal */}
                    <div className="flex items-center justify-end gap-2.5 border-t bg-muted/10 px-6 py-3.5">
                        <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={() => onOpenChange(false)}
                            className="rounded-lg text-xs"
                        >
                            Batal
                        </Button>
                        <Button
                            type="submit"
                            size="sm"
                            disabled={form.processing}
                            className="rounded-lg text-xs shadow-xs"
                        >
                            {form.processing
                                ? 'Menyimpan...'
                                : 'Simpan Peserta'}
                        </Button>
                    </div>
                </form>
            </DialogContent>
        </Dialog>
    );
}
