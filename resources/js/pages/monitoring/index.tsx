import { FormEvent, useState } from 'react';
import { Head, Link, router } from '@inertiajs/react';
import {
    ArrowRight,
    BookOpen,
    CalendarDays,
    ChevronLeft,
    ChevronRight,
    RotateCcw,
    SearchX,
} from 'lucide-react';
import { MaskReveal } from '@/components/animata/text/mask-reveal';
import { StatusBadge } from '@/components/kokonutui/status-badge';
import { KpiStatCard } from '@/components/kpi-stat-strip';
import { UserAvatar } from '@/components/user-avatar';
import { MonitoringDetailDialog } from '@/components/monitoring-detail-dialog';
import { Button } from '@/components/ui/button';
import {
    Card,
    CardContent,
    CardDescription,
    CardHeader,
    CardTitle,
} from '@/components/ui/card';
import { DatePicker } from '@/components/ui/date-picker';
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
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from '@/components/ui/table';
import { cn } from '@/lib/utils';

type MonitoringRow = {
    placement_id: number;
    student: {
        id: number;
        name: string;
        nis: string;
        classroom: string;
        major: string;
        avatar: string | null;
    };
    place: { id: number; name: string };
    status: string;
    status_label: string;
    badge_variant: string;
    check_in_at: string | null;
    check_out_at: string | null;
    journal_count: number;
};

type Paginated<T> = {
    data: T[];
    current_page: number;
    last_page: number;
    per_page: number;
    total: number;
    links: { url: string | null; label: string; active: boolean }[];
};

type Option = {
    id: number;
    name: string;
};

type StatusOption = {
    value: string;
    label: string;
};

type Props = {
    date: string;
    generated_at: string;
    rows: Paginated<MonitoringRow>;
    summary: {
        total: number;
        hadir: number;
        terlambat: number;
        izin: number;
        sakit: number;
        alpha: number;
        present: number;
        belum_checkin: number;
        libur: number;
    };
    options: {
        classrooms: Option[];
        places: Option[];
        statuses: StatusOption[];
    };
    filters: {
        date: string;
        classroom_id: string | null;
        place_id: string | null;
        status: string | null;
    };
    canDecide: boolean;
};

type Tone = 'active' | 'warning' | 'danger' | 'inactive';

// Tone follows the daily status itself, not the collapsed badge variant:
// Alpha must read as a problem, Izin/Sakit as fine.
const toneByStatus: Record<string, Tone> = {
    hadir: 'active',
    izin: 'active',
    sakit: 'active',
    terlambat: 'warning',
    belum_checkin: 'warning',
    alpha: 'danger',
    luar_radius: 'danger',
    perlu_koreksi: 'danger',
    libur: 'inactive',
};

const formatDate = (val: string): string => {
    if (!val) return '-';
    return `${val.slice(8, 10)}/${val.slice(5, 7)}/${val.slice(0, 4)}`;
};

const formatLongDate = (val: string): string => {
    if (!val) return '-';
    return new Intl.DateTimeFormat('id-ID', {
        weekday: 'long',
        day: 'numeric',
        month: 'long',
        year: 'numeric',
    }).format(new Date(`${val}T00:00:00`));
};

// Numbered pages stay compact: first, last, and neighbours of the current
// page; null renders the ellipsis between gaps.
function pageItems(current: number, last: number): Array<number | null> {
    if (last <= 7) {
        return Array.from({ length: last }, (_, i) => i + 1);
    }

    const pages = [1, last, current - 1, current, current + 1]
        .filter((p, i, all) => p >= 1 && p <= last && all.indexOf(p) === i)
        .sort((a, b) => a - b);

    const items: Array<number | null> = [];
    pages.forEach((p, i) => {
        if (i > 0 && p - pages[i - 1] > 1) {
            items.push(null);
        }
        items.push(p);
    });

    return items;
}

const labelClass = 'text-xs font-medium text-muted-foreground';

const todayISO = (() => {
    const now = new Date();
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const day = String(now.getDate()).padStart(2, '0');
    return `${now.getFullYear()}-${month}-${day}`;
})();

