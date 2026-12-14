import { FormEvent, useMemo, useState } from 'react';
import { Head, router, useForm } from '@inertiajs/react';
import { Check, CheckCircle2, Pencil, Plus, Target, X } from 'lucide-react';
import { StatusBadge } from '@/components/kokonutui/status-badge';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import InputError from '@/components/input-error';

type Person = { id: number; name: string };
type Student = Person & { academic_year_id: number; academic_year?: { name: string } };
type Place = { id: number; name: string; quota: number; remaining_quota: number };
type Supervisor = Person & { place_id: number | null };
export type PlacementRow = {
    id: number; status: string; start_date: string; end_date: string; note: string | null; decision_note: string | null;
    student: Person; place: Place; teacher: Person | null; supervisor: Person | null; academic_year: { name: string };
};
type Props = { placements: PlacementRow[]; students: Student[]; places: Place[]; teachers: Person[]; supervisors: Supervisor[]; journalTargets: Record<string, number>; canApprove: boolean; canManage: boolean; canManageTarget: boolean };

const statusLabel: Record<string, string> = { diajukan: 'Diajukan', aktif: 'Aktif', ditolak: 'Ditolak', ditarik: 'Ditarik', selesai: 'Selesai' };
const badgeStatus = (status: string): 'active' | 'inactive' | 'warning' => status === 'aktif' || status === 'selesai' ? 'active' : status === 'diajukan' ? 'warning' : 'inactive';

