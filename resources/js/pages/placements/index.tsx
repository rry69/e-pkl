import { FormEvent, useId, useMemo, useState } from 'react';
import { Head, router, useForm } from '@inertiajs/react';
import { AlertCircle, Ban, Briefcase, Check, CheckCircle2, ChevronLeft, ChevronRight, ClipboardList, Clock, Eye, Flag, Loader2, Pencil, Plus, Search, Target, X } from 'lucide-react';
import { StatusBadge } from '@/components/kokonutui/status-badge';
import { UserAvatar } from '@/components/user-avatar';
import { KpiStatCard } from '@/components/kpi-stat-strip';
import { MaskReveal } from '@/components/animata/text/mask-reveal';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import {
    Empty,
    EmptyContent,
    EmptyDescription,
    EmptyHeader,
    EmptyMedia,
    EmptyTitle,
} from '@/components/ui/empty';
import {
    Pagination,
    PaginationContent,
    PaginationEllipsis,
    PaginationItem,
    PaginationLink,
} from '@/components/ui/pagination';
import {
    Tooltip,
    TooltipContent,
    TooltipTrigger,
} from '@/components/ui/tooltip';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import InputError from '@/components/input-error';
import { useDebouncedValue, useInstantFilters } from '@/hooks/use-instant-filters';

type Person = { id: number; name: string };
type Student = Person & { academic_year_id: number; academic_year?: { name: string } };
type Place = { id: number; name: string; quota: number; remaining_quota: number };
type Supervisor = Person & { place_id: number | null };
export type PlacementRow = {
    id: number; status: string; start_date: string; end_date: string; note: string | null; decision_note: string | null;
    student: Person & { avatar?: string | null }; place: Place; teacher: Person | null; supervisor: Person | null; academic_year: { name: string };
};
type Props = { placements: { data: PlacementRow[]; current_page: number; last_page: number; per_page: number; total: number; links: { url: string | null; label: string; active: boolean }[] }; filters: { search: string; status: string; academic_year_id: string }; academicYears: { id: number; name: string }[]; students: Student[]; places: Place[]; teachers: Person[]; supervisors: Supervisor[]; journalTargets: Record<string, number>; canApprove: boolean; canManage: boolean; canManageTarget: boolean; stats?: { diajukan: number; aktif: number; selesai: number; ditolak: number; trends?: Record<string, number[]> } };

const statusLabel: Record<string, string> = { diajukan: 'Diajukan', aktif: 'Aktif', ditolak: 'Ditolak', ditarik: 'Ditarik', selesai: 'Selesai' };
const badgeStatus = (status: string): 'active' | 'inactive' | 'warning' => status === 'aktif' || status === 'selesai' ? 'active' : status === 'diajukan' ? 'warning' : 'inactive';

const formatDate = (val: string): string => {
    const date = new Date(val);
    return Number.isNaN(date.getTime()) ? val.slice(0, 10) : new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'short', year: 'numeric' }).format(date);
};

const toDateInputValue = (val: string): string => {
    const date = new Date(val);
    if (Number.isNaN(date.getTime())) return val.slice(0, 10);
    const pad = (n: number) => String(n).padStart(2, '0');
    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
};

