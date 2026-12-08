import { useState, type FormEvent } from 'react';
import { Link, router } from '@inertiajs/react';
import { ChevronLeft, ChevronRight, Filter, Search } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
    Card,
    CardContent,
    CardDescription,
    CardHeader,
    CardTitle,
} from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';

export type ParticipantRow = {
    placement_id: number;
    student: { id: number | null; name: string; nis: string | null };
    place: { id: number; name: string };
    placement_status: string;
    period: { start_date: string; end_date: string };
    remaining_days: number;
    attendance: {
        rate: number | null;
        present_days: number;
        recorded_days: number;
        expected_days: number;
        alpha_days: number;
        anomaly_days: number;
    };
    journals: {
        target: number;
        validated: number;
        pending: number;
        rejected: number;
        remaining: number;
        percentage: number | null;
    };
    assessment_status: 'completed' | 'incomplete' | 'none';
    assessment_label: string;
    condition: 'normal' | 'perhatian' | 'bermasalah';
    condition_label: string;
    reasons: string[];
    detail_url: string | null;
};

export type ParticipantPage = {
    data: ParticipantRow[];
    current_page: number;
    last_page: number;
    per_page: number;
    total: number;
};

export type ParticipantFilters = {
    search: string;
    teacher_id: number | null;
    place_id: number | null;
    academic_year_id: number | null;
    status: string | null;
    condition: string | null;
    page: number;
};

export type ParticipantOptions = {
    teachers: Array<{ id: number; name: string }>;
    places: Array<{ id: number; name: string }>;
    years: Array<{ id: number; name: string }>;
};

const conditionStyle: Record<ParticipantRow['condition'], string> = {
    bermasalah:
        'bg-rose-100 text-rose-700 ring-rose-600/20 dark:bg-rose-950/40 dark:text-rose-400',
    perhatian:
        'bg-amber-100 text-amber-700 ring-amber-600/20 dark:bg-amber-950/40 dark:text-amber-400',
    normal: 'bg-emerald-100 text-emerald-700 ring-emerald-600/20 dark:bg-emerald-950/40 dark:text-emerald-400',
};

const formatDate = (val: string): string =>
    `${val.slice(8, 10)}/${val.slice(5, 7)}/${val.slice(0, 4)}`;

function ParticipantCells({ row }: { row: ParticipantRow }) {
    return (
        <>
            <td className="px-3 py-3 align-top">
                <div className="font-medium">{row.student.name}</div>
                <div className="text-xs text-muted-foreground">
                    {row.student.nis ? `NIS ${row.student.nis}` : '—'}
                </div>
                {row.reasons.length > 0 && (
                    <ul className="mt-1 space-y-0.5 text-xs text-muted-foreground">
                        {row.reasons.map((reason) => (
                            <li key={reason}>• {reason}</li>
                        ))}
                    </ul>
                )}
            </td>
            <td className="px-3 py-3 align-top">
                <div>{row.place.name}</div>
                <div className="text-xs whitespace-nowrap text-muted-foreground">
                    {formatDate(row.period.start_date)} –{' '}
                    {formatDate(row.period.end_date)}
                </div>
            </td>
            <td className="px-3 py-3 align-top whitespace-nowrap tabular-nums">
                {row.attendance.rate !== null
                    ? `${row.attendance.rate}%`
                    : 'Belum ada data'}
                <div className="text-xs text-muted-foreground">
                    {row.attendance.present_days}/{row.attendance.recorded_days}{' '}
                    tercatat
                    {row.attendance.alpha_days > 0
                        ? ` • ${row.attendance.alpha_days} alpha`
                        : ''}
                </div>
            </td>
            <td className="px-3 py-3 align-top whitespace-nowrap tabular-nums">
                {row.journals.target > 0
                    ? `${row.journals.validated}/${row.journals.target} tervalidasi`
                    : `${row.journals.validated} tervalidasi`}
                <div className="text-xs text-muted-foreground">
                    {row.journals.pending > 0
                        ? `${row.journals.pending} menunggu • `
                        : ''}
                    {row.journals.rejected > 0
                        ? `${row.journals.rejected} ditolak`
                        : '—'}
                </div>
            </td>
            <td className="px-3 py-3 align-top">
                <Badge variant="outline">{row.assessment_label}</Badge>
            </td>
            <td className="px-3 py-3 align-top whitespace-nowrap tabular-nums">
                {row.remaining_days} hari
                <div className="text-xs text-muted-foreground capitalize">
                    {row.placement_status}
                </div>
            </td>
            <td className="px-3 py-3 align-top">
                <span
                    className={`inline-flex rounded-full px-2 py-0.5 text-xs font-medium ring-1 ${conditionStyle[row.condition]}`}
                >
                    {row.condition_label}
                </span>
            </td>
            <td className="px-3 py-3 align-top">
                {row.detail_url && (
                    <Button
                        asChild
                        size="sm"
                        variant="ghost"
                        className="h-7 text-xs"
                    >
                        <Link href={row.detail_url}>Detail</Link>
                    </Button>
                )}
            </td>
        </>
    );
}