export default function MonitoringIndex({
    date,
    generated_at,
    rows,
    summary,
    options,
    filters,
    canDecide,
}: Props) {
    const [selectedDate, setSelectedDate] = useState(filters.date || date);
    const [classroomId, setClassroomId] = useState(
        filters.classroom_id || 'all',
    );
    const [placeId, setPlaceId] = useState(filters.place_id || 'all');
    const [status, setStatus] = useState(filters.status || 'all');
    const [selectedPlacement, setSelectedPlacement] = useState<{
        id: number;
        name: string;
    } | null>(() => {
        if (typeof window === 'undefined') return null;
        const params = new URLSearchParams(window.location.search);
        const rekapId = params.get('rekap');
        if (rekapId && !isNaN(Number(rekapId))) {
            const found = rows.data.find(
                (r) => r.placement_id === Number(rekapId),
            );
            return {
                id: Number(rekapId),
                name: found?.student.name ?? '',
            };
        }
        return null;
    });

    const activeFilterCount = [
        filters.classroom_id,
        filters.place_id,
        filters.status,
    ].filter(Boolean).length;

    const summaryItems: Array<{
        key: string;
        label: string;
        value: number;
        valueClass?: string;
        bar: string;
        tip: string;
        variant: 'sparkline' | 'donut' | 'bars' | 'share';
        tone?: 'good' | 'warn' | 'danger' | 'muted';
        bars?: number[];
    }> = [
        {
            key: 'hadir',
            label: 'Hadir tepat',
            value: summary.hadir,
            bar: 'bg-emerald-500',
            variant: 'donut',
            tone: 'good',
            tip: 'Check-in tepat waktu di dalam radius. Izin dan sakit tidak dihitung di sini. Cincin di kanan menunjukkan proporsi hadir tepat dari seluruh penempatan hari ini.',
        },
        {
            key: 'terlambat',
            label: 'Terlambat',
            value: summary.terlambat,
            valueClass:
                summary.terlambat > 0
                    ? 'text-amber-700 dark:text-amber-400'
                    : undefined,
            bar: 'bg-amber-500',
            variant: 'share',
            tone: summary.terlambat > 0 ? 'warn' : 'muted',
            tip: 'Check-in setelah jam masuk, tetap dihitung hadir. Bar proporsi di bawah menunjukkan bagian terlambat dari seluruh penempatan.',
        },
        {
            key: 'izin',
            label: 'Izin / sakit',
            value: summary.izin + summary.sakit,
            bar: 'bg-sky-500',
            variant: 'sparkline',
            bars: [summary.izin, summary.sakit],
            tip: 'Pengajuan izin atau sakit yang sudah disetujui. Grafik garis: dua titik untuk izin dan sakit secara terpisah.',
        },
        {
            key: 'alpha',
            label: 'Alpha (total)',
            value: summary.alpha,
            valueClass:
                summary.alpha > 0
                    ? 'text-rose-700 dark:text-rose-400'
                    : undefined,
            bar: 'bg-rose-500',
            variant: 'donut',
            tone: summary.alpha > 0 ? 'danger' : 'muted',
            tip: 'Tidak memenuhi kehadiran: Alpha + Luar Radius + Perlu Koreksi. Cincin di kanan menunjukkan proporsi alpha dari seluruh penempatan.',
        },
        {
            key: 'belum_checkin',
            label: 'Belum absen',
            value: summary.belum_checkin,
            bar: 'bg-muted-foreground/50',
            variant: 'share',
            tone: 'muted',
            tip: 'Belum check-in karena jam kerja belum berakhir, belum dihitung Alpha. Bar proporsi di bawah menunjukkan bagian yang belum absen dari seluruh penempatan.',
        },
        ...(summary.libur > 0
            ? [
                  {
                      key: 'libur',
                      label: 'Libur',
                      value: summary.libur,
                      valueClass: 'text-muted-foreground',
                      bar: 'bg-muted-foreground/30',
                      variant: 'share' as const,
                      tone: 'muted' as const,
                      tip: 'Akhir pekan atau tanggal libur yang diatur sekolah. Bar proporsi di bawah menunjukkan bagian libur hari ini.',
                  },
              ]
            : []),
    ];

    const shareOfTotal = (value: number) =>
        Math.round((value / Math.max(summary.total, 1)) * 100);

    const handleFilter = (e: FormEvent) => {
        e.preventDefault();
        if (!selectedDate) return;

        const query: Record<string, string> = { date: selectedDate };
        if (classroomId !== 'all') query.classroom_id = classroomId;
        if (placeId !== 'all') query.place_id = placeId;
        if (status !== 'all') query.status = status;

        router.get('/monitoring', query, { preserveState: true });
    };

    const resetFilters = () => {
        setClassroomId('all');
        setPlaceId('all');
        setStatus('all');
        router.get(
            '/monitoring',
            { date: selectedDate || filters.date },
            { preserveState: true },
        );
    };

    const pageHref = (page: number): string => {
        const params = new URLSearchParams({
            date: filters.date,
            page: String(page),
        });
        if (filters.classroom_id) {
            params.set('classroom_id', filters.classroom_id);
        }
        if (filters.place_id) {
            params.set('place_id', filters.place_id);
        }
        if (filters.status) {
            params.set('status', filters.status);
        }
        return `/monitoring?${params.toString()}`;
    };

    const goToPage = (page: number) => {
        if (page === rows.current_page) return;
        const query: Record<string, string | number> = {
            date: filters.date,
            page,
        };
        if (filters.classroom_id) {
            query.classroom_id = filters.classroom_id;
        }
        if (filters.place_id) {
            query.place_id = filters.place_id;
        }
        if (filters.status) {
            query.status = filters.status;
        }

        router.get('/monitoring', query, {
            preserveScroll: true,
            preserveState: true,
        });
    };

    const rangeStart =
        rows.data.length === 0
            ? 0
            : (rows.current_page - 1) * rows.per_page + 1;
    const rangeEnd = rangeStart + rows.data.length - 1;
    const outOfRange = rows.data.length === 0 && rows.total > 0;

    return (
        <>
            <Head title="Monitoring Harian PKL" />

            <div className="flex flex-1 flex-col gap-6 p-4 md:p-6">
                <div className="flex flex-wrap items-start justify-between gap-4">
                    <div className="min-w-0">
                        <h1 className="text-2xl font-semibold tracking-tight">
                            <MaskReveal>Monitoring Harian Siswa PKL</MaskReveal>
                        </h1>
                        <p className="mt-1 max-w-[75ch] text-sm text-muted-foreground">
                            Pantau status kehadiran GPS, kepatuhan radius, dan
                            jurnal harian seluruh siswa binaan per tanggal.
                        </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-3 sm:justify-end">
                        <span className="text-xs text-muted-foreground tabular-nums">
                            Diperbarui {generated_at} WIB
                        </span>
                        {canDecide && (
                            <Button asChild variant="outline" size="sm">
                                <Link href="/attendance/review">
                                    Review pengajuan
                                </Link>
                            </Button>
                        )}
                    </div>
                </div>

                <Card className="gap-0 py-5">
                    <CardContent className="px-5">
                        <form onSubmit={handleFilter} className="space-y-4">
                            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                                <div className="space-y-1.5">
                                    <label
                                        className={labelClass}
                                        htmlFor="monitoring-date"
                                    >
                                        Tanggal
                                    </label>
                                    <DatePicker
                                        id="monitoring-date"
                                        value={selectedDate}
                                        max={todayISO}
                                        onChange={setSelectedDate}
                                    />
                                </div>
                                <div className="space-y-1.5">
                                    <label
                                        className={labelClass}
                                        htmlFor="monitoring-classroom"
                                    >
                                        Kelas
                                    </label>
                                    <Select
                                        value={classroomId}
                                        onValueChange={setClassroomId}
                                    >
                                        <SelectTrigger
                                            id="monitoring-classroom"
                                            className="w-full"
                                        >
                                            <SelectValue placeholder="Semua kelas" />
                                        </SelectTrigger>
                                        <SelectContent>
                                            <SelectItem value="all">
                                                Semua kelas
                                            </SelectItem>
                                            {options.classrooms.map((c) => (
                                                <SelectItem
                                                    key={c.id}
                                                    value={String(c.id)}
                                                >
                                                    {c.name}
                                                </SelectItem>
                                            ))}
                                        </SelectContent>
                                    </Select>
                                </div>
                                <div className="space-y-1.5">
                                    <label
                                        className={labelClass}
                                        htmlFor="monitoring-place"
                                    >
                                        Tempat magang
                                    </label>
                                    <Select
                                        value={placeId}
                                        onValueChange={setPlaceId}
                                    >
                                        <SelectTrigger
                                            id="monitoring-place"
                                            className="w-full"
                                        >
                                            <SelectValue placeholder="Semua tempat" />
                                        </SelectTrigger>
                                        <SelectContent>
                                            <SelectItem value="all">
                                                Semua tempat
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
                                    <label
                                        className={labelClass}
                                        htmlFor="monitoring-status"
                                    >
                                        Status kehadiran
                                    </label>
                                    <Select
                                        value={status}
                                        onValueChange={setStatus}
                                    >
                                        <SelectTrigger
                                            id="monitoring-status"
                                            className="w-full"
                                        >
                                            <SelectValue placeholder="Semua status" />
                                        </SelectTrigger>
                                        <SelectContent>
                                            <SelectItem value="all">
                                                Semua status
                                            </SelectItem>
                                            {options.statuses.map((s) => (
                                                <SelectItem
                                                    key={s.value}
                                                    value={s.value}
                                                >
                                                    {s.label}
                                                </SelectItem>
                                            ))}
                                        </SelectContent>
                                    </Select>
                                </div>
                            </div>

                            <div className="flex flex-wrap items-center justify-end gap-2 border-t pt-4">
                                {activeFilterCount > 0 && (
                                    <Button
                                        type="button"
                                        variant="ghost"
                                        size="sm"
                                        onClick={resetFilters}
                                    >
                                        <RotateCcw
                                            className="size-4"
                                            aria-hidden="true"
                                        />
                                        Atur ulang filter
                                    </Button>
                                )}
                                <Button
                                    type="submit"
                                    size="sm"
                                >
                                    Terapkan
                                </Button>
                            </div>
                        </form>
                    </CardContent>
                </Card>

                <Card className="gap-0 overflow-hidden rounded-xl border border-border bg-card py-0 shadow-xs">
                    <div className="grid grid-cols-2 gap-3 p-4 sm:grid-cols-3 xl:grid-cols-3">
                        <KpiStatCard
                            label="Total penempatan"
                            tip="Jumlah penempatan siswa yang berlaku pada tanggal ini, setelah filter kelas dan tempat. Grafik bar di kanan: jumlah penempatan per kategori status hari ini sesuai urutan kartu ringkasan."
                            value={summary.total}
                            variant="bars"
                            bars={summaryItems.map((item) => item.value)}
                            footerNote={`siswa pada ${formatDate(date)}`}
                        />

                        {summaryItems.map((item) => (
                            <KpiStatCard
                                key={item.key}
                                label={item.label}
                                tip={item.tip}
                                value={item.value}
                                variant={item.variant}
                                percent={shareOfTotal(item.value)}
                                bars={item.bars}
                                valueClass={item.valueClass}
                                footerNote={`${shareOfTotal(item.value)}% dari total`}
                                footerTone={item.tone}
                                chartTone={item.tone}
                            />
                        ))}
                    </div>

                    <div className="space-y-3 border-t p-4 sm:px-5">
                        <p className="text-xs font-medium text-muted-foreground">
                            Komposisi status hari ini
                        </p>
                        <div
                            role="img"
                            aria-label={summaryItems
                                .map((item) => `${item.label} ${item.value}`)
                                .join(', ')}
                            className="flex h-2.5 gap-px overflow-hidden rounded-full bg-muted"
                        >
                            {summaryItems.map((item) =>
                                item.value > 0 ? (
                                    <span
                                        key={item.key}
                                        className={item.bar}
                                        style={{
                                            width: `${(item.value / Math.max(summary.total, 1)) * 100}%`,
                                        }}
                                    />
                                ) : null,
                            )}
                        </div>
                        <p className="text-xs text-muted-foreground">
                            Ringkasan mengikuti filter tanggal, kelas, dan
                            tempat. Filter status hanya memengaruhi tabel di
                            bawah.
                        </p>
                    </div>
                </Card>

                <Card className="gap-0 overflow-hidden rounded-xl border border-border bg-card pb-0 shadow-xs">
                    <CardHeader className="flex flex-row flex-wrap items-start justify-between gap-x-4 gap-y-2 px-5 pb-4">
                        <div className="space-y-1.5">
                            <CardTitle className="text-base">
                                Data monitoring
                            </CardTitle>
                            <CardDescription className="mt-1 flex flex-wrap items-center gap-1.5 text-xs tabular-nums">
                                <span className="inline-flex items-center rounded-md border border-border/70 bg-muted/40 px-2 py-0.5 font-medium text-foreground">
                                    {formatLongDate(date)}
                                </span>
                                <span className="inline-flex items-center rounded-md border border-border/50 bg-muted/20 px-2 py-0.5 text-muted-foreground">
                                    {rows.data.length === 0
                                        ? rows.total === 0
                                            ? 'Tidak ada penempatan'
                                            : 'Halaman ini kosong'
                                        : `Menampilkan ${rangeStart}–${rangeEnd} dari ${rows.total} penempatan`}
                                </span>
                            </CardDescription>
                        </div>
                    </CardHeader>

                    <CardContent className="px-0">
                        {rows.data.length === 0 ? (
                            <Empty className="rounded-none border-x-0 border-b-0 py-14">
                                <EmptyMedia variant="icon">
                                    {activeFilterCount > 0 ? (
                                        <SearchX aria-hidden="true" />
                                    ) : (
                                        <CalendarDays aria-hidden="true" />
                                    )}
                                </EmptyMedia>
                                <EmptyHeader>
                                    <EmptyTitle>
                                        {outOfRange
                                            ? 'Halaman ini kosong'
                                            : activeFilterCount > 0
                                              ? 'Tidak ada siswa yang cocok'
                                              : 'Belum ada penempatan'}
                                    </EmptyTitle>
                                    <EmptyDescription>
                                        {outOfRange
                                            ? 'Tidak ada baris pada halaman ini. Kembali ke halaman pertama untuk melihat datanya.'
                                            : activeFilterCount > 0
                                              ? 'Tidak ada siswa yang cocok dengan filter yang dipilih. Coba longgarkan filter.'
                                              : 'Belum ada siswa dengan penempatan PKL pada tanggal ini.'}
                                    </EmptyDescription>
                                </EmptyHeader>
                                {outOfRange ? (
                                    <EmptyContent>
                                        <Button
                                            type="button"
                                            variant="outline"
                                            size="sm"
                                            onClick={() => goToPage(1)}
                                        >
                                            Ke halaman pertama
                                        </Button>
                                    </EmptyContent>
                                ) : (
                                    activeFilterCount > 0 && (
                                        <EmptyContent>
                                            <Button
                                                type="button"
                                                variant="outline"
                                                size="sm"
                                                onClick={resetFilters}
                                            >
                                                Atur ulang filter
                                            </Button>
                                        </EmptyContent>
                                    )
                                )}
                            </Empty>
                        ) : (
                            <div className="overflow-x-auto border-y border-border">
                                <Table className="min-w-[880px]">
                                    <caption className="sr-only">
                                        Data monitoring harian siswa PKL
                                    </caption>
                                    <TableHeader className="bg-muted/40">
                                        <TableRow className="border-b border-border hover:bg-transparent">
                                            <TableHead className="h-10 pr-3 pl-5 font-semibold">
                                                Siswa
                                            </TableHead>
                                            <TableHead className="h-10 px-3 font-semibold">
                                                Kelas & jurusan
                                            </TableHead>
                                            <TableHead className="h-10 px-3 font-semibold">
                                                Tempat PKL
                                            </TableHead>
                                            <TableHead className="h-10 px-3 font-semibold">
                                                Status hari ini
                                            </TableHead>
                                            <TableHead className="h-10 px-3 font-semibold">
                                                <span className="inline-flex items-center gap-1">
                                                    Jam
                                                    <span className="font-normal text-muted-foreground/70">
                                                        masuk → pulang
                                                    </span>
                                                </span>
                                            </TableHead>
                                            <TableHead className="h-10 px-3 font-semibold">
                                                Jurnal
                                            </TableHead>
                                            <TableHead className="h-10 pr-5 pl-3 text-right font-semibold">
                                                Aksi
                                            </TableHead>
                                        </TableRow>
                                    </TableHeader>
                                    <TableBody>
                                        {rows.data.map((r) => (
                                            <TableRow
                                                key={r.placement_id}
                                                className="transition-colors hover:bg-muted/30"
                                            >
                                                <TableCell className="py-3 pr-3 pl-5 whitespace-normal">
                                                    <div className="flex items-center gap-3">
                                                        <UserAvatar
                                                            photoOnly
                                                            user={{
                                                                name: r.student
                                                                    .name,
                                                                avatar: r
                                                                    .student
                                                                    .avatar,
                                                            }}
                                                            className="size-9 shrink-0"
                                                        />
                                                        <div className="min-w-0">
                                                            <div className="leading-snug font-medium">
                                                                {r.student.name}
                                                            </div>
                                                            <div className="mt-0.5 text-xs text-muted-foreground tabular-nums">
                                                                NIS{' '}
                                                                {r.student
                                                                    .nis || '—'}
                                                            </div>
                                                        </div>
                                                    </div>
                                                </TableCell>
                                                <TableCell className="px-3 py-3 whitespace-normal">
                                                    <div className="leading-snug">
                                                        {r.student.classroom}
                                                    </div>
                                                    <div className="mt-0.5 text-xs text-muted-foreground">
                                                        {r.student.major}
                                                    </div>
                                                </TableCell>
                                                <TableCell className="max-w-[240px] px-3 py-3 whitespace-normal">
                                                    <div className="leading-snug font-medium">
                                                        {r.place.name}
                                                    </div>
                                                </TableCell>
                                                <TableCell className="px-3 py-3">
                                                    <StatusBadge
                                                        status={
                                                            toneByStatus[
                                                                r.status
                                                            ] ?? 'inactive'
                                                        }
                                                        label={r.status_label}
                                                    />
                                                </TableCell>
                                                <TableCell className="px-3 py-3 tabular-nums">
                                                    {r.check_in_at ||
                                                    r.check_out_at ? (
                                                        <div className="flex items-center gap-1.5">
                                                            <span className="font-medium">
                                                                {r.check_in_at ??
                                                                    '–'}
                                                            </span>
                                                            <ArrowRight
                                                                className="size-3 text-muted-foreground/50"
                                                                aria-hidden="true"
                                                            />
                                                            <span className="font-medium">
                                                                {r.check_out_at ??
                                                                    '–'}
                                                            </span>
                                                        </div>
                                                    ) : (
                                                        <span className="text-muted-foreground">
                                                            —
                                                        </span>
                                                    )}
                                                </TableCell>
                                                <TableCell className="px-3 py-3">
                                                    <span className="inline-flex items-center gap-1.5 text-sm tabular-nums">
                                                        <BookOpen
                                                            className="size-3.5 text-muted-foreground"
                                                            aria-hidden="true"
                                                        />
                                                        {r.journal_count}
                                                        <span className="text-xs text-muted-foreground">
                                                            kegiatan
                                                        </span>
                                                    </span>
                                                </TableCell>
                                                <TableCell className="py-3 pr-5 pl-3 text-right">
                                                    <Button
                                                        type="button"
                                                        variant="ghost"
                                                        size="sm"
                                                        className="h-8 gap-1 text-muted-foreground hover:text-foreground"
                                                        onClick={() =>
                                                            setSelectedPlacement(
                                                                {
                                                                    id: r.placement_id,
                                                                    name: r
                                                                        .student
                                                                        .name,
                                                                },
                                                            )
                                                        }
                                                    >
                                                        Rekap 30 hari
                                                        <ChevronRight
                                                            className="size-3.5"
                                                            aria-hidden="true"
                                                        />
                                                        <span className="sr-only">
                                                            {' '}
                                                            untuk{' '}
                                                            {r.student.name}
                                                        </span>
                                                    </Button>
                                                </TableCell>
                                            </TableRow>
                                        ))}
                                    </TableBody>
                                </Table>
                            </div>
                        )}
                    </CardContent>

                    {rows.last_page > 1 && (
                        <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-4">
                            <p
                                className="text-xs text-muted-foreground tabular-nums"
                                aria-live="polite"
                            >
                                Halaman {rows.current_page} dari{' '}
                                {rows.last_page}
                                <span className="sr-only">
                                    , {rows.total} penempatan
                                </span>
                            </p>
                            <Pagination
                                aria-label="Navigasi halaman monitoring"
                                className="mx-0 w-auto justify-start sm:justify-end"
                            >
                                <PaginationContent>
                                    <PaginationItem>
                                        <PaginationLink
                                            href={pageHref(
                                                Math.max(
                                                    rows.current_page - 1,
                                                    1,
                                                ),
                                            )}
                                            aria-label="Halaman sebelumnya"
                                            aria-disabled={
                                                rows.current_page <= 1
                                            }
                                            className={cn(
                                                'size-8',
                                                rows.current_page <= 1 &&
                                                    'pointer-events-none opacity-50',
                                            )}
                                            onClick={(event) => {
                                                event.preventDefault();
                                                goToPage(rows.current_page - 1);
                                            }}
                                        >
                                            <ChevronLeft aria-hidden="true" />
                                        </PaginationLink>
                                    </PaginationItem>
                                    {pageItems(
                                        rows.current_page,
                                        rows.last_page,
                                    ).map((item, i) =>
                                        item === null ? (
                                            <PaginationItem
                                                key={`ellipsis-${i}`}
                                            >
                                                <PaginationEllipsis />
                                            </PaginationItem>
                                        ) : (
                                            <PaginationItem key={item}>
                                                <PaginationLink
                                                    href={pageHref(item)}
                                                    isActive={
                                                        item ===
                                                        rows.current_page
                                                    }
                                                    aria-label={`Halaman ${item}`}
                                                    className="size-8 tabular-nums"
                                                    onClick={(event) => {
                                                        event.preventDefault();
                                                        goToPage(item);
                                                    }}
                                                >
                                                    {item}
                                                </PaginationLink>
                                            </PaginationItem>
                                        ),
                                    )}
                                    <PaginationItem>
                                        <PaginationLink
                                            href={pageHref(
                                                Math.min(
                                                    rows.current_page + 1,
                                                    rows.last_page,
                                                ),
                                            )}
                                            aria-label="Halaman berikutnya"
                                            aria-disabled={
                                                rows.current_page >=
                                                rows.last_page
                                            }
                                            className={cn(
                                                'size-8',
                                                rows.current_page >=
                                                    rows.last_page &&
                                                    'pointer-events-none opacity-50',
                                            )}
                                            onClick={(event) => {
                                                event.preventDefault();
                                                goToPage(rows.current_page + 1);
                                            }}
                                        >
                                            <ChevronRight aria-hidden="true" />
                                        </PaginationLink>
                                    </PaginationItem>
                                </PaginationContent>
                            </Pagination>
                        </div>
                    )}
                </Card>

                <MonitoringDetailDialog
                    open={selectedPlacement !== null}
                    onOpenChange={(open) => {
                        if (!open) setSelectedPlacement(null);
                    }}
                    placementId={selectedPlacement?.id ?? null}
                    studentName={selectedPlacement?.name}
                    date={date}
                    canDecide={canDecide}
                />
            </div>
        </>
    );
}