export default function PlacementsIndex({ placements, students, places, teachers, supervisors, journalTargets, canApprove, canManage, canManageTarget }: Props) {
    const [open, setOpen] = useState<'create' | 'approve' | 'reject' | 'edit' | 'target' | null>(null);
    const [selected, setSelected] = useState<PlacementRow | null>(null);
    const [rejectNote, setRejectNote] = useState('');
    const create = useForm({ student_id: '', place_id: '', start_date: '', end_date: '', note: '' });
    const decision = useForm({ teacher_id: '', supervisor_id: '', decision_note: '' });
    const edit = useForm({ start_date: '', end_date: '', teacher_id: '', supervisor_id: '' });
    const targetForm = useForm({ target: '0' });

    const selectedSupervisors = useMemo(() => supervisors.filter((item) => item.place_id === selected?.place.id), [selected, supervisors]);
    const openApproval = (placement: PlacementRow) => {
        setSelected(placement);
        decision.setData({ teacher_id: placement.teacher?.id.toString() ?? '', supervisor_id: placement.supervisor?.id.toString() ?? '', decision_note: '' });
        decision.clearErrors();
        setOpen('approve');
    };
    const openEdit = (placement: PlacementRow) => {
        setSelected(placement);
        edit.setData({ start_date: placement.start_date, end_date: placement.end_date, teacher_id: placement.teacher?.id.toString() ?? '', supervisor_id: placement.supervisor?.id.toString() ?? '' });
        edit.clearErrors();
        setOpen('edit');
    };
    const openTarget = (placement: PlacementRow) => {
        setSelected(placement);
        targetForm.setData('target', String(journalTargets[placement.id] ?? 0));
        targetForm.clearErrors();
        setOpen('target');
    };
    const close = () => { setOpen(null); setSelected(null); };
    const submitCreate = (event: FormEvent) => { event.preventDefault(); create.post('/placements', { onSuccess: close }); };
    const submitApprove = (event: FormEvent) => { event.preventDefault(); if (selected) decision.patch(`/placements/${selected.id}/approve`, { onSuccess: close }); };
    const submitEdit = (event: FormEvent) => { event.preventDefault(); if (selected) edit.patch(`/placements/${selected.id}`, { onSuccess: close }); };
    const submitReject = (event: FormEvent) => { event.preventDefault(); if (selected) router.patch(`/placements/${selected.id}/reject`, { decision_note: rejectNote }, { onSuccess: close }); };
    const submitTarget = (event: FormEvent) => { event.preventDefault(); if (selected) targetForm.patch(`/placements/${selected.id}/journal-target`, { preserveScroll: true, onSuccess: close }); };

    return <>
        <Head title="Penempatan PKL" />
        <div className="flex flex-1 flex-col gap-6 p-4 md:p-6">
            <div className="flex flex-wrap items-center justify-between gap-4">
                <div><h1 className="text-2xl font-bold tracking-tight">Penempatan PKL</h1><p className="text-sm text-muted-foreground">Kelola pengajuan, persetujuan, dan penyelesaian penempatan.</p></div>
                {canApprove && <Button onClick={() => { create.reset(); create.clearErrors(); setOpen('create'); }}><Plus className="mr-2 size-4" />Pengajuan staf</Button>}
            </div>
            <div className="overflow-x-auto rounded-xl border bg-card shadow-xs">
                <Table className="min-w-[1120px]"><TableHeader><TableRow><TableHead>Peserta</TableHead><TableHead>Tempat</TableHead><TableHead>Periode</TableHead><TableHead>Pembimbing</TableHead><TableHead>Target Jurnal</TableHead><TableHead>Status</TableHead><TableHead className="text-right">Aksi</TableHead></TableRow></TableHeader><TableBody>
                    {placements.length === 0 ? <TableRow><TableCell colSpan={7} className="h-32 text-center text-muted-foreground">Belum ada data penempatan.</TableCell></TableRow> : placements.map((placement) => <TableRow key={placement.id}>
                        <TableCell><div className="font-medium">{placement.student.name}</div><div className="text-xs text-muted-foreground">{placement.academic_year.name}</div></TableCell>
                        <TableCell>{placement.place.name}</TableCell><TableCell>{placement.start_date} s/d {placement.end_date}</TableCell>
                        <TableCell><div>{placement.teacher?.name ?? '-'}</div><div className="text-xs text-muted-foreground">{placement.supervisor?.name ?? '-'}</div></TableCell>
                        <TableCell>{journalTargets[placement.id] ? `${journalTargets[placement.id]} jurnal` : 'Belum diatur'}</TableCell>
                        <TableCell><StatusBadge status={badgeStatus(placement.status)} label={statusLabel[placement.status] ?? placement.status} showDot={false} /></TableCell>
                        <TableCell><div className="flex justify-end gap-1">
                            {canApprove && placement.status === 'diajukan' && <><Button size="icon" variant="ghost" aria-label={`Setujui ${placement.student.name}`} title="Setujui" onClick={() => openApproval(placement)}><Check className="size-4 text-emerald-600" /></Button><Button size="icon" variant="ghost" aria-label={`Tolak ${placement.student.name}`} title="Tolak" onClick={() => { setSelected(placement); setRejectNote(''); setOpen('reject'); }}><X className="size-4 text-destructive" /></Button></>}
                            {(canApprove && placement.status === 'aktif') && <Button size="icon" variant="ghost" aria-label={`Tandai selesai ${placement.student.name}`} title="Tandai selesai" onClick={() => router.patch(`/placements/${placement.id}/complete`)}><CheckCircle2 className="size-4" /></Button>}
                            {canManage && placement.status === 'aktif' && <Button size="icon" variant="ghost" aria-label={`Koreksi ${placement.student.name}`} title="Koreksi" onClick={() => openEdit(placement)}><Pencil className="size-4" /></Button>}
                            {canManageTarget && placement.status === 'aktif' && <Button size="icon" variant="ghost" aria-label={`Atur target jurnal ${placement.student.name}`} title="Target jurnal" onClick={() => openTarget(placement)}><Target className="size-4" /></Button>}
                        </div></TableCell>
                    </TableRow>)}
                </TableBody></Table>
            </div>
        </div>

        <Dialog open={open === 'create'} onOpenChange={(value) => !value && close()}><DialogContent><DialogHeader><DialogTitle>Ajukan penempatan</DialogTitle><DialogDescription>Ajukan penempatan atas nama peserta.</DialogDescription></DialogHeader><form onSubmit={submitCreate} className="grid gap-4">
            <div className="grid gap-2"><Label>Peserta</Label><Select value={create.data.student_id} onValueChange={(value) => create.setData('student_id', value)}><SelectTrigger><SelectValue placeholder="Pilih peserta" /></SelectTrigger><SelectContent>{students.map((item) => <SelectItem key={item.id} value={String(item.id)}>{item.name}</SelectItem>)}</SelectContent></Select><InputError message={create.errors.student_id} /></div>
            <div className="grid gap-2"><Label>Tempat</Label><Select value={create.data.place_id} onValueChange={(value) => create.setData('place_id', value)}><SelectTrigger><SelectValue placeholder="Pilih tempat" /></SelectTrigger><SelectContent>{places.map((item) => <SelectItem key={item.id} value={String(item.id)}>{item.name} ({item.remaining_quota} tersisa)</SelectItem>)}</SelectContent></Select><InputError message={create.errors.place_id} /></div>
            <DateFields data={create.data} setData={create.setData} errors={create.errors} />
            <div className="grid gap-2"><Label htmlFor="create-note">Catatan</Label><Input id="create-note" value={create.data.note} onChange={(event) => create.setData('note', event.target.value)} /><InputError message={create.errors.note} /></div>
            <DialogFooter><Button type="submit" disabled={create.processing}>Kirim pengajuan</Button></DialogFooter>
        </form></DialogContent></Dialog>

        <Dialog open={open === 'approve'} onOpenChange={(value) => !value && close()}><DialogContent><DialogHeader><DialogTitle>Setujui penempatan</DialogTitle><DialogDescription>{selected?.student.name} di {selected?.place.name} akan menjadi aktif.</DialogDescription></DialogHeader><form onSubmit={submitApprove} className="grid gap-4">
            <PersonSelect label="Guru pembimbing" value={decision.data.teacher_id} items={teachers} onChange={(value) => decision.setData('teacher_id', value)} error={decision.errors.teacher_id} />
            <PersonSelect label="Pembimbing lapangan" value={decision.data.supervisor_id} items={selectedSupervisors} onChange={(value) => decision.setData('supervisor_id', value)} error={decision.errors.supervisor_id} />
            <div className="grid gap-2"><Label htmlFor="decision-note">Catatan</Label><Input id="decision-note" value={decision.data.decision_note} onChange={(event) => decision.setData('decision_note', event.target.value)} /></div><DialogFooter><Button type="submit" disabled={decision.processing}>Setujui</Button></DialogFooter>
        </form></DialogContent></Dialog>

        <Dialog open={open === 'reject'} onOpenChange={(value) => !value && close()}><DialogContent><DialogHeader><DialogTitle>Tolak pengajuan</DialogTitle><DialogDescription>Catatan penolakan wajib diisi.</DialogDescription></DialogHeader><form onSubmit={submitReject} className="grid gap-4"><div className="grid gap-2"><Label htmlFor="reject-note">Alasan</Label><Input id="reject-note" value={rejectNote} onChange={(event) => setRejectNote(event.target.value)} /></div><DialogFooter><Button type="submit" variant="destructive" disabled={!rejectNote.trim()}>Tolak pengajuan</Button></DialogFooter></form></DialogContent></Dialog>

        <Dialog open={open === 'edit'} onOpenChange={(value) => !value && close()}><DialogContent><DialogHeader><DialogTitle>Koreksi penempatan</DialogTitle><DialogDescription>Tempat magang tidak dapat diubah. Pergantian guru/pembimbing berlaku untuk seluruh jurnal pada penempatan ini, termasuk yang sudah terkirim.</DialogDescription></DialogHeader><form onSubmit={submitEdit} className="grid gap-4"><DateFields data={edit.data} setData={edit.setData} errors={edit.errors} /><PersonSelect label="Guru pembimbing" value={edit.data.teacher_id} items={teachers} onChange={(value) => edit.setData('teacher_id', value)} error={edit.errors.teacher_id} /><PersonSelect label="Pembimbing lapangan" value={edit.data.supervisor_id} items={supervisors.filter((item) => item.place_id === selected?.place.id)} onChange={(value) => edit.setData('supervisor_id', value)} error={edit.errors.supervisor_id} /><DialogFooter><Button type="submit" disabled={edit.processing}>Simpan koreksi</Button></DialogFooter></form></DialogContent></Dialog>

        <Dialog open={open === 'target'} onOpenChange={(value) => !value && close()}><DialogContent><DialogHeader><DialogTitle>Target jurnal</DialogTitle><DialogDescription>{selected?.student.name} · target jumlah jurnal tervalidasi. Progres bersifat informatif dan tidak memblokir jurnal atau penilaian.</DialogDescription></DialogHeader><form onSubmit={submitTarget} className="grid gap-4"><div className="grid gap-2"><Label htmlFor="journal-target">Target jurnal</Label><Input id="journal-target" type="number" min={0} max={1000} value={targetForm.data.target} onChange={(event) => targetForm.setData('target', event.target.value)} /><InputError message={targetForm.errors.target} /><p className="text-xs text-muted-foreground">Isi 0 bila target belum ditetapkan.</p></div><DialogFooter><Button type="submit" disabled={targetForm.processing}>Simpan target</Button></DialogFooter></form></DialogContent></Dialog>
    </>;
}

function DateFields({ data, setData, errors }: { data: { start_date: string; end_date: string }; setData: (key: 'start_date' | 'end_date', value: string) => void; errors: Record<string, string | undefined> }) {
    return <div className="grid gap-4 sm:grid-cols-2"><div className="grid gap-2"><Label htmlFor="start-date">Mulai</Label><Input id="start-date" type="date" value={data.start_date} onChange={(event) => setData('start_date', event.target.value)} /><InputError message={errors.start_date} /></div><div className="grid gap-2"><Label htmlFor="end-date">Selesai</Label><Input id="end-date" type="date" value={data.end_date} onChange={(event) => setData('end_date', event.target.value)} /><InputError message={errors.end_date} /></div></div>;
}

function PersonSelect({ label, value, items, onChange, error }: { label: string; value: string; items: Person[]; onChange: (value: string) => void; error?: string }) {
    return <div className="grid gap-2"><Label>{label}</Label><Select value={value} onValueChange={onChange}><SelectTrigger><SelectValue placeholder={`Pilih ${label.toLowerCase()}`} /></SelectTrigger><SelectContent>{items.map((item) => <SelectItem key={item.id} value={String(item.id)}>{item.name}</SelectItem>)}</SelectContent></Select><InputError message={error} /></div>;
}
