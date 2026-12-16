import { Head, useForm } from '@inertiajs/react';
import { Building2, ChevronDown, Download, Search, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import { ShineSweep } from '@/components/animata/button/shine-sweep';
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
                className="group relative overflow-hidden"
                disabled={form.processing}
                onClick={() =>
                    form.post(`/placements/${placementId}/documents`, {
                        preserveScroll: true,
                    })
                }
            >
                {form.processing && <Spinner />}
                {reissue ? 'Terbitkan Ulang' : 'Terbitkan'}
                <ShineSweep />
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
}: {
    docLabel: string;
    version: DocVersion;
}) {
    return (
        <li className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm">
            <span className="font-medium break-all">{version.number}</span>
            <span className="text-muted-foreground">
                Versi {version.version}, {version.issued_at}
            </span>
            <Button
                asChild
                size="sm"
                className="group relative shrink-0 overflow-hidden"
            >
                <a
                    href={`/documents/${version.id}/download`}
                    aria-label={`Unduh ${docLabel} ${version.number}`}
                    title={`Unduh ${docLabel} ${version.number}`}
                >
                    <Download aria-hidden className="size-4" />
                    <ShineSweep />
                </a>
            </Button>
        </li>
    );
}

function OlderVersions({
    docLabel,
    versions,
}: {
    docLabel: string;
    versions: DocVersion[];
}) {
    const [open, setOpen] = useState(false);

    return (
        <Collapsible open={open} onOpenChange={setOpen}>
            <CollapsibleTrigger asChild>
                <button
                    type="button"
                    className="flex cursor-pointer items-center gap-1.5 rounded-sm text-sm text-muted-foreground underline-offset-4 hover:underline focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                >
                    Versi sebelumnya ({versions.length})
                    <ChevronDown
                        aria-hidden
                        className={`size-4 transition-transform motion-reduce:transition-none ${open ? 'rotate-180' : ''}`}
                    />
                </button>
            </CollapsibleTrigger>
            <CollapsibleContent className="overflow-hidden data-[state=closed]:animate-collapsible-up data-[state=open]:animate-collapsible-down motion-reduce:animate-none">
                <ul className="mt-2 flex flex-col gap-1">
                    {versions.map((version) => (
                        <VersionItem
                            key={version.id}
                            docLabel={docLabel}
                            version={version}
                        />
                    ))}
                </ul>
            </CollapsibleContent>
        </Collapsible>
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
                const complete = DOC_TYPES.every(
                    (doc) => (row.documents[doc.value]?.length ?? 0) > 0,
                );
                const needsIssue = DOC_TYPES.some(
                    (doc) =>
                        row.eligible[doc.value] &&
                        (row.documents[doc.value]?.length ?? 0) === 0,
                );
                if (documentStatus === 'complete' && !complete) {
                    return false;
                }
                if (documentStatus === 'incomplete' && complete) {
                    return false;
                }
                if (documentStatus === 'needs_issue' && !needsIssue) {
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

    const hasActiveFilter =
        query.trim() !== '' ||
        placementStatus !== 'all' ||
        documentStatus !== 'all' ||
        major !== 'all' ||
        classroom !== 'all' ||
        place !== 'all' ||
        academicYear !== 'all';

    const resetFilters = () => {
        setQuery('');
        setPlacementStatus('all');
        setDocumentStatus('all');
        setMajor('all');
        setClassroom('all');
        setPlace('all');
        setAcademicYear('all');
    };

    return (
        <>
            <Head title="Dokumen PKL" />

            <div className="flex flex-1 flex-col gap-6 p-4 md:p-6">
                <div>
                    <h1 className="text-2xl font-bold tracking-tight">
                        <MaskReveal>Dokumen PKL</MaskReveal>
                    </h1>
                    <p className="mt-1 text-sm text-muted-foreground">
                        Terbitkan dan unduh surat pengantar, surat keterangan
                        selesai, dan sertifikat. Penerbitan ulang membuat nomor
                        dan versi baru; dokumen lama tetap tersimpan.
                    </p>
                </div>

                {rows.length > 0 && (
                    <>
                        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                            <div className="flex min-w-0 flex-col gap-1.5 sm:col-span-2">
                                <Label htmlFor="document-search">
                                    Cari peserta, tempat, atau nomor dokumen
                                </Label>
                                <div className="relative">
                                    <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
                                    <Input
                                        id="document-search"
                                        type="search"
                                        value={query}
                                        onChange={(event) =>
                                            setQuery(event.target.value)
                                        }
                                        placeholder="Nama, NISN, tempat, atau nomor dokumen"
                                        className="pl-9"
                                    />
                                </div>
                            </div>
                            <div className="flex min-w-0 flex-col gap-1.5">
                                <Label htmlFor="document-placement-status">
                                    Status penempatan
                                </Label>
                                <Select
                                    value={placementStatus}
                                    onValueChange={setPlacementStatus}
                                >
                                    <SelectTrigger
                                        id="document-placement-status"
                                        className="w-full"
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
                                <Label htmlFor="document-document-status">
                                    Status dokumen
                                </Label>
                                <Select
                                    value={documentStatus}
                                    onValueChange={setDocumentStatus}
                                >
                                    <SelectTrigger
                                        id="document-document-status"
                                        className="w-full"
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
                                <Label htmlFor="document-major">Jurusan</Label>
                                <Select value={major} onValueChange={setMajor}>
                                    <SelectTrigger
                                        id="document-major"
                                        className="w-full"
                                    >
                                        <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="all">
                                            Semua jurusan
                                        </SelectItem>
                                        {majors.map((item) => (
                                            <SelectItem key={item} value={item}>
                                                {item}
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                            </div>
                            <div className="flex min-w-0 flex-col gap-1.5">
                                <Label htmlFor="document-classroom">
                                    Kelas
                                </Label>
                                <Select
                                    value={classroom}
                                    onValueChange={setClassroom}
                                >
                                    <SelectTrigger
                                        id="document-classroom"
                                        className="w-full"
                                    >
                                        <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="all">
                                            Semua kelas
                                        </SelectItem>
                                        {classrooms.map((item) => (
                                            <SelectItem key={item} value={item}>
                                                {item}
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                            </div>
                            <div className="flex min-w-0 flex-col gap-1.5">
                                <Label htmlFor="document-place">
                                    Tempat PKL
                                </Label>
                                <Select value={place} onValueChange={setPlace}>
                                    <SelectTrigger
                                        id="document-place"
                                        className="w-full"
                                    >
                                        <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="all">
                                            Semua tempat PKL
                                        </SelectItem>
                                        {places.map((item) => (
                                            <SelectItem key={item} value={item}>
                                                {item}
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                            </div>
                            <div className="flex min-w-0 flex-col gap-1.5">
                                <Label htmlFor="document-academic-year">
                                    Tahun ajaran
                                </Label>
                                <Select
                                    value={academicYear}
                                    onValueChange={setAcademicYear}
                                >
                                    <SelectTrigger
                                        id="document-academic-year"
                                        className="w-full"
                                    >
                                        <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="all">
                                            Semua tahun ajaran
                                        </SelectItem>
                                        {academicYears.map((item) => (
                                            <SelectItem key={item} value={item}>
                                                {item}
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                            </div>
                        </div>
                        <div className="flex flex-wrap items-center justify-between gap-2">
                            <p
                                className="text-sm text-muted-foreground"
                                aria-live="polite"
                            >
                                Menampilkan {filteredRows.length} dari{' '}
                                {rows.length} penempatan
                            </p>
                            {hasActiveFilter && (
                                <Button
                                    type="button"
                                    variant="ghost"
                                    size="sm"
                                    onClick={resetFilters}
                                >
                                    <X className="size-4" />
                                    Reset filter
                                </Button>
                            )}
                        </div>
                    </>
                )}

                <div className="overflow-x-auto rounded-lg border">
                    <Table className="min-w-[880px]">
                        <TableHeader className="bg-muted/50">
                            <TableRow className="text-left text-xs text-muted-foreground hover:bg-transparent">
                                <TableHead
                                    scope="col"
                                    className="h-auto px-3 py-2.5 font-semibold"
                                >
                                    Peserta &amp; Penempatan
                                </TableHead>
                                {DOC_TYPES.map((doc) => (
                                    <TableHead
                                        key={doc.value}
                                        scope="col"
                                        className="h-auto px-3 py-2.5 font-semibold"
                                    >
                                        {doc.label}
                                    </TableHead>
                                ))}
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {rows.length === 0 ? (
                                <TableRow className="hover:bg-transparent">
                                    <TableCell
                                        colSpan={4}
                                        className="px-3 py-10 text-center whitespace-normal"
                                    >
                                        <Empty className="border-0 p-4 md:p-6">
                                            <EmptyHeader>
                                                <EmptyTitle className="text-sm">
                                                    Belum ada penempatan aktif
                                                    atau selesai yang dapat Anda
                                                    akses.
                                                </EmptyTitle>
                                            </EmptyHeader>
                                        </Empty>
                                    </TableCell>
                                </TableRow>
                            ) : filteredRows.length === 0 ? (
                                <TableRow className="hover:bg-transparent">
                                    <TableCell
                                        colSpan={4}
                                        className="px-3 py-10 text-center whitespace-normal"
                                    >
                                        <Empty className="border-0 p-4 md:p-6">
                                            <EmptyHeader>
                                                <EmptyTitle className="text-sm">
                                                    Tidak ada penempatan yang
                                                    cocok dengan filter.
                                                </EmptyTitle>
                                                <EmptyDescription>
                                                    Coba ubah filter, atau reset
                                                    untuk menampilkan semua
                                                    penempatan.
                                                </EmptyDescription>
                                            </EmptyHeader>
                                            <EmptyContent>
                                                <Button
                                                    type="button"
                                                    variant="outline"
                                                    size="sm"
                                                    onClick={resetFilters}
                                                >
                                                    <X className="size-4" />
                                                    Reset filter
                                                </Button>
                                            </EmptyContent>
                                        </Empty>
                                    </TableCell>
                                </TableRow>
                            ) : (
                                filteredRows.map((row) => (
                                    <TableRow
                                        key={row.placement_id}
                                        className="hover:bg-muted/40"
                                    >
                                        <TableCell className="px-3 py-3.5 align-top whitespace-normal">
                                            <div className="flex items-start gap-3">
                                                <UserAvatar
                                                    photoOnly
                                                    user={{
                                                        name: row.student.name,
                                                        avatar: row.student
                                                            .avatar,
                                                    }}
                                                    className="size-9 shrink-0"
                                                />
                                                <div className="min-w-0 flex-1">
                                                    <div className="flex items-center justify-between gap-2">
                                                        <p className="min-w-0 font-semibold">
                                                            {row.student.name}
                                                        </p>
                                                        <Badge
                                                            variant={
                                                                row.archived
                                                                    ? 'outline'
                                                                    : 'secondary'
                                                            }
                                                            className="rounded-full text-[11px]"
                                                        >
                                                            {row.archived
                                                                ? 'Arsip'
                                                                : row.status_label}
                                                        </Badge>
                                                    </div>
                                                    <p className="mt-1 flex flex-wrap items-center gap-1.5">
                                                        <span className="text-xs text-muted-foreground tabular-nums">
                                                            NISN{' '}
                                                            {row.student.nisn}
                                                        </span>
                                                        <Badge
                                                            variant="outline"
                                                            title={
                                                                row.student
                                                                    .major
                                                            }
                                                            className="rounded-full text-[11px]"
                                                        >
                                                            {
                                                                row.student
                                                                    .classroom
                                                            }
                                                        </Badge>
                                                    </p>
                                                    <div className="mt-2.5 flex items-center gap-1.5 border-t border-border/60 pt-2">
                                                        <Building2
                                                            aria-hidden
                                                            className="size-3.5 shrink-0 text-muted-foreground"
                                                        />
                                                        <p className="text-sm text-muted-foreground">
                                                            {row.place}
                                                        </p>
                                                    </div>
                                                </div>
                                            </div>
                                        </TableCell>
                                        {DOC_TYPES.map((doc) => {
                                            const versions =
                                                row.documents[doc.value] ?? [];
                                            const eligible =
                                                row.eligible[doc.value] ??
                                                false;
                                            const latestVersion = versions[0];

                                            return (
                                                <TableCell
                                                    key={doc.value}
                                                    className="px-3 py-3.5 align-top whitespace-normal"
                                                >
                                                    <div className="flex flex-col gap-2">
                                                        {latestVersion ? (
                                                            <StatusBadge
                                                                status="active"
                                                                label={`Terbit (v${latestVersion.version})`}
                                                                showDot={false}
                                                                className="self-start whitespace-nowrap"
                                                            />
                                                        ) : !eligible ? (
                                                            <StatusBadge
                                                                status="inactive"
                                                                label="Belum Memenuhi Syarat"
                                                                className="self-start whitespace-nowrap"
                                                                showDot={false}
                                                            />
                                                        ) : (
                                                            <StatusBadge
                                                                status="warning"
                                                                label="Belum Terbit"
                                                                className="self-start whitespace-nowrap"
                                                                showDot={false}
                                                            />
                                                        )}
                                                        {canManage &&
                                                            eligible && (
                                                                <IssueButton
                                                                    placementId={
                                                                        row.placement_id
                                                                    }
                                                                    type={
                                                                        doc.value
                                                                    }
                                                                    reissue={
                                                                        versions.length >
                                                                        0
                                                                    }
                                                                />
                                                            )}
                                                        {!eligible && (
                                                            <p className="text-xs text-muted-foreground">
                                                                {row.archived
                                                                    ? 'Tahun ajaran diarsipkan — penerbitan ditutup.'
                                                                    : doc.hint}
                                                            </p>
                                                        )}
                                                        {latestVersion && (
                                                            <>
                                                                <ul className="flex flex-col gap-1">
                                                                    <VersionItem
                                                                        docLabel={
                                                                            doc.label
                                                                        }
                                                                        version={
                                                                            latestVersion
                                                                        }
                                                                    />
                                                                </ul>
                                                                {versions.length >
                                                                    1 && (
                                                                    <OlderVersions
                                                                        docLabel={
                                                                            doc.label
                                                                        }
                                                                        versions={versions.slice(
                                                                            1,
                                                                        )}
                                                                    />
                                                                )}
                                                            </>
                                                        )}
                                                    </div>
                                                </TableCell>
                                            );
                                        })}
                                    </TableRow>
                                ))
                            )}
                        </TableBody>
                    </Table>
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