export default function ParticipantMonitoring({
    page,
    filters,
    options,
    own = false,
}: {
    page: ParticipantPage;
    filters: ParticipantFilters;
    options: ParticipantOptions;
    own?: boolean;
}) {
    const [search, setSearch] = useState(filters.search);
    const [teacherId, setTeacherId] = useState(
        filters.teacher_id ? String(filters.teacher_id) : 'all',
    );
    const [placeId, setPlaceId] = useState(
        filters.place_id ? String(filters.place_id) : 'all',
    );
    const [yearId, setYearId] = useState(
        filters.academic_year_id ? String(filters.academic_year_id) : 'all',
    );
    const [status, setStatus] = useState(filters.status ?? 'all');
    const [condition, setCondition] = useState(filters.condition ?? 'all');

    const apply = (nextPage = 1, overrides: Record<string, string> = {}) => {
        router.get(
            '/dashboard',
            {
                participant_search: overrides.search ?? search,
                participant_teacher_id:
                    overrides.teacherId ??
                    (teacherId === 'all' ? '' : teacherId),
                participant_place_id:
                    overrides.placeId ?? (placeId === 'all' ? '' : placeId),
                participant_period_id:
                    overrides.yearId ?? (yearId === 'all' ? '' : yearId),
                participant_status:
                    overrides.status ?? (status === 'all' ? '' : status),
                participant_condition:
                    overrides.condition ??
                    (condition === 'all' ? '' : condition),
                participant_page: nextPage,
            },
            { preserveScroll: true },
        );
    };

    const handleFilter = (e: FormEvent) => {
        e.preventDefault();
        apply(1);
    };

    return (
        <Card id="monitoring-peserta" className="scroll-mt-6">
            <CardHeader className="pb-3">
                <CardTitle className="text-base">
                    {own ? 'Progres PKL Saya' : 'Monitoring Progres Peserta'}
                </CardTitle>
                <CardDescription>
                    {own
                        ? 'Kehadiran, jurnal, dan penilaian dari penempatan Anda saat ini. Kehadiran memakai presensi tercatat — berbeda dari tren mingguan di bawahnya.'
                        : 'Peserta yang perlu perhatian tampil lebih dahulu. Kondisi dinilai dari data presensi, jurnal, dan penilaian — bukan skor buatan. Kehadiran memakai presensi tercatat, berbeda dari tren mingguan yang memakai hari kerja efektif.'}
                </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
                {!own && (
                    <form
                        onSubmit={handleFilter}
                        className="grid gap-3 sm:grid-cols-2 lg:grid-cols-6"
                    >
                        <div className="space-y-1.5 lg:col-span-2">
                            <label
                                className="text-xs font-medium text-muted-foreground"
                                htmlFor="participant-search"
                            >
                                Cari peserta
                            </label>
                            <div className="relative">
                                <Search className="absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
                                <Input
                                    id="participant-search"
                                    value={search}
                                    onChange={(e) => setSearch(e.target.value)}
                                    placeholder="Nama atau NIS…"
                                    className="pl-8"
                                />
                            </div>
                        </div>
                        {options.teachers.length > 0 && (
                            <div className="space-y-1.5">
                                <label className="text-xs font-medium text-muted-foreground">
                                    Guru
                                </label>
                                <Select
                                    value={teacherId}
                                    onValueChange={setTeacherId}
                                >
                                    <SelectTrigger>
                                        <SelectValue placeholder="Semua Guru" />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="all">
                                            Semua Guru
                                        </SelectItem>
                                        {options.teachers.map((t) => (
                                            <SelectItem
                                                key={t.id}
                                                value={String(t.id)}
                                            >
                                                {t.name}
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                            </div>
                        )}
                        <div className="space-y-1.5">
                            <label className="text-xs font-medium text-muted-foreground">
                                DUDI
                            </label>
                            <Select value={placeId} onValueChange={setPlaceId}>
                                <SelectTrigger>
                                    <SelectValue placeholder="Semua DUDI" />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="all">
                                        Semua DUDI
                                    </SelectItem>
                                    {options.places.map((p) => (
                                        <SelectItem
                                            key={p.id}
                                            value={String(p.id)}
                                        >
                                            {p.name}
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                        </div>
                        <div className="space-y-1.5">
                            <label className="text-xs font-medium text-muted-foreground">
                                Kondisi
                            </label>
                            <Select
                                value={condition}
                                onValueChange={setCondition}
                            >
                                <SelectTrigger>
                                    <SelectValue placeholder="Semua Kondisi" />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="all">
                                        Semua Kondisi
                                    </SelectItem>
                                    <SelectItem value="bermasalah">
                                        Bermasalah
                                    </SelectItem>
                                    <SelectItem value="perhatian">
                                        Perlu perhatian
                                    </SelectItem>
                                    <SelectItem value="normal">
                                        Normal
                                    </SelectItem>
                                </SelectContent>
                            </Select>
                        </div>
                        <div className="space-y-1.5">
                            <label className="text-xs font-medium text-muted-foreground">
                                Periode
                            </label>
                            <Select value={yearId} onValueChange={setYearId}>
                                <SelectTrigger>
                                    <SelectValue placeholder="Semua Periode" />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="all">
                                        Semua Periode
                                    </SelectItem>
                                    {options.years.map((y) => (
                                        <SelectItem
                                            key={y.id}
                                            value={String(y.id)}
                                        >
                                            {y.name}
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                            <Select value={status} onValueChange={setStatus}>
                                <SelectTrigger>
                                    <SelectValue placeholder="Semua Status" />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="all">
                                        Semua Status
                                    </SelectItem>
                                    <SelectItem value="aktif">Aktif</SelectItem>
                                    <SelectItem value="selesai">
                                        Selesai
                                    </SelectItem>
                                </SelectContent>
                            </Select>
                        </div>
                        <div className="flex items-end">
                            <Button type="submit" className="w-full gap-2">
                                <Filter className="size-4" /> Terapkan
                            </Button>
                        </div>
                    </form>
                )}

                {page.data.length === 0 ? (
                    <p className="rounded-lg border border-dashed px-4 py-6 text-center text-sm text-muted-foreground">
                        {own
                            ? 'Belum ada penempatan aktif atau selesai yang dapat dipantau.'
                            : 'Tidak ada peserta yang cocok dengan filter. Coba longgarkan pencarian atau filter.'}
                    </p>
                ) : (
                    <>
                        <div className="space-y-3 lg:hidden">
                            {page.data.map((row) => (
                                <div
                                    key={row.placement_id}
                                    className="space-y-2 rounded-lg border p-3"
                                >
                                    <div className="flex items-start justify-between gap-2">
                                        <div className="min-w-0">
                                            <p className="font-medium">
                                                {row.student.name}
                                            </p>
                                            <p className="text-xs text-muted-foreground">
                                                {row.student.nis
                                                    ? `NIS ${row.student.nis} • `
                                                    : ''}
                                                {row.place.name}
                                            </p>
                                        </div>
                                        <span
                                            className={`inline-flex shrink-0 rounded-full px-2 py-0.5 text-xs font-medium whitespace-nowrap ring-1 ${conditionStyle[row.condition]}`}
                                        >
                                            {row.condition_label}
                                        </span>
                                    </div>
                                    <dl className="grid grid-cols-2 gap-2 text-sm">
                                        <div>
                                            <dt className="text-xs text-muted-foreground">
                                                Kehadiran (presensi tercatat)
                                            </dt>
                                            <dd className="tabular-nums">
                                                {row.attendance.rate !== null
                                                    ? `${row.attendance.rate}%`
                                                    : 'Belum ada data'}
                                                <span className="text-xs text-muted-foreground">
                                                    {' '}
                                                    {
                                                        row.attendance
                                                            .present_days
                                                    }
                                                    /
                                                    {
                                                        row.attendance
                                                            .recorded_days
                                                    }{' '}
                                                    tercatat
                                                    {row.attendance.alpha_days >
                                                    0
                                                        ? ` • ${row.attendance.alpha_days} alpha`
                                                        : ''}
                                                </span>
                                            </dd>
                                        </div>
                                        <div>
                                            <dt className="text-xs text-muted-foreground">
                                                Jurnal
                                            </dt>
                                            <dd className="tabular-nums">
                                                {row.journals.target > 0
                                                    ? `${row.journals.validated}/${row.journals.target} tervalidasi`
                                                    : `${row.journals.validated} tervalidasi`}
                                                {row.journals.pending > 0 && (
                                                    <span className="text-xs text-muted-foreground">
                                                        {' '}
                                                        • {
                                                            row.journals.pending
                                                        }{' '}
                                                        menunggu
                                                    </span>
                                                )}
                                            </dd>
                                        </div>
                                        <div>
                                            <dt className="text-xs text-muted-foreground">
                                                Penilaian
                                            </dt>
                                            <dd>
                                                <Badge variant="outline">
                                                    {row.assessment_label}
                                                </Badge>
                                            </dd>
                                        </div>
                                        <div>
                                            <dt className="text-xs text-muted-foreground">
                                                Sisa masa
                                            </dt>
                                            <dd className="tabular-nums">
                                                {row.remaining_days} hari
                                                <span className="text-xs text-muted-foreground capitalize">
                                                    {' '}
                                                    • {row.placement_status}
                                                </span>
                                            </dd>
                                        </div>
                                    </dl>
                                    <p className="text-xs text-muted-foreground">
                                        {formatDate(row.period.start_date)} –{' '}
                                        {formatDate(row.period.end_date)}
                                    </p>
                                    {row.reasons.length > 0 && (
                                        <ul className="space-y-0.5 text-xs text-muted-foreground">
                                            {row.reasons.map((reason) => (
                                                <li key={reason}>• {reason}</li>
                                            ))}
                                        </ul>
                                    )}
                                    {row.detail_url && (
                                        <div className="text-right">
                                            <Button
                                                asChild
                                                size="sm"
                                                variant="ghost"
                                                className="h-7 text-xs"
                                            >
                                                <Link href={row.detail_url}>
                                                    Detail
                                                </Link>
                                            </Button>
                                        </div>
                                    )}
                                </div>
                            ))}
                        </div>
                        <div className="hidden overflow-x-auto lg:block">
                            <table className="w-full min-w-200 text-sm">
                                <thead>
                                    <tr className="border-b text-left text-xs text-muted-foreground">
                                        <th className="px-3 py-2 font-medium">
                                            Peserta
                                        </th>
                                        <th className="px-3 py-2 font-medium">
                                            Tempat & Periode
                                        </th>
                                        <th
                                            className="px-3 py-2 font-medium"
                                            title="Hadir + terlambat + izin/sakit disetujui, dibagi presensi tercatat (termasuk anomali) dalam periode PKL"
                                        >
                                            Kehadiran
                                            <span className="block font-normal">
                                                dari presensi tercatat
                                            </span>
                                        </th>
                                        <th className="px-3 py-2 font-medium">
                                            Jurnal
                                        </th>
                                        <th className="px-3 py-2 font-medium">
                                            Penilaian
                                        </th>
                                        <th className="px-3 py-2 font-medium">
                                            Sisa Masa
                                        </th>
                                        <th className="px-3 py-2 font-medium">
                                            Kondisi
                                        </th>
                                        <th
                                            className="px-3 py-2 font-medium"
                                            aria-label="Detail"
                                        />
                                    </tr>
                                </thead>
                                <tbody className="divide-y">
                                    {page.data.map((row) => (
                                        <tr key={row.placement_id}>
                                            <ParticipantCells row={row} />
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>

                        {!own && page.last_page > 1 && (
                            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
                                <span className="tabular-nums">
                                    Halaman {page.current_page} dari{' '}
                                    {page.last_page} • {page.total} peserta
                                </span>
                                <div className="flex gap-1">
                                    <Button
                                        type="button"
                                        size="sm"
                                        variant="outline"
                                        className="h-7 gap-1"
                                        disabled={page.current_page <= 1}
                                        onClick={() =>
                                            apply(page.current_page - 1)
                                        }
                                    >
                                        <ChevronLeft className="size-3.5" />{' '}
                                        Sebelumnya
                                    </Button>
                                    <Button
                                        type="button"
                                        size="sm"
                                        variant="outline"
                                        className="h-7 gap-1"
                                        disabled={
                                            page.current_page >= page.last_page
                                        }
                                        onClick={() =>
                                            apply(page.current_page + 1)
                                        }
                                    >
                                        Berikutnya{' '}
                                        <ChevronRight className="size-3.5" />
                                    </Button>
                                </div>
                            </div>
                        )}
                    </>
                )}
            </CardContent>
        </Card>
    );
}
