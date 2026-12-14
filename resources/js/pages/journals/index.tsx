import { FormEvent, useEffect, useMemo, useState } from 'react';
import { Head, router, useForm } from '@inertiajs/react';
import { CheckCircle2, FileText, Pencil, Plus, Trash2, X } from 'lucide-react';
import { StatusBadge } from '@/components/kokonutui/status-badge';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import InputError from '@/components/input-error';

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

const badgeStatus = (status: Journal['status']): 'active' | 'inactive' | 'warning' =>
    status === 'divalidasi' ? 'active' : status === 'menunggu' ? 'warning' : 'inactive';
const statusLabel: Record<Journal['status'], string> = {
    menunggu: 'Menunggu validasi',
    divalidasi: 'Divalidasi',
    ditolak: 'Ditolak',
};
const isEditable = (status: Journal['status']): boolean => status === 'menunggu' || status === 'ditolak';
const formatDate = (value: string): string => `${value.slice(8, 10)}/${value.slice(5, 7)}/${value.slice(0, 4)}`;

export default function JournalsIndex({ placement, journals, progress, canWrite, isReadOnly, highlightJournalId = null }: Props) {
    const [open, setOpen] = useState<'create' | 'edit' | null>(null);
    useEffect(() => {
        if (highlightJournalId) {
            document.getElementById(`journal-${highlightJournalId}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }
    }, [highlightJournalId]);
    const [selected, setSelected] = useState<Journal | null>(null);
    const create = useForm<{ date: string; title: string; description: string; photos: File[] }>({
        date: '', title: '', description: '', photos: [],
    });
    const edit = useForm<{ date: string; title: string; description: string }>({
        date: '', title: '', description: '',
    });

    const previews = useMemo(() => create.data.photos.map((file) => URL.createObjectURL(file)), [create.data.photos]);

    const openCreate = () => {
        create.reset();
        create.clearErrors();
        setOpen('create');
    };
    const openEdit = (journal: Journal) => {
        setSelected(journal);
        edit.setData({ date: journal.date, title: journal.title, description: journal.description });
        edit.clearErrors();
        setOpen('edit');
    };
    const close = () => { setOpen(null); setSelected(null); };

    const submitCreate = (event: FormEvent) => {
        event.preventDefault();
        create.post('/journals', { forceFormData: true, preserveScroll: true, onSuccess: close });
    };
    const submitEdit = (event: FormEvent) => {
        event.preventDefault();
        if (selected) edit.patch(`/journals/${selected.id}`, { preserveScroll: true, onSuccess: close });
    };
    const remove = (journal: Journal) => {
        if (window.confirm(`Hapus jurnal "${journal.title}"?`)) {
            router.delete(`/journals/${journal.id}`, { preserveScroll: true });
        }
    };

    return <>
        <Head title="Jurnal Saya" />
        <div className="flex flex-1 flex-col gap-6 p-4 md:p-6">
            <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                    <h1 className="text-2xl font-bold tracking-tight">Jurnal Saya</h1>
                    <p className="text-sm text-muted-foreground">Catat kegiatan harian dan lihat tanggapan guru serta pembimbing.</p>
                </div>
                {canWrite && !isReadOnly && placement && <Button onClick={openCreate}><Plus className="mr-2 size-4" />Tulis jurnal</Button>}
            </div>

            {placement && <p className="rounded-lg border bg-card p-3 text-sm text-muted-foreground">
                Penempatan di <span className="font-medium text-foreground">{placement.place.name}</span> · {formatDate(placement.start_date)} s/d {formatDate(placement.end_date)}
                {isReadOnly && <span className="mt-1 block font-medium text-foreground">Penempatan selesai — riwayat jurnal hanya dapat dibaca.</span>}
            </p>}

            {placement && <div className="rounded-lg border bg-card p-3 text-sm">
                <p className="font-medium">Progres jurnal tervalidasi</p>
                {progress.target > 0 ? (
                    <p className="mt-1 text-muted-foreground">
                        {progress.validated_count} dari {progress.target} jurnal tervalidasi ({progress.percentage}%)
                        {progress.remaining > 0 ? ` · ${progress.remaining} jurnal lagi` : ' · Target tercapai'}.
                    <span className="mt-1 block text-xs">Dihitung dari jumlah jurnal tervalidasi, bukan hari kegiatan. Jurnal tambahan tetap dapat dikirim setelah target tercapai.</span></p>
                ) : (
                    <p className="mt-1 text-muted-foreground">Target belum ditetapkan. Progres tetap dihitung dari jurnal yang divalidasi.</p>
                )}
            </div>}

            {!placement ? (
                <div className="rounded-xl border border-dashed bg-card p-10 text-center">
                    <FileText className="mx-auto mb-3 size-8 text-muted-foreground" />
                    <p className="font-medium">Belum ada penempatan</p>
                    <p className="mt-1 text-sm text-muted-foreground">Jurnal dapat ditulis setelah penempatan Anda disetujui.</p>
                </div>
            ) : journals.data.length === 0 ? (
                <div className="rounded-xl border border-dashed bg-card p-10 text-center">
                    <p className="font-medium">Belum ada jurnal</p>
                    <p className="mt-1 text-sm text-muted-foreground">Tulis entri pertama untuk mencatat kegiatan hari ini.</p>
                </div>
            ) : (
                <div className="grid gap-4">
                    {journals.data.map((journal) => <article key={journal.id} id={`journal-${journal.id}`} className={`rounded-xl border bg-card p-4 shadow-xs${highlightJournalId === journal.id ? ' ring-2 ring-primary' : ''}`}> 
                        <div className="flex flex-wrap items-start justify-between gap-2">
                            <div>
                                <h2 className="font-semibold">{journal.title}</h2>
                                <p className="text-sm text-muted-foreground">{formatDate(journal.date)}</p>
                            </div>
                            <StatusBadge status={badgeStatus(journal.status)} label={statusLabel[journal.status]} showDot={false} />
                        </div>
                        <p className="mt-3 whitespace-pre-wrap text-sm">{journal.description}</p>

                        {journal.photos && journal.photos.length > 0 && <div className="mt-3 flex flex-wrap gap-2">
                            {journal.photos.map((path, index) => (
                                <a key={path} href={`/journals/${journal.id}/photos/${index}`} target="_blank" rel="noreferrer"
                                    className="rounded-md border px-3 py-1.5 text-xs underline underline-offset-2">
                                    Lihat foto {index + 1}
                                </a>
                            ))}
                        </div>}

                        {journal.review_note && <p className="mt-3 rounded-lg bg-muted p-3 text-sm">
                            <span className="font-medium">Catatan guru:</span> {journal.review_note}
                        </p>}

                        {journal.comments.length > 0 && <div className="mt-3 space-y-2 border-t pt-3">
                            <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Komentar pembimbing</p>
                            {journal.comments.map((comment) => <div key={comment.id} className="rounded-lg bg-muted p-3 text-sm">
                                <div className="flex items-center gap-2 text-xs text-muted-foreground">
                                    <CheckCircle2 className="size-3" />
                                    <span className="font-medium text-foreground">{comment.commenter?.name ?? 'Pembimbing'}</span>
                                    <span>· {formatDate(comment.created_at.slice(0, 10))}</span>
                                </div>
                                <p className="mt-1">{comment.body}</p>
                            </div>)}
                        </div>}

                        {canWrite && !isReadOnly && isEditable(journal.status) && <div className="mt-3 flex gap-2 border-t pt-3">
                            <Button variant="outline" size="sm" onClick={() => openEdit(journal)}><Pencil className="mr-1 size-4" />Ubah</Button>
                            <Button variant="destructive" size="sm" onClick={() => remove(journal)}><Trash2 className="mr-1 size-4" />Hapus</Button>
                        </div>}
                    </article>)}

                    {journals.last_page > 1 && <div className="flex flex-wrap items-center justify-between gap-2 border-t pt-4">
                        <span className="text-sm text-muted-foreground">Menampilkan {journals.data.length} dari {journals.total} jurnal</span>
                        <div className="flex flex-wrap gap-1">
                            {journals.links.map((link, index) => <Button key={index} variant={link.active ? 'default' : 'outline'} size="sm"
                                disabled={!link.url} onClick={() => link.url && router.get(link.url, {}, { preserveState: true })}
                                dangerouslySetInnerHTML={{ __html: link.label }} />)}
                        </div>
                    </div>}
                </div>
            )}
        </div>

        <Dialog open={open === 'create'} onOpenChange={(value) => !value && close()}>
            <DialogContent>
                <DialogHeader><DialogTitle>Tulis jurnal</DialogTitle><DialogDescription>Maksimal 3 foto, format jpg/jpeg/png, ukuran maksimal 5 MB per foto.</DialogDescription></DialogHeader>
                <form onSubmit={submitCreate} className="grid gap-4">
                    <div className="grid gap-2"><Label htmlFor="journal-date">Tanggal</Label>
                        <Input id="journal-date" type="date" value={create.data.date} onChange={(event) => create.setData('date', event.target.value)} />
                        <InputError message={create.errors.date} /></div>
                    <div className="grid gap-2"><Label htmlFor="journal-title">Judul kegiatan</Label>
                        <Input id="journal-title" value={create.data.title} onChange={(event) => create.setData('title', event.target.value)} placeholder="Contoh: Membuat laporan harian" />
                        <InputError message={create.errors.title} /></div>
                    <div className="grid gap-2"><Label htmlFor="journal-description">Deskripsi</Label>
                        <textarea id="journal-description" rows={4} value={create.data.description}
                            onChange={(event) => create.setData('description', event.target.value)}
                            className="flex min-h-20 w-full rounded-md border border-input bg-transparent px-3 py-2 text-sm shadow-xs outline-none focus-visible:ring-2 focus-visible:ring-ring"
                            placeholder="Jelaskan kegiatan yang dilakukan hari ini." />
                        <InputError message={create.errors.description} /></div>
                    <div className="grid gap-2"><Label htmlFor="journal-photos">Foto (opsional)</Label>
                        <Input id="journal-photos" type="file" accept="image/jpeg,image/png" multiple
                            onChange={(event) => create.setData('photos', Array.from(event.target.files ?? []).slice(0, 3))} />
                        <p className="text-xs text-muted-foreground">Maksimal 3 foto, jpg/jpeg/png, maksimal 5 MB per foto.</p>
                        <InputError message={create.errors.photos} />
                        <InputError message={create.errors['photos.0']} />
                    </div>
                    {previews.length > 0 && <div className="flex flex-wrap gap-2">
                        {previews.map((url, index) => <div key={url} className="relative">
                            <img src={url} alt={`Pratinjau foto ${index + 1}`} className="size-16 rounded-md border object-cover" />
                            <Button type="button" size="icon" variant="ghost" className="absolute -right-2 -top-2 size-6 rounded-full bg-card"
                                aria-label={`Hapus foto ${index + 1}`}
                                onClick={() => create.setData('photos', create.data.photos.filter((_, position) => position !== index))}>
                                <X className="size-3" />
                            </Button>
                        </div>)}
                    </div>}
                    <DialogFooter><Button type="submit" disabled={create.processing}>Simpan jurnal</Button></DialogFooter>
                </form>
            </DialogContent>
        </Dialog>

        <Dialog open={open === 'edit'} onOpenChange={(value) => !value && close()}>
            <DialogContent>
                <DialogHeader><DialogTitle>Ubah jurnal</DialogTitle><DialogDescription>Hanya teks dan tanggal yang dapat diubah. Foto tidak dapat diganti.</DialogDescription></DialogHeader>
                <form onSubmit={submitEdit} className="grid gap-4">
                    <div className="grid gap-2"><Label htmlFor="edit-date">Tanggal</Label>
                        <Input id="edit-date" type="date" value={edit.data.date} onChange={(event) => edit.setData('date', event.target.value)} />
                        <InputError message={edit.errors.date} /></div>
                    <div className="grid gap-2"><Label htmlFor="edit-title">Judul kegiatan</Label>
                        <Input id="edit-title" value={edit.data.title} onChange={(event) => edit.setData('title', event.target.value)} />
                        <InputError message={edit.errors.title} /></div>
                    <div className="grid gap-2"><Label htmlFor="edit-description">Deskripsi</Label>
                        <textarea id="edit-description" rows={4} value={edit.data.description}
                            onChange={(event) => edit.setData('description', event.target.value)}
                            className="flex min-h-20 w-full rounded-md border border-input bg-transparent px-3 py-2 text-sm shadow-xs outline-none focus-visible:ring-2 focus-visible:ring-ring" />
                        <InputError message={edit.errors.description} /></div>
                    <DialogFooter><Button type="submit" disabled={edit.processing}>Simpan perubahan</Button></DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    </>;
}
