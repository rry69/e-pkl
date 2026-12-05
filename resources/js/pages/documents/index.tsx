import { Head, useForm } from '@inertiajs/react';
import { Download, FileText } from 'lucide-react';
import { Button } from '@/components/ui/button';

type DocVersion = { id: number; number: string; version: number; issued_at: string };

type Row = {
    placement_id: number;
    student: { name: string; nisn: string; classroom: string; major: string };
    place: string;
    status_label: string;
    archived: boolean;
    eligible: Record<string, boolean>;
    documents: Record<string, DocVersion[]>;
};

type Props = {
    rows: Row[];
    canManage: boolean;
};

const DOC_TYPES = [
    {
        value: 'surat_pengantar',
        label: 'Surat Pengantar PKL',
        hint: 'Hanya untuk penempatan yang disetujui.',
    },
    {
        value: 'surat_selesai',
        label: 'Surat Keterangan Selesai PKL',
        hint: 'Hanya untuk penempatan yang sudah selesai.',
    },
    {
        value: 'sertifikat',
        label: 'Sertifikat PKL',
        hint: 'Hanya untuk penempatan selesai dengan penilaian final.',
    },
];

function IssueButton({
    placementId,
    type,
    reissue,
}: {
    placementId: number;
    type: string;
    reissue: boolean;
}) {
    const form = useForm({ type });

    return (
        <div>
            <Button
                type="button"
                size="sm"
                disabled={form.processing}
                onClick={() =>
                    form.post(`/placements/${placementId}/documents`, {
                        preserveScroll: true,
                    })
                }
            >
                {reissue ? 'Terbitkan Ulang' : 'Terbitkan'}
            </Button>
            {form.errors.type && (
                <p className="mt-1 text-xs text-destructive">{form.errors.type}</p>
            )}
        </div>
    );
}

export default function DocumentsIndex({ rows, canManage }: Props) {
    return (
        <>
            <Head title="Dokumen PKL" />

            <div className="flex flex-1 flex-col gap-6 p-4 md:p-6">
                <div>
                    <h1 className="flex items-center gap-2 text-2xl font-bold tracking-tight">
                        <FileText className="size-6" /> Dokumen PKL
                    </h1>
                    <p className="mt-1 text-sm text-muted-foreground">
                        Terbitkan dan unduh surat pengantar, surat keterangan
                        selesai, dan sertifikat. Penerbitan ulang membuat nomor
                        dan versi baru; dokumen lama tetap tersimpan.
                    </p>
                </div>

                {rows.length === 0 && (
                    <p className="rounded-xl border bg-card p-4 text-sm text-muted-foreground shadow-xs">
                        Belum ada penempatan aktif atau selesai yang dapat
                        Anda akses.
                    </p>
                )}

                <div className="flex flex-col gap-4">
                    {rows.map((row) => (
                        <section
                            key={row.placement_id}
                            className="rounded-xl border bg-card p-4 shadow-xs"
                        >
                            <div className="mb-4">
                                <h2 className="font-semibold">{row.student.name}</h2>
                                <p className="text-sm text-muted-foreground">
                                    NISN {row.student.nisn} • {row.student.classroom} •{' '}
                                    {row.student.major}
                                </p>
                                <p className="text-sm text-muted-foreground">
                                    {row.place} • {row.status_label}
                                </p>
                            </div>

                            <div className="flex flex-col gap-4">
                                {DOC_TYPES.map((doc) => {
                                    const versions = row.documents[doc.value] ?? [];
                                    const eligible = row.eligible[doc.value] ?? false;

                                    return (
                                        <div
                                            key={doc.value}
                                            className="rounded-lg border p-3"
                                        >
                                            <div className="flex flex-wrap items-center justify-between gap-2">
                                                <h3 className="text-sm font-semibold">
                                                    {doc.label}
                                                </h3>
                                                {canManage && eligible && (
                                                    <IssueButton
                                                        placementId={row.placement_id}
                                                        type={doc.value}
                                                        reissue={versions.length > 0}
                                                    />
                                                )}
                                            </div>

                                            {!eligible && (
                                                <p className="mt-1 text-xs text-muted-foreground">
                                                    {row.archived
                                                        ? 'Tahun ajaran diarsipkan — penerbitan ditutup.'
                                                        : doc.hint}
                                                </p>
                                            )}

                                            {versions.length > 0 && (
                                                <ul className="mt-2 flex flex-col gap-1">
                                                    {versions.map((version) => (
                                                        <li
                                                            key={version.id}
                                                            className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm"
                                                        >
                                                            <span className="font-medium">
                                                                {version.number}
                                                            </span>
                                                            <span className="text-muted-foreground">
                                                                versi {version.version} •{' '}
                                                                {version.issued_at}
                                                            </span>
                                                            <a
                                                                href={`/documents/${version.id}/download`}
                                                                className="inline-flex items-center gap-1 font-medium text-primary underline-offset-4 hover:underline"
                                                            >
                                                                <Download className="size-3.5" />
                                                                Unduh
                                                            </a>
                                                        </li>
                                                    ))}
                                                </ul>
                                            )}
                                        </div>
                                    );
                                })}
                            </div>
                        </section>
                    ))}
                </div>
            </div>
        </>
    );
}

DocumentsIndex.layout = {
    breadcrumbs: [
        {
            title: 'Dokumen PKL',
            href: '/documents',
        },
    ],
};
