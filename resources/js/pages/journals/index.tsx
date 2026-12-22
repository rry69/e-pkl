import { FormEvent, MouseEvent, useEffect, useMemo, useState } from 'react';
import { Head, Link, router, useForm } from '@inertiajs/react';
import {
    ChevronLeft,
    ChevronRight,
    Pencil,
    Plus,
    Trash2,
    X,
} from 'lucide-react';
import InputError from '@/components/input-error';
import {
    Pagination,
    PaginationContent,
    PaginationEllipsis,
    PaginationItem,
    PaginationLink,
} from '@/components/ui/pagination';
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
import { Textarea } from '@/components/ui/textarea';

type Placement = {
    id: number;
    status: string;
    start_date: string;
    end_date: string;
    place: { name: string };
};

type JournalComment = {
    id: number;
    body: string;
    created_at: string;
    commenter: { id: number; name: string } | null;
};

type Journal = {
    id: number;
    date: string;
    title: string;
    description: string;
    photos: string[] | null;
    status: 'menunggu' | 'divalidasi' | 'ditolak';
    review_note: string | null;
    comments: JournalComment[];
};

type Paginated<T> = {
    data: T[];
    current_page: number;
    last_page: number;
    total: number;
    links: { url: string | null; label: string; active: boolean }[];
};

type JournalProgress = {
    target: number;
    validated_count: number;
    percentage: number;
    remaining: number;
};

type Props = {
    placement: Placement | null;
    journals: Paginated<Journal>;
    progress: JournalProgress;
    canWrite: boolean;
    isReadOnly: boolean;
    highlightJournalId?: number | null;
};

const statusMeta: Record<
    Journal['status'],
    { label: string; dot: string; text: string }
> = {
    menunggu: {
        label: 'Menunggu validasi',
        dot: 'bg-amber-500',
        text: 'text-amber-700 dark:text-amber-400',
    },
    divalidasi: {
        label: 'Divalidasi',
        dot: 'bg-emerald-500',
        text: 'text-emerald-700 dark:text-emerald-400',
    },
    ditolak: {
        label: 'Ditolak',
        dot: 'bg-rose-500',
        text: 'text-rose-700 dark:text-rose-400',
    },
};

const isEditable = (status: Journal['status']): boolean =>
    status === 'menunggu' || status === 'ditolak';
const formatDate = (value: string): string =>
    `${value.slice(8, 10)}/${value.slice(5, 7)}/${value.slice(0, 4)}`;
const jakartaDate = new Intl.DateTimeFormat('id-ID', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    timeZone: 'Asia/Jakarta',
});
const formatTimestampDate = (value: string): string => {
    const date = new Date(value);
    return Number.isNaN(date.getTime())
        ? value.slice(0, 10)
        : jakartaDate.format(date);
};

