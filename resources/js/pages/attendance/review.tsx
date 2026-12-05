import { FormEvent, useState } from 'react';
import { Head, router, useForm } from '@inertiajs/react';
import { Check, CheckCircle2, FileText, X, XCircle } from 'lucide-react';
import { StatusBadge } from '@/components/kokonutui/status-badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import InputError from '@/components/input-error';

type Placement = {
    id: number;
    student: { id: number; name: string };
    place: { name: string };
};

type Decider = {
    name: string;
};

type Correction = {
    id: number;
    placement_id: number;
    date: string;
    reason: string;
    status: 'diajukan' | 'disetujui' | 'ditolak';
    decision_note: string | null;
    attachment_path: string | null;
    placement: Placement;
    decider: Decider | null;
};

type Leave = {
    id: number;
    placement_id: number;
    type: 'izin' | 'sakit';
    start_date: string;
    end_date: string;
    reason: string;
    status: 'diajukan' | 'disetujui' | 'ditolak';
    decision_note: string | null;
    attachment_path: string | null;
    placement: Placement;
    decider: Decider | null;
};

type Paginated<T> = {
    data: T[];
    current_page: number;
    last_page: number;
    total: number;
    links: { url: string | null; label: string; active: boolean }[];
};

type Props = {
    corrections: Paginated<Correction>;
    leaves: Paginated<Leave>;
    canDecide: boolean;
    isReadOnly: boolean;
};

const badgeStatus = (status: string): 'active' | 'inactive' | 'warning' => {
    if (status === 'disetujui') return 'active';
    if (status === 'ditolak') return 'inactive';
    return 'warning';
};

const formatDate = (val: string): string => {
    if (!val) return '-';
    return `${val.slice(8, 10)}/${val.slice(5, 7)}/${val.slice(0, 4)}`;
};

