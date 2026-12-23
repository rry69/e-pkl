import { Link, useForm } from '@inertiajs/react';
import { AlertCircle } from 'lucide-react';
import { Check, RefreshDouble } from 'iconoir-react';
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
    modal?: boolean;
};

const fieldClass =
    'h-10 border-foreground/50 bg-background text-sm shadow-none focus-visible:border-ring focus-visible:ring-ring/40 dark:border-foreground/40';
const selectClass = fieldClass + ' w-full min-w-0 data-[size=default]:h-10';

function FieldError({ id, message }: { id: string; message?: string }) {
    if (!message) return null;

    return (
        <div className="flex items-start gap-1.5">
            <AlertCircle
                className="mt-0.5 size-3.5 shrink-0 text-destructive"
                aria-hidden="true"
            />
            <InputError id={id} message={message} />
        </div>
    );
}

export function StudentForm({
    student,
    academicYears,
    classrooms,
    majors,
    onSuccess,
    onCancel,
    modal = false,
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

    const fields = (
        <>
            <div className="space-y-1.5">
                <Label htmlFor="name" className="text-[13px] font-medium">
                    Nama Lengkap <span className="text-destructive">*</span>
                </Label>
                <Input
                    id="name"
                    value={form.data.name}
                    onChange={(e) => form.setData('name', e.target.value)}
                    aria-invalid={Boolean(form.errors.name)}
                    aria-describedby={
                        form.errors.name ? 'name-error' : undefined
                    }
                    className={fieldClass}
                    required
                />
                <FieldError id="name-error" message={form.errors.name} />
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="min-w-0 space-y-1.5">
                    <Label htmlFor="nisn" className="text-[13px] font-medium">
                        NISN <span className="text-destructive">*</span>
                    </Label>
                    <Input
                        id="nisn"
                        value={form.data.nisn}
                        onChange={(e) => form.setData('nisn', e.target.value)}
                        maxLength={20}
                        inputMode="numeric"
                        aria-invalid={Boolean(form.errors.nisn)}
                        aria-describedby={
                            form.errors.nisn ? 'nisn-error' : undefined
                        }
                        className={fieldClass}
                        required
                    />
                    <FieldError id="nisn-error" message={form.errors.nisn} />
                </div>

                <div className="min-w-0 space-y-1.5">
                    <Label htmlFor="nis" className="text-[13px] font-medium">
                        NIS{' '}
                        <span className="font-normal text-muted-foreground">
                            (Opsional)
                        </span>
                    </Label>
                    <Input
                        id="nis"
                        value={form.data.nis}
                        onChange={(e) => form.setData('nis', e.target.value)}
                        maxLength={20}
                        aria-invalid={Boolean(form.errors.nis)}
                        aria-describedby={
                            form.errors.nis ? 'nis-error' : undefined
                        }
                        className={fieldClass}
                    />
                    <FieldError id="nis-error" message={form.errors.nis} />
                </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="min-w-0 space-y-1.5">
                    <Label htmlFor="gender" className="text-[13px] font-medium">
                        Jenis Kelamin{' '}
                        <span className="text-destructive">*</span>
                    </Label>
                    <Select
                        value={form.data.gender}
                        onValueChange={(val: 'L' | 'P') =>
                            form.setData('gender', val)
                        }
                    >
                        <SelectTrigger
                            id="gender"
                            className={selectClass}
                            aria-invalid={Boolean(form.errors.gender)}
                            aria-describedby={
                                form.errors.gender ? 'gender-error' : undefined
                            }
                        >
                            <SelectValue placeholder="Pilih jenis kelamin" />
                        </SelectTrigger>
                        <SelectContent>
                            <SelectItem value="L">Laki-laki</SelectItem>
                            <SelectItem value="P">Perempuan</SelectItem>
                        </SelectContent>
                    </Select>
                    <FieldError
                        id="gender-error"
                        message={form.errors.gender}
                    />
                </div>

                <div className="min-w-0 space-y-1.5">
                    <Label htmlFor="phone" className="text-[13px] font-medium">
                        Nomor HP{' '}
                        <span className="font-normal text-muted-foreground">
                            (Opsional)
                        </span>
                    </Label>
                    <Input
                        id="phone"
                        value={form.data.phone}
                        onChange={(e) => form.setData('phone', e.target.value)}
                        inputMode="tel"
                        aria-invalid={Boolean(form.errors.phone)}
                        aria-describedby={
                            form.errors.phone ? 'phone-error' : undefined
                        }
                        className={fieldClass}
                    />
                    <FieldError id="phone-error" message={form.errors.phone} />
                </div>
            </div>

            <div className="space-y-3 border-t border-border/60 pt-4">
                <div className="space-y-0.5">
                    <p className="text-[13px] font-medium text-foreground">
                        Penempatan Akademik
                    </p>
                    <p className="text-xs text-muted-foreground">
                        Tentukan tahun ajaran, kelas, dan jurusan peserta.
                    </p>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                    <div className="min-w-0 space-y-1.5">
                        <Label
                            htmlFor="academic_year_id"
                            className="text-[13px] font-medium"
                        >
                            Tahun Ajaran{' '}
                            <span className="text-destructive">*</span>
                        </Label>
                        <Select
                            value={form.data.academic_year_id}
                            onValueChange={(val) =>
                                form.setData('academic_year_id', val)
                            }
                        >
                            <SelectTrigger
                                id="academic_year_id"
                                className={selectClass}
                                aria-invalid={Boolean(
                                    form.errors.academic_year_id,
                                )}
                                aria-describedby={
                                    form.errors.academic_year_id
                                        ? 'ay-error'
                                        : undefined
                                }
                            >
                                <SelectValue placeholder="Pilih tahun ajaran" />
                            </SelectTrigger>
                            <SelectContent className="max-w-[calc(100vw-2rem)]">
                                {academicYears.map((ay) => (
                                    <SelectItem
                                        key={ay.id}
                                        value={String(ay.id)}
                                    >
                                        {ay.name}
                                        {ay.is_active ? ' (Aktif)' : ''}
                                    </SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                        <FieldError
                            id="ay-error"
                            message={form.errors.academic_year_id}
                        />
                    </div>

                    <div className="min-w-0 space-y-1.5">
                        <Label
                            htmlFor="classroom_id"
                            className="text-[13px] font-medium"
                        >
                            Kelas <span className="text-destructive">*</span>
                        </Label>
                        <Select
                            value={form.data.classroom_id}
                            onValueChange={(val) =>
                                form.setData('classroom_id', val)
                            }
                        >
                            <SelectTrigger
                                id="classroom_id"
                                className={selectClass}
                                aria-invalid={Boolean(form.errors.classroom_id)}
                                aria-describedby={
                                    form.errors.classroom_id
                                        ? 'classroom-error'
                                        : undefined
                                }
                            >
                                <SelectValue placeholder="Pilih kelas" />
                            </SelectTrigger>
                            <SelectContent className="max-w-[calc(100vw-2rem)]">
                                {classrooms.map((c) => (
                                    <SelectItem key={c.id} value={String(c.id)}>
                                        {c.name}
                                        {c.is_active === false
                                            ? ' (Nonaktif)'
                                            : ''}
                                    </SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                        <FieldError
                            id="classroom-error"
                            message={form.errors.classroom_id}
                        />
                    </div>

                    <div className="min-w-0 space-y-1.5">
                        <Label
                            htmlFor="major_id"
                            className="text-[13px] font-medium"
                        >
                            Jurusan <span className="text-destructive">*</span>
                        </Label>
                        <Select
                            value={form.data.major_id}
                            onValueChange={(val) =>
                                form.setData('major_id', val)
                            }
                        >
                            <SelectTrigger
                                id="major_id"
                                className={selectClass}
                                aria-invalid={Boolean(form.errors.major_id)}
                                aria-describedby={
                                    form.errors.major_id
                                        ? 'major-error'
                                        : undefined
                                }
                            >
                                <SelectValue placeholder="Pilih jurusan" />
                            </SelectTrigger>
                            <SelectContent className="max-w-[calc(100vw-2rem)]">
                                {majors.map((m) => (
                                    <SelectItem
                                        key={m.id}
                                        value={String(m.id)}
                                        className="whitespace-normal"
                                    >
                                        <span className="block leading-snug">
                                            {m.name}
                                            {m.is_active === false
                                                ? ' (Nonaktif)'
                                                : ''}
                                        </span>
                                    </SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                        <FieldError
                            id="major-error"
                            message={form.errors.major_id}
                        />
                    </div>
                </div>
            </div>

            <div className="flex items-center justify-between gap-4 rounded-lg border border-border/60 bg-muted/20 px-3.5 py-3">
                <div className="min-w-0 space-y-0.5">
                    <Label
                        htmlFor="is_active"
                        className="cursor-pointer text-[13px] font-medium text-foreground"
                    >
                        Status Akun Aktif
                    </Label>
                    <p className="text-xs leading-relaxed text-muted-foreground">
                        Nonaktifkan jika peserta cuti atau sudah selesai magang.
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
        </>
    );

    const actions = (
        <>
            {onCancel ? (
                <Button
                    type="button"
                    variant="ghost"
                    onClick={onCancel}
                    disabled={form.processing}
                    className="h-9 px-3 text-sm text-muted-foreground hover:text-foreground"
                >
                    Batal
                </Button>
            ) : (
                <Button
                    asChild
                    variant="ghost"
                    className="h-9 px-3 text-sm text-muted-foreground hover:text-foreground"
                >
                    <Link href="/students">Batal</Link>
                </Button>
            )}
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
                    <Check className="size-4" aria-hidden="true" />
                )}
                {form.processing ? 'Menyimpan...' : 'Simpan Perubahan'}
            </Button>
        </>
    );

    if (modal) {
        return (
            <form
                onSubmit={handleSubmit}
                className="flex min-h-0 flex-1 flex-col"
            >
                <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-5 pb-5 sm:px-6 sm:pb-6">
                    {fields}
                </div>
                <div className="flex shrink-0 items-center justify-end gap-2 border-t border-border/60 bg-background px-5 py-4 sm:px-6">
                    {actions}
                </div>
            </form>
        );
    }

    return (
        <form onSubmit={handleSubmit} className="space-y-6">
            <div className="space-y-4">{fields}</div>
            <div className="flex items-center justify-end gap-2">{actions}</div>
        </form>
    );
}
