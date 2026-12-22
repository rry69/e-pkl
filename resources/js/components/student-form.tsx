import { Link, useForm } from '@inertiajs/react';
import { Save } from 'lucide-react';
import InputError from '@/components/input-error';
import { SmoothSwitch } from '@/components/kokonutui/smooth-switch';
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

export type OptionItem = {
    id: number;
    name: string;
    is_active?: boolean;
};

export type StudentDetail = {
    id: number;
    name: string;
    nisn: string;
    nis: string | null;
    gender: 'L' | 'P';
    phone: string | null;
    academic_year_id: number;
    classroom_id: number;
    major_id: number;
    is_active: boolean;
};

type Props = {
    student: StudentDetail;
    academicYears: OptionItem[];
    classrooms: OptionItem[];
    majors: OptionItem[];
    onSuccess?: () => void;
    onCancel?: () => void;
};

export function StudentForm({
    student,
    academicYears,
    classrooms,
    majors,
    onSuccess,
    onCancel,
}: Props) {
    const form = useForm({
        name: student.name,
        nisn: student.nisn,
        nis: student.nis || '',
        gender: student.gender,
        phone: student.phone || '',
        academic_year_id: String(student.academic_year_id),
        classroom_id: String(student.classroom_id),
        major_id: String(student.major_id),
        is_active: student.is_active,
    });

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        form.patch(`/students/${student.id}`, { onSuccess });
    };

    return (
        <form onSubmit={handleSubmit} className="space-y-6">
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <div className="space-y-2">
                    <Label htmlFor="name">Nama Lengkap *</Label>
                    <Input
                        id="name"
                        value={form.data.name}
                        onChange={(e) => form.setData('name', e.target.value)}
                        required
                    />
                    <InputError message={form.errors.name} />
                </div>

                <div className="space-y-2">
                    <Label htmlFor="nisn">NISN *</Label>
                    <Input
                        id="nisn"
                        value={form.data.nisn}
                        onChange={(e) => form.setData('nisn', e.target.value)}
                        required
                    />
                    <InputError message={form.errors.nisn} />
                </div>

                <div className="space-y-2">
                    <Label htmlFor="nis">NIS (Opsional)</Label>
                    <Input
                        id="nis"
                        value={form.data.nis}
                        onChange={(e) => form.setData('nis', e.target.value)}
                    />
                    <InputError message={form.errors.nis} />
                </div>

                <div className="space-y-2">
                    <Label htmlFor="gender">Jenis Kelamin *</Label>
                    <Select
                        value={form.data.gender}
                        onValueChange={(val: 'L' | 'P') =>
                            form.setData('gender', val)
                        }
                    >
                        <SelectTrigger id="gender">
                            <SelectValue placeholder="Pilih Jenis Kelamin" />
                        </SelectTrigger>
                        <SelectContent>
                            <SelectItem value="L">Laki-laki</SelectItem>
                            <SelectItem value="P">Perempuan</SelectItem>
                        </SelectContent>
                    </Select>
                    <InputError message={form.errors.gender} />
                </div>

                <div className="space-y-2 md:col-span-2">
                    <Label htmlFor="phone">
                        No. Handphone / WhatsApp (Opsional)
                    </Label>
                    <Input
                        id="phone"
                        value={form.data.phone}
                        onChange={(e) => form.setData('phone', e.target.value)}
                    />
                    <InputError message={form.errors.phone} />
                </div>
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                <div className="space-y-2">
                    <Label htmlFor="academic_year_id">Tahun Ajaran *</Label>
                    <Select
                        value={form.data.academic_year_id}
                        onValueChange={(val) =>
                            form.setData('academic_year_id', val)
                        }
                    >
                        <SelectTrigger id="academic_year_id">
                            <SelectValue placeholder="Pilih Tahun Ajaran" />
                        </SelectTrigger>
                        <SelectContent>
                            {academicYears.map((ay) => (
                                <SelectItem key={ay.id} value={String(ay.id)}>
                                    {ay.name} {ay.is_active ? '(Aktif)' : ''}
                                </SelectItem>
                            ))}
                        </SelectContent>
                    </Select>
                    <InputError message={form.errors.academic_year_id} />
                </div>

                <div className="space-y-2">
                    <Label htmlFor="classroom_id">Kelas *</Label>
                    <Select
                        value={form.data.classroom_id}
                        onValueChange={(val) =>
                            form.setData('classroom_id', val)
                        }
                    >
                        <SelectTrigger id="classroom_id">
                            <SelectValue placeholder="Pilih Kelas" />
                        </SelectTrigger>
                        <SelectContent>
                            {classrooms.map((c) => (
                                <SelectItem key={c.id} value={String(c.id)}>
                                    {c.name}{' '}
                                    {c.is_active === false ? '(Nonaktif)' : ''}
                                </SelectItem>
                            ))}
                        </SelectContent>
                    </Select>
                    <InputError message={form.errors.classroom_id} />
                </div>

                <div className="space-y-2">
                    <Label htmlFor="major_id">Jurusan *</Label>
                    <Select
                        value={form.data.major_id}
                        onValueChange={(val) => form.setData('major_id', val)}
                    >
                        <SelectTrigger id="major_id">
                            <SelectValue placeholder="Pilih Jurusan" />
                        </SelectTrigger>
                        <SelectContent>
                            {majors.map((m) => (
                                <SelectItem key={m.id} value={String(m.id)}>
                                    {m.name}{' '}
                                    {m.is_active === false ? '(Nonaktif)' : ''}
                                </SelectItem>
                            ))}
                        </SelectContent>
                    </Select>
                    <InputError message={form.errors.major_id} />
                </div>
            </div>

            <div className="flex items-center justify-between rounded-lg border border-border bg-muted/20 p-4">
                <div>
                    <Label
                        htmlFor="is_active"
                        className="cursor-pointer font-medium"
                    >
                        Status Akun Aktif
                    </Label>
                    <p className="text-xs text-muted-foreground">
                        Nonaktifkan jika siswa cuti atau telah selesai magang.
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

            <div className="flex items-center justify-end gap-3">
                {onCancel ? (
                    <Button type="button" variant="outline" onClick={onCancel}>
                        Batal
                    </Button>
                ) : (
                    <Button asChild variant="outline">
                        <Link href="/students">Batal</Link>
                    </Button>
                )}
                <Button
                    type="submit"
                    disabled={form.processing}
                    className="gap-2"
                >
                    <Save className="size-4" />
                    {form.processing ? 'Menyimpan...' : 'Simpan Perubahan'}
                </Button>
            </div>
        </form>
    );
}
