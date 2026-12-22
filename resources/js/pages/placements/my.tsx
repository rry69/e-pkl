import { FormEvent, useState } from 'react';
import { Head, router, useForm } from '@inertiajs/react';
import {
    Book,
    Calendar,
    GraduationCap,
    MapPin,
    Plus,
    Undo,
    User,
} from 'iconoir-react';
import InputError from '@/components/input-error';
import { Button } from '@/components/ui/button';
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
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';

type Person = { id: number; name: string };
type Place = {
    id: number;
    name: string;
    quota: number;
    remaining_quota: number;
};
type Placement = {
    id: number;
    status: string;
    start_date: string;
    end_date: string;
    note: string | null;
    decision_note: string | null;
    place: Place;
    teacher: Person | null;
    supervisor: Person | null;
    academic_year: { name: string };
};
type AcademicYear = {
    name: string;
    start_date: string;
    end_date: string;
} | null;
type Props = {
    placement: Placement | null;
    history: Placement[];
    places: Place[];
    academicYear: AcademicYear;
    canSubmit: boolean;
};

const statusMeta: Record<string, { label: string; dot: string; text: string }> =
    {
        diajukan: {
            label: 'Diajukan',
            dot: 'bg-amber-500',
            text: 'text-amber-700 dark:text-amber-400',
        },
        aktif: {
            label: 'Aktif',
            dot: 'bg-emerald-500',
            text: 'text-emerald-700 dark:text-emerald-400',
        },
        selesai: {
            label: 'Selesai',
            dot: 'bg-emerald-500',
            text: 'text-emerald-700 dark:text-emerald-400',
        },
        ditolak: {
            label: 'Ditolak',
            dot: 'bg-rose-500',
            text: 'text-rose-700 dark:text-rose-400',
        },
        ditarik: {
            label: 'Ditarik',
            dot: 'bg-muted-foreground/60',
            text: 'text-muted-foreground',
        },
    };
const statusFor = (status: string) =>
    statusMeta[status] ?? {
        label: status,
        dot: 'bg-muted-foreground/60',
        text: 'text-muted-foreground',
    };

function StatusLabel({ status }: { status: string }) {
    const meta = statusFor(status);
    return (
        <span
            className={`inline-flex items-center gap-1.5 text-xs font-medium ${meta.text}`}
        >
            <span
                aria-hidden="true"
                className={`size-1.5 shrink-0 rounded-full ${meta.dot}`}
            />
            {meta.label}
        </span>
    );
}

const formatDate = (value: string): string =>
    `${value.slice(8, 10)}/${value.slice(5, 7)}/${value.slice(0, 4)}`;
const formatPeriod = (start: string, end: string): string =>
    `${formatDate(start)} – ${formatDate(end)}`;

