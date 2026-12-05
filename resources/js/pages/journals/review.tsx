import { FormEvent, useState } from 'react';
import { Head, router, useForm } from '@inertiajs/react';
import { CheckCircle2, FileText, MessageCircle, X } from 'lucide-react';
import { StatusBadge } from '@/components/kokonutui/status-badge';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import InputError from '@/components/input-error';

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
    reviewed_at: string | null;
    placement: { id: number; student: { id: number; name: string }; place: { name: string } };
    reviewer: { name: string } | null;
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
    journals: Paginated<Journal>;
    students: { id: number; name: string }[];
    progress: Record<string, JournalProgress>;
    filters: { student_id: string; date: string; status: string };
    canReview: boolean;
    canComment: boolean;
};

const statusLabel: Record<Journal['status'], string> = {
    menunggu: 'Menunggu validasi',
    divalidasi: 'Divalidasi',
    ditolak: 'Ditolak',
};
const badgeStatus = (status: Journal['status']): 'active' | 'inactive' | 'warning' =>
    status === 'divalidasi' ? 'active' : status === 'menunggu' ? 'warning' : 'inactive';
const formatDate = (value: string): string => `${value.slice(8, 10)}/${value.slice(5, 7)}/${value.slice(0, 4)}`;

export default function JournalsReview({ journals, students = [], progress = {}, filters, canReview, canComment }: Props) {
    const [studentId, setStudentId] = useState(filters.student_id || 'all');
    const [date, setDate] = useState(filters.date || '');
    const [status, setStatus] = useState(filters.status || 'all');
    const [commentFor, setCommentFor] = useState<number | null>(null);
    const [rejectJournal, setRejectJournal] = useState<Journal | null>(null);
    const comment = useForm<{ body: string }>({ body: '' });
    const reject = useForm<{ review_note: string }>({ review_note: '' });

    const applyFilters = (event: FormEvent) => {
        event.preventDefault();
        router.get('/journals/review', {
            student_id: studentId === 'all' ? '' : studentId,
            date,
            status: status === 'all' ? '' : status,
        }, { preserveState: true });
    };
    const submitComment = (event: FormEvent, journalId: number) => {
        event.preventDefault();
        comment.post(`/journals/${journalId}/comments`, {
            preserveScroll: true,
            onSuccess: () => { comment.reset(); setCommentFor(null); },
        });
    };
    const openReject = (journal: Journal) => {
        setRejectJournal(journal);
        reject.reset();
        reject.clearErrors();
    };
    const submitReject = (event: FormEvent) => {
        event.preventDefault();
        if (rejectJournal) {
            reject.patch(`/journals/${rejectJournal.id}/reject`, {
                preserveScroll: true,
                onSuccess: () => { setRejectJournal(null); },
            });
        }
    };

    return <>
        <Head title="Review Jurnal" />
        <div className="flex flex-1 flex-col gap-6 p-4 md:p-6">
            <div>
                <h1 className="text-2xl font-bold tracking-tight">Review Jurnal</h1>
                <p className="text-sm text-muted-foreground">Periksa jurnal binaan, beri catatan, dan validasi atau tolak entri.</p>
            </div>

            <form onSubmit={applyFilters} className="grid gap-3 rounded-xl border bg-card p-4 sm:grid-cols-4">
                <div className="grid gap-2"><Label>Peserta</Label>
                    <Select value={studentId} onValueChange={setStudentId}>
                        <SelectTrigger><SelectValue placeholder="Semua peserta" /></SelectTrigger>
                        <SelectContent>
                            <SelectItem value="all">Semua peserta</SelectItem>
                            {students.map((student) => <SelectItem key={student.id} value={String(student.id)}>{student.name}</SelectItem>)}
                        </SelectContent>
                    </Select></div>
                <div className="grid gap-2"><Label htmlFor="filter-date">Tanggal</Label>
                    <Input id="filter-date" type="date" value={date} onChange={(event) => setDate(event.target.value)} /></div>
                <div className="grid gap-2"><Label>Status</Label>
                    <Select value={status} onValueChange={setStatus}>
                        <SelectTrigger><SelectValue placeholder="Semua status" /></SelectTrigger>
                        <SelectContent>
                            <SelectItem value="all">Semua status</SelectItem>
                            <SelectItem value="menunggu">Menunggu validasi</SelectItem>
                            <SelectItem value="divalidasi">Divalidasi</SelectItem>
                            <SelectItem value="ditolak">Ditolak</SelectItem>
                        </SelectContent>
                    </Select></div>
                <div className="flex items-end"><Button type="submit" variant="outline" className="w-full">Terapkan filter</Button></div>
            </form>

            {journals.data.length === 0 ? (
                <div className="rounded-xl border border-dashed bg-card p-10 text-center">
                    <FileText className="mx-auto mb-3 size-8 text-muted-foreground" />
                    <p className="font-medium">Tidak ada jurnal</p>
                    <p className="mt-1 text-sm text-muted-foreground">Coba ubah filter untuk melihat entri lain.</p>
                </div>
            ) : (
                <div className="grid gap-4">
                    {journals.data.map((journal) => <article key={journal.id} className="rounded-xl border bg-card p-4 shadow-xs">
                        <div className="flex flex-wrap items-start justify-between gap-2">
                            <div>
                                <h2 className="font-semibold">{journal.title}</h2>
                                <p className="text-sm text-muted-foreground">
                                    {journal.placement.student.name} · {journal.placement.place.name} · {formatDate(journal.date)}
                                </p>
                                {progress[journal.placement.id]?.target > 0 && (
                                    <p className="text-xs text-muted-foreground">
                                        {progress[journal.placement.id].validated_count}/{progress[journal.placement.id].target} jurnal tervalidasi
                                    </p>
                                )}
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

                        {(journal.review_note || journal.reviewer) && <p className="mt-3 rounded-lg bg-muted p-3 text-sm">
                            <span className="font-medium">Catatan {journal.reviewer?.name ?? 'guru'}:</span> {journal.review_note ?? '-'}
                        </p>}

                        <div className="mt-3 space-y-2 border-t pt-3">
                            <p className="flex items-center gap-1 text-xs font-medium uppercase tracking-wide text-muted-foreground">
                                <MessageCircle className="size-3" /> Komentar
                            </p>
                            {journal.comments.length === 0 && <p className="text-sm text-muted-foreground">Belum ada komentar.</p>}
                            {journal.comments.map((commentItem) => <div key={commentItem.id} className="rounded-lg bg-muted p-3 text-sm">
                                <div className="flex items-center gap-2 text-xs text-muted-foreground">
                                    <CheckCircle2 className="size-3" />
                                    <span className="font-medium text-foreground">{commentItem.commenter?.name ?? 'Pembimbing'}</span>
                                    <span>· {formatDate(commentItem.created_at.slice(0, 10))}</span>
                                </div>
                                <p className="mt-1">{commentItem.body}</p>
                            </div>)}
                        </div>

                        <div className="mt-3 flex flex-wrap gap-2 border-t pt-3">
                            {canReview && journal.status === 'menunggu' && <>
                                <Button size="sm" onClick={() => router.patch(`/journals/${journal.id}/validate`, {}, { preserveScroll: true })}>
                                    <CheckCircle2 className="mr-1 size-4" />Validasi
                                </Button>
                                <Button size="sm" variant="destructive" onClick={() => openReject(journal)}>
                                    <X className="mr-1 size-4" />Tolak
                                </Button>
                            </>}
                            {canComment && (commentFor === journal.id ? (
                                <form onSubmit={(event) => submitComment(event, journal.id)} className="grid w-full gap-2">
                                    <textarea rows={2} value={comment.data.body}
                                        onChange={(event) => comment.setData('body', event.target.value)}
                                        className="flex min-h-16 w-full rounded-md border border-input bg-transparent px-3 py-2 text-sm shadow-xs outline-none focus-visible:ring-2 focus-visible:ring-ring"
                                        placeholder="Tulis komentar untuk peserta (3–500 karakter)." />
                                    <InputError message={comment.errors.body} />
                                    <div className="flex gap-2">
                                        <Button type="submit" size="sm" disabled={comment.processing}>Kirim komentar</Button>
                                        <Button type="button" size="sm" variant="outline" onClick={() => { setCommentFor(null); comment.reset(); }}>Batal</Button>
                                    </div>
                                </form>
                            ) : (
                                <Button size="sm" variant="outline" onClick={() => { setCommentFor(journal.id); comment.reset(); comment.clearErrors(); }}>
                                    <MessageCircle className="mr-1 size-4" />Komentar
                                </Button>
                            ))}
                        </div>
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

        <Dialog open={rejectJournal !== null} onOpenChange={(value) => !value && setRejectJournal(null)}>
            <DialogContent>
                <DialogHeader><DialogTitle>Tolak jurnal</DialogTitle><DialogDescription>Catatan penolakan wajib diisi agar peserta dapat memperbaiki jurnalnya.</DialogDescription></DialogHeader>
                <form onSubmit={submitReject} className="grid gap-4">
                    <div className="grid gap-2"><Label htmlFor="reject-note">Catatan penolakan</Label>
                        <textarea id="reject-note" rows={4} value={reject.data.review_note}
                            onChange={(event) => reject.setData('review_note', event.target.value)}
                            className="flex min-h-20 w-full rounded-md border border-input bg-transparent px-3 py-2 text-sm shadow-xs outline-none focus-visible:ring-2 focus-visible:ring-ring"
                            placeholder="Jelaskan bagian yang perlu diperbaiki." />
                        <InputError message={reject.errors.review_note} /></div>
                    <DialogFooter>
                        <Button type="button" variant="outline" onClick={() => setRejectJournal(null)}>Batal</Button>
                        <Button type="submit" variant="destructive" disabled={reject.processing || !reject.data.review_note.trim()}>Tolak jurnal</Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    </>;
}
