import { FormEvent } from 'react';
import { Head, useForm } from '@inertiajs/react';
import { ClipboardCheck, History, Lock, Save } from 'lucide-react';
import { StatusBadge } from '@/components/kokonutui/status-badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import InputError from '@/components/input-error';

type ComponentKey = 'lapangan' | 'sekolah';

type AssessmentComponent = {
    name: string;
    weight: number;
    score: string | null;
    status: 'draft' | 'final';
    finalized_at: string | null;
    evaluator: string | null;
    can_edit: boolean;
};

type Audit = {
    id: number;
    action: string;
    user: string | null;
    old_score: string | null;
    new_score: string | null;
    old_status: string | null;
    new_status: string | null;
    created_at: string | null;
};

type Row = {
    placement_id: number;
    student: {
        id: number;
        name: string;
        nis: string | null;
        classroom: string;
        major: string;
    };
    place: string;
    status: string;
    teacher_name: string | null;
    supervisor_name: string | null;
    components: Record<ComponentKey, AssessmentComponent>;
    final: { raw: number; display: number } | null;
    audits: Audit[];
};

type Props = {
    rows: Row[];
    canManage: boolean;
};

const componentLabel: Record<ComponentKey, string> = {
    lapangan: 'Pembimbing Lapangan',
    sekolah: 'Guru Pembimbing',
};

const auditLabel = (action: string): string =>
    action === 'finalized' ? 'Difinalkan' : 'Draft disimpan';

export default function AssessmentsIndex({ rows, canManage }: Props) {
    return (
        <>
            <Head title="Penilaian PKL" />

            <div className="flex flex-1 flex-col gap-6 p-4 md:p-6">
                <div>
                    <h1 className="flex items-center gap-2 text-2xl font-bold tracking-tight">
                        <ClipboardCheck className="size-6" /> Penilaian PKL
                    </h1>
                    <p className="mt-1 text-sm text-muted-foreground">
                        Nilai komponen lapangan dan sekolah. Nilai akhir dihitung dari bobot
                        kedua komponen dan hanya tampil setelah keduanya final.
                    </p>
                </div>

                {rows.length === 0 ? (
                    <div className="rounded-xl border border-dashed bg-card p-10 text-center">
                        <ClipboardCheck className="mx-auto mb-3 size-8 text-muted-foreground" />
                        <p className="font-medium">Belum ada penempatan yang dapat dinilai</p>
                        <p className="mt-1 text-sm text-muted-foreground">
                            Penilaian tersedia untuk penempatan aktif atau selesai.
                        </p>
                    </div>
                ) : (
                    <div className="grid gap-4">
                        {rows.map((row) => (
                            <div key={row.placement_id} className="grid gap-4 rounded-xl border bg-card p-4 shadow-xs">
                                <div className="flex flex-wrap items-start justify-between gap-3">
                                    <div>
                                        <p className="font-semibold">{row.student.name}</p>
                                        <p className="text-xs text-muted-foreground">
                                            {row.student.classroom} · {row.student.major} · {row.place}
                                        </p>
                                    </div>
                                    <StatusBadge
                                        status={row.status === 'selesai' ? 'active' : 'warning'}
                                        label={row.status === 'selesai' ? 'Selesai' : 'Aktif'}
                                        showDot={false}
                                    />
                                </div>

                                <div className="grid gap-3 sm:grid-cols-2">
                                    {(Object.keys(row.components) as ComponentKey[]).map((key) => (
                                        <ComponentForm
                                            key={`${row.placement_id}-${key}`}
                                            placementId={row.placement_id}
                                            component={key}
                                            data={row.components[key]}
                                        />
                                    ))}
                                </div>

                                {canManage && <WeightsForm row={row} />}

                                <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border bg-muted/40 p-3">
                                    <div className="flex items-center gap-2 text-sm">
                                        <ClipboardCheck className="size-4 text-primary" />
                                        <span className="text-muted-foreground">Nilai akhir</span>
                                    </div>
                                    {row.final ? (
                                        <span className="text-lg font-bold">
                                            {row.final.display}
                                            <span className="ml-2 text-xs font-normal text-muted-foreground">
                                                (mentah {row.final.raw})
                                            </span>
                                        </span>
                                    ) : (
                                        <span className="text-sm text-muted-foreground">
                                            Menunggu kedua komponen final
                                        </span>
                                    )}
                                </div>

                                {row.audits.length > 0 && (
                                    <details className="rounded-lg border p-3">
                                        <summary className="flex cursor-pointer items-center gap-2 text-sm font-medium">
                                            <History className="size-4" /> Riwayat penilaian ({row.audits.length})
                                        </summary>
                                        <ul className="mt-3 space-y-2">
                                            {row.audits.map((audit) => (
                                                <li
                                                    key={audit.id}
                                                    className="flex flex-wrap items-center justify-between gap-2 border-b pb-2 text-xs last:border-0 last:pb-0"
                                                >
                                                    <span className="font-medium">{auditLabel(audit.action)}</span>
                                                    <span className="text-muted-foreground">
                                                        {audit.user ?? 'Sistem'} · {audit.new_score ?? '-'} ·{' '}
                                                        {audit.created_at ?? '-'}
                                                    </span>
                                                </li>
                                            ))}
                                        </ul>
                                    </details>
                                )}
                            </div>
                        ))}
                    </div>
                )}
            </div>
        </>
    );
}

