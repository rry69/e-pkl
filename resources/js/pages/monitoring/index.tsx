import { FormEvent, useState } from 'react';
import { Head, Link, router } from '@inertiajs/react';
import {
    ArrowRight,
    BookOpen,
    CalendarDays,
    ChevronDown,
    ChevronLeft,
    ChevronRight,
    Filter,
    RotateCcw,
    SearchX,
} from 'lucide-react';
import { MaskReveal } from '@/components/animata/text/mask-reveal';
import { StatusBadge } from '@/components/kokonutui/status-badge';
import { UserAvatar } from '@/components/user-avatar';
import { MonitoringDetailDialog } from '@/components/monitoring-detail-dialog';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import {
    Collapsible,
    CollapsibleContent,
    CollapsibleTrigger,
} from '@/components/ui/collapsible';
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
import {
    Tooltip,
    TooltipContent,
    TooltipTrigger,
} from '@/components/ui/tooltip';
import { useIsCompact } from '@/hooks/use-mobile';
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

const labelClass = 'text-[11px] font-medium text-muted-foreground';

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
    const isCompact = useIsCompact();
    const [filterPanel, setFilterPanel] = useState<boolean | null>(null);
    const filterOpen = filterPanel ?? !isCompact;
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
    }> = [
        {
            key: 'hadir',
            label: 'Hadir tepat',
            value: summary.hadir,
            bar: 'bg-emerald-500',
            tip: 'Check-in tepat waktu di dalam radius. Izin dan sakit tidak dihitung di sini.',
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
            tip: 'Check-in setelah jam masuk, tetap dihitung hadir.',
        },
        {
            key: 'izin',
            label: 'Izin / sakit',
            value: summary.izin + summary.sakit,
            bar: 'bg-sky-500',
            tip: 'Pengajuan izin atau sakit yang sudah disetujui.',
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
            tip: 'Tidak memenuhi kehadiran: Alpha + Luar Radius + Perlu Koreksi.',
        },
        {
            key: 'belum_checkin',
            label: 'Belum absen',
            value: summary.belum_checkin,
            bar: 'bg-muted-foreground/50',
            tip: 'Belum check-in karena jam kerja belum berakhir, belum dihitung Alpha.',
        },
        ...(summary.libur > 0
            ? [
                  {
                      key: 'libur',
                      label: 'Libur',
                      value: summary.libur,
                      valueClass: 'text-muted-foreground',
                      bar: 'bg-muted-foreground/30',
                      tip: 'Akhir pekan atau tanggal libur yang diatur sekolah.',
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

            <div className="flex min-w-0 flex-1 flex-col gap-4 p-3 sm:p-4 md:p-5">
                <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
                    <div className="min-w-0 flex-1 basis-[min(100%,20rem)]">
                        <h1 className="text-xl font-semibold tracking-tight sm:text-2xl">
                            <MaskReveal>Monitoring Harian Siswa PKL</MaskReveal>
                        </h1>
                        <p className="mt-1 max-w-[75ch] text-xs leading-relaxed text-muted-foreground sm:text-sm">
                            Pantau status kehadiran GPS, kepatuhan radius, dan
                            jurnal harian seluruh siswa binaan per tanggal.
                        </p>
                    </div>

                    {canDecide && (
                        <Button asChild variant="outline" size="sm">
                            <Link href="/attendance/review">
                                Review pengajuan
                            </Link>
                        </Button>
                    )}
                </div>

                <Card className="gap-0 overflow-hidden rounded-xl border border-border bg-card py-0 shadow-xs">
                    <Collapsible
                        open={filterOpen}
                        onOpenChange={setFilterPanel}
                    >
                        <div className="flex items-center justify-between gap-2 px-3.5 pt-3 pb-2.5 sm:px-4">
                            <h2 className="text-sm font-semibold text-foreground">
                                Filter Monitoring
                            </h2>
                            <CollapsibleTrigger asChild>
                                <Button
                                    type="button"
                                    variant="ghost"
                                    size="sm"
                                    className="h-7 gap-1 px-2 text-xs text-muted-foreground hover:text-foreground"
                                >
                                    <Filter
                                        className="size-3.5"
                                        aria-hidden="true"
                                    />
                                    Filter
                                    {activeFilterCount > 0 && (
                                        <Badge
                                            variant="secondary"
                                            className="h-4 min-w-4 justify-center px-1 text-[10px] tabular-nums"
                                        >
                                            {activeFilterCount}
                                        </Badge>
                                    )}
                                    <ChevronDown
                                        aria-hidden="true"
                                        className={cn(
                                            'size-3.5 transition-transform motion-reduce:transition-none',
                                            filterOpen && 'rotate-180',
                                        )}
                                    />
                                </Button>
                            </CollapsibleTrigger>
                        </div>

                        <CollapsibleContent className="overflow-hidden data-[state=closed]:animate-collapsible-up data-[state=open]:animate-collapsible-down motion-reduce:animate-none">
                            <form
                                onSubmit={handleFilter}
                                className="px-3.5 pb-3.5 sm:px-4"
                            >
                                <div className="grid grid-cols-2 gap-2.5 sm:gap-3 lg:grid-cols-4">
                                    <div className="col-span-2 space-y-1 sm:col-span-1">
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
                                    <div className="space-y-1">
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
                                                className="w-full gap-1.5 px-2.5 text-xs min-[380px]:gap-2 min-[380px]:px-3 min-[380px]:text-sm"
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
                                    <div className="space-y-1">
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
                                                className="w-full gap-1.5 px-2.5 text-xs min-[380px]:gap-2 min-[380px]:px-3 min-[380px]:text-sm"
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
                                    <div className="space-y-1">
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
                                                className="w-full gap-1.5 px-2.5 text-xs min-[380px]:gap-2 min-[380px]:px-3 min-[380px]:text-sm"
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

                                <div className="mt-3 flex flex-wrap items-center justify-end gap-2">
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
                                    <Button type="submit" size="sm">
                                        Terapkan
                                    </Button>
                                </div>
                            </form>
                        </CollapsibleContent>
                    </Collapsible>

                    <div className="bg-muted px-3.5 py-3.5 sm:px-4">
                        <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5">
                            <p className="text-xs font-semibold text-foreground">
                                Ringkasan hari ini
                            </p>
                            <p className="text-[11px] text-muted-foreground tabular-nums">
                                Diperbarui {generated_at} WIB
                            </p>
                        </div>

                        <dl className="mt-3 grid grid-cols-2 gap-x-3 gap-y-3 min-[380px]:grid-cols-3 sm:grid-cols-4 sm:gap-x-4 lg:grid-cols-[repeat(auto-fit,minmax(7rem,1fr))]">
                            <div className="min-w-0">
                                <dt className="flex items-center gap-1.5 text-[11px] font-medium text-muted-foreground">
                                    <span
                                        className="size-1.5 shrink-0 rounded-full bg-foreground/70"
                                        aria-hidden="true"
                                    />
                                    Total penempatan
                                </dt>
                                <dd className="mt-1 flex min-w-0 flex-wrap items-baseline gap-x-1.5">
                                    <span className="text-xl leading-none font-semibold tracking-tight text-foreground tabular-nums sm:text-2xl">
                                        {summary.total}
                                    </span>
                                    <span className="text-[11px] text-muted-foreground">
                                        siswa
                                    </span>
                                </dd>
                            </div>

                            {summaryItems.map((item) => (
                                <div key={item.key} className="min-w-0">
                                    <dt className="flex items-center gap-1.5 text-[11px] font-medium text-muted-foreground">
                                        <span
                                            className={cn(
                                                'size-1.5 shrink-0 rounded-full',
                                                item.bar,
                                            )}
                                            aria-hidden="true"
                                        />
                                        <Tooltip>
                                            <TooltipTrigger asChild>
                                                <span
                                                    tabIndex={0}
                                                    className="min-w-0 cursor-help"
                                                >
                                                    {item.label}
                                                </span>
                                            </TooltipTrigger>
                                            <TooltipContent
                                                side="top"
                                                className="max-w-xs"
                                            >
                                                {item.tip}
                                            </TooltipContent>
                                        </Tooltip>
                                    </dt>
                                    <dd className="mt-1 flex min-w-0 flex-wrap items-baseline gap-x-1.5">
                                        <span
                                            className={cn(
                                                'text-lg leading-none font-semibold tracking-tight tabular-nums sm:text-xl',
                                                item.valueClass,
                                            )}
                                        >
                                            {item.value}
                                        </span>
                                        <span className="text-[11px] text-muted-foreground tabular-nums">
                                            {shareOfTotal(item.value)}%
                                        </span>
                                    </dd>
                                </div>
                            ))}
                        </dl>

                        <div className="mt-3.5">
                            <div
                                role="img"
                                aria-label={summaryItems
                                    .map(
                                        (item) => `${item.label} ${item.value}`,
                                    )
                                    .join(', ')}
                                className="flex h-1.5 gap-px overflow-hidden rounded-full bg-muted-foreground/15"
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
                            <p className="mt-2 text-[11px] leading-relaxed text-muted-foreground">
                                Ringkasan mengikuti filter tanggal, kelas, dan
                                tempat. Filter status hanya memengaruhi tabel di
                                bawah.
                            </p>
                        </div>
                    </div>
                </Card>

                <Card className="gap-0 overflow-hidden rounded-xl border border-border bg-card py-0 shadow-xs">
                    <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 px-3.5 pt-3 pb-2.5 sm:px-4">
                        <div className="flex min-w-0 flex-wrap items-baseline gap-x-2 gap-y-0.5">
                            <h2 className="text-sm font-semibold text-foreground">
                                Data monitoring
                            </h2>
                            <p className="text-[11px] text-muted-foreground tabular-nums sm:text-xs">
                                {formatLongDate(date)}
                            </p>
                        </div>
                        <p className="text-[11px] text-muted-foreground tabular-nums sm:text-xs">
                            {rows.data.length === 0
                                ? rows.total === 0
                                    ? 'Tidak ada penempatan'
                                    : 'Halaman ini kosong'
                                : `Menampilkan ${rangeStart}–${rangeEnd} dari ${rows.total} penempatan`}
                        </p>
                    </div>

                    {rows.data.length === 0 ? (
                        <Empty className="gap-3 rounded-none border-0 px-4 py-10 md:py-12">
                            <EmptyMedia variant="icon">
                                {activeFilterCount > 0 ? (
                                    <SearchX aria-hidden="true" />
                                ) : (
                                    <CalendarDays aria-hidden="true" />
                                )}
                            </EmptyMedia>
                            <EmptyHeader>
                                <EmptyTitle className="text-base">
                                    {outOfRange
                                        ? 'Halaman ini kosong'
                                        : activeFilterCount > 0
                                          ? 'Tidak ada siswa yang cocok'
                                          : 'Belum ada penempatan'}
                                </EmptyTitle>
                                <EmptyDescription className="text-xs leading-relaxed sm:text-sm">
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
                        <>
                            <div className="hidden lg:block">
                                <Table className="text-[13px]">
                                    <caption className="sr-only">
                                        Data monitoring harian siswa PKL
                                    </caption>
                                    <TableHeader>
                                        <TableRow className="border-b-0! bg-muted/40 hover:bg-muted/40">
                                            <TableHead className="h-8 pr-2 pl-4 text-xs">
                                                Siswa
                                            </TableHead>
                                            <TableHead className="h-8 px-2.5 text-xs">
                                                Kelas & jurusan
                                            </TableHead>
                                            <TableHead className="h-8 px-2.5 text-xs">
                                                Tempat PKL
                                            </TableHead>
                                            <TableHead className="h-8 px-2.5 text-xs">
                                                Status
                                            </TableHead>
                                            <TableHead className="h-8 px-2.5 text-xs">
                                                Jam
                                            </TableHead>
                                            <TableHead className="h-8 px-2.5 text-xs">
                                                Jurnal
                                            </TableHead>
                                            <TableHead className="h-8 pr-4 pl-2.5 text-right text-xs">
                                                Aksi
                                            </TableHead>
                                        </TableRow>
                                    </TableHeader>
                                    <TableBody>
                                        {rows.data.map((r) => (
                                            <TableRow
                                                key={r.placement_id}
                                                className="border-b-0 transition-colors hover:bg-muted/40"
                                            >
                                                <TableCell className="py-2.5 pr-2 pl-4 whitespace-normal">
                                                    <div className="flex items-center gap-2.5">
                                                        <UserAvatar
                                                            photoOnly
                                                            user={{
                                                                name: r.student
                                                                    .name,
                                                                avatar: r
                                                                    .student
                                                                    .avatar,
                                                            }}
                                                            className="size-8 shrink-0"
                                                        />
                                                        <div className="min-w-0">
                                                            <div className="leading-snug font-medium break-words">
                                                                {r.student.name}
                                                            </div>
                                                            <div className="mt-0.5 text-[11px] text-muted-foreground tabular-nums">
                                                                NIS{' '}
                                                                {r.student
                                                                    .nis || '—'}
                                                            </div>
                                                        </div>
                                                    </div>
                                                </TableCell>
                                                <TableCell className="px-2.5 py-2.5 whitespace-normal">
                                                    <div className="leading-snug">
                                                        {r.student.classroom}
                                                    </div>
                                                    <div className="mt-0.5 text-[11px] leading-snug text-muted-foreground">
                                                        {r.student.major}
                                                    </div>
                                                </TableCell>
                                                <TableCell className="max-w-[200px] px-2.5 py-2.5 whitespace-normal">
                                                    <div className="leading-snug font-medium break-words">
                                                        {r.place.name}
                                                    </div>
                                                </TableCell>
                                                <TableCell className="px-2.5 py-2.5">
                                                    <StatusBadge
                                                        status={
                                                            toneByStatus[
                                                                r.status
                                                            ] ?? 'inactive'
                                                        }
                                                        label={r.status_label}
                                                    />
                                                </TableCell>
                                                <TableCell className="px-2.5 py-2.5 tabular-nums">
                                                    {r.check_in_at ||
                                                    r.check_out_at ? (
                                                        <div className="inline-flex items-center gap-1 whitespace-nowrap">
                                                            <span className="font-medium">
                                                                {r.check_in_at ??
                                                                    '–'}
                                                            </span>
                                                            <ArrowRight
                                                                className="size-3 text-muted-foreground/60"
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
                                                <TableCell className="px-2.5 py-2.5">
                                                    <span className="inline-flex items-center gap-1.5 whitespace-nowrap tabular-nums">
                                                        <BookOpen
                                                            className="size-3.5 shrink-0 text-muted-foreground"
                                                            aria-hidden="true"
                                                        />
                                                        <span className="font-medium">
                                                            {r.journal_count}
                                                        </span>
                                                        <span className="text-[11px] text-muted-foreground">
                                                            kegiatan
                                                        </span>
                                                    </span>
                                                </TableCell>
                                                <TableCell className="py-2.5 pr-4 pl-2.5 text-right">
                                                    <Button
                                                        type="button"
                                                        variant="ghost"
                                                        size="sm"
                                                        className="h-7 gap-0.5 px-2 text-xs text-muted-foreground hover:text-foreground"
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

                            <ul className="space-y-2 px-3 lg:hidden">
                                {rows.data.map((r) => (
                                    <li
                                        key={r.placement_id}
                                        className="rounded-lg bg-muted p-3"
                                    >
                                        <div className="flex items-start gap-2.5">
                                            <UserAvatar
                                                photoOnly
                                                user={{
                                                    name: r.student.name,
                                                    avatar: r.student.avatar,
                                                }}
                                                className="size-8 shrink-0"
                                            />
                                            <div className="min-w-0 flex-1">
                                                <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
                                                    <p className="min-w-0 text-sm leading-snug font-medium break-words">
                                                        {r.student.name}
                                                    </p>
                                                    <StatusBadge
                                                        status={
                                                            toneByStatus[
                                                                r.status
                                                            ] ?? 'inactive'
                                                        }
                                                        label={r.status_label}
                                                        className="shrink-0"
                                                    />
                                                </div>
                                                <p className="mt-0.5 text-[11px] leading-snug text-muted-foreground">
                                                    <span className="tabular-nums">
                                                        NIS{' '}
                                                        {r.student.nis || '—'}
                                                    </span>
                                                    <span aria-hidden="true">
                                                        {' '}
                                                        ·{' '}
                                                    </span>
                                                    <span>
                                                        {r.student.classroom}
                                                    </span>
                                                    <span aria-hidden="true">
                                                        {' '}
                                                        ·{' '}
                                                    </span>
                                                    <span>
                                                        {r.student.major}
                                                    </span>
                                                </p>
                                            </div>
                                        </div>

                                        <dl className="mt-2.5 grid grid-cols-2 gap-x-3 gap-y-2">
                                            <div className="min-w-0">
                                                <dt className="text-[10px] font-medium tracking-wide text-muted-foreground uppercase">
                                                    Tempat PKL
                                                </dt>
                                                <dd className="mt-0.5 text-xs leading-snug font-medium break-words">
                                                    {r.place.name}
                                                </dd>
                                            </div>
                                            <div className="min-w-0">
                                                <dt className="text-[10px] font-medium tracking-wide text-muted-foreground uppercase">
                                                    Jam
                                                </dt>
                                                <dd className="mt-0.5 text-xs leading-snug font-medium tabular-nums">
                                                    {r.check_in_at ||
                                                    r.check_out_at ? (
                                                        <span className="inline-flex flex-wrap items-center gap-1">
                                                            <span>
                                                                {r.check_in_at ??
                                                                    '–'}
                                                            </span>
                                                            <ArrowRight
                                                                className="size-3 text-muted-foreground/60"
                                                                aria-hidden="true"
                                                            />
                                                            <span>
                                                                {r.check_out_at ??
                                                                    '–'}
                                                            </span>
                                                        </span>
                                                    ) : (
                                                        <span className="font-normal text-muted-foreground">
                                                            —
                                                        </span>
                                                    )}
                                                </dd>
                                            </div>
                                        </dl>

                                        <div className="mt-2.5 flex items-center justify-between gap-2">
                                            <span className="inline-flex min-w-0 items-center gap-1.5 text-[11px] text-muted-foreground tabular-nums">
                                                <BookOpen
                                                    className="size-3.5 shrink-0"
                                                    aria-hidden="true"
                                                />
                                                <span>
                                                    <span className="font-medium text-foreground">
                                                        {r.journal_count}
                                                    </span>{' '}
                                                    kegiatan
                                                </span>
                                            </span>
                                            <Button
                                                type="button"
                                                variant="ghost"
                                                size="sm"
                                                className="h-7 shrink-0 gap-0.5 px-2 text-xs text-muted-foreground hover:text-foreground"
                                                onClick={() =>
                                                    setSelectedPlacement({
                                                        id: r.placement_id,
                                                        name: r.student.name,
                                                    })
                                                }
                                            >
                                                Rekap 30 hari
                                                <ChevronRight
                                                    className="size-3.5"
                                                    aria-hidden="true"
                                                />
                                                <span className="sr-only">
                                                    {' '}
                                                    untuk {r.student.name}
                                                </span>
                                            </Button>
                                        </div>
                                    </li>
                                ))}
                            </ul>
                        </>
                    )}

                    {rows.last_page > 1 && (
                        <div className="flex items-center justify-between gap-2 px-3 py-3 sm:px-4">
                            <p
                                className="min-w-0 text-[11px] text-muted-foreground tabular-nums sm:text-xs"
                                aria-live="polite"
                            >
                                Halaman{' '}
                                <span className="font-medium text-foreground">
                                    {rows.current_page}
                                </span>{' '}
                                dari {rows.last_page}
                                <span className="hidden sm:inline">
                                    {' '}
                                    · {rows.total} penempatan
                                </span>
                                <span className="sr-only sm:hidden">
                                    , {rows.total} penempatan
                                </span>
                            </p>
                            <Pagination
                                aria-label="Navigasi halaman monitoring"
                                className="mx-0 w-auto shrink-0 justify-end"
                            >
                                <PaginationContent className="flex-nowrap gap-1">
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
                                                className="hidden sm:block"
                                            >
                                                <PaginationEllipsis className="size-8" />
                                            </PaginationItem>
                                        ) : (
                                            <PaginationItem
                                                key={item}
                                                className="hidden sm:block"
                                            >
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
