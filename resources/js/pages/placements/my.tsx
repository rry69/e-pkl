import { FormEvent, useState } from 'react';
import { Head, router, useForm } from '@inertiajs/react';
import { ArrowUpRight, RotateCcw } from 'lucide-react';
import { StatusBadge } from '@/components/kokonutui/status-badge';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import InputError from '@/components/input-error';

type Person = { id: number; name: string };
type Place = { id: number; name: string; quota: number; remaining_quota: number };
type Placement = { id: number; status: string; start_date: string; end_date: string; note: string | null; decision_note: string | null; place: Place; teacher: Person | null; supervisor: Person | null; academic_year: { name: string } };
type AcademicYear = { name: string; start_date: string; end_date: string } | null;
type Props = { placement: Placement | null; history: Placement[]; places: Place[]; academicYear: AcademicYear; canSubmit: boolean };

const labels: Record<string, string> = { diajukan: 'Diajukan', aktif: 'Aktif', ditolak: 'Ditolak', ditarik: 'Ditarik', selesai: 'Selesai' };
const badge = (status: string): 'active' | 'inactive' | 'warning' => status === 'aktif' || status === 'selesai' ? 'active' : status === 'diajukan' ? 'warning' : 'inactive';

export default function MyPlacement({ placement, history, places, academicYear, canSubmit }: Props) {
    const [open, setOpen] = useState(false);
    const form = useForm({ place_id: '', start_date: academicYear?.start_date ?? '', end_date: academicYear?.end_date ?? '', note: '' });
    const submit = (event: FormEvent) => { event.preventDefault(); form.post('/my-placement', { onSuccess: () => setOpen(false) }); };
    return <>
        <Head title="Penempatan Saya" />
        <div className="flex flex-1 flex-col gap-6 p-4 md:p-6">
            <div className="flex flex-wrap items-center justify-between gap-4"><div><h1 className="text-2xl font-bold tracking-tight">Penempatan Saya</h1><p className="text-sm text-muted-foreground">Ajukan dan pantau penempatan PKL tahun ajaran berjalan.</p></div>{canSubmit && <Button onClick={() => { form.reset(); form.setData({ place_id: '', start_date: academicYear?.start_date ?? '', end_date: academicYear?.end_date ?? '', note: '' }); setOpen(true); }}><ArrowUpRight className="mr-2 size-4" />Ajukan penempatan</Button>}</div>
            {placement && <div className="rounded-xl border bg-card p-5 shadow-xs"><div className="flex flex-wrap items-start justify-between gap-4"><div><p className="text-sm text-muted-foreground">Penempatan terbaru</p><h2 className="mt-1 text-lg font-semibold">{placement.place.name}</h2><p className="text-sm">{placement.start_date} s/d {placement.end_date}</p></div><StatusBadge status={badge(placement.status)} label={labels[placement.status] ?? placement.status} showDot={false} /></div><div className="mt-4 grid gap-2 text-sm sm:grid-cols-2"><div>Guru pembimbing: <strong>{placement.teacher?.name ?? '-'}</strong></div><div>Pembimbing lapangan: <strong>{placement.supervisor?.name ?? '-'}</strong></div></div>{placement.decision_note && <p className="mt-4 border-t pt-3 text-sm text-muted-foreground">Catatan: {placement.decision_note}</p>}{placement.status === 'diajukan' && <Button variant="outline" className="mt-4" onClick={() => router.patch(`/my-placement/${placement.id}/withdraw`)}><RotateCcw className="mr-2 size-4" />Tarik pengajuan</Button>}</div>}
            <section><h2 className="mb-3 text-lg font-semibold">Riwayat</h2><div className="overflow-x-auto rounded-xl border bg-card shadow-xs"><Table className="min-w-[700px]"><TableHeader><TableRow><TableHead>Tempat</TableHead><TableHead>Periode</TableHead><TableHead>Status</TableHead><TableHead>Catatan</TableHead></TableRow></TableHeader><TableBody>{history.length === 0 ? <TableRow><TableCell colSpan={4} className="h-28 text-center text-muted-foreground">Belum ada riwayat penempatan.</TableCell></TableRow> : history.map((item) => <TableRow key={item.id}><TableCell>{item.place.name}</TableCell><TableCell>{item.start_date} s/d {item.end_date}</TableCell><TableCell><StatusBadge status={badge(item.status)} label={labels[item.status] ?? item.status} showDot={false} /></TableCell><TableCell>{item.decision_note ?? item.note ?? '-'}</TableCell></TableRow>)}</TableBody></Table></div></section>
        </div>
        <Dialog open={open} onOpenChange={setOpen}><DialogContent><DialogHeader><DialogTitle>Ajukan penempatan</DialogTitle><DialogDescription>Pilih tempat dan periode PKL dalam tahun ajaran aktif.</DialogDescription></DialogHeader><form onSubmit={submit} className="grid gap-4"><div className="grid gap-2"><Label>Tempat magang</Label><Select value={form.data.place_id} onValueChange={(value) => form.setData('place_id', value)}><SelectTrigger><SelectValue placeholder="Pilih tempat" /></SelectTrigger><SelectContent>{places.map((item) => <SelectItem key={item.id} value={String(item.id)}>{item.name} ({item.remaining_quota} tersisa)</SelectItem>)}</SelectContent></Select><InputError message={form.errors.place_id} /></div><div className="grid gap-4 sm:grid-cols-2"><div className="grid gap-2"><Label htmlFor="my-start">Mulai</Label><Input id="my-start" type="date" value={form.data.start_date} onChange={(event) => form.setData('start_date', event.target.value)} /><InputError message={form.errors.start_date} /></div><div className="grid gap-2"><Label htmlFor="my-end">Selesai</Label><Input id="my-end" type="date" value={form.data.end_date} onChange={(event) => form.setData('end_date', event.target.value)} /><InputError message={form.errors.end_date} /></div></div><div className="grid gap-2"><Label htmlFor="my-note">Catatan</Label><Input id="my-note" value={form.data.note} onChange={(event) => form.setData('note', event.target.value)} /><InputError message={form.errors.note} /></div><DialogFooter><Button type="submit" disabled={form.processing}>Kirim pengajuan</Button></DialogFooter></form></DialogContent></Dialog>
    </>;
}