export default function AttendanceReview({ corrections, leaves, canDecide, isReadOnly }: Props) {
    const [activeTab, setActiveTab] = useState<'corrections' | 'leaves'>('corrections');
    const [actionModal, setActionModal] = useState<{
        type: 'correction' | 'leave';
        action: 'approve' | 'reject';
        id: number;
    } | null>(null);

    const form = useForm<{ decision_note: string }>({
        decision_note: '',
    });

    const openAction = (type: 'correction' | 'leave', action: 'approve' | 'reject', id: number) => {
        form.reset();
        setActionModal({ type, action, id });
    };

    const submitDecision = (e: FormEvent) => {
        e.preventDefault();
        if (!actionModal) return;

        const url = actionModal.type === 'correction'
            ? `/attendance/corrections/${actionModal.id}/${actionModal.action}`
            : `/leaves/${actionModal.id}/${actionModal.action}`;

        form.patch(url, {
            onSuccess: () => {
                setActionModal(null);
                form.reset();
            },
        });
    };

    return (
        <>
            <Head title="Review Absensi & Izin" />
            <div className="mx-auto max-w-6xl space-y-6 p-6">
                <div>
                    <h1 className="text-2xl font-bold tracking-tight">Review Absensi & Izin PKL</h1>
                    <p className="text-sm text-muted-foreground">
                        {canDecide
                            ? 'Verifikasi dan putuskan pengajuan koreksi kehadiran serta permohonan izin/sakit siswa binaan.'
                            : 'Daftar pengajuan koreksi kehadiran dan izin siswa tempat PKL Anda (Mode Tinjauan).'}
                    </p>
                </div>

                <div className="flex border-b">
                    <button
                        type="button"
                        onClick={() => setActiveTab('corrections')}
                        className={`px-4 py-2 text-sm font-medium border-b-2 -mb-px transition-colors ${
                            activeTab === 'corrections'
                                ? 'border-primary text-primary'
                                : 'border-transparent text-muted-foreground hover:text-foreground'
                        }`}
                    >
                        Koreksi Absensi ({corrections.total})
                    </button>
                    <button
                        type="button"
                        onClick={() => setActiveTab('leaves')}
                        className={`px-4 py-2 text-sm font-medium border-b-2 -mb-px transition-colors ${
                            activeTab === 'leaves'
                                ? 'border-primary text-primary'
                                : 'border-transparent text-muted-foreground hover:text-foreground'
                        }`}
                    >
                        Izin & Sakit ({leaves.total})
                    </button>
                </div>

                {activeTab === 'corrections' ? (
                    <Card>
                        <CardHeader>
                            <CardTitle>Daftar Pengajuan Koreksi Absensi</CardTitle>
                            <CardDescription>Pengajuan koreksi status kehadiran oleh siswa</CardDescription>
                        </CardHeader>
                        <CardContent>
                            {corrections.data.length === 0 ? (
                                <div className="py-8 text-center text-sm text-muted-foreground">
                                    Tidak ada data pengajuan koreksi absensi.
                                </div>
                            ) : (
                                <div className="overflow-x-auto">
                                    <table className="w-full min-w-[700px] text-sm">
                                        <thead>
                                            <tr className="border-b text-left text-xs text-muted-foreground">
                                                <th className="py-2.5 px-3">Siswa</th>
                                                <th className="py-2.5 px-3">Tempat PKL</th>
                                                <th className="py-2.5 px-3">Tanggal</th>
                                                <th className="py-2.5 px-3">Alasan</th>
                                                <th className="py-2.5 px-3">Lampiran</th>
                                                <th className="py-2.5 px-3">Status</th>
                                                {canDecide && <th className="py-2.5 px-3 text-right">Aksi</th>}
                                            </tr>
                                        </thead>
                                        <tbody>
                                            {corrections.data.map((item) => (
                                                <tr key={item.id} className="border-b last:border-0 hover:bg-muted/50">
                                                    <td className="py-3 px-3 font-medium">{item.placement?.student?.name}</td>
                                                    <td className="py-3 px-3">{item.placement?.place?.name}</td>
                                                    <td className="py-3 px-3">{formatDate(item.date)}</td>
                                                    <td className="py-3 px-3 max-w-[200px] truncate" title={item.reason}>
                                                        {item.reason}
                                                    </td>
                                                    <td className="py-3 px-3">
                                                        {item.attachment_path ? (
                                                            <a
                                                                href={`/attendance/corrections/${item.id}/attachment`}
                                                                target="_blank"
                                                                rel="noreferrer"
                                                                className="text-xs text-primary underline hover:text-primary/80"
                                                            >
                                                                Unduh
                                                            </a>
                                                        ) : '-'}
                                                    </td>
                                                    <td className="py-3 px-3">
                                                        <StatusBadge
                                                            status={badgeStatus(item.status)}
                                                            label={item.status}
                                                        />
                                                        {item.decision_note && (
                                                            <p className="mt-0.5 text-xs text-muted-foreground">
                                                                {item.decision_note}
                                                            </p>
                                                        )}
                                                    </td>
                                                    {canDecide && (
                                                        <td className="py-3 px-3 text-right">
                                                            {item.status === 'diajukan' ? (
                                                                <div className="flex items-center justify-end gap-1.5">
                                                                    <Button
                                                                        size="sm"
                                                                        variant="outline"
                                                                        className="h-8 gap-1 text-green-600 hover:text-green-700"
                                                                        onClick={() => openAction('correction', 'approve', item.id)}
                                                                    >
                                                                        <Check className="h-3.5 w-3.5" /> Setujui
                                                                    </Button>
                                                                    <Button
                                                                        size="sm"
                                                                        variant="outline"
                                                                        className="h-8 gap-1 text-destructive hover:text-destructive/80"
                                                                        onClick={() => openAction('correction', 'reject', item.id)}
                                                                    >
                                                                        <X className="h-3.5 w-3.5" /> Tolak
                                                                    </Button>
                                                                </div>
                                                            ) : (
                                                                <span className="text-xs text-muted-foreground">Diputuskan</span>
                                                            )}
                                                        </td>
                                                    )}
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                            )}
                        </CardContent>
                    </Card>
                ) : (
                    <Card>
                        <CardHeader>
                            <CardTitle>Daftar Permohonan Izin / Sakit</CardTitle>
                            <CardDescription>Permohonan izin atau sakit oleh siswa</CardDescription>
                        </CardHeader>
                        <CardContent>
                            {leaves.data.length === 0 ? (
                                <div className="py-8 text-center text-sm text-muted-foreground">
                                    Tidak ada data permohonan izin/sakit.
                                </div>
                            ) : (
                                <div className="overflow-x-auto">
                                    <table className="w-full min-w-[700px] text-sm">
                                        <thead>
                                            <tr className="border-b text-left text-xs text-muted-foreground">
                                                <th className="py-2.5 px-3">Siswa</th>
                                                <th className="py-2.5 px-3">Tempat PKL</th>
                                                <th className="py-2.5 px-3">Jenis</th>
                                                <th className="py-2.5 px-3">Rentang Tanggal</th>
                                                <th className="py-2.5 px-3">Alasan</th>
                                                <th className="py-2.5 px-3">Lampiran</th>
                                                <th className="py-2.5 px-3">Status</th>
                                                {canDecide && <th className="py-2.5 px-3 text-right">Aksi</th>}
                                            </tr>
                                        </thead>
                                        <tbody>
                                            {leaves.data.map((item) => (
                                                <tr key={item.id} className="border-b last:border-0 hover:bg-muted/50">
                                                    <td className="py-3 px-3 font-medium">{item.placement?.student?.name}</td>
                                                    <td className="py-3 px-3">{item.placement?.place?.name}</td>
                                                    <td className="py-3 px-3 uppercase font-medium text-xs">{item.type}</td>
                                                    <td className="py-3 px-3">{formatDate(item.start_date)} - {formatDate(item.end_date)}</td>
                                                    <td className="py-3 px-3 max-w-[200px] truncate" title={item.reason}>
                                                        {item.reason}
                                                    </td>
                                                    <td className="py-3 px-3">
                                                        {item.attachment_path ? (
                                                            <a
                                                                href={`/leaves/${item.id}/attachment`}
                                                                target="_blank"
                                                                rel="noreferrer"
                                                                className="text-xs text-primary underline hover:text-primary/80"
                                                            >
                                                                Unduh
                                                            </a>
                                                        ) : '-'}
                                                    </td>
                                                    <td className="py-3 px-3">
                                                        <StatusBadge
                                                            status={badgeStatus(item.status)}
                                                            label={item.status}
                                                        />
                                                        {item.decision_note && (
                                                            <p className="mt-0.5 text-xs text-muted-foreground">
                                                                {item.decision_note}
                                                            </p>
                                                        )}
                                                    </td>
                                                    {canDecide && (
                                                        <td className="py-3 px-3 text-right">
                                                            {item.status === 'diajukan' ? (
                                                                <div className="flex items-center justify-end gap-1.5">
                                                                    <Button
                                                                        size="sm"
                                                                        variant="outline"
                                                                        className="h-8 gap-1 text-green-600 hover:text-green-700"
                                                                        onClick={() => openAction('leave', 'approve', item.id)}
                                                                    >
                                                                        <Check className="h-3.5 w-3.5" /> Setujui
                                                                    </Button>
                                                                    <Button
                                                                        size="sm"
                                                                        variant="outline"
                                                                        className="h-8 gap-1 text-destructive hover:text-destructive/80"
                                                                        onClick={() => openAction('leave', 'reject', item.id)}
                                                                    >
                                                                        <X className="h-3.5 w-3.5" /> Tolak
                                                                    </Button>
                                                                </div>
                                                            ) : (
                                                                <span className="text-xs text-muted-foreground">Diputuskan</span>
                                                            )}
                                                        </td>
                                                    )}
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                            )}
                        </CardContent>
                    </Card>
                )}
            </div>

            {/* Modal Konfirmasi Persetujuan / Penolakan */}
            <Dialog open={!!actionModal} onOpenChange={(open: boolean) => !open && setActionModal(null)}>
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle>
                            {actionModal?.action === 'approve' ? 'Setujui Pengajuan' : 'Tolak Pengajuan'}
                        </DialogTitle>
                        <DialogDescription>
                            {actionModal?.action === 'approve'
                                ? 'Berikan catatan persetujuan jika diperlukan (opsional).'
                                : 'Wajib mencantumkan alasan penolakan agar siswa memahami alasannya.'}
                        </DialogDescription>
                    </DialogHeader>
                    <form onSubmit={submitDecision} className="space-y-4">
                        <div className="space-y-1.5">
                            <Label htmlFor="decision_note">
                                Catatan Keputusan {actionModal?.action === 'reject' && <span className="text-destructive">*</span>}
                            </Label>
                            <textarea
                                id="decision_note"
                                rows={3}
                                placeholder={actionModal?.action === 'approve' ? 'Catatan tambahan...' : 'Alasan penolakan pengajuan...'}
                                value={form.data.decision_note}
                                onChange={(e) => form.setData('decision_note', e.target.value)}
                                className="flex min-h-20 w-full rounded-md border border-input bg-transparent px-3 py-2 text-sm shadow-xs outline-none focus-visible:ring-2 focus-visible:ring-ring"
                            />
                            <InputError message={form.errors.decision_note} />
                            {Object.entries(form.errors)
                                .filter(([k]) => k !== 'decision_note')
                                .map(([k, err]) => (
                                    <p key={k} className="text-sm font-medium text-destructive">{err}</p>
                                ))}
                        </div>
                        <DialogFooter>
                            <Button type="button" variant="outline" onClick={() => setActionModal(null)}>Batal</Button>
                            <Button
                                type="submit"
                                variant={actionModal?.action === 'reject' ? 'destructive' : 'default'}
                                disabled={form.processing}
                            >
                                {actionModal?.action === 'approve' ? 'Konfirmasi Setujui' : 'Konfirmasi Tolak'}
                            </Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>
        </>
    );
}
