'use client';

import { useForm } from '@inertiajs/react';
import { AlertCircle } from 'lucide-react';
import { Check, RefreshDouble, Xmark } from 'iconoir-react';
import {
    Dialog,
    DialogClose,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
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
            <DialogContent className="flex max-h-[calc(100dvh-2rem)] flex-col gap-0 overflow-hidden rounded-xl border border-border/60 bg-card p-0 shadow-sm motion-reduce:animate-none! sm:max-w-[560px] [&>button]:hidden">
                <form
                    onSubmit={handleSubmit}
                    className="flex min-h-0 flex-1 flex-col"
                >
                    <DialogHeader className="shrink-0 gap-1 px-5 py-4 pr-14 text-left sm:px-6">
                        <DialogTitle className="text-base leading-tight font-semibold tracking-tight">
                            Tambah Peserta PKL
                        </DialogTitle>
                        <DialogDescription className="text-xs leading-relaxed text-muted-foreground">
                            Isi data peserta. Akun login dibuat otomatis dari
                            NISN.
                        </DialogDescription>
                    </DialogHeader>

                    <DialogClose asChild>
                        <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            aria-label="Tutup dialog"
                            className="absolute top-3 right-3 size-8 rounded-md text-muted-foreground hover:bg-accent hover:text-foreground sm:top-3.5 sm:right-4"
                        >
                            <Xmark className="size-4" aria-hidden="true" />
                        </Button>
                    </DialogClose>

                    <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-5 pb-5 sm:px-6 sm:pb-6">
                        <div className="space-y-1.5">
                            <Label
                                htmlFor="student-name"
                                className="text-[13px] font-medium"
                            >
                                Nama Lengkap{' '}
                                <span className="text-destructive">*</span>
                            </Label>
                            <Input
                                id="student-name"
                                placeholder="Contoh: Muhammad Farhan"
                                value={form.data.name}
                                onChange={(e) =>
                                    form.setData('name', e.target.value)
                                }
                                aria-invalid={Boolean(form.errors.name)}
                                aria-describedby={
                                    form.errors.name
                                        ? 'student-name-error'
                                        : undefined
                                }
                                className={fieldClass}
                                required
                            />
                            <FieldError
                                id="student-name-error"
                                message={form.errors.name}
                            />
                        </div>

                        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                            <div className="min-w-0 space-y-1.5">
                                <Label
                                    htmlFor="student-nisn"
                                    className="text-[13px] font-medium"
                                >
                                    NISN{' '}
                                    <span className="text-destructive">*</span>
                                </Label>
                                <Input
                                    id="student-nisn"
                                    placeholder="10 digit NISN"
                                    value={form.data.nisn}
                                    onChange={(e) =>
                                        form.setData('nisn', e.target.value)
                                    }
                                    maxLength={20}
                                    inputMode="numeric"
                                    aria-invalid={Boolean(form.errors.nisn)}
                                    aria-describedby={
                                        form.errors.nisn
                                            ? 'student-nisn-error'
                                            : undefined
                                    }
                                    className={fieldClass}
                                    required
                                />
                                <FieldError
                                    id="student-nisn-error"
                                    message={form.errors.nisn}
                                />
                            </div>

                            <div className="min-w-0 space-y-1.5">
                                <Label
                                    htmlFor="student-nis"
                                    className="text-[13px] font-medium"
                                >
                                    NIS{' '}
                                    <span className="font-normal text-muted-foreground">
                                        (Opsional)
                                    </span>
                                </Label>
                                <Input
                                    id="student-nis"
                                    placeholder="Nomor induk sekolah"
                                    value={form.data.nis}
                                    onChange={(e) =>
                                        form.setData('nis', e.target.value)
                                    }
                                    maxLength={20}
                                    aria-invalid={Boolean(form.errors.nis)}
                                    aria-describedby={
                                        form.errors.nis
                                            ? 'student-nis-error'
                                            : undefined
                                    }
                                    className={fieldClass}
                                />
                                <FieldError
                                    id="student-nis-error"
                                    message={form.errors.nis}
                                />
                            </div>
                        </div>

                        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                            <div className="min-w-0 space-y-1.5">
                                <Label
                                    htmlFor="student-gender"
                                    className="text-[13px] font-medium"
                                >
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
                                        id="student-gender"
                                        className={selectClass}
                                        aria-invalid={Boolean(
                                            form.errors.gender,
                                        )}
                                        aria-describedby={
                                            form.errors.gender
                                                ? 'student-gender-error'
                                                : undefined
                                        }
                                    >
                                        <SelectValue placeholder="Pilih jenis kelamin" />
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
                                <FieldError
                                    id="student-gender-error"
                                    message={form.errors.gender}
                                />
                            </div>

                            <div className="min-w-0 space-y-1.5">
                                <Label
                                    htmlFor="student-phone"
                                    className="text-[13px] font-medium"
                                >
                                    Nomor HP{' '}
                                    <span className="font-normal text-muted-foreground">
                                        (Opsional)
                                    </span>
                                </Label>
                                <Input
                                    id="student-phone"
                                    placeholder="08xxxxxxxxxx"
                                    value={form.data.phone}
                                    onChange={(e) =>
                                        form.setData('phone', e.target.value)
                                    }
                                    inputMode="tel"
                                    aria-invalid={Boolean(form.errors.phone)}
                                    aria-describedby={
                                        form.errors.phone
                                            ? 'student-phone-error'
                                            : undefined
                                    }
                                    className={fieldClass}
                                />
                                <FieldError
                                    id="student-phone-error"
                                    message={form.errors.phone}
                                />
                            </div>
                        </div>

                        <div className="space-y-3 border-t border-border/60 pt-4">
                            <div className="space-y-0.5">
                                <p className="text-[13px] font-medium text-foreground">
                                    Penempatan Akademik
                                </p>
                                <p className="text-xs text-muted-foreground">
                                    Tentukan tahun ajaran, kelas, dan jurusan
                                    peserta.
                                </p>
                            </div>

                            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                                <div className="min-w-0 space-y-1.5">
                                    <Label
                                        htmlFor="student-academic-year"
                                        className="text-[13px] font-medium"
                                    >
                                        Tahun Ajaran{' '}
                                        <span className="text-destructive">
                                            *
                                        </span>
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
                                        <SelectTrigger
                                            id="student-academic-year"
                                            className={selectClass}
                                            aria-invalid={Boolean(
                                                form.errors.academic_year_id,
                                            )}
                                            aria-describedby={
                                                form.errors.academic_year_id
                                                    ? 'student-ay-error'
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
                                                    {ay.is_active
                                                        ? ' (Aktif)'
                                                        : ''}
                                                </SelectItem>
                                            ))}
                                        </SelectContent>
                                    </Select>
                                    <FieldError
                                        id="student-ay-error"
                                        message={form.errors.academic_year_id}
                                    />
                                </div>

                                <div className="min-w-0 space-y-1.5">
                                    <Label
                                        htmlFor="student-classroom"
                                        className="text-[13px] font-medium"
                                    >
                                        Kelas{' '}
                                        <span className="text-destructive">
                                            *
                                        </span>
                                    </Label>
                                    <Select
                                        value={form.data.classroom_id}
                                        onValueChange={(val) =>
                                            form.setData('classroom_id', val)
                                        }
                                    >
                                        <SelectTrigger
                                            id="student-classroom"
                                            className={selectClass}
                                            aria-invalid={Boolean(
                                                form.errors.classroom_id,
                                            )}
                                            aria-describedby={
                                                form.errors.classroom_id
                                                    ? 'student-class-error'
                                                    : undefined
                                            }
                                        >
                                            <SelectValue placeholder="Pilih kelas" />
                                        </SelectTrigger>
                                        <SelectContent className="max-w-[calc(100vw-2rem)]">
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
                                    <FieldError
                                        id="student-class-error"
                                        message={form.errors.classroom_id}
                                    />
                                </div>

                                <div className="min-w-0 space-y-1.5">
                                    <Label
                                        htmlFor="student-major"
                                        className="text-[13px] font-medium"
                                    >
                                        Jurusan{' '}
                                        <span className="text-destructive">
                                            *
                                        </span>
                                    </Label>
                                    <Select
                                        value={form.data.major_id}
                                        onValueChange={(val) =>
                                            form.setData('major_id', val)
                                        }
                                    >
                                        <SelectTrigger
                                            id="student-major"
                                            className={selectClass}
                                            aria-invalid={Boolean(
                                                form.errors.major_id,
                                            )}
                                            aria-describedby={
                                                form.errors.major_id
                                                    ? 'student-major-error'
                                                    : undefined
                                            }
                                        >
                                            <SelectValue placeholder="Pilih jurusan" />
                                        </SelectTrigger>
                                        <SelectContent className="max-w-[calc(100vw-2rem)]">
                                            {activeMajors.map((m) => (
                                                <SelectItem
                                                    key={m.id}
                                                    value={String(m.id)}
                                                    className="whitespace-normal"
                                                >
                                                    <span className="block leading-snug">
                                                        {m.name}
                                                    </span>
                                                </SelectItem>
                                            ))}
                                        </SelectContent>
                                    </Select>
                                    <FieldError
                                        id="student-major-error"
                                        message={form.errors.major_id}
                                    />
                                </div>
                            </div>
                        </div>

                        <div className="flex items-center justify-between gap-4 rounded-lg border border-border/60 bg-muted/20 px-3.5 py-3">
                            <div className="min-w-0 space-y-0.5">
                                <Label
                                    htmlFor="student-active"
                                    className="cursor-pointer text-[13px] font-medium text-foreground"
                                >
                                    Status Akun Aktif
                                </Label>
                                <p className="text-xs leading-relaxed text-muted-foreground">
                                    Peserta dapat masuk untuk absensi dan
                                    jurnal.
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

                    <div className="flex shrink-0 items-center justify-end gap-2 border-t border-border/60 bg-background px-5 py-4 sm:px-6">
                        <DialogClose asChild>
                            <Button
                                type="button"
                                variant="ghost"
                                disabled={form.processing}
                                className="h-9 px-3 text-sm text-muted-foreground hover:text-foreground"
                            >
                                Batal
                            </Button>
                        </DialogClose>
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