export default function MyPlacement({
    placement,
    history,
    places,
    academicYear,
    canSubmit,
}: Props) {
    const [open, setOpen] = useState(false);
    const form = useForm({
        place_id: '',
        start_date: academicYear?.start_date ?? '',
        end_date: academicYear?.end_date ?? '',
        note: '',
    });

    const openSubmit = () => {
        form.reset();
        form.clearErrors();
        form.setData({
            place_id: '',
            start_date: academicYear?.start_date ?? '',
            end_date: academicYear?.end_date ?? '',
            note: '',
        });
        setOpen(true);
    };
    const submit = (event: FormEvent) => {
        event.preventDefault();
        form.post('/my-placement', { onSuccess: () => setOpen(false) });
    };
    const withdraw = (id: number) => {
        router.patch(`/my-placement/${id}/withdraw`);
    };

    return (
        <>
            <Head title="Penempatan Saya" />
            <div className="flex w-full flex-1 flex-col gap-6 p-4 sm:p-6">
                <header className="flex flex-wrap items-end justify-between gap-4">
                    <div className="space-y-1">
                        <h1 className="text-2xl font-semibold tracking-tight">
                            Penempatan Saya
                        </h1>
                        <p className="text-sm text-muted-foreground">
                            Ajukan dan pantau penempatan PKL tahun ajaran
                            berjalan.
                        </p>
                    </div>
                    {canSubmit && (
                        <Button type="button" onClick={openSubmit}>
                            <Plus className="size-4" aria-hidden="true" />
                            Ajukan penempatan
                        </Button>
                    )}
                </header>

                {placement ? (
                    <section
                        aria-labelledby="current-placement-heading"
                        className="overflow-hidden rounded-xl border border-border bg-card shadow-xs"
                    >
                        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-muted/40 px-4 py-2.5 sm:px-5">
                            <p className="text-xs font-medium text-muted-foreground">
                                Penempatan terbaru
                            </p>
                            <StatusLabel status={placement.status} />
                        </div>
                        <div className="grid gap-5 p-4 sm:p-5 md:grid-cols-12 md:gap-6">
                            <div className="min-w-0 md:col-span-7">
                                <h2
                                    id="current-placement-heading"
                                    className="text-xl leading-tight font-semibold tracking-tight sm:text-2xl"
                                >
                                    {placement.place.name}
                                </h2>
                                <dl className="mt-4 grid gap-4 text-sm sm:grid-cols-2">
                                    <div>
                                        <dt className="flex items-center gap-1.5 text-xs text-muted-foreground">
                                            <Calendar
                                                className="size-3.5 shrink-0"
                                                aria-hidden="true"
                                            />
                                            Periode PKL
                                        </dt>
                                        <dd className="mt-0.5 font-medium tabular-nums">
                                            {formatPeriod(
                                                placement.start_date,
                                                placement.end_date,
                                            )}
                                        </dd>
                                    </div>
                                    <div>
                                        <dt className="flex items-center gap-1.5 text-xs text-muted-foreground">
                                            <Book
                                                className="size-3.5 shrink-0"
                                                aria-hidden="true"
                                            />
                                            Tahun ajaran
                                        </dt>
                                        <dd className="mt-0.5 font-medium">
                                            {placement.academic_year?.name ??
                                                '—'}
                                        </dd>
                                    </div>
                                </dl>
                            </div>
                            <dl className="grid content-start gap-4 border-t border-border pt-4 text-sm md:col-span-5 md:border-t-0 md:border-l md:border-border md:pt-0 md:pl-6">
                                <div>
                                    <dt className="flex items-center gap-1.5 text-xs text-muted-foreground">
                                        <GraduationCap
                                            className="size-3.5 shrink-0"
                                            aria-hidden="true"
                                        />
                                        Guru pembimbing
                                    </dt>
                                    <dd className="mt-0.5 font-medium">
                                        {placement.teacher?.name ??
                                            'Belum ditentukan'}
                                    </dd>
                                </div>
                                <div>
                                    <dt className="flex items-center gap-1.5 text-xs text-muted-foreground">
                                        <User
                                            className="size-3.5 shrink-0"
                                            aria-hidden="true"
                                        />
                                        Pembimbing lapangan
                                    </dt>
                                    <dd className="mt-0.5 font-medium">
                                        {placement.supervisor?.name ??
                                            'Belum ditentukan'}
                                    </dd>
                                </div>
                            </dl>
                        </div>
                        {(placement.decision_note ||
                            placement.note ||
                            placement.status === 'diajukan') && (
                            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border px-4 py-3.5 sm:px-5">
                                <div className="max-w-2xl min-w-0 flex-1 text-sm">
                                    {placement.decision_note ? (
                                        <>
                                            <p className="text-xs font-medium text-muted-foreground">
                                                {placement.status === 'ditolak'
                                                    ? 'Alasan penolakan'
                                                    : 'Catatan keputusan'}
                                            </p>
                                            <p className="mt-0.5 leading-relaxed">
                                                {placement.decision_note}
                                            </p>
                                        </>
                                    ) : placement.note ? (
                                        <>
                                            <p className="text-xs font-medium text-muted-foreground">
                                                Catatan pengajuan
                                            </p>
                                            <p className="mt-0.5 leading-relaxed">
                                                {placement.note}
                                            </p>
                                        </>
                                    ) : null}
                                </div>
                                {placement.status === 'diajukan' && (
                                    <Button
                                        type="button"
                                        variant="outline"
                                        size="sm"
                                        onClick={() => withdraw(placement.id)}
                                    >
                                        <Undo
                                            className="size-3.5"
                                            aria-hidden="true"
                                        />
                                        Tarik pengajuan
                                    </Button>
                                )}
                            </div>
                        )}
                    </section>
                ) : (
                    <section className="rounded-xl border border-dashed border-border bg-card/60 px-6 py-10 text-center shadow-xs">
                        <span
                            aria-hidden="true"
                            className="mx-auto mb-3 flex size-10 items-center justify-center rounded-full border border-border bg-muted/50 text-muted-foreground"
                        >
                            <MapPin className="size-5" />
                        </span>
                        <h2 className="text-base font-semibold tracking-tight">
                            Belum ada pengajuan penempatan
                        </h2>
                        <p className="mx-auto mt-1 max-w-md text-sm leading-relaxed text-muted-foreground">
                            {canSubmit
                                ? 'Ajukan penempatan ke tempat magang yang tersedia untuk memulai PKL.'
                                : 'Pengajuan penempatan dapat dilakukan saat tahun ajaran aktif.'}
                        </p>
                    </section>
                )}

                <section
                    aria-labelledby="placement-history-heading"
                    className="space-y-3"
                >
                    <div className="flex items-baseline justify-between gap-3">
                        <h2
                            id="placement-history-heading"
                            className="text-base font-semibold tracking-tight"
                        >
                            Riwayat
                        </h2>
                        {history.length > 0 && (
                            <p className="text-xs text-muted-foreground tabular-nums">
                                {history.length} penempatan
                            </p>
                        )}
                    </div>
                    {history.length === 0 ? (
                        <p className="rounded-xl border border-dashed border-border bg-card/60 px-4 py-8 text-center text-sm text-muted-foreground">
                            Belum ada riwayat penempatan.
                        </p>
                    ) : (
                        <div className="overflow-hidden rounded-xl border border-border bg-card shadow-xs">
                            <div className="hidden grid-cols-12 gap-4 border-b border-border bg-muted/40 px-4 py-2 text-xs font-medium text-muted-foreground md:grid">
                                <span className="col-span-4">Tempat</span>
                                <span className="col-span-3">Periode</span>
                                <span className="col-span-2">Status</span>
                                <span className="col-span-3">Catatan</span>
                            </div>
                            <ul className="divide-y divide-border">
                                {history.map((item) => {
                                    const note =
                                        item.decision_note ?? item.note;
                                    return (
                                        <li
                                            key={item.id}
                                            className="grid gap-1.5 px-4 py-3.5 text-sm transition-colors hover:bg-muted/30 md:grid-cols-12 md:items-start md:gap-4"
                                        >
                                            <div className="flex flex-wrap items-baseline justify-between gap-2 md:col-span-4 md:block">
                                                <p className="leading-snug font-medium">
                                                    {item.place.name}
                                                </p>
                                                <div className="md:hidden">
                                                    <StatusLabel
                                                        status={item.status}
                                                    />
                                                </div>
                                            </div>
                                            <p className="text-xs text-muted-foreground tabular-nums md:col-span-3 md:pt-0.5 md:text-sm md:text-foreground">
                                                <span className="md:hidden">
                                                    Periode:{' '}
                                                </span>
                                                {formatPeriod(
                                                    item.start_date,
                                                    item.end_date,
                                                )}
                                            </p>
                                            <div className="hidden md:col-span-2 md:block md:pt-0.5">
                                                <StatusLabel
                                                    status={item.status}
                                                />
                                            </div>
                                            <p
                                                className={`leading-relaxed md:col-span-3 ${note ? '' : 'text-muted-foreground'}`}
                                            >
                                                {note ?? '—'}
                                            </p>
                                        </li>
                                    );
                                })}
                            </ul>
                        </div>
                    )}
                </section>
            </div>

            <Dialog open={open} onOpenChange={setOpen}>
                <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto">
                    <DialogHeader>
                        <DialogTitle>Ajukan penempatan</DialogTitle>
                        <DialogDescription>
                            {academicYear
                                ? `Pilih tempat dan periode PKL dalam tahun ajaran ${academicYear.name} (${formatPeriod(academicYear.start_date, academicYear.end_date)}).`
                                : 'Pilih tempat dan periode PKL dalam tahun ajaran aktif.'}
                        </DialogDescription>
                    </DialogHeader>
                    <form onSubmit={submit} className="grid gap-4">
                        <div className="grid gap-2">
                            <Label htmlFor="my-place">Tempat magang</Label>
                            <Select
                                value={form.data.place_id}
                                onValueChange={(value) =>
                                    form.setData('place_id', value)
                                }
                            >
                                <SelectTrigger id="my-place" className="w-full">
                                    <SelectValue placeholder="Pilih tempat" />
                                </SelectTrigger>
                                <SelectContent>
                                    {places.map((item) => (
                                        <SelectItem
                                            key={item.id}
                                            value={String(item.id)}
                                        >
                                            {item.name} ({item.remaining_quota}{' '}
                                            tersisa)
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                            {places.length === 0 && (
                                <p className="text-xs text-muted-foreground">
                                    Belum ada tempat magang aktif yang tersedia.
                                </p>
                            )}
                            <InputError message={form.errors.place_id} />
                        </div>
                        <div className="grid gap-4 sm:grid-cols-2">
                            <div className="grid gap-2">
                                <Label htmlFor="my-start">Mulai</Label>
                                <Input
                                    id="my-start"
                                    type="date"
                                    value={form.data.start_date}
                                    onChange={(event) =>
                                        form.setData(
                                            'start_date',
                                            event.target.value,
                                        )
                                    }
                                />
                                <InputError message={form.errors.start_date} />
                            </div>
                            <div className="grid gap-2">
                                <Label htmlFor="my-end">Selesai</Label>
                                <Input
                                    id="my-end"
                                    type="date"
                                    value={form.data.end_date}
                                    onChange={(event) =>
                                        form.setData(
                                            'end_date',
                                            event.target.value,
                                        )
                                    }
                                />
                                <InputError message={form.errors.end_date} />
                            </div>
                        </div>
                        <div className="grid gap-2">
                            <Label htmlFor="my-note">Catatan (opsional)</Label>
                            <Textarea
                                id="my-note"
                                rows={3}
                                value={form.data.note}
                                onChange={(event) =>
                                    form.setData('note', event.target.value)
                                }
                                placeholder="Tambahan untuk pengajuan, misalnya kebutuhan khusus."
                            />
                            <InputError message={form.errors.note} />
                        </div>
                        <DialogFooter>
                            <Button
                                type="button"
                                variant="outline"
                                onClick={() => setOpen(false)}
                                disabled={form.processing}
                            >
                                Batal
                            </Button>
                            <Button type="submit" disabled={form.processing}>
                                {form.processing
                                    ? 'Mengirim...'
                                    : 'Kirim pengajuan'}
                            </Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>
        </>
    );
}