function ComponentForm({
    placementId,
    component,
    data,
}: {
    placementId: number;
    component: ComponentKey;
    data: AssessmentComponent;
}) {
    const form = useForm({ score: data.score ?? '' });

    const save = (status: 'draft' | 'final') => {
        form.transform((values) => ({ ...values, status }));
        form.patch(`/placements/${placementId}/assessments/${component}`, { preserveScroll: true });
    };

    const submitDraft = (event: FormEvent) => {
        event.preventDefault();
        save('draft');
    };

    return (
        <div className="grid gap-3 rounded-lg border p-3">
            <div className="flex items-start justify-between gap-2">
                <div>
                    <p className="text-sm font-medium">{data.name}</p>
                    <p className="text-xs text-muted-foreground">
                        {componentLabel[component]} · Bobot {data.weight}% · {data.evaluator ?? 'Belum ada penilai'}
                    </p>
                </div>
                <StatusBadge
                    status={data.status === 'final' ? 'active' : 'warning'}
                    label={data.status === 'final' ? 'Final' : 'Draft'}
                    showDot={false}
                />
            </div>

            {data.status === 'final' ? (
                <div className="flex items-center gap-2 rounded-md bg-muted/50 p-2 text-sm">
                    <Lock className="size-4 text-muted-foreground" />
                    <span className="font-semibold">{data.score ?? '-'}</span>
                    <span className="text-xs text-muted-foreground">final, tidak dapat diubah</span>
                </div>
            ) : data.can_edit ? (
                <form onSubmit={submitDraft} className="grid gap-2">
                    <Label htmlFor={`score-${placementId}-${component}`}>Nilai (0-100)</Label>
                    <Input
                        id={`score-${placementId}-${component}`}
                        type="number"
                        min={0}
                        max={100}
                        step="0.01"
                        inputMode="decimal"
                        value={form.data.score}
                        onChange={(event) => form.setData('score', event.target.value)}
                    />
                    <InputError message={form.errors.score} />
                    <div className="flex gap-2">
                        <Button type="submit" size="sm" variant="outline" className="flex-1" disabled={form.processing}>
                            <Save className="mr-2 size-4" /> Draft
                        </Button>
                        <Button
                            type="button"
                            size="sm"
                            className="flex-1"
                            disabled={form.processing}
                            onClick={() => save('final')}
                        >
                            Finalkan
                        </Button>
                    </div>
                </form>
            ) : (
                <p className="text-xs text-muted-foreground">
                    Menunggu penilaian {data.evaluator ?? 'penilai'}.
                </p>
            )}
        </div>
    );
}

function WeightsForm({ row }: { row: Row }) {
    const form = useForm({
        lapangan: String(row.components.lapangan.weight),
        sekolah: String(row.components.sekolah.weight),
    });

    const submit = (event: FormEvent) => {
        event.preventDefault();
        form.patch(`/placements/${row.placement_id}/assessment-weights`, { preserveScroll: true });
    };

    return (
        <form onSubmit={submit} className="grid gap-3 rounded-lg border border-dashed p-3">
            <p className="text-sm font-medium">Bobot penilaian (admin)</p>
            <div className="grid gap-3 sm:grid-cols-3">
                <div className="grid gap-2">
                    <Label htmlFor={`weight-lapangan-${row.placement_id}`}>Lapangan (%)</Label>
                    <Input
                        id={`weight-lapangan-${row.placement_id}`}
                        type="number"
                        min={0}
                        max={100}
                        value={form.data.lapangan}
                        onChange={(event) => form.setData('lapangan', event.target.value)}
                    />
                </div>
                <div className="grid gap-2">
                    <Label htmlFor={`weight-sekolah-${row.placement_id}`}>Sekolah (%)</Label>
                    <Input
                        id={`weight-sekolah-${row.placement_id}`}
                        type="number"
                        min={0}
                        max={100}
                        value={form.data.sekolah}
                        onChange={(event) => form.setData('sekolah', event.target.value)}
                    />
                </div>
                <div className="flex items-end">
                    <Button type="submit" variant="outline" className="w-full" disabled={form.processing}>
                        Simpan bobot
                    </Button>
                </div>
            </div>
            <InputError message={form.errors.lapangan ?? form.errors.sekolah} />
        </form>
    );
}
