import { Head, useForm } from '@inertiajs/react';
import {
    Building,
    CheckCircle,
    Download,
    Eye,
    Filter,
    NavArrowDown,
    Page,
    Search,
    WarningCircle,
    Xmark,
} from 'iconoir-react';
import { ReactNode, useEffect, useMemo, useState } from 'react';
import { MaskReveal } from '@/components/animata/text/mask-reveal';
import { StatusBadge } from '@/components/kokonutui/status-badge';
import { UserAvatar } from '@/components/user-avatar';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
    Collapsible,
    CollapsibleContent,
    CollapsibleTrigger,
} from '@/components/ui/collapsible';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import {
    Empty,
    EmptyContent,
    EmptyDescription,
    EmptyHeader,
    EmptyTitle,
} from '@/components/ui/empty';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { Spinner } from '@/components/ui/spinner';
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from '@/components/ui/table';
import { useIsMobile } from '@/hooks/use-mobile';
import { cn } from '@/lib/utils';

type DocVersion = {
    id: number;
    number: string;
    version: number;
    issued_at: string;
};

type Row = {
    placement_id: number;
    student: {
        name: string;
        nisn: string;
        classroom: string;
        major: string;
        avatar: string | null;
    };
    place: string;
    academic_year: string;
    status: string;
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

type DocType = (typeof DOC_TYPES)[number];

type PreviewTarget = {
    row: Row;
    doc: DocType;
    version: DocVersion;
};

const formatIssuedAt = (value: string, withTime = false): string => {
    if (!value) return '-';
    const date = new Date(value.replace(' ', 'T'));
    if (Number.isNaN(date.getTime())) return value;
    return new Intl.DateTimeFormat(
        'id-ID',
        withTime
            ? {
                  day: '2-digit',
                  month: 'short',
                  year: 'numeric',
                  hour: '2-digit',
                  minute: '2-digit',
              }
            : { day: '2-digit', month: 'short', year: 'numeric' },
    ).format(date);
};

const isComplete = (row: Row): boolean =>
    DOC_TYPES.every((doc) => (row.documents[doc.value]?.length ?? 0) > 0);

const needsIssue = (row: Row): boolean =>
    DOC_TYPES.some(
        (doc) =>
            row.eligible[doc.value] &&
            (row.documents[doc.value]?.length ?? 0) === 0,
    );

function IssueButton({
    placementId,
    type,
    reissue,
    className,
}: {
    placementId: number;
    type: string;
    reissue: boolean;
    className?: string;
}) {
    const form = useForm({ type });

    return (
        <div className={className}>
            <Button
                type="button"
                size="sm"
                variant={reissue ? 'outline' : 'default'}
                className="h-7 text-xs"
                disabled={form.processing}
                onClick={() =>
                    form.post(`/placements/${placementId}/documents`, {
                        preserveScroll: true,
                    })
                }
            >
                {form.processing && <Spinner className="size-3" />}
                {reissue ? 'Terbitkan Ulang' : 'Terbitkan'}
            </Button>
            {form.errors.type && (
                <p className="mt-1 text-xs text-destructive">
                    {form.errors.type}
                </p>
            )}
        </div>
    );
}

function VersionItem({
    docLabel,
    version,
    onPreview,
}: {
    docLabel: string;
    version: DocVersion;
    onPreview: () => void;
}) {
    return (
        <li className="grid gap-1.5 text-xs">
            <div className="min-w-0">
                <p
                    className="leading-tight font-medium break-all text-foreground tabular-nums"
                    title={version.number}
                >
                    {version.number}
                </p>
                <p className="mt-0.5 text-[11px] text-muted-foreground tabular-nums">
                    Versi {version.version} ·{' '}
                    {formatIssuedAt(version.issued_at)}
                </p>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
                <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    className="h-7 shrink-0 gap-1 px-2 text-xs"
                    onClick={onPreview}
                    aria-label={`Lihat ${docLabel} ${version.number}`}
                    title={`Lihat ${docLabel} ${version.number}`}
                >
                    <Eye aria-hidden="true" className="size-3.5" />
                    <span>Lihat</span>
                </Button>
                <Button
                    asChild
                    size="sm"
                    variant="outline"
                    className="h-7 shrink-0 gap-1 px-2 text-xs"
                >
                    <a
                        href={`/documents/${version.id}/download`}
                        aria-label={`Unduh ${docLabel} ${version.number}`}
                        title={`Unduh ${docLabel} ${version.number}`}
                    >
                        <Download aria-hidden="true" className="size-3.5" />
                        <span>Unduh</span>
                    </a>
                </Button>
            </div>
        </li>
    );
}

function OlderVersions({
    docLabel,
    versions,
    onPreview,
}: {
    docLabel: string;
    versions: DocVersion[];
    onPreview: (version: DocVersion) => void;
}) {
    const [open, setOpen] = useState(false);

    return (
        <Collapsible open={open} onOpenChange={setOpen}>
            <CollapsibleTrigger asChild>
                <button
                    type="button"
                    className="flex cursor-pointer items-center gap-1.5 rounded-sm text-xs text-muted-foreground underline-offset-4 hover:underline focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                >
                    Versi sebelumnya ({versions.length})
                    <NavArrowDown
                        aria-hidden="true"
                        className={`size-3.5 transition-transform motion-reduce:transition-none ${open ? 'rotate-180' : ''}`}
                    />
                </button>
            </CollapsibleTrigger>
            <CollapsibleContent className="overflow-hidden data-[state=closed]:animate-collapsible-up data-[state=open]:animate-collapsible-down motion-reduce:animate-none">
                <ul className="mt-2 flex flex-col gap-2.5 border-t border-border/50 pt-2.5">
                    {versions.map((version) => (
                        <VersionItem
                            key={version.id}
                            docLabel={docLabel}
                            version={version}
                            onPreview={() => onPreview(version)}
                        />
                    ))}
                </ul>
            </CollapsibleContent>
        </Collapsible>
    );
}

function StudentIdentity({ row }: { row: Row }) {
    return (
        <div className="flex items-start gap-3">
            <UserAvatar
                photoOnly
                user={{
                    name: row.student.name,
                    avatar: row.student.avatar,
                }}
                className="size-9 shrink-0"
            />
            <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center justify-between gap-1.5">
                    <p
                        className="min-w-0 text-[13px] font-semibold break-words text-foreground"
                        title={row.student.name}
                    >
                        {row.student.name}
                    </p>
                    <StatusBadge
                        status={
                            row.archived || row.status !== 'aktif'
                                ? 'inactive'
                                : 'active'
                        }
                        label={row.archived ? 'Arsip' : row.status_label}
                        showDot={false}
                        className="px-2 py-0 text-[11px]"
                    />
                </div>
                <p className="mt-1 text-[11px] leading-snug text-muted-foreground">
                    <span className="tabular-nums">
                        NISN {row.student.nisn}
                    </span>
                    <span aria-hidden="true"> · </span>
                    <span>{row.student.classroom}</span>
                    <span aria-hidden="true"> · </span>
                    <span>{row.student.major}</span>
                </p>
                <p className="mt-1.5 flex items-start gap-1.5 text-[11px] leading-snug text-muted-foreground">
                    <Building
                        aria-hidden="true"
                        className="mt-0.5 size-3.5 shrink-0"
                    />
                    <span className="min-w-0 break-words">
                        {row.place}
                        {row.academic_year ? ` · ${row.academic_year}` : ''}
                    </span>
                </p>
            </div>
        </div>
    );
}

function DocumentTypeBlock({
    row,
    doc,
    canManage,
    onPreview,
}: {
    row: Row;
    doc: DocType;
    canManage: boolean;
    onPreview: (version: DocVersion) => void;
}) {
    const versions = row.documents[doc.value] ?? [];
    const eligible = row.eligible[doc.value] ?? false;
    const latestVersion = versions[0];

    return (
        <div className="flex min-w-0 flex-col gap-2">
            {latestVersion ? (
                <StatusBadge
                    status="active"
                    label={`Terbit (v${latestVersion.version})`}
                    showDot={false}
                    className="self-start px-2 py-0 text-[11px] whitespace-nowrap"
                />
            ) : !eligible ? (
                <StatusBadge
                    status="inactive"
                    label="Belum Memenuhi Syarat"
                    showDot={false}
                    className="self-start px-2 py-0 text-[11px] whitespace-nowrap"
                />
            ) : (
                <StatusBadge
                    status="warning"
                    label="Belum Terbit"
                    showDot={false}
                    className="self-start px-2 py-0 text-[11px] whitespace-nowrap"
                />
            )}
            {canManage && eligible && (
                <IssueButton
                    placementId={row.placement_id}
                    type={doc.value}
                    reissue={versions.length > 0}
                />
            )}
            {!latestVersion && !eligible && (
                <p className="text-[11px] leading-relaxed text-muted-foreground">
                    {row.archived
                        ? 'Tahun ajaran diarsipkan — penerbitan ditutup.'
                        : doc.hint}
                </p>
            )}
            {latestVersion && (
                <>
                    <ul className="flex flex-col gap-1.5">
                        <VersionItem
                            docLabel={doc.label}
                            version={latestVersion}
                            onPreview={() => onPreview(latestVersion)}
                        />
                    </ul>
                    {versions.length > 1 && (
                        <OlderVersions
                            docLabel={doc.label}
                            versions={versions.slice(1)}
                            onPreview={onPreview}
                        />
                    )}
                </>
            )}
        </div>
    );
}

function DocumentStatCard({
    label,
    value,
    hint,
    icon: Icon,
}: {
    label: string;
    value: number;
    hint: string;
    icon: typeof Page;
}) {
    return (
        <div className="flex min-w-0 flex-col rounded-xl border border-border/60 bg-card p-3.5 sm:p-4">
            <div className="flex items-start justify-between gap-2">
                <span className="text-[11px] font-medium text-muted-foreground">
                    {label}
                </span>
                <Icon
                    aria-hidden="true"
                    className="size-4 shrink-0 text-muted-foreground/70"
                />
            </div>
            <span className="mt-2 text-2xl leading-none font-semibold tracking-tight text-foreground tabular-nums">
                {value}
            </span>
            <p className="mt-2 text-[11px] leading-snug text-muted-foreground">
                {hint}
            </p>
        </div>
    );
}

function DetailField({
    label,
    children,
}: {
    label: string;
    children: ReactNode;
}) {
    return (
        <div className="grid min-w-0 gap-0.5">
            <dt className="text-[10px] font-semibold tracking-wider text-muted-foreground uppercase">
                {label}
            </dt>
            <dd className="text-[13px] leading-snug break-words text-foreground">
                {children}
            </dd>
        </div>
    );
}

function DocumentPreview({ url }: { url: string }) {
    const [state, setState] = useState<
        | { status: 'loading' }
        | { status: 'ready'; blobUrl: string }
        | { status: 'error' }
    >({ status: 'loading' });

    useEffect(() => {
        let active = true;
        let createdUrl: string | null = null;
        setState({ status: 'loading' });

        fetch(url, {
            credentials: 'same-origin',
            headers: { Accept: 'application/pdf' },
        })
            .then((response) => {
                if (!response.ok) {
                    throw new Error(`HTTP ${response.status}`);
                }
                return response.blob();
            })
            .then((blob) => {
                if (!active) return;
                createdUrl = URL.createObjectURL(blob);
                setState({ status: 'ready', blobUrl: createdUrl });
            })
            .catch(() => {
                if (active) setState({ status: 'error' });
            });

        return () => {
            active = false;
            if (createdUrl) URL.revokeObjectURL(createdUrl);
        };
    }, [url]);

    if (state.status === 'loading') {
        return (
            <div className="flex h-64 items-center justify-center gap-2 rounded-lg bg-muted/30 text-xs text-muted-foreground">
                <Spinner className="size-4" />
                Memuat pratinjau dokumen...
            </div>
        );
    }

    if (state.status === 'error') {
        return (
            <div className="flex h-40 flex-col items-center justify-center gap-1 rounded-lg bg-muted/30 px-4 text-center text-xs text-muted-foreground">
                <p className="font-medium text-foreground">
                    Pratinjau tidak dapat dimuat.
                </p>
                <p>Gunakan tombol Unduh untuk membuka dokumen.</p>
            </div>
        );
    }

    return (
        <iframe
            src={state.blobUrl}
            title="Pratinjau dokumen"
            className="h-[52dvh] min-h-64 w-full rounded-lg border border-border/50 bg-muted/30"
        />
    );
}

function DocumentDetailDialog({
    target,
    onClose,
}: {
    target: PreviewTarget;
    onClose: () => void;
}) {
    const { row, doc, version } = target;
    const url = `/documents/${version.id}/download`;

    return (
        <Dialog open onOpenChange={(open) => !open && onClose()}>
            <DialogContent className="flex max-h-[90dvh] flex-col gap-0 overflow-hidden p-0 sm:max-w-2xl">
                <DialogHeader className="shrink-0 border-b border-border/50 px-5 pt-5 pr-12 pb-4 text-left">
                    <div className="flex flex-wrap items-center gap-1.5">
                        <DialogTitle className="text-base font-semibold">
                            {doc.label}
                        </DialogTitle>
                        <span className="inline-flex items-center rounded-full bg-primary/10 px-2 py-0.5 text-[11px] font-medium text-primary tabular-nums">
                            Versi {version.version}
                        </span>
                    </div>
                    <DialogDescription className="text-xs break-all text-muted-foreground tabular-nums">
                        {version.number}
                    </DialogDescription>
                </DialogHeader>
                <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4">
                    <div className="flex items-start gap-3">
                        <UserAvatar
                            photoOnly
                            user={{
                                name: row.student.name,
                                avatar: row.student.avatar,
                            }}
                            className="size-10 shrink-0"
                        />
                        <div className="min-w-0 flex-1">
                            <p className="text-sm font-semibold break-words text-foreground">
                                {row.student.name}
                            </p>
                            <p className="mt-0.5 text-[11px] leading-snug text-muted-foreground">
                                <span className="tabular-nums">
                                    NISN {row.student.nisn}
                                </span>
                                <span aria-hidden="true"> · </span>
                                <span>{row.student.classroom}</span>
                                <span aria-hidden="true"> · </span>
                                <span>{row.student.major}</span>
                            </p>
                            <p className="mt-0.5 flex items-start gap-1.5 text-[11px] leading-snug text-muted-foreground">
                                <Building
                                    aria-hidden="true"
                                    className="mt-0.5 size-3.5 shrink-0"
                                />
                                <span className="min-w-0 break-words">
                                    {row.place}
                                </span>
                            </p>
                        </div>
                    </div>

                    <dl className="mt-4 grid gap-3 border-t border-border/50 pt-4 sm:grid-cols-2">
                        <DetailField label="Nomor dokumen">
                            <span className="break-all tabular-nums">
                                {version.number}
                            </span>
                        </DetailField>
                        <DetailField label="Tanggal terbit">
                            <span className="tabular-nums">
                                {formatIssuedAt(version.issued_at, true)}
                            </span>
                        </DetailField>
                        <DetailField label="Tahun ajaran">
                            {row.academic_year || '-'}
                        </DetailField>
                        <DetailField label="Status penempatan">
                            {row.archived ? 'Arsip' : row.status_label}
                        </DetailField>
                    </dl>

                    <div className="mt-4 grid gap-1.5">
                        <h3 className="text-[10px] font-semibold tracking-wider text-muted-foreground uppercase">
                            Pratinjau dokumen
                        </h3>
                        <DocumentPreview url={url} />
                    </div>
                </div>
                <div className="flex shrink-0 flex-wrap items-center justify-end gap-2 border-t border-border/50 px-5 py-3.5">
                    <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={onClose}
                    >
                        Tutup
                    </Button>
                    <Button asChild size="sm">
                        <a
                            href={url}
                            aria-label={`Unduh ${doc.label} ${version.number}`}
                        >
                            <Download
                                aria-hidden="true"
                                className="mr-1 size-3.5"
                            />
                            Unduh
                        </a>
                    </Button>
                </div>
            </DialogContent>
        </Dialog>
    );
}

export default function DocumentsIndex({ rows, canManage }: Props) {
    const [query, setQuery] = useState('');
    const [placementStatus, setPlacementStatus] = useState('all');
    const [documentStatus, setDocumentStatus] = useState('all');
    const [major, setMajor] = useState('all');
    const [classroom, setClassroom] = useState('all');
    const [place, setPlace] = useState('all');
    const [academicYear, setAcademicYear] = useState('all');
    const [filterPanel, setFilterPanel] = useState<boolean | null>(null);
    const [preview, setPreview] = useState<PreviewTarget | null>(null);
    const isMobile = useIsMobile();
    const filterOpen = filterPanel ?? !isMobile;

    const distinctValues = (pick: (row: Row) => string) =>
        [...new Set(rows.map(pick))].sort((a, b) => a.localeCompare(b, 'id'));

    const majors = useMemo(
        () => distinctValues((row) => row.student.major),
        [rows],
    );
    const classrooms = useMemo(
        () => distinctValues((row) => row.student.classroom),
        [rows],
    );
    const places = useMemo(() => distinctValues((row) => row.place), [rows]);
    const academicYears = useMemo(
        () => distinctValues((row) => row.academic_year),
        [rows],
    );

    const stats = useMemo(() => {
        let issued = 0;
        let complete = 0;
        let needs = 0;
        for (const row of rows) {
            issued += Object.values(row.documents).reduce(
                (sum, versions) => sum + versions.length,
                0,
            );
            if (isComplete(row)) complete += 1;
            if (needsIssue(row)) needs += 1;
        }
        return { total: rows.length, issued, complete, needs };
    }, [rows]);

    const filteredRows = useMemo(() => {
        const keyword = query.trim().toLowerCase();

        return rows.filter((row) => {
            if (placementStatus !== 'all' && row.status !== placementStatus) {
                return false;
            }
            if (major !== 'all' && row.student.major !== major) {
                return false;
            }
            if (classroom !== 'all' && row.student.classroom !== classroom) {
                return false;
            }
            if (place !== 'all' && row.place !== place) {
                return false;
            }
            if (academicYear !== 'all' && row.academic_year !== academicYear) {
                return false;
            }

            if (documentStatus !== 'all') {
                const complete = isComplete(row);
                const needs = needsIssue(row);
                if (documentStatus === 'complete' && !complete) {
                    return false;
                }
                if (documentStatus === 'incomplete' && complete) {
                    return false;
                }
                if (documentStatus === 'needs_issue' && !needs) {
                    return false;
                }
            }

            if (!keyword) {
                return true;
            }

            const haystack = [
                row.student.name,
                row.student.nisn,
                row.student.classroom,
                row.student.major,
                row.place,
                ...Object.values(row.documents)
                    .flat()
                    .map((version) => version.number),
            ]
                .join(' ')
                .toLowerCase();

            return haystack.includes(keyword);
        });
    }, [
        rows,
        query,
        placementStatus,
        documentStatus,
        major,
        classroom,
        place,
        academicYear,
    ]);

    const activeFilterCount = [
        query.trim() !== '',
        placementStatus !== 'all',
        documentStatus !== 'all',
        major !== 'all',
        classroom !== 'all',
        place !== 'all',
        academicYear !== 'all',
    ].filter(Boolean).length;

    const hasActiveFilter = activeFilterCount > 0;

    const resetFilters = () => {
        setQuery('');
        setPlacementStatus('all');
        setDocumentStatus('all');
        setMajor('all');
        setClassroom('all');
        setPlace('all');
        setAcademicYear('all');
    };

    const tableHeadClass =
        'text-[11px] font-semibold tracking-wide text-muted-foreground uppercase';

    return (
        <>
            <Head title="Dokumen PKL" />

            <div className="flex min-w-0 flex-1 flex-col gap-4 p-4 md:p-6">
                <div>
                    <h1 className="text-2xl font-bold tracking-tight">
                        <MaskReveal>Dokumen PKL</MaskReveal>
                    </h1>
                    <p className="mt-1 max-w-3xl text-sm text-muted-foreground">
                        Terbitkan dan unduh surat pengantar, surat keterangan
                        selesai, dan sertifikat. Penerbitan ulang membuat nomor
                        dan versi baru; dokumen lama tetap tersimpan.
                    </p>
                </div>

                <div
                    role="group"
                    aria-label="Ringkasan dokumen PKL"
                    className="grid grid-cols-1 gap-3 min-[360px]:grid-cols-2 lg:grid-cols-4"
                >
                    <DocumentStatCard
                        label="Total Penempatan"
                        value={stats.total}
                        hint="Penempatan aktif dan selesai yang dapat diakses"
                        icon={Building}
                    />
                    <DocumentStatCard
                        label="Dokumen Terbit"
                        value={stats.issued}
                        hint="Seluruh versi dokumen yang sudah diterbitkan"
                        icon={Page}
                    />
                    <DocumentStatCard
                        label="Dokumen Lengkap"
                        value={stats.complete}
                        hint="Penempatan dengan ketiga jenis dokumen terbit"
                        icon={CheckCircle}
                    />
                    <DocumentStatCard
                        label="Perlu Diterbitkan"
                        value={stats.needs}
                        hint="Penempatan yang masih memiliki dokumen memenuhi syarat"
                        icon={WarningCircle}
                    />
                </div>

                {rows.length > 0 && (
                    <div className="rounded-xl border border-border/60 bg-card p-3.5 sm:p-4">
                        <Collapsible
                            open={filterOpen}
                            onOpenChange={setFilterPanel}
                        >
                            <div
                                className={cn(
                                    'flex flex-wrap items-center justify-between gap-2',
                                    filterOpen &&
                                        'mb-3 border-b border-border/50 pb-3',
                                )}
                            >
                                <h2 className="text-sm font-semibold text-foreground">
                                    Filter Penempatan &amp; Dokumen
                                </h2>
                                <div className="flex items-center gap-2">
                                    <CollapsibleTrigger asChild>
                                        <Button
                                            type="button"
                                            variant="ghost"
                                            size="sm"
                                            className="h-7 text-xs text-muted-foreground hover:text-foreground"
                                        >
                                            <Filter
                                                aria-hidden="true"
                                                className="mr-1 size-3.5"
                                            />
                                            Filter
                                            {activeFilterCount > 0 && (
                                                <Badge
                                                    variant="secondary"
                                                    className="ml-1 h-5 min-w-5 justify-center px-1.5 text-[11px] tabular-nums"
                                                >
                                                    {activeFilterCount}
                                                </Badge>
                                            )}
                                            <NavArrowDown
                                                aria-hidden="true"
                                                className={`size-3.5 transition-transform motion-reduce:transition-none ${filterOpen ? 'rotate-180' : ''}`}
                                            />
                                        </Button>
                                    </CollapsibleTrigger>
                                    {filterOpen && hasActiveFilter && (
                                        <Button
                                            type="button"
                                            variant="ghost"
                                            size="sm"
                                            onClick={resetFilters}
                                            className="h-7 text-xs text-muted-foreground hover:text-foreground"
                                        >
                                            <Xmark
                                                aria-hidden="true"
                                                className="mr-1 size-3.5"
                                            />
                                            Reset
                                        </Button>
                                    )}
                                </div>
                            </div>
                            <CollapsibleContent className="overflow-hidden data-[state=closed]:animate-collapsible-up data-[state=open]:animate-collapsible-down motion-reduce:animate-none">
                                <div className="grid grid-cols-2 gap-2.5 lg:grid-cols-4">
                                    <div className="col-span-2 flex min-w-0 flex-col gap-1.5">
                                        <Label
                                            htmlFor="document-search"
                                            className="text-[11px] text-muted-foreground"
                                        >
                                            Cari peserta, tempat, atau nomor
                                            dokumen
                                        </Label>
                                        <div className="relative">
                                            <Search
                                                aria-hidden="true"
                                                className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
                                            />
                                            <Input
                                                id="document-search"
                                                type="search"
                                                value={query}
                                                onChange={(event) =>
                                                    setQuery(event.target.value)
                                                }
                                                placeholder="Nama, NISN, tempat, atau nomor dokumen"
                                                className="h-9 pl-9 text-[13px]"
                                            />
                                        </div>
                                    </div>
                                    <div className="flex min-w-0 flex-col gap-1.5">
                                        <Label
                                            htmlFor="document-placement-status"
                                            className="text-[11px] text-muted-foreground"
                                        >
                                            Status penempatan
                                        </Label>
                                        <Select
                                            value={placementStatus}
                                            onValueChange={setPlacementStatus}
                                        >
                                            <SelectTrigger
                                                id="document-placement-status"
                                                className="h-9 w-full text-[13px]"
                                            >
                                                <SelectValue />
                                            </SelectTrigger>
                                            <SelectContent>
                                                <SelectItem value="all">
                                                    Semua status
                                                </SelectItem>
                                                <SelectItem value="aktif">
                                                    Aktif
                                                </SelectItem>
                                                <SelectItem value="selesai">
                                                    Selesai
                                                </SelectItem>
                                            </SelectContent>
                                        </Select>
                                    </div>
                                    <div className="flex min-w-0 flex-col gap-1.5">
                                        <Label
                                            htmlFor="document-document-status"
                                            className="text-[11px] text-muted-foreground"
                                        >
                                            Status dokumen
                                        </Label>
                                        <Select
                                            value={documentStatus}
                                            onValueChange={setDocumentStatus}
                                        >
                                            <SelectTrigger
                                                id="document-document-status"
                                                className="h-9 w-full text-[13px]"
                                            >
                                                <SelectValue />
                                            </SelectTrigger>
                                            <SelectContent>
                                                <SelectItem value="all">
                                                    Semua
                                                </SelectItem>
                                                <SelectItem value="needs_issue">
                                                    Perlu diterbitkan
                                                </SelectItem>
                                                <SelectItem value="incomplete">
                                                    Belum lengkap
                                                </SelectItem>
                                                <SelectItem value="complete">
                                                    Lengkap
                                                </SelectItem>
                                            </SelectContent>
                                        </Select>
                                    </div>
                                    <div className="flex min-w-0 flex-col gap-1.5">
                                        <Label
                                            htmlFor="document-major"
                                            className="text-[11px] text-muted-foreground"
                                        >
                                            Jurusan
                                        </Label>
                                        <Select
                                            value={major}
                                            onValueChange={setMajor}
                                        >
                                            <SelectTrigger
                                                id="document-major"
                                                className="h-9 w-full text-[13px]"
                                            >
                                                <SelectValue />
                                            </SelectTrigger>
                                            <SelectContent>
                                                <SelectItem value="all">
                                                    Semua jurusan
                                                </SelectItem>
                                                {majors.map((item) => (
                                                    <SelectItem
                                                        key={item}
                                                        value={item}
                                                    >
                                                        {item}
                                                    </SelectItem>
                                                ))}
                                            </SelectContent>
                                        </Select>
                                    </div>
                                    <div className="flex min-w-0 flex-col gap-1.5">
                                        <Label
                                            htmlFor="document-classroom"
                                            className="text-[11px] text-muted-foreground"
                                        >
                                            Kelas
                                        </Label>
                                        <Select
                                            value={classroom}
                                            onValueChange={setClassroom}
                                        >
                                            <SelectTrigger
                                                id="document-classroom"
                                                className="h-9 w-full text-[13px]"
                                            >
                                                <SelectValue />
                                            </SelectTrigger>
                                            <SelectContent>
                                                <SelectItem value="all">
                                                    Semua kelas
                                                </SelectItem>
                                                {classrooms.map((item) => (
                                                    <SelectItem
                                                        key={item}
                                                        value={item}
                                                    >
                                                        {item}
                                                    </SelectItem>
                                                ))}
                                            </SelectContent>
                                        </Select>
                                    </div>
                                    <div className="flex min-w-0 flex-col gap-1.5">
                                        <Label
                                            htmlFor="document-place"
                                            className="text-[11px] text-muted-foreground"
                                        >
                                            Tempat PKL
                                        </Label>
                                        <Select
                                            value={place}
                                            onValueChange={setPlace}
                                        >
                                            <SelectTrigger
                                                id="document-place"
                                                className="h-9 w-full text-[13px]"
                                            >
                                                <SelectValue />
                                            </SelectTrigger>
                                            <SelectContent>
                                                <SelectItem value="all">
                                                    Semua tempat PKL
                                                </SelectItem>
                                                {places.map((item) => (
                                                    <SelectItem
                                                        key={item}
                                                        value={item}
                                                    >
                                                        {item}
                                                    </SelectItem>
                                                ))}
                                            </SelectContent>
                                        </Select>
                                    </div>
                                    <div className="flex min-w-0 flex-col gap-1.5">
                                        <Label
                                            htmlFor="document-academic-year"
                                            className="text-[11px] text-muted-foreground"
                                        >
                                            Tahun ajaran
                                        </Label>
                                        <Select
                                            value={academicYear}
                                            onValueChange={setAcademicYear}
                                        >
                                            <SelectTrigger
                                                id="document-academic-year"
                                                className="h-9 w-full text-[13px]"
                                            >
                                                <SelectValue />
                                            </SelectTrigger>
                                            <SelectContent>
                                                <SelectItem value="all">
                                                    Semua tahun ajaran
                                                </SelectItem>
                                                {academicYears.map((item) => (
                                                    <SelectItem
                                                        key={item}
                                                        value={item}
                                                    >
                                                        {item}
                                                    </SelectItem>
                                                ))}
                                            </SelectContent>
                                        </Select>
                                    </div>
                                </div>
                            </CollapsibleContent>
                        </Collapsible>
                        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-border/50 pt-3">
                            <p
                                className="text-[11px] text-muted-foreground tabular-nums"
                                aria-live="polite"
                            >
                                Menampilkan{' '}
                                <span className="font-semibold text-foreground">
                                    {filteredRows.length}
                                </span>{' '}
                                dari{' '}
                                <span className="font-semibold text-foreground">
                                    {rows.length}
                                </span>{' '}
                                penempatan
                            </p>
                        </div>
                    </div>
                )}

                {rows.length === 0 ? (
                    <div className="rounded-xl border border-border/60 bg-card">
                        <Empty className="border-0 p-4 md:p-6">
                            <EmptyHeader>
                                <EmptyTitle className="text-sm">
                                    Belum ada penempatan aktif atau selesai yang
                                    dapat Anda akses.
                                </EmptyTitle>
                            </EmptyHeader>
                        </Empty>
                    </div>
                ) : filteredRows.length === 0 ? (
                    <div className="rounded-xl border border-border/60 bg-card">
                        <Empty className="border-0 p-4 md:p-6">
                            <EmptyHeader>
                                <EmptyTitle className="text-sm">
                                    Tidak ada penempatan yang cocok dengan
                                    filter.
                                </EmptyTitle>
                                <EmptyDescription>
                                    Coba ubah filter, atau reset untuk
                                    menampilkan semua penempatan.
                                </EmptyDescription>
                            </EmptyHeader>
                            <EmptyContent>
                                <Button
                                    type="button"
                                    variant="outline"
                                    size="sm"
                                    onClick={resetFilters}
                                >
                                    <Xmark className="size-4" />
                                    Reset filter
                                </Button>
                            </EmptyContent>
                        </Empty>
                    </div>
                ) : (
                    <>
                        <div className="hidden overflow-x-auto rounded-xl border border-border/60 bg-card xl:block">
                            <Table className="min-w-[960px]">
                                <TableHeader>
                                    <TableRow className="border-b-0 bg-muted/30 text-left hover:bg-muted/30">
                                        <TableHead
                                            scope="col"
                                            className={cn(
                                                tableHeadClass,
                                                'w-[30%] min-w-[280px] px-3.5 py-2.5',
                                            )}
                                        >
                                            Peserta &amp; Penempatan
                                        </TableHead>
                                        {DOC_TYPES.map((doc) => (
                                            <TableHead
                                                key={doc.value}
                                                scope="col"
                                                className={cn(
                                                    tableHeadClass,
                                                    'w-[23.33%] min-w-[230px] px-3.5 py-2.5',
                                                )}
                                            >
                                                {doc.label}
                                            </TableHead>
                                        ))}
                                    </TableRow>
                                </TableHeader>
                                <TableBody>
                                    {filteredRows.map((row) => (
                                        <TableRow
                                            key={row.placement_id}
                                            className="border-b border-border/50 transition-colors last:border-b-0 hover:bg-muted/30"
                                        >
                                            <TableCell className="w-[30%] min-w-[280px] px-3.5 py-3 align-top whitespace-normal">
                                                <StudentIdentity row={row} />
                                            </TableCell>
                                            {DOC_TYPES.map((doc) => (
                                                <TableCell
                                                    key={doc.value}
                                                    className="w-[23.33%] min-w-[230px] px-3.5 py-3 align-top whitespace-normal"
                                                >
                                                    <DocumentTypeBlock
                                                        row={row}
                                                        doc={doc}
                                                        canManage={canManage}
                                                        onPreview={(version) =>
                                                            setPreview({
                                                                row,
                                                                doc,
                                                                version,
                                                            })
                                                        }
                                                    />
                                                </TableCell>
                                            ))}
                                        </TableRow>
                                    ))}
                                </TableBody>
                            </Table>
                        </div>

                        <ul className="grid gap-3 md:grid-cols-2 xl:hidden">
                            {filteredRows.map((row) => (
                                <li
                                    key={row.placement_id}
                                    className="rounded-xl border border-border/60 bg-card p-3.5 sm:p-4"
                                >
                                    <StudentIdentity row={row} />
                                    <div className="mt-3 grid gap-2">
                                        {DOC_TYPES.map((doc) => (
                                            <div
                                                key={doc.value}
                                                className="flex min-w-0 flex-col gap-1.5 rounded-lg bg-muted/30 p-2.5"
                                            >
                                                <p className="text-[10px] font-semibold tracking-wider text-muted-foreground uppercase">
                                                    {doc.label}
                                                </p>
                                                <DocumentTypeBlock
                                                    row={row}
                                                    doc={doc}
                                                    canManage={canManage}
                                                    onPreview={(version) =>
                                                        setPreview({
                                                            row,
                                                            doc,
                                                            version,
                                                        })
                                                    }
                                                />
                                            </div>
                                        ))}
                                    </div>
                                </li>
                            ))}
                        </ul>
                    </>
                )}
            </div>

            {preview && (
                <DocumentDetailDialog
                    target={preview}
                    onClose={() => setPreview(null)}
                />
            )}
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