export default function PlacementsIndex({ placements, filters, academicYears, students, places, teachers, supervisors, journalTargets, canApprove, canManage, canManageTarget, stats }: Props) {
    const [open, setOpen] = useState<'create' | 'approve' | 'reject' | 'edit' | 'target' | 'detail' | null>(null);
    const [selected, setSelected] = useState<PlacementRow | null>(null);
    const [rejectNote, setRejectNote] = useState('');
    const create = useForm({ student_id: '', place_id: '', start_date: '', end_date: '', note: '' });
    const decision = useForm({ teacher_id: '', supervisor_id: '', decision_note: '' });
    const edit = useForm({ start_date: '', end_date: '', teacher_id: '', supervisor_id: '' });
    const targetForm = useForm({ target: '0' });
    const [search, setSearch] = useState(filters.search || '');
    const [statusFilter, setStatusFilter] = useState(filters.status || 'all');
    const [yearFilter, setYearFilter] = useState(filters.academic_year_id || 'all');
    const debouncedSearch = useDebouncedValue(search);
    useInstantFilters(
        '/placements',
        {
            ...(debouncedSearch ? { search: debouncedSearch } : {}),
            ...(statusFilter !== 'all' ? { status: statusFilter } : {}),
            ...(yearFilter !== 'all' ? { academic_year_id: yearFilter } : {}),
        },
        ['placements', 'filters', 'journalTargets'],
    );

    const selectedSupervisors = useMemo(() => supervisors.filter((item) => item.place_id === selected?.place.id), [selected, supervisors]);
    const openApproval = (placement: PlacementRow) => {
        setSelected(placement);
        decision.setData({ teacher_id: placement.teacher?.id.toString() ?? '', supervisor_id: placement.supervisor?.id.toString() ?? '', decision_note: '' });
        decision.clearErrors();
        setOpen('approve');
    };
    const openEdit = (placement: PlacementRow) => {
        setSelected(placement);
        edit.setData({ start_date: toDateInputValue(placement.start_date), end_date: toDateInputValue(placement.end_date), teacher_id: placement.teacher?.id.toString() ?? '', supervisor_id: placement.supervisor?.id.toString() ?? '' });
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
    const statsTotal = (stats?.diajukan ?? 0) + (stats?.aktif ?? 0) + (stats?.selesai ?? 0) + (stats?.ditolak ?? 0);

    return <>
        <Head title="Penempatan PKL" />
        <div className="flex min-w-0 flex-1 flex-col gap-4 p-4 md:p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="max-w-[68ch]"><h1 className="text-xl font-semibold tracking-tight"><MaskReveal>Penempatan PKL</MaskReveal></h1><p className="mt-0.5 text-sm text-muted-foreground">Kelola pengajuan, persetujuan, dan penyelesaian penempatan.</p></div>
                {canApprove && <Button size="sm" onClick={() => { create.reset(); create.clearErrors(); setOpen('create'); }}><Plus className="size-4" />Pengajuan staf</Button>}
            </div>

            {stats && (
                <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
                    {([
                        { key: 'diajukan', label: 'Menunggu Persetujuan', icon: <Clock className="size-3.5" />, valueClass: 'text-amber-600 dark:text-amber-400', tone: 'warn', ringClass: 'ring-amber-500/40 [&>div]:border-amber-500/70' },
                        { key: 'aktif', label: 'Penempatan Aktif', icon: <Briefcase className="size-3.5" />, valueClass: 'text-emerald-600 dark:text-emerald-400', tone: 'good', ringClass: 'ring-emerald-500/40 [&>div]:border-emerald-500/70' },
                        { key: 'selesai', label: 'Selesai Magang', icon: <Flag className="size-3.5" />, valueClass: 'text-sky-600 dark:text-sky-400', tone: 'muted', ringClass: 'ring-sky-500/40 [&>div]:border-sky-500/70' },
                        { key: 'ditolak', label: 'Ditolak / Ditarik', icon: <Ban className="size-3.5" />, valueClass: 'text-muted-foreground', tone: 'danger', ringClass: 'ring-rose-500/40 [&>div]:border-rose-500/70' },
                    ] as const).map((card) => (
                        <button
                            key={card.key}
                            type="button"
                            aria-pressed={statusFilter === card.key}
                            onClick={() => setStatusFilter(statusFilter === card.key ? 'all' : card.key)}
                            className={`cursor-pointer rounded-xl text-left transition-shadow focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none [&>div]:h-full [&>div]:transition-colors ${
                                statusFilter === card.key
                                    ? `ring-2 ${card.ringClass}`
                                    : '[&>div]:hover:bg-muted/40'
                            }`}
                        >
                            <KpiStatCard
                                label={card.label}
                                value={stats[card.key]}
                                icon={card.icon}
                                valueClass={card.valueClass}
                                variant="sparkline"
                                bars={stats.trends?.[card.key] ?? []}
                                footerNote="Tren 6 bulan terakhir"
                                footerValue={`${statsTotal > 0 ? Math.round((stats[card.key] / statsTotal) * 100) : 0}% dari total`}
                                footerTone={card.tone}
                            />
                        </button>
                    ))}
                </div>
            )}

            <Card className="gap-0 overflow-hidden rounded-xl border border-border bg-card py-0 shadow-xs">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-4 py-2">
                    <p className="text-xs text-muted-foreground"><span className="font-medium text-foreground tabular-nums">{placements.total}</span> penempatan</p>
                    <div className="flex flex-wrap items-center gap-2">
                        <div className="relative w-full sm:w-56">
                            <Search className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground" />
                            <Input value={search} onChange={(event) => setSearch(event.target.value)} aria-label="Cari penempatan" placeholder="Cari nama peserta atau tempat..." className="h-8 pr-8 pl-8" />
                            {search && (
                                <button type="button" onClick={() => setSearch('')} aria-label="Hapus pencarian" className="absolute top-1/2 right-1 inline-flex size-6 -translate-y-1/2 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50 focus-visible:outline-none"><X className="size-3.5" /></button>
                            )}
                        </div>
                <Select value={statusFilter} onValueChange={(value) => setStatusFilter(value)}><SelectTrigger className="h-8 w-[160px]"><SelectValue placeholder="Status" /></SelectTrigger><SelectContent><SelectItem value="all">Semua Status</SelectItem>{Object.entries(statusLabel).map(([value, label]) => <SelectItem key={value} value={value}>{label}</SelectItem>)}</SelectContent></Select>
                <Select value={yearFilter} onValueChange={(value) => setYearFilter(value)}><SelectTrigger className="h-8 w-[170px]"><SelectValue placeholder="Tahun Ajaran" /></SelectTrigger><SelectContent><SelectItem value="all">Semua T.A.</SelectItem>{academicYears.map((year) => <SelectItem key={year.id} value={String(year.id)}>{year.name}</SelectItem>)}</SelectContent></Select>
                    </div>
                </div>
                <Table className="table-fixed"><colgroup><col className="w-[19%]" /><col className="w-[18%]" /><col className="w-[14%]" /><col className="w-[14%]" /><col className="w-[9%]" /><col className="w-[11%]" /><col className="w-[15%]" /></colgroup><TableHeader><TableRow className="border-b border-border bg-muted/40 hover:bg-muted/40"><TableHead className="truncate pl-4">Peserta</TableHead><TableHead className="truncate">Tempat</TableHead><TableHead className="truncate">Periode</TableHead><TableHead className="truncate">Pembimbing</TableHead><TableHead className="truncate">Target Jurnal</TableHead><TableHead className="truncate">Status</TableHead><TableHead className="pr-4 text-right"><span className="sr-only">Aksi</span></TableHead></TableRow></TableHeader><TableBody>
                    {placements.data.length === 0 ? <TableRow><TableCell colSpan={7} className="px-4 py-2">{placements.total === 0 ? (
                        <Empty className="gap-3 p-6 md:p-6">
                            <EmptyHeader>
                                <EmptyMedia variant="icon"><ClipboardList /></EmptyMedia>
                                <EmptyTitle className="text-sm">Belum ada penempatan</EmptyTitle>
                                <EmptyDescription className="text-xs whitespace-normal">Ajukan penempatan pertama untuk peserta PKL.</EmptyDescription>
                            </EmptyHeader>
                            {canApprove && (
                                <EmptyContent>
                                    <Button size="sm" onClick={() => { create.reset(); create.clearErrors(); setOpen('create'); }}><Plus className="size-4" />Pengajuan staf</Button>
                                </EmptyContent>
                            )}
                        </Empty>
                    ) : (
                        <Empty className="gap-3 p-6 md:p-6">
                            <EmptyHeader>
                                <EmptyMedia variant="icon"><Search /></EmptyMedia>
                                <EmptyTitle className="text-sm">Tidak ada hasil</EmptyTitle>
                                <EmptyDescription className="text-xs whitespace-normal">Tidak ada penempatan yang cocok dengan pencarian atau filter.</EmptyDescription>
                            </EmptyHeader>
                            <EmptyContent>
                                <Button size="sm" variant="outline" onClick={() => { setSearch(''); setStatusFilter('all'); setYearFilter('all'); }}><X className="size-4" />Reset filter</Button>
                            </EmptyContent>
                        </Empty>
                    )}</TableCell></TableRow> : placements.data.map((placement) => <TableRow key={placement.id}>
                        <TableCell className="pl-4"><div className="flex items-center gap-3"><UserAvatar photoOnly user={{ name: placement.student.name, avatar: placement.student.avatar }} className="size-9 shrink-0" /><div className="min-w-0 flex-1"><div className="truncate font-medium" title={placement.student.name}>{placement.student.name}</div><div className="truncate text-xs text-muted-foreground" title={placement.academic_year.name}>{placement.academic_year.name}</div></div></div></TableCell>
                        <TableCell className="truncate" title={placement.place.name}>{placement.place.name}</TableCell><TableCell><div>{formatDate(placement.start_date)}</div><div className="text-xs text-muted-foreground">s/d {formatDate(placement.end_date)}</div></TableCell>
                        <TableCell><div className="truncate" title={placement.teacher?.name}>{placement.teacher?.name ?? '-'}</div><div className="truncate text-xs text-muted-foreground" title={placement.supervisor?.name}>{placement.supervisor?.name ?? '-'}</div></TableCell>
                        <TableCell className="truncate tabular-nums"><span className={journalTargets[placement.id] ? undefined : 'text-muted-foreground'}>{journalTargets[placement.id] ? `${journalTargets[placement.id]} jurnal` : 'Belum diatur'}</span></TableCell>
                        <TableCell><StatusBadge status={badgeStatus(placement.status)} label={statusLabel[placement.status] ?? placement.status} showDot={false} /></TableCell>
                        <TableCell className="pr-4"><div className="flex justify-end gap-0.5">
                            <Tooltip><TooltipTrigger asChild><Button size="icon" variant="ghost" className="size-8 shrink-0" aria-label={`Detail ${placement.student.name}`} onClick={() => { setSelected(placement); setOpen('detail'); }}><Eye className="size-3.5 text-sky-600" /></Button></TooltipTrigger><TooltipContent>Detail penempatan</TooltipContent></Tooltip>
                            {canApprove && placement.status === 'diajukan' && <><Tooltip><TooltipTrigger asChild><Button size="icon" variant="ghost" className="size-8 shrink-0" aria-label={`Setujui ${placement.student.name}`} onClick={() => openApproval(placement)}><Check className="size-3.5 text-emerald-600" /></Button></TooltipTrigger><TooltipContent>Setujui</TooltipContent></Tooltip><Tooltip><TooltipTrigger asChild><Button size="icon" variant="ghost" className="size-8 shrink-0" aria-label={`Tolak ${placement.student.name}`} onClick={() => { setSelected(placement); setRejectNote(''); setOpen('reject'); }}><X className="size-3.5 text-destructive" /></Button></TooltipTrigger><TooltipContent>Tolak</TooltipContent></Tooltip></>}
                            {(canApprove && placement.status === 'aktif') && <Tooltip><TooltipTrigger asChild><Button size="icon" variant="ghost" className="size-8 shrink-0" aria-label={`Tandai selesai ${placement.student.name}`} onClick={() => router.patch(`/placements/${placement.id}/complete`)}><CheckCircle2 className="size-3.5" /></Button></TooltipTrigger><TooltipContent>Tandai selesai</TooltipContent></Tooltip>}
                            {canManage && placement.status === 'aktif' && <Tooltip><TooltipTrigger asChild><Button size="icon" variant="ghost" className="size-8 shrink-0" aria-label={`Koreksi ${placement.student.name}`} onClick={() => openEdit(placement)}><Pencil className="size-3.5" /></Button></TooltipTrigger><TooltipContent>Koreksi</TooltipContent></Tooltip>}
                            {canManageTarget && placement.status === 'aktif' && <Tooltip><TooltipTrigger asChild><Button size="icon" variant="ghost" className="size-8 shrink-0" aria-label={`Atur target jurnal ${placement.student.name}`} onClick={() => openTarget(placement)}><Target className="size-3.5" /></Button></TooltipTrigger><TooltipContent>Target jurnal</TooltipContent></Tooltip>}
                        </div></TableCell>
                    </TableRow>)}
                </TableBody></Table>
            {placements.last_page > 1 && (
                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border px-4 py-2">
                    <p className="text-xs text-muted-foreground">Menampilkan <span className="font-medium text-foreground tabular-nums">{placements.data.length}</span> dari <span className="font-medium text-foreground tabular-nums">{placements.total}</span> penempatan</p>
                    <Pagination aria-label="Navigasi halaman penempatan" className="mx-0 w-auto justify-end">
                        <PaginationContent>
                            <PaginationItem>
                                <PaginationLink href="#" aria-label="Halaman sebelumnya" aria-disabled={!placements.links[0].url} className={!placements.links[0].url ? 'pointer-events-none size-8 opacity-50' : 'size-8'} onClick={(event) => { event.preventDefault(); if (placements.links[0].url) { router.get(placements.links[0].url, {}, { preserveState: true, only: ['placements', 'filters', 'journalTargets'] }); } }}><ChevronLeft aria-hidden="true" /></PaginationLink>
                            </PaginationItem>
                            {placements.links.slice(1, -1).map((link, idx) => { const label = link.label.replace(/<[^>]*>/g, '').trim(); return label.includes('...') || label.includes('…') ? (<PaginationItem key={idx}><PaginationEllipsis /></PaginationItem>) : (<PaginationItem key={idx}><PaginationLink href="#" isActive={link.active} aria-label={`Halaman ${label}`} className="size-8 tabular-nums" onClick={(event) => { event.preventDefault(); if (link.url) { router.get(link.url, {}, { preserveState: true, only: ['placements', 'filters', 'journalTargets'] }); } }}>{label}</PaginationLink></PaginationItem>); })}
                            <PaginationItem>
                                <PaginationLink href="#" aria-label="Halaman berikutnya" aria-disabled={!placements.links[placements.links.length - 1].url} className={!placements.links[placements.links.length - 1].url ? 'pointer-events-none size-8 opacity-50' : 'size-8'} onClick={(event) => { event.preventDefault(); const url = placements.links[placements.links.length - 1].url; if (url) { router.get(url, {}, { preserveState: true, only: ['placements', 'filters', 'journalTargets'] }); } }}><ChevronRight aria-hidden="true" /></PaginationLink>
                            </PaginationItem>
                        </PaginationContent>
                    </Pagination>
                </div>
            )}
            </Card>
        </div>

        <Dialog open={open === 'create'} onOpenChange={(value) => !value && close()}><DialogContent><DialogHeader><DialogTitle>Ajukan penempatan</DialogTitle><DialogDescription>Ajukan penempatan atas nama peserta.</DialogDescription></DialogHeader><form onSubmit={submitCreate} className="grid gap-4">
            <div className="grid gap-2"><Label htmlFor="create-student">Peserta</Label><Select value={create.data.student_id} onValueChange={(value) => create.setData('student_id', value)}><SelectTrigger id="create-student"><SelectValue placeholder="Pilih peserta" /></SelectTrigger><SelectContent>{students.map((item) => <SelectItem key={item.id} value={String(item.id)}>{item.name}</SelectItem>)}</SelectContent></Select><InputError message={create.errors.student_id} /></div>
            <div className="grid gap-2"><Label htmlFor="create-place">Tempat</Label><Select value={create.data.place_id} onValueChange={(value) => create.setData('place_id', value)}><SelectTrigger id="create-place"><SelectValue placeholder="Pilih tempat" /></SelectTrigger><SelectContent>{places.map((item) => { const isFull = item.remaining_quota <= 0; return <SelectItem key={item.id} value={String(item.id)} disabled={isFull}>{item.name} {isFull ? '(Kuota Penuh)' : `(${item.remaining_quota} tersisa)`}</SelectItem>; })}</SelectContent></Select><InputError message={create.errors.place_id} /></div>
            <DateFields data={create.data} setData={create.setData} errors={create.errors} />
            <div className="grid gap-2"><Label htmlFor="create-note">Catatan</Label><Input id="create-note" value={create.data.note} onChange={(event) => create.setData('note', event.target.value)} /><InputError message={create.errors.note} /></div>
            <DialogFooter><Button type="button" variant="outline" size="sm" onClick={close}>Batal</Button><Button type="submit" size="sm" disabled={create.processing}>{create.processing ? <><Loader2 className="size-4 animate-spin" />Menyimpan...</> : 'Kirim pengajuan'}</Button></DialogFooter>
        </form></DialogContent></Dialog>

        <Dialog open={open === 'approve'} onOpenChange={(value) => !value && close()}>
            <DialogContent className="max-w-md">
                <DialogHeader>
                    <DialogTitle>Setujui Penempatan Magang</DialogTitle>
                    <DialogDescription>
                        Tinjau ringkasan konfirmasi dan kapasitas kuota tempat sebelum menyetujui.
                    </DialogDescription>
                </DialogHeader>

                {selected && (() => {
                    const targetPlace = places.find((p) => p.id === selected.place.id);
                    const remaining = targetPlace ? targetPlace.remaining_quota : selected.place.remaining_quota ?? 0;
                    const quotaAfter = Math.max(0, remaining - 1);
                    const isFull = remaining <= 0;
                    const isLast = remaining === 1;

                    return (
                        <div className="space-y-3 rounded-lg border border-border bg-muted/30 p-3.5 text-xs">
                            <div className="font-semibold text-foreground">
                                Ringkasan Konfirmasi Penempatan
                            </div>
                            <div className="grid grid-cols-2 gap-2 text-muted-foreground">
                                <div>
                                    <span className="block text-[11px] font-medium text-muted-foreground/70">Nama Siswa</span>
                                    <span className="font-medium text-foreground">{selected.student.name}</span>
                                </div>
                                <div>
                                    <span className="block text-[11px] font-medium text-muted-foreground/70">Tahun Ajaran</span>
                                    <span className="font-medium text-foreground">{selected.academic_year.name}</span>
                                </div>
                                <div>
                                    <span className="block text-[11px] font-medium text-muted-foreground/70">Tempat PKL</span>
                                    <span className="font-medium text-foreground">{selected.place.name}</span>
                                </div>
                                <div>
                                    <span className="block text-[11px] font-medium text-muted-foreground/70">Periode</span>
                                    <span className="font-medium text-foreground">{formatDate(selected.start_date)} s/d {formatDate(selected.end_date)}</span>
                                </div>
                            </div>

                            <div className="rounded-md border border-border bg-background/80 p-2.5">
                                <div className="flex items-center justify-between font-medium">
                                    <span className="text-muted-foreground">Kapasitas Kuota:</span>
                                    <span className="text-foreground">
                                        <span className={remaining <= 1 ? 'font-bold text-amber-600 dark:text-amber-400' : ''}>{remaining}</span>
                                        {' → '}
                                        <span className={quotaAfter === 0 ? 'font-bold text-rose-600 dark:text-rose-400' : 'text-emerald-600 dark:text-emerald-400'}>{quotaAfter} sisa</span>
                                        <span className="text-muted-foreground font-normal"> (Total: {targetPlace?.quota ?? selected.place.quota})</span>
                                    </span>
                                </div>
                                {isFull && (
                                    <div className="mt-2 flex items-center gap-1.5 text-xs font-semibold text-destructive">
                                        <AlertCircle className="size-3.5 shrink-0" /> Kuota tempat magang sudah penuh.
                                    </div>
                                )}
                                {!isFull && isLast && (
                                    <div className="mt-1 flex items-center gap-1.5 text-[11px] font-medium text-amber-600 dark:text-amber-400">
                                        <AlertCircle className="size-3.5 shrink-0" /> Perhatian: Ini adalah kuota terakhir tempat magang ini.
                                    </div>
                                )}
                            </div>

                            {selected.note && (
                                <div>
                                    <span className="block text-[11px] font-medium text-muted-foreground/70">Catatan Pengajuan Siswa</span>
                                    <span className="italic text-foreground">{selected.note}</span>
                                </div>
                            )}
                        </div>
                    );
                })()}

                <form onSubmit={submitApprove} className="grid gap-4">
                    <PersonSelect label="Guru pembimbing" value={decision.data.teacher_id} items={teachers} onChange={(value) => decision.setData('teacher_id', value)} error={decision.errors.teacher_id} />
                    <PersonSelect label="Pembimbing lapangan" value={decision.data.supervisor_id} items={selectedSupervisors} onChange={(value) => decision.setData('supervisor_id', value)} error={decision.errors.supervisor_id} />
                    <div className="grid gap-2">
                        <Label htmlFor="decision-note">Catatan Keputusan (Opsional)</Label>
                        <Input id="decision-note" placeholder="Mis. Disetujui sesuai kuota" value={decision.data.decision_note} onChange={(event) => decision.setData('decision_note', event.target.value)} />
                    </div>
                    <DialogFooter>
                        <Button type="button" variant="outline" size="sm" onClick={close}>Batal</Button>
                        <Button type="submit" size="sm" disabled={decision.processing}>{decision.processing ? <><Loader2 className="size-4 animate-spin" />Menyimpan...</> : 'Konfirmasi & Setujui'}</Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>

        <Dialog open={open === 'reject'} onOpenChange={(value) => !value && close()}><DialogContent><DialogHeader><DialogTitle>Tolak pengajuan</DialogTitle><DialogDescription>Catatan penolakan wajib diisi.</DialogDescription></DialogHeader><form onSubmit={submitReject} className="grid gap-4"><div className="grid gap-2"><Label htmlFor="reject-note">Alasan</Label><Input id="reject-note" value={rejectNote} onChange={(event) => setRejectNote(event.target.value)} /></div><DialogFooter><Button type="button" variant="outline" size="sm" onClick={close}>Batal</Button><Button type="submit" variant="destructive" size="sm" disabled={!rejectNote.trim()}>Tolak pengajuan</Button></DialogFooter></form></DialogContent></Dialog>

        <Dialog open={open === 'edit'} onOpenChange={(value) => !value && close()}><DialogContent><DialogHeader><DialogTitle>Koreksi penempatan</DialogTitle><DialogDescription>Tempat magang tidak dapat diubah. Pergantian guru/pembimbing berlaku untuk seluruh jurnal pada penempatan ini, termasuk yang sudah terkirim.</DialogDescription></DialogHeader><form onSubmit={submitEdit} className="grid gap-4"><DateFields data={edit.data} setData={edit.setData} errors={edit.errors} /><PersonSelect label="Guru pembimbing" value={edit.data.teacher_id} items={teachers} onChange={(value) => edit.setData('teacher_id', value)} error={edit.errors.teacher_id} /><PersonSelect label="Pembimbing lapangan" value={edit.data.supervisor_id} items={supervisors.filter((item) => item.place_id === selected?.place.id)} onChange={(value) => edit.setData('supervisor_id', value)} error={edit.errors.supervisor_id} /><DialogFooter><Button type="button" variant="outline" size="sm" onClick={close}>Batal</Button><Button type="submit" size="sm" disabled={edit.processing}>{edit.processing ? <><Loader2 className="size-4 animate-spin" />Menyimpan...</> : 'Simpan koreksi'}</Button></DialogFooter></form></DialogContent></Dialog>

        <Dialog open={open === 'target'} onOpenChange={(value) => !value && close()}><DialogContent><DialogHeader><DialogTitle>Target jurnal</DialogTitle><DialogDescription>{selected?.student.name} · target jumlah jurnal tervalidasi. Progres bersifat informatif dan tidak memblokir jurnal atau penilaian.</DialogDescription></DialogHeader><form onSubmit={submitTarget} className="grid gap-4"><div className="grid gap-2"><Label htmlFor="journal-target">Target jurnal</Label><Input id="journal-target" type="number" min={0} max={1000} value={targetForm.data.target} onChange={(event) => targetForm.setData('target', event.target.value)} /><InputError message={targetForm.errors.target} /><p className="text-xs text-muted-foreground">Isi 0 bila target belum ditetapkan.</p></div><DialogFooter><Button type="button" variant="outline" size="sm" onClick={close}>Batal</Button><Button type="submit" size="sm" disabled={targetForm.processing}>{targetForm.processing ? <><Loader2 className="size-4 animate-spin" />Menyimpan...</> : 'Simpan target'}</Button></DialogFooter></form></DialogContent></Dialog>
        <Dialog open={open === 'detail'} onOpenChange={(value) => !value && close()}>
            <DialogContent className="max-w-md">
                <DialogHeader>
                    <DialogTitle>Detail penempatan</DialogTitle>
                    <DialogDescription>Ringkasan penempatan {selected?.student.name}.</DialogDescription>
                </DialogHeader>
                {selected && (
                    <div className="grid gap-3 text-sm">
                        <div className="flex items-center gap-3">
                            <UserAvatar photoOnly user={{ name: selected.student.name, avatar: selected.student.avatar }} className="size-10 shrink-0" />
                            <div className="min-w-0 flex-1">
                                <p className="truncate font-medium" title={selected.student.name}>{selected.student.name}</p>
                                <p className="truncate text-xs text-muted-foreground" title={selected.academic_year.name}>{selected.academic_year.name}</p>
                            </div>
                            <StatusBadge status={badgeStatus(selected.status)} label={statusLabel[selected.status] ?? selected.status} showDot={false} />
                        </div>
                        <div className="grid grid-cols-2 gap-3 rounded-lg border border-border bg-muted/30 p-3.5 text-xs">
                            <div>
                                <span className="block text-[11px] font-medium text-muted-foreground/70">Tempat PKL</span>
                                <span className="font-medium text-foreground" title={selected.place.name}>{selected.place.name}</span>
                            </div>
                            <div>
                                <span className="block text-[11px] font-medium text-muted-foreground/70">Periode</span>
                                <span className="font-medium text-foreground">{formatDate(selected.start_date)} s/d {formatDate(selected.end_date)}</span>
                            </div>
                            <div>
                                <span className="block text-[11px] font-medium text-muted-foreground/70">Guru pembimbing</span>
                                <span className="font-medium text-foreground">{selected.teacher?.name ?? '-'}</span>
                            </div>
                            <div>
                                <span className="block text-[11px] font-medium text-muted-foreground/70">Pembimbing lapangan</span>
                                <span className="font-medium text-foreground">{selected.supervisor?.name ?? '-'}</span>
                            </div>
                            <div>
                                <span className="block text-[11px] font-medium text-muted-foreground/70">Target jurnal</span>
                                <span className="font-medium text-foreground">{journalTargets[selected.id] ? `${journalTargets[selected.id]} jurnal` : 'Belum diatur'}</span>
                            </div>
                        </div>
                        {selected.note && (
                            <div>
                                <span className="block text-[11px] font-medium text-muted-foreground/70">Catatan pengajuan</span>
                                <p className="text-foreground">{selected.note}</p>
                            </div>
                        )}
                        {selected.decision_note && (
                            <div>
                                <span className="block text-[11px] font-medium text-muted-foreground/70">Catatan keputusan</span>
                                <p className="text-foreground">{selected.decision_note}</p>
                            </div>
                        )}
                    </div>
                )}
                <DialogFooter><Button type="button" variant="outline" size="sm" onClick={close}>Tutup</Button></DialogFooter>
            </DialogContent>
        </Dialog>
    </>;
}

function DateFields({ data, setData, errors }: { data: { start_date: string; end_date: string }; setData: (key: 'start_date' | 'end_date', value: string) => void; errors: Record<string, string | undefined> }) {
    return <div className="grid gap-4 sm:grid-cols-2"><div className="grid gap-2"><Label htmlFor="start-date">Mulai</Label><Input id="start-date" type="date" value={data.start_date} onChange={(event) => setData('start_date', event.target.value)} /><InputError message={errors.start_date} /></div><div className="grid gap-2"><Label htmlFor="end-date">Selesai</Label><Input id="end-date" type="date" value={data.end_date} onChange={(event) => setData('end_date', event.target.value)} /><InputError message={errors.end_date} /></div></div>;
}

function PersonSelect({ label, value, items, onChange, error }: { label: string; value: string; items: Person[]; onChange: (value: string) => void; error?: string }) {
    const id = useId();
    return <div className="grid gap-2"><Label htmlFor={id}>{label}</Label><Select value={value} onValueChange={onChange}><SelectTrigger id={id}><SelectValue placeholder={`Pilih ${label.toLowerCase()}`} /></SelectTrigger><SelectContent>{items.map((item) => <SelectItem key={item.id} value={String(item.id)}>{item.name}</SelectItem>)}</SelectContent></Select><InputError message={error} /></div>;
}
