import { FormEvent, useState } from 'react';
import { Head, router, useForm } from '@inertiajs/react';
import { ClipboardCheck, History, Lock, Save } from 'lucide-react';
import { StatusBadge } from '@/components/kokonutui/status-badge';
import {
    AlertDialog,
    AlertDialogCancel,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogFooter,
    AlertDialogHeader,
    AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import InputError from '@/components/input-error';

type ComponentKey = 'lapangan' | 'sekolah';

type AspectKey = 'kedisiplinan' | 'keterampilan' | 'tanggung_jawab' | 'sikap';

type AssessmentComponent = {
    name: string;
    weight: number;
    score: string | null;
    aspects: Record<AspectKey, string> | null;
    note: string | null;
    status: 'draft' | 'final';
    finalized_at: string | null;
    evaluator: string | null;
    can_edit: boolean;
    can_correct: boolean;
};

type Audit = {
    key: string;
    source: string;
    id: number;
    action: string;
    user: string | null;
    old_score: string | null;
    new_score: string | null;
    old_status: string | null;
    new_status: string | null;
    note: string | null;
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
    academic_year: string | null;
    status: string;
    teacher_name: string | null;
    supervisor_name: string | null;
    components: Record<ComponentKey, AssessmentComponent>;
    final: { raw: number; display: number } | null;
    progress: { final_count: number; total: number; percent: number; label: string };
    audits: Audit[];
    audits_total: number;
};

type Props = {
    rows: Row[];
    canManage: boolean;
    pagination: { current_page: number; last_page: number; per_page: number; total: number };
    filters: {
        search: string;
        assessment_status: string;
        placement_status: string;
        teacher_id: number;
        supervisor_id: number;
    };
    filterOptions: {
        teachers: Array<{ id: number; name: string }>;
        supervisors: Array<{ id: number; name: string }>;
    };
};

// Cermin AssessmentRubric di server: bobot aspek tetap dan total 100%.
const RUBRIC: Array<{ key: AspectKey; label: string; weight: number }> = [
    { key: 'kedisiplinan', label: 'Kedisiplinan', weight: 20 },
    { key: 'keterampilan', label: 'Keterampilan', weight: 40 },
    { key: 'tanggung_jawab', label: 'Tanggung Jawab', weight: 20 },
    { key: 'sikap', label: 'Sikap', weight: 20 },
];

const componentLabel: Record<ComponentKey, string> = {
    lapangan: 'Pembimbing Lapangan',
    sekolah: 'Guru Pembimbing',
};

const auditLabel = (action: string): string =>
    action === 'finalized'
        ? 'Difinalkan'
        : action === 'corrected'
          ? 'Dikoreksi'
          : action === 'weights_updated'
            ? 'Bobot diperbarui'
            : 'Draft disimpan';

export default function AssessmentsIndex({ rows, canManage, pagination, filters, filterOptions }: Props) {
    const [search, setSearch] = useState(filters.search);

    const visit = (overrides: Record<string, string | number | undefined>, page = 1) => {
        router.get(
            '/assessments',
            {
                search: filters.search || undefined,
                assessment_status: filters.assessment_status || undefined,
                placement_status: filters.placement_status || undefined,
                teacher_id: filters.teacher_id || undefined,
                supervisor_id: filters.supervisor_id || undefined,
                ...overrides,
                page,
            },
            { preserveState: true, replace: true },
        );
    };

    const submitSearch = (event: FormEvent) => {
        event.preventDefault();
        visit({ search: search.trim() || undefined });
    };

    const clearFilters = () => {
        setSearch('');
        router.get('/assessments', {}, { preserveState: true, replace: true });
    };

    const goToPage = (page: number) => {
        visit({}, page);
    };

    const hasFilters = Boolean(
        filters.search || filters.assessment_status || filters.placement_status || filters.teacher_id || filters.supervisor_id,
    );
    const selectClassName = 'rounded-md border bg-background px-2 py-1.5 text-sm';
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

                <form onSubmit={submitSearch} className="flex flex-wrap gap-2">
                    <Input
                        value={search}
                        onChange={(event) => setSearch(event.target.value)}
                        placeholder="Cari nama siswa, NIS, atau tempat magang"
                        className="min-w-56 flex-1"
                    />
                    <Button type="submit" variant="outline">Cari</Button>
                    <select
                        aria-label="Status penilaian"
                        className={selectClassName}
                        value={filters.assessment_status}
                        onChange={(event) => visit({ assessment_status: event.target.value || undefined })}
                    >
                        <option value="">Semua status penilaian</option>
                        <option value="belum">Belum ada final</option>
                        <option value="sebagian">Sebagian final</option>
                        <option value="lengkap">Kedua komponen final</option>
                    </select>
                    <select
                        aria-label="Status penempatan"
                        className={selectClassName}
                        value={filters.placement_status}
                        onChange={(event) => visit({ placement_status: event.target.value || undefined })}
                    >
                        <option value="">Semua status penempatan</option>
                        <option value="aktif">Aktif</option>
                        <option value="selesai">Selesai</option>
                    </select>
                    <select
                        aria-label="Guru pembimbing"
                        className={selectClassName}
                        value={filters.teacher_id ? String(filters.teacher_id) : ''}
                        onChange={(event) => visit({ teacher_id: event.target.value || undefined })}
                    >
                        <option value="">Semua guru pembimbing</option>
                        {filterOptions.teachers.map((teacher) => (
                            <option key={teacher.id} value={teacher.id}>{teacher.name}</option>
                        ))}
                    </select>
                    <select
                        aria-label="Pembimbing lapangan"
                        className={selectClassName}
                        value={filters.supervisor_id ? String(filters.supervisor_id) : ''}
                        onChange={(event) => visit({ supervisor_id: event.target.value || undefined })}
                    >
                        <option value="">Semua pembimbing lapangan</option>
                        {filterOptions.supervisors.map((supervisor) => (
                            <option key={supervisor.id} value={supervisor.id}>{supervisor.name}</option>
                        ))}
                    </select>
                    {hasFilters && (
                        <Button type="button" variant="ghost" onClick={clearFilters}>Bersihkan</Button>
                    )}
                </form>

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
                                            {row.student.classroom} · {row.student.major} · {row.place}{row.academic_year ? ' · ' + row.academic_year : ''}
                                        </p>
                                    </div>
                                    <div className="grid justify-items-end gap-1.5">
                                        <StatusBadge
                                            status={row.status === 'selesai' ? 'active' : 'warning'}
                                            label={row.status === 'selesai' ? 'Selesai' : 'Aktif'}
                                            showDot={false}
                                        />
                                        <div
                                            className="h-2 w-40 rounded-full bg-muted"
                                            role="progressbar"
                                            aria-valuenow={row.progress.percent}
                                            aria-valuemin={0}
                                            aria-valuemax={100}
                                            aria-label={row.progress.label}
                                        >
                                            <div className="h-full rounded-full bg-primary transition-all" style={{ width: `${row.progress.percent}%` }} />
                                        </div>
                                        <p className="text-xs text-muted-foreground">
                                            {row.progress.label} ({row.progress.final_count}/{row.progress.total} final)
                                        </p>
                                    </div>
                                </div>

                                <div className="grid gap-3 sm:grid-cols-2">
                                    {(Object.keys(row.components) as ComponentKey[]).map((key) => (
                                        <ComponentForm
                                            key={`${row.placement_id}-${key}`}
                                            placementId={row.placement_id}
                                            component={key}
                                            studentName={row.student.name}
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

                                
                                {row.audits_total > 0 && (
                                    <AuditHistory placementId={row.placement_id} initial={row.audits} total={row.audits_total} />
                                )}
                            </div>
                        ))}
                    </div>
                )}

                {pagination.total > 0 && (
                    <div className="flex flex-wrap items-center justify-between gap-3">
                        <p className="text-sm text-muted-foreground">
                            Halaman {pagination.current_page} dari {pagination.last_page} · {pagination.total} penempatan
                        </p>
                        <div className="flex gap-2">
                            <Button type="button" variant="outline" size="sm" disabled={pagination.current_page <= 1} onClick={() => goToPage(pagination.current_page - 1)}>
                                Sebelumnya
                            </Button>
                            <Button type="button" variant="outline" size="sm" disabled={pagination.current_page >= pagination.last_page} onClick={() => goToPage(pagination.current_page + 1)}>
                                Berikutnya
                            </Button>
                        </div>
                    </div>
                )}
            </div>
        </>
    );
}

