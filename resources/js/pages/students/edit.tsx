import { Head, Link, useForm } from '@inertiajs/react';
import { ArrowLeft, Save, UserCheck } from 'lucide-react';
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
import { SmoothSwitch } from '@/components/kokonutui/smooth-switch';
import InputError from '@/components/input-error';

type OptionItem = {
    id: number;
    name: string;
    is_active?: boolean;
};

type Props = {
    student: {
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
    academicYears: OptionItem[];
    classrooms: OptionItem[];
    majors: OptionItem[];
};

export default function StudentsEdit({
    student,
    academicYears,
    classrooms,
    majors,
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
        form.patch(`/students/${student.id}`);
    };

    return (
        <>
            <Head title={`Ubah Peserta - ${student.name}`} />

            <div className="flex flex-1 flex-col gap-6 p-4 md:p-6 max-w-4xl mx-auto w-full">
                <div className="flex items-center justify-between gap-4">
                    <div className="flex items-center gap-3">
                        <Button asChild variant="ghost" size="icon">
                            <Link href="/students">
                                <ArrowLeft className="size-4" />
                            </Link>
                        </Button>
                        <div>
                            <h1 className="text-2xl font-bold tracking-tight">Ubah Peserta PKL</h1>
                            <p className="text-sm text-muted-foreground">
                                Perubahan nama dan NISN otomatis memperbarui akun login siswa.
                            </p>
                        </div>
                    </div>
                </div>

                <form onSubmit={handleSubmit} className="space-y-6">
                    <div className="rounded-xl border bg-card p-6 shadow-xs space-y-6">
                        <div className="border-b pb-4">
                            <h2 className="text-lg font-semibold flex items-center gap-2">
                                <UserCheck className="size-5 text-primary" />
                                Informasi Pribadi & Akun
                            </h2>
                            <p className="text-xs text-muted-foreground">
                                Mengubah NISN akan memperbarui username login siswa.
                            </p>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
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
                                    onValueChange={(val: 'L' | 'P') => form.setData('gender', val)}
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
                                <Label htmlFor="phone">No. Handphone / WhatsApp (Opsional)</Label>
                                <Input
                                    id="phone"
                                    value={form.data.phone}
                                    onChange={(e) => form.setData('phone', e.target.value)}
                                />
                                <InputError message={form.errors.phone} />
                            </div>
                        </div>

                        <div className="border-b pt-4 pb-2">
                            <h2 className="text-base font-semibold">Penempatan Akademik</h2>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                            <div className="space-y-2">
                                <Label htmlFor="academic_year_id">Tahun Ajaran *</Label>
                                <Select
                                    value={form.data.academic_year_id}
                                    onValueChange={(val) => form.setData('academic_year_id', val)}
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
                                    onValueChange={(val) => form.setData('classroom_id', val)}
                                >
                                    <SelectTrigger id="classroom_id">
                                        <SelectValue placeholder="Pilih Kelas" />
                                    </SelectTrigger>
                                    <SelectContent>
                                        {classrooms.map((c) => (
                                            <SelectItem key={c.id} value={String(c.id)}>
                                                {c.name} {c.is_active === false ? '(Nonaktif)' : ''}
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
                                                {m.name} {m.is_active === false ? '(Nonaktif)' : ''}
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                                <InputError message={form.errors.major_id} />
                            </div>
                        </div>

                        <div className="flex items-center justify-between rounded-lg border p-4 bg-muted/20">
                            <div>
                                <Label htmlFor="is_active" className="cursor-pointer font-medium">
                                    Status Akun Aktif
                                </Label>
                                <p className="text-xs text-muted-foreground">
                                    Nonaktifkan jika siswa cuti atau telah selesai magang.
                                </p>
                            </div>
                            <SmoothSwitch
                                id="is_active"
                                checked={form.data.is_active}
                                onCheckedChange={(checked) => form.setData('is_active', checked)}
                            />
                        </div>
                    </div>

                    <div className="flex items-center justify-end gap-3">
                        <Button asChild variant="outline">
                            <Link href="/students">Batal</Link>
                        </Button>
                        <Button type="submit" disabled={form.processing} className="gap-2">
                            <Save className="size-4" />
                            {form.processing ? 'Menyimpan...' : 'Simpan Perubahan'}
                        </Button>
                    </div>
                </form>
            </div>
        </>
    );
}

StudentsEdit.layout = {
    breadcrumbs: [
        {
            title: 'Peserta PKL',
            href: '/students',
        },
        {
            title: 'Ubah Peserta',
            href: '#',
        },
    ],
};