export default function JournalsIndex({
    placement,
    journals,
    progress,
    canWrite,
    isReadOnly,
    highlightJournalId = null,
}: Props) {
    const [open, setOpen] = useState<'create' | 'edit' | null>(null);
    useEffect(() => {
        if (highlightJournalId) {
            document
                .getElementById(`journal-${highlightJournalId}`)
                ?.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }
    }, [highlightJournalId]);
    const [selected, setSelected] = useState<Journal | null>(null);
    const create = useForm<{
        date: string;
        title: string;
        description: string;
        photos: File[];
    }>({
        date: '',
        title: '',
        description: '',
        photos: [],
    });
    const edit = useForm<{ date: string; title: string; description: string }>({
        date: '',
        title: '',
        description: '',
    });

    const previews = useMemo(
        () => create.data.photos.map((file) => URL.createObjectURL(file)),
        [create.data.photos],
    );

    const openCreate = () => {
        create.reset();
        create.clearErrors();
        setOpen('create');
    };
    const openEdit = (journal: Journal) => {
        setSelected(journal);
        edit.setData({
            date: journal.date,
            title: journal.title,
            description: journal.description,
        });
        edit.clearErrors();
        setOpen('edit');
    };
    const close = () => {
        setOpen(null);
        setSelected(null);
    };

    const submitCreate = (event: FormEvent) => {
        event.preventDefault();
        create.post('/journals', {
            forceFormData: true,
            preserveScroll: true,
            onSuccess: close,
        });
    };
    const submitEdit = (event: FormEvent) => {
        event.preventDefault();
        if (selected)
            edit.patch(`/journals/${selected.id}`, {
                preserveScroll: true,
                onSuccess: close,
            });
    };
    const remove = (journal: Journal) => {
        if (window.confirm(`Hapus jurnal "${journal.title}"?`)) {
            router.delete(`/journals/${journal.id}`, { preserveScroll: true });
        }
    };

    const percentage = Math.min(100, Math.max(0, progress.percentage));

    return (
        <>
            <Head title="Jurnal Saya" />
            <div className="flex w-full flex-1 flex-col gap-6 p-4 sm:p-6">
                <header className="flex flex-wrap items-end justify-between gap-4">
                    <div className="space-y-1">
                        <h1 className="text-2xl font-semibold tracking-tight">
                            Jurnal Saya
                        </h1>
                        <p className="text-sm text-muted-foreground">
                            Catat kegiatan harian dan lihat tanggapan guru serta
                            pembimbing.
                        </p>
                    </div>
                    {canWrite && !isReadOnly && placement && (
                        <Button type="button" onClick={openCreate}>
                            <Plus />
                            Tulis jurnal
                        </Button>
                    )}
                </header>

                {placement && (
                    <section
                        aria-label="Penempatan dan progres jurnal"
                        className="grid gap-px overflow-hidden rounded-xl border bg-border md:grid-cols-12"
                    >
                        <div className="flex min-w-0 flex-col bg-muted p-4 sm:p-5 md:col-span-5">
                            <p className="text-xs font-medium text-muted-foreground">
                                Penempatan
                            </p>
                            <p className="mt-1.5 leading-snug font-medium">
                                {placement.place.name}
                            </p>
                            <p className="mt-0.5 text-sm text-muted-foreground tabular-nums">
                                {formatDate(placement.start_date)} –{' '}
                                {formatDate(placement.end_date)}
                            </p>
                            {isReadOnly && (
                                <p className="mt-3 flex items-start gap-2 text-xs leading-relaxed text-muted-foreground">
                                    <span
                                        aria-hidden="true"
                                        className="mt-1.5 size-1.5 shrink-0 rounded-full bg-zinc-400 dark:bg-zinc-500"
                                    />
                                    <span>
                                        Penempatan selesai — riwayat jurnal
                                        hanya dapat dibaca.
                                    </span>
                                </p>
                            )}
                        </div>
                        <div className="flex min-w-0 flex-col bg-card p-4 sm:p-5 md:col-span-7">
                            <div className="flex items-baseline justify-between gap-3">
                                <p className="text-xs font-medium text-muted-foreground">
                                    Progres jurnal tervalidasi
                                </p>
                                {progress.target > 0 && (
                                    <p className="text-sm font-medium tabular-nums">
                                        {progress.validated_count}/
                                        {progress.target}
                                        <span className="ml-1.5 font-normal text-muted-foreground">
                                            {progress.percentage}%
                                        </span>
                                    </p>
                                )}
                            </div>
                            {progress.target > 0 ? (
                                <>
                                    <div
                                        role="progressbar"
                                        aria-label="Progres jurnal tervalidasi"
                                        aria-valuemin={0}
                                        aria-valuemax={100}
                                        aria-valuenow={percentage}
                                        aria-valuetext={`${progress.validated_count} dari ${progress.target} jurnal tervalidasi (${progress.percentage}%)`}
                                        className="mt-3 h-1.5 overflow-hidden rounded-full bg-secondary"
                                    >
                                        <div
                                            className="h-full rounded-full bg-primary transition-[width] duration-200 ease-out motion-reduce:transition-none"
                                            style={{ width: `${percentage}%` }}
                                        />
                                    </div>
                                    <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
                                        {progress.remaining > 0
                                            ? `${progress.remaining} jurnal lagi untuk mencapai target. `
                                            : 'Target tercapai. '}
                                        Dihitung dari jumlah jurnal tervalidasi,
                                        bukan hari kegiatan; jurnal tambahan
                                        tetap dapat dikirim.
                                    </p>
                                </>
                            ) : (
                                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                                    Target belum ditetapkan. Progres tetap
                                    dihitung dari jurnal yang divalidasi.
                                </p>
                            )}
                        </div>
                    </section>
                )}

                {!placement ? (
                    <section className="rounded-xl border border-dashed bg-card/60 px-6 py-10 text-center">
                        <h2 className="text-base font-semibold tracking-tight">
                            Belum ada penempatan
                        </h2>
                        <p className="mx-auto mt-1 max-w-md text-sm leading-relaxed text-muted-foreground">
                            Jurnal dapat ditulis setelah penempatan Anda
                            disetujui.
                        </p>
                        <Button
                            asChild
                            variant="outline"
                            size="sm"
                            className="mt-4"
                        >
                            <Link href="/my-placement">
                                Lihat penempatan saya
                            </Link>
                        </Button>
                    </section>
                ) : journals.data.length === 0 ? (
                    <section className="rounded-xl border border-dashed bg-card/60 px-6 py-10 text-center">
                        <h2 className="text-base font-semibold tracking-tight">
                            Belum ada jurnal
                        </h2>
                        <p className="mx-auto mt-1 max-w-md text-sm leading-relaxed text-muted-foreground">
                            Tulis entri pertama untuk mencatat kegiatan hari
                            ini.
                        </p>
                    </section>
                ) : (
                    <section
                        aria-labelledby="journal-list-heading"
                        className="space-y-3"
                    >
                        <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                            <h2
                                id="journal-list-heading"
                                className="text-base font-semibold tracking-tight"
                            >
                                Entri jurnal
                            </h2>
                            <p className="text-xs text-muted-foreground tabular-nums">
                                Menampilkan {journals.data.length} dari{' '}
                                {journals.total} jurnal
                            </p>
                        </div>
                        <div className="overflow-hidden rounded-xl border bg-card">
                            <div className="divide-y">
                                {journals.data.map((journal) => {
                                    const meta = statusMeta[journal.status];
                                    const editable =
                                        canWrite &&
                                        !isReadOnly &&
                                        isEditable(journal.status);
                                    const highlighted =
                                        highlightJournalId === journal.id;
                                    return (
                                        <article
                                            key={journal.id}
                                            id={`journal-${journal.id}`}
                                            className={`scroll-mt-6 ${highlighted ? 'bg-primary/5 ring-1 ring-primary/40 ring-inset' : ''}`}
                                        >
                                            <div className="grid gap-3 p-4 sm:p-5 md:grid-cols-[8.5rem_minmax(0,1fr)] md:gap-6">
                                                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 md:flex-col md:items-start md:gap-1.5">
                                                    <time
                                                        dateTime={journal.date}
                                                        className="text-sm font-semibold tracking-tight tabular-nums md:text-base"
                                                    >
                                                        {formatDate(
                                                            journal.date,
                                                        )}
                                                    </time>
                                                    <span
                                                        className={`inline-flex items-center gap-1.5 text-xs font-medium ${meta.text}`}
                                                    >
                                                        <span
                                                            aria-hidden="true"
                                                            className={`size-1.5 shrink-0 rounded-full ${meta.dot}`}
                                                        />
                                                        {meta.label}
                                                    </span>
                                                </div>

                                                <div className="min-w-0">
                                                    <h3 className="text-base leading-snug font-semibold tracking-tight">
                                                        {journal.title}
                                                    </h3>
                                                    <p className="mt-1.5 text-sm leading-relaxed whitespace-pre-wrap">
                                                        {journal.description}
                                                    </p>

                                                    {journal.photos &&
                                                        journal.photos.length >
                                                            0 && (
                                                            <div className="mt-3 flex flex-wrap gap-2">
                                                                {journal.photos.map(
                                                                    (
                                                                        photoPath,
                                                                        index,
                                                                    ) => (
                                                                        <a
                                                                            key={
                                                                                photoPath
                                                                            }
                                                                            href={`/journals/${journal.id}/photos/${index}`}
                                                                            target="_blank"
                                                                            rel="noreferrer"
                                                                            className="inline-flex items-center rounded-md border bg-muted/40 px-2.5 py-1 text-xs font-medium text-muted-foreground transition-colors duration-150 hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                                                                        >
                                                                            Lihat
                                                                            foto{' '}
                                                                            {index +
                                                                                1}
                                                                        </a>
                                                                    ),
                                                                )}
                                                            </div>
                                                        )}

                                                    {journal.review_note && (
                                                        <div
                                                            className={`mt-3.5 border-l-2 pl-3 ${journal.status === 'ditolak' ? 'border-rose-500/60' : 'border-border'}`}
                                                        >
                                                            <p className="text-xs font-medium text-muted-foreground">
                                                                Catatan guru
                                                            </p>
                                                            <p className="mt-0.5 text-sm leading-relaxed">
                                                                {
                                                                    journal.review_note
                                                                }
                                                            </p>
                                                        </div>
                                                    )}

                                                    {journal.comments.length >
                                                        0 && (
                                                        <div className="mt-3.5 border-t pt-3.5">
                                                            <h4 className="text-xs font-medium text-muted-foreground">
                                                                Komentar
                                                                pembimbing
                                                            </h4>
                                                            <ul className="mt-2.5 space-y-3">
                                                                {journal.comments.map(
                                                                    (
                                                                        comment,
                                                                    ) => (
                                                                        <li
                                                                            key={
                                                                                comment.id
                                                                            }
                                                                            className="text-sm"
                                                                        >
                                                                            <p className="flex flex-wrap items-baseline gap-x-1.5 text-xs text-muted-foreground">
                                                                                <span className="font-medium text-foreground">
                                                                                    {comment
                                                                                        .commenter
                                                                                        ?.name ??
                                                                                        'Pembimbing'}
                                                                                </span>
                                                                                <span aria-hidden="true">
                                                                                    ·
                                                                                </span>
                                                                                <time
                                                                                    dateTime={
                                                                                        comment.created_at
                                                                                    }
                                                                                    className="tabular-nums"
                                                                                >
                                                                                    {formatTimestampDate(
                                                                                        comment.created_at,
                                                                                    )}
                                                                                </time>
                                                                            </p>
                                                                            <p className="mt-0.5 leading-relaxed">
                                                                                {
                                                                                    comment.body
                                                                                }
                                                                            </p>
                                                                        </li>
                                                                    ),
                                                                )}
                                                            </ul>
                                                        </div>
                                                    )}

                                                    {editable && (
                                                        <div className="mt-3.5 flex flex-wrap items-center gap-1 border-t pt-2">
                                                            <Button
                                                                type="button"
                                                                variant="ghost"
                                                                size="sm"
                                                                className="-ml-2.5 h-8 px-2.5 text-xs font-medium text-muted-foreground hover:bg-accent hover:text-foreground"
                                                                onClick={() =>
                                                                    openEdit(
                                                                        journal,
                                                                    )
                                                                }
                                                            >
                                                                <Pencil className="size-3.5" />
                                                                Ubah
                                                            </Button>
                                                            <Button
                                                                type="button"
                                                                variant="ghost"
                                                                size="sm"
                                                                className="h-8 px-2.5 text-xs font-medium text-muted-foreground hover:bg-destructive/10 hover:text-destructive focus-visible:ring-destructive/30"
                                                                onClick={() =>
                                                                    remove(
                                                                        journal,
                                                                    )
                                                                }
                                                            >
                                                                <Trash2 className="size-3.5" />
                                                                Hapus
                                                            </Button>
                                                        </div>
                                                    )}
                                                </div>
                                            </div>
                                        </article>
                                    );
                                })}
                            </div>

                            {journals.last_page > 1 && (
                                <nav
                                    aria-label="Halaman jurnal"
                                    className="flex flex-wrap items-center justify-between gap-2 border-t px-4 py-3 sm:px-5"
                                >
                                    <p
                                        className="text-xs text-muted-foreground tabular-nums"
                                        aria-live="polite"
                                    >
                                        Halaman {journals.current_page} dari{' '}
                                        {journals.last_page}
                                    </p>
                                    <Pagination
                                        aria-label="Navigasi halaman jurnal"
                                        className="mx-0 w-auto justify-end"
                                    >
                                        <PaginationContent>
                                            {journals.links.map(
                                                (link, index) => {
                                                    const label = link.label
                                                        .replace(/<[^>]*>/g, '')
                                                        .replace(
                                                            /&laquo;|&raquo;|«|»/g,
                                                            '',
                                                        )
                                                        .trim();
                                                    if (
                                                        label === '...' ||
                                                        label === '…'
                                                    ) {
                                                        return (
                                                            <PaginationItem
                                                                key={`ellipsis-${index}`}
                                                            >
                                                                <PaginationEllipsis />
                                                            </PaginationItem>
                                                        );
                                                    }
                                                    const isPrevious =
                                                        index === 0;
                                                    const isNext =
                                                        index ===
                                                        journals.links.length -
                                                            1;
                                                    const disabled = !link.url;
                                                    const onClick = (
                                                        event: MouseEvent<HTMLAnchorElement>,
                                                    ) => {
                                                        event.preventDefault();
                                                        if (link.url)
                                                            router.get(
                                                                link.url,
                                                                {},
                                                                {
                                                                    preserveState: true,
                                                                },
                                                            );
                                                    };
                                                    if (isPrevious || isNext) {
                                                        return (
                                                            <PaginationItem
                                                                key={`${isPrevious ? 'prev' : 'next'}-${index}`}
                                                            >
                                                                <PaginationLink
                                                                    href={
                                                                        link.url ??
                                                                        '#'
                                                                    }
                                                                    aria-label={
                                                                        isPrevious
                                                                            ? 'Halaman sebelumnya'
                                                                            : 'Halaman berikutnya'
                                                                    }
                                                                    aria-disabled={
                                                                        disabled
                                                                    }
                                                                    className={
                                                                        disabled
                                                                            ? 'pointer-events-none size-8 opacity-50'
                                                                            : 'size-8'
                                                                    }
                                                                    onClick={
                                                                        onClick
                                                                    }
                                                                >
                                                                    {isPrevious ? (
                                                                        <ChevronLeft
                                                                            aria-hidden="true"
                                                                            className="size-4"
                                                                        />
                                                                    ) : (
                                                                        <ChevronRight
                                                                            aria-hidden="true"
                                                                            className="size-4"
                                                                        />
                                                                    )}
                                                                </PaginationLink>
                                                            </PaginationItem>
                                                        );
                                                    }
                                                    return (
                                                        <PaginationItem
                                                            key={`${label}-${index}`}
                                                        >
                                                            <PaginationLink
                                                                href={
                                                                    link.url ??
                                                                    '#'
                                                                }
                                                                isActive={
                                                                    link.active
                                                                }
                                                                aria-label={`Halaman ${label}`}
                                                                className="size-8 tabular-nums"
                                                                onClick={
                                                                    onClick
                                                                }
                                                            >
                                                                {label}
                                                            </PaginationLink>
                                                        </PaginationItem>
                                                    );
                                                },
                                            )}
                                        </PaginationContent>
                                    </Pagination>
                                </nav>
                            )}
                        </div>
                    </section>
                )}
            </div>

            <Dialog
                open={open === 'create'}
                onOpenChange={(value) => !value && close()}
            >
                <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto">
                    <DialogHeader>
                        <DialogTitle>Tulis jurnal</DialogTitle>
                        <DialogDescription>
                            Catat kegiatan hari ini. Foto bersifat opsional,
                            maksimal 3 foto.
                        </DialogDescription>
                    </DialogHeader>
                    <form onSubmit={submitCreate} className="grid gap-4">
                        <div className="grid gap-2">
                            <Label htmlFor="journal-date">Tanggal</Label>
                            <Input
                                id="journal-date"
                                type="date"
                                value={create.data.date}
                                onChange={(event) =>
                                    create.setData('date', event.target.value)
                                }
                            />
                            <InputError message={create.errors.date} />
                        </div>
                        <div className="grid gap-2">
                            <Label htmlFor="journal-title">
                                Judul kegiatan
                            </Label>
                            <Input
                                id="journal-title"
                                value={create.data.title}
                                onChange={(event) =>
                                    create.setData('title', event.target.value)
                                }
                                placeholder="Contoh: Membuat laporan harian"
                            />
                            <InputError message={create.errors.title} />
                        </div>
                        <div className="grid gap-2">
                            <Label htmlFor="journal-description">
                                Deskripsi
                            </Label>
                            <Textarea
                                id="journal-description"
                                rows={4}
                                value={create.data.description}
                                onChange={(event) =>
                                    create.setData(
                                        'description',
                                        event.target.value,
                                    )
                                }
                                placeholder="Jelaskan kegiatan yang dilakukan hari ini."
                            />
                            <InputError message={create.errors.description} />
                        </div>
                        <div className="grid gap-2">
                            <Label htmlFor="journal-photos">
                                Foto (opsional)
                            </Label>
                            <Input
                                id="journal-photos"
                                type="file"
                                accept="image/jpeg,image/png"
                                multiple
                                onChange={(event) =>
                                    create.setData(
                                        'photos',
                                        Array.from(
                                            event.target.files ?? [],
                                        ).slice(0, 3),
                                    )
                                }
                            />
                            <p className="text-xs text-muted-foreground">
                                Maksimal 3 foto, format jpg/jpeg/png, ukuran
                                maksimal 5 MB per foto.
                            </p>
                            <InputError message={create.errors.photos} />
                            <InputError message={create.errors['photos.0']} />
                        </div>
                        {previews.length > 0 && (
                            <div className="flex flex-wrap gap-2">
                                {previews.map((url, index) => (
                                    <div key={url} className="relative">
                                        <img
                                            src={url}
                                            alt={`Pratinjau foto ${index + 1}`}
                                            className="size-16 rounded-md border object-cover"
                                        />
                                        <Button
                                            type="button"
                                            size="icon"
                                            variant="ghost"
                                            className="absolute -top-2 -right-2 size-6 rounded-full border bg-card shadow-xs"
                                            aria-label={`Hapus foto ${index + 1}`}
                                            onClick={() =>
                                                create.setData(
                                                    'photos',
                                                    create.data.photos.filter(
                                                        (_, position) =>
                                                            position !== index,
                                                    ),
                                                )
                                            }
                                        >
                                            <X className="size-3" />
                                        </Button>
                                    </div>
                                ))}
                            </div>
                        )}
                        <DialogFooter>
                            <Button
                                type="button"
                                variant="outline"
                                onClick={close}
                                disabled={create.processing}
                            >
                                Batal
                            </Button>
                            <Button type="submit" disabled={create.processing}>
                                {create.processing
                                    ? 'Menyimpan...'
                                    : 'Simpan jurnal'}
                            </Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>

            <Dialog
                open={open === 'edit'}
                onOpenChange={(value) => !value && close()}
            >
                <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto">
                    <DialogHeader>
                        <DialogTitle>Ubah jurnal</DialogTitle>
                        <DialogDescription>
                            Hanya teks dan tanggal yang dapat diubah. Foto tidak
                            dapat diganti.
                        </DialogDescription>
                    </DialogHeader>
                    <form onSubmit={submitEdit} className="grid gap-4">
                        <div className="grid gap-2">
                            <Label htmlFor="edit-date">Tanggal</Label>
                            <Input
                                id="edit-date"
                                type="date"
                                value={edit.data.date}
                                onChange={(event) =>
                                    edit.setData('date', event.target.value)
                                }
                            />
                            <InputError message={edit.errors.date} />
                        </div>
                        <div className="grid gap-2">
                            <Label htmlFor="edit-title">Judul kegiatan</Label>
                            <Input
                                id="edit-title"
                                value={edit.data.title}
                                onChange={(event) =>
                                    edit.setData('title', event.target.value)
                                }
                            />
                            <InputError message={edit.errors.title} />
                        </div>
                        <div className="grid gap-2">
                            <Label htmlFor="edit-description">Deskripsi</Label>
                            <Textarea
                                id="edit-description"
                                rows={4}
                                value={edit.data.description}
                                onChange={(event) =>
                                    edit.setData(
                                        'description',
                                        event.target.value,
                                    )
                                }
                            />
                            <InputError message={edit.errors.description} />
                        </div>
                        <DialogFooter>
                            <Button
                                type="button"
                                variant="outline"
                                onClick={close}
                                disabled={edit.processing}
                            >
                                Batal
                            </Button>
                            <Button type="submit" disabled={edit.processing}>
                                {edit.processing
                                    ? 'Menyimpan...'
                                    : 'Simpan perubahan'}
                            </Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>
        </>
    );
}