function AuditHistory({ placementId, initial, total }: { placementId: number; initial: Audit[]; total: number }) {
    const [audits, setAudits] = useState<Audit[]>(initial);
    const [page, setPage] = useState(1);
    const [loading, setLoading] = useState(false);

    const loadMore = async () => {
        const next = page + 1;
        setLoading(true);
        try {
            const response = await fetch(`/placements/${placementId}/assessment-audits?page=${next}`, {
                headers: { Accept: 'application/json' },
            });
            if (!response.ok) {
                return;
            }
            const payload = await response.json();
            const seen = new Set(audits.map((audit) => audit.key));
            setAudits([...audits, ...payload.data.filter((audit: Audit) => !seen.has(audit.key))]);
            setPage(next);
        } finally {
            setLoading(false);
        }
    };

    return (
        <details className="rounded-lg border p-3">
            <summary className="flex cursor-pointer items-center gap-2 text-sm font-medium">
                <History className="size-4" /> Riwayat penilaian ({audits.length}{total > audits.length ? ` dari ${total}` : ''})
            </summary>
            <ul className="mt-3 space-y-2">
                {audits.map((audit) => (
                    <li
                        key={audit.key}
                        className="flex flex-wrap items-center justify-between gap-2 border-b pb-2 text-xs last:border-0 last:pb-0"
                    >
                        <span className="font-medium">{auditLabel(audit.action)}</span>
                        <span className="text-muted-foreground">
                            {audit.user ?? 'Sistem'} ·{' '}
                            {audit.action === 'corrected' && audit.old_score !== null
                                ? `${audit.old_score} → ${audit.new_score ?? '-'}`
                                : (audit.new_score ?? '-')}{' '}
                            · {audit.created_at ?? '-'}
                            {audit.note && <span className="block">{audit.action === 'corrected' ? 'Alasan' : 'Catatan'}: {audit.note}</span>}
                        </span>
                    </li>
                ))}
            </ul>
            {audits.length < total && (
                <Button type="button" size="sm" variant="outline" className="mt-3" disabled={loading} onClick={loadMore}>
                    {loading ? 'Memuat...' : 'Muat riwayat lebih lama'}
                </Button>
            )}
        </details>
    );
}

function ComponentForm({
    placementId,
    component,
    studentName,
    data,
}: {
    placementId: number;
    component: ComponentKey;
    studentName: string;
    data: AssessmentComponent;
}) {
    const form = useForm({
        aspects: {
            kedisiplinan: data.aspects?.kedisiplinan ?? '',
            keterampilan: data.aspects?.keterampilan ?? '',
            tanggung_jawab: data.aspects?.tanggung_jawab ?? '',
            sikap: data.aspects?.sikap ?? '',
        },
        note: data.note ?? '',
    });
    const correctionForm = useForm({ score: data.score ?? '', reason: '' });
    const [confirmOpen, setConfirmOpen] = useState(false);
    const [correctOpen, setCorrectOpen] = useState(false);

    const aspectIsValid = (value: string): boolean => {
        const raw = String(value).trim();
        const parsed = Number(raw);

        return raw !== '' && Number.isFinite(parsed) && parsed >= 0 && parsed <= 100 && (raw.split('.')[1]?.length ?? 0) <= 2;
    };
    const allAspectsValid = RUBRIC.every((aspect) => aspectIsValid(form.data.aspects[aspect.key]));
    const computedScore = allAspectsValid
        ? RUBRIC.reduce((sum, aspect) => sum + (Number(form.data.aspects[aspect.key]) * aspect.weight) / 100, 0)
        : null;

    const save = (status: 'draft' | 'final') => {
        form.transform((values) => ({
            score: computedScore !== null ? computedScore.toFixed(2) : '',
            status,
            expected_score: data.score,
            aspects: values.aspects,
            note: values.note.trim() === '' ? null : values.note,
        }));
        form.patch(`/placements/${placementId}/assessments/${component}`, { preserveScroll: true });
    };

    const submitDraft = (event: FormEvent) => {
        event.preventDefault();
        save('draft');
    };

    const scoreIsValid = computedScore !== null;
    const formattedScore = new Intl.NumberFormat('id-ID', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
    }).format(computedScore ?? 0);
    const formattedCurrentScore = new Intl.NumberFormat('id-ID', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
    }).format(Number(data.score ?? 0));

    const openFinalizeConfirm = () => {
        if (!scoreIsValid) {
            save('final');
            return;
        }
        setConfirmOpen(true);
    };

    const confirmFinalize = () => {
        setConfirmOpen(false);
        save('final');
    };

    const submitCorrection = (event: FormEvent) => {
        event.preventDefault();
        correctionForm.transform((values) => ({ ...values, expected_score: data.score }));
        correctionForm.patch(`/placements/${placementId}/assessments/${component}/correct`, {
            preserveScroll: true,
            onSuccess: () => setCorrectOpen(false),
        });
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
                <>
                    <div className="flex items-center gap-2 rounded-md bg-muted/50 p-2 text-sm">
                        <Lock className="size-4 text-muted-foreground" />
                        <span className="font-semibold">{data.score ?? '-'}</span>
                        <span className="text-xs text-muted-foreground">final, tidak dapat diubah</span>
                    </div>
                    {data.aspects && (
                        <ul className="grid grid-cols-2 gap-1 text-xs text-muted-foreground">
                            {RUBRIC.map((aspect) => (
                                <li key={aspect.key} className="flex justify-between gap-2 rounded bg-muted/30 px-2 py-1">
                                    <span>{aspect.label} ({aspect.weight}%)</span>
                                    <span className="font-medium text-foreground">{data.aspects?.[aspect.key] ?? '-'}</span>
                                </li>
                            ))}
                        </ul>
                    )}
                    {data.note && <p className="text-xs text-muted-foreground">Catatan penilai: {data.note}</p>}
                    {data.can_correct && (
                        <>
                            <Button type="button" size="sm" variant="outline" onClick={() => setCorrectOpen(true)}>
                                Koreksi nilai
                            </Button>
                            <AlertDialog open={correctOpen} onOpenChange={setCorrectOpen}>
                                <AlertDialogContent>
                                    <form onSubmit={submitCorrection} className="grid gap-4">
                                        <AlertDialogHeader>
                                            <AlertDialogTitle className="flex flex-wrap items-center gap-2">
                                                Koreksi Nilai Final
                                                <Badge variant="outline">Khusus Admin</Badge>
                                            </AlertDialogTitle>
                                            <AlertDialogDescription>
                                                Nilai tetap berstatus final. Riwayat finalisasi asli tidak dihapus;
                                                koreksi ini tercatat sebagai entri baru di riwayat penilaian.
                                            </AlertDialogDescription>
                                        </AlertDialogHeader>
                                        <dl className="grid gap-2 text-sm">
                                            <div className="flex justify-between gap-4">
                                                <dt className="text-muted-foreground">Nama siswa</dt>
                                                <dd className="font-medium">{studentName}</dd>
                                            </div>
                                            <div className="flex justify-between gap-4">
                                                <dt className="text-muted-foreground">Komponen</dt>
                                                <dd className="font-medium">{data.name}</dd>
                                            </div>
                                            <div className="flex justify-between gap-4">
                                                <dt className="text-muted-foreground">Bobot</dt>
                                                <dd className="font-medium">{data.weight}%</dd>
                                            </div>
                                            <div className="flex justify-between gap-4">
                                                <dt className="text-muted-foreground">Nilai sekarang</dt>
                                                <dd className="font-medium">{formattedCurrentScore}</dd>
                                            </div>
                                        </dl>
                                        <p className="text-xs text-muted-foreground">
                                            Koreksi mengubah nilai total komponen. Detail aspek rubrik dan catatan penilai asli tetap tersimpan apa adanya.
                                        </p>
                                        <div className="grid gap-2">
                                            <Label htmlFor={`correct-score-${placementId}-${component}`}>Nilai koreksi (0-100)</Label>
                                            <Input
                                                id={`correct-score-${placementId}-${component}`}
                                                type="number"
                                                min={0}
                                                max={100}
                                                step="0.01"
                                                inputMode="decimal"
                                                required
                                                value={correctionForm.data.score}
                                                onChange={(event) => correctionForm.setData('score', event.target.value)}
                                            />
                                            <InputError message={correctionForm.errors.score} />
                                        </div>
                                        <div className="grid gap-2">
                                            <Label htmlFor={`correct-reason-${placementId}-${component}`}>Alasan koreksi</Label>
                                            <Textarea
                                                id={`correct-reason-${placementId}-${component}`}
                                                required
                                                maxLength={500}
                                                placeholder="Contoh: salah input, seharusnya 80 bukan 8"
                                                value={correctionForm.data.reason}
                                                onChange={(event) => correctionForm.setData('reason', event.target.value)}
                                            />
                                            <InputError message={correctionForm.errors.reason} />
                                        </div>
                                        <p className="rounded-md bg-destructive/10 p-3 text-sm font-medium text-destructive">
                                            Koreksi mengubah nilai akhir yang tampil di dashboard, laporan, dan sertifikat.
                                            Alasan wajib dan akan tampil di riwayat penilaian.
                                        </p>
                                        <AlertDialogFooter>
                                            <AlertDialogCancel type="button">Batal</AlertDialogCancel>
                                            <Button type="submit" disabled={correctionForm.processing}>
                                                Simpan Koreksi
                                            </Button>
                                        </AlertDialogFooter>
                                    </form>
                                </AlertDialogContent>
                            </AlertDialog>
                        </>
                    )}
                </>
            ) : data.can_edit ? (
                <>
                    <form onSubmit={submitDraft} className="grid gap-2">
                        <p className="text-xs font-medium text-muted-foreground">Rubrik aspek — nilai komponen dihitung otomatis</p>
                        <div className="grid grid-cols-2 gap-2">
                            {RUBRIC.map((aspect) => (
                                <div key={aspect.key} className="grid gap-1">
                                    <Label htmlFor={`aspect-${aspect.key}-${placementId}-${component}`}>
                                        {aspect.label} ({aspect.weight}%)
                                    </Label>
                                    <Input
                                        id={`aspect-${aspect.key}-${placementId}-${component}`}
                                        type="number"
                                        min={0}
                                        max={100}
                                        step="0.01"
                                        inputMode="decimal"
                                        value={form.data.aspects[aspect.key]}
                                        onChange={(event) =>
                                            form.setData('aspects', { ...form.data.aspects, [aspect.key]: event.target.value })
                                        }
                                    />
                                    <InputError message={(form.errors as Record<string, string>)[`aspects.${aspect.key}`]} />
                                </div>
                            ))}
                        </div>
                        <div className="flex items-center justify-between rounded-md bg-muted/50 p-2 text-sm">
                            <span className="text-muted-foreground">Nilai komponen (otomatis)</span>
                            <span className="font-semibold">{computedScore !== null ? formattedScore : '-'}</span>
                        </div>
                        <div className="grid gap-1">
                            <Label htmlFor={`note-${placementId}-${component}`}>Catatan penilai (opsional)</Label>
                            <Textarea
                                id={`note-${placementId}-${component}`}
                                maxLength={1000}
                                rows={2}
                                value={form.data.note}
                                onChange={(event) => form.setData('note', event.target.value)}
                            />
                            <InputError message={form.errors.note} />
                        </div>
                        <InputError message={(form.errors as Record<string, string>).score} />
                        <div className="flex gap-2">
                            <Button type="submit" size="sm" variant="outline" className="flex-1" disabled={form.processing}>
                                <Save className="mr-2 size-4" /> Draft
                            </Button>
                            <Button
                                type="button"
                                size="sm"
                                className="flex-1"
                                disabled={form.processing}
                                onClick={openFinalizeConfirm}
                            >
                                Finalkan
                            </Button>
                        </div>
                    </form>
                    <AlertDialog open={confirmOpen} onOpenChange={setConfirmOpen}>
                        <AlertDialogContent>
                            <AlertDialogHeader>
                                <AlertDialogTitle className="flex flex-wrap items-center gap-2">
                                    Konfirmasi Finalisasi Nilai
                                    <Badge variant="destructive">Tidak dapat dibatalkan</Badge>
                                </AlertDialogTitle>
                                <AlertDialogDescription>
                                    Periksa kembali nilai yang akan dikunci sebelum melanjutkan.
                                </AlertDialogDescription>
                            </AlertDialogHeader>
                            <dl className="grid gap-2 text-sm">
                                <div className="flex justify-between gap-4">
                                    <dt className="text-muted-foreground">Nama siswa</dt>
                                    <dd className="font-medium">{studentName}</dd>
                                </div>
                                <div className="flex justify-between gap-4">
                                    <dt className="text-muted-foreground">Komponen</dt>
                                    <dd className="font-medium">{data.name}</dd>
                                </div>
                                <div className="flex justify-between gap-4">
                                    <dt className="text-muted-foreground">Bobot</dt>
                                    <dd className="font-medium">{data.weight}%</dd>
                                </div>
                                <div className="flex justify-between gap-4">
                                    <dt className="text-muted-foreground">Nilai</dt>
                                    <dd className="font-semibold">{formattedScore}</dd>
                                </div>
                                {RUBRIC.map((aspect) => (
                                    <div key={aspect.key} className="flex justify-between gap-4">
                                        <dt className="text-muted-foreground">{aspect.label} ({aspect.weight}%)</dt>
                                        <dd className="font-medium">{String(form.data.aspects[aspect.key] || '-')}</dd>
                                    </div>
                                ))}
                                {form.data.note.trim() !== '' && (
                                    <div className="flex justify-between gap-4">
                                        <dt className="text-muted-foreground">Catatan penilai</dt>
                                        <dd className="text-right font-medium">{form.data.note}</dd>
                                    </div>
                                )}
                            </dl>
                            <p className="rounded-md bg-destructive/10 p-3 text-sm font-medium text-destructive">
                                Nilai final tidak dapat diubah kembali, termasuk oleh Admin melalui form penilaian
                                biasa. Satu-satunya pengecualian adalah koreksi resmi oleh Admin dengan alasan wajib
                                yang tercatat di riwayat.
                            </p>
                            <AlertDialogFooter>
                                <AlertDialogCancel type="button">Batal</AlertDialogCancel>
                                <Button type="button" onClick={confirmFinalize}>
                                    Finalkan Nilai
                                </Button>
                            </AlertDialogFooter>
                        </AlertDialogContent>
                    </AlertDialog>
                </>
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

    const lapanganWeight = Number(form.data.lapangan) || 0;
    const sekolahWeight = Number(form.data.sekolah) || 0;
    const totalWeight = lapanganWeight + sekolahWeight;
    const hasBothScores = row.components.lapangan.score !== null && row.components.sekolah.score !== null;
    const lapanganScore = hasBothScores ? Number(row.components.lapangan.score) : 80;
    const sekolahScore = hasBothScores ? Number(row.components.sekolah.score) : 90;
    const preview = (lapanganScore * lapanganWeight + sekolahScore * sekolahWeight) / 100;
    const formatNumber = new Intl.NumberFormat('id-ID', { maximumFractionDigits: 2 });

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
            <div className="rounded-md bg-muted p-3 text-sm">
                <p className="font-medium">Simulasi perubahan bobot</p>
                {totalWeight === 100 ? (
                    <p className="text-muted-foreground">
                        {hasBothScores ? 'Dengan skor tersimpan siswa ini' : 'Contoh skor Lapangan 80 dan Sekolah 90'}: {formatNumber.format(lapanganScore)} × {lapanganWeight}% + {formatNumber.format(sekolahScore)} × {sekolahWeight}% ={' '}
                        <span className="font-medium text-foreground">{formatNumber.format(preview)}</span>
                    </p>
                ) : (
                    <p className="text-muted-foreground">Total bobot saat ini {totalWeight}% — harus 100% untuk disimpan.</p>
                )}
            </div>
            <InputError message={form.errors.lapangan ?? form.errors.sekolah} />
        </form>
    );
}
