import { useEffect, useState } from 'react';
import { Link } from '@inertiajs/react';
import { ArrowRight, RefreshDouble, WarningCircle } from 'iconoir-react';
import { StatusBadge } from '@/components/kokonutui/status-badge';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import { Skeleton } from '@/components/ui/skeleton';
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
import { cn } from '@/lib/utils';

type Student = {
    id: number;
    name: string;
    nis: string;
    classroom?: { name: string } | null;
    major?: { name: string } | null;
};

type Place = {
    id: number;
    name: string;
    address?: string | null;
    radius_m?: number;
};

type UserBrief = {
    id: number;
    name: string;
};

type Placement = {
    id: number;
    status: string;
    start_date: string;
    end_date: string;
    student: Student;
    place: Place;
    teacher: UserBrief | null;
    supervisor: UserBrief | null;
};

type DayItem = {
    date: string;
    status: string;
    status_label: string;
    badge_variant: string;
    check_in_at: string | null;
    check_out_at: string | null;
    note: string | null;
};

type DetailPayload = {
    date: string;
    placement: Placement;
    days: DayItem[];
    summary: {
        hadir: number;
        terlambat: number;
        izin: number;
        sakit: number;
        alpha: number;
    };
    canDecide: boolean;
};

type Tone = 'active' | 'warning' | 'danger' | 'inactive';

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
    di_luar_periode: 'inactive',
};

const placementStatusTone: Record<string, Tone> = {
    aktif: 'active',
    selesai: 'active',
    diajukan: 'warning',
    ditolak: 'danger',
    ditarik: 'inactive',
};

const formatShortDate = (val: string): string => {
    if (!val) return '-';
    const clean = val.slice(0, 10);
    const [y, m, d] = clean.split('-');
    return `${d}/${m}/${y}`;
};

const formatLongDate = (val: string): string => {
    if (!val) return '-';
    return new Intl.DateTimeFormat('id-ID', {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
    }).format(new Date(`${val.slice(0, 10)}T00:00:00`));
};

const formatPeriodDate = (val: string): string => {
    if (!val) return '-';
    const d = new Date(`${val.slice(0, 10)}T00:00:00`);
    return new Intl.DateTimeFormat('id-ID', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
    }).format(d);
};

const formatDayAndDate = (
    val: string,
): { day: string; dateFormatted: string; isWeekend: boolean } => {
    if (!val) return { day: '-', dateFormatted: '-', isWeekend: false };
    const d = new Date(`${val.slice(0, 10)}T00:00:00`);
    const dayOfWeek = d.getDay();
    const isWeekend = dayOfWeek === 0 || dayOfWeek === 6;
    const day = new Intl.DateTimeFormat('id-ID', { weekday: 'short' }).format(
        d,
    );
    const dateFormatted = new Intl.DateTimeFormat('id-ID', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
    }).format(d);
    return { day, dateFormatted, isWeekend };
};

const initials = (name: string): string =>
    name
        .split(' ')
        .filter(Boolean)
        .slice(0, 2)
        .map((word) => word[0])
        .join('')
        .toUpperCase();

export interface MonitoringDetailDialogProps {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    placementId: number | null;
    studentName?: string;
    date: string;
    canDecide?: boolean;
}

export function MonitoringDetailDialog({
    open,
    onOpenChange,
    placementId,
    studentName = '',
    date,
    canDecide = false,
}: MonitoringDetailDialogProps) {
    const [data, setData] = useState<DetailPayload | null>(null);
    const [loading, setLoading] = useState(false);
    const [failed, setFailed] = useState(false);
    const [retry, setRetry] = useState(0);

    // Simpan snapshot data agar tidak pop saat animasi modal menutup
    const [lastData, setLastData] = useState<DetailPayload | null>(null);

    useEffect(() => {
        if (!open || !placementId) {
            return;
        }

        const controller = new AbortController();
        setLoading(true);
        setFailed(false);

        fetch(`/monitoring/${placementId}/detail?date=${date}`, {
            headers: { Accept: 'application/json' },
            credentials: 'same-origin',
            signal: controller.signal,
        })
            .then((res) => {
                if (!res.ok) {
                    throw new Error(`HTTP ${res.status}`);
                }
                return res.json() as Promise<DetailPayload>;
            })
            .then((payload) => {
                setData(payload);
                setLastData(payload);
                setLoading(false);
            })
            .catch((err: unknown) => {
                if (
                    !(err instanceof DOMException && err.name === 'AbortError')
                ) {
                    setFailed(true);
                    setLoading(false);
                }
            });

        return () => controller.abort();
    }, [open, placementId, date, retry]);

    const activePayload = open ? data : lastData;
    const currentName =
        activePayload?.placement?.student?.name || studentName || 'Siswa';

    const liburCount =
        activePayload?.days?.filter((d) => d.status === 'libur').length ?? 0;
    const totalDays = activePayload?.days?.length ?? 0;
    const workDays = Math.max(totalDays - liburCount, 0);
    const attendedDays =
        (activePayload?.summary?.hadir ?? 0) +
        (activePayload?.summary?.terlambat ?? 0);
    const attendanceRate =
        workDays > 0 ? Math.round((attendedDays / workDays) * 100) : 0;

    const summaryCards: Array<{
        label: string;
        value: number | string;
        note: string;
        valueClass?: string;
        tip: string;
    }> = activePayload
        ? [
              {
                  label: 'Tingkat kehadiran',
                  value: `${attendanceRate}%`,
                  note: `${attendedDays} dari ${workDays} hari kerja`,
                  tip: 'Persentase kehadiran dihitung dari total hari kerja (tidak termasuk hari libur).',
              },
              {
                  label: 'Hadir tepat',
                  value: activePayload.summary.hadir,
                  note: `${Math.round((activePayload.summary.hadir / Math.max(totalDays, 1)) * 100)}% dari 30 hari`,
                  tip: 'Presensi masuk dan pulang lengkap serta tepat waktu.',
              },
              {
                  label: 'Terlambat',
                  value: activePayload.summary.terlambat,
                  note: 'Dihitung hadir',
                  valueClass:
                      activePayload.summary.terlambat > 0
                          ? 'text-amber-600 dark:text-amber-400'
                          : undefined,
                  tip: 'Check-in melewati jam masuk yang ditentukan, tetap dihitung hadir.',
              },
              {
                  label: 'Izin & Sakit',
                  value:
                      activePayload.summary.izin + activePayload.summary.sakit,
                  note: `${activePayload.summary.izin} izin, ${activePayload.summary.sakit} sakit`,
                  tip: 'Pengajuan dispensasi izin atau sakit yang telah disetujui.',
              },
              {
                  label: 'Alpha / Masalah',
                  value: activePayload.summary.alpha,
                  note: 'Termasuk luar radius',
                  valueClass:
                      activePayload.summary.alpha > 0
                          ? 'text-rose-600 dark:text-rose-400'
                          : undefined,
                  tip: 'Tidak hadir tanpa keterangan atau presensi terdeteksi di luar radius lokasi PKL.',
              },
              {
                  label: 'Hari Libur',
                  value: liburCount,
                  note: 'Sabtu / Minggu / Libur',
                  valueClass: 'text-muted-foreground',
                  tip: 'Hari libur operasional atau akhir pekan tanpa kewajiban presensi.',
              },
          ]
        : [];

    const compositionItems = activePayload
        ? [
              {
                  label: 'Hadir tepat',
                  value: activePayload.summary.hadir,
                  bar: 'bg-emerald-500',
              },
              {
                  label: 'Terlambat',
                  value: activePayload.summary.terlambat,
                  bar: 'bg-amber-500',
              },
              {
                  label: 'Izin & Sakit',
                  value:
                      activePayload.summary.izin + activePayload.summary.sakit,
                  bar: 'bg-sky-500',
              },
              {
                  label: 'Alpha',
                  value: activePayload.summary.alpha,
                  bar: 'bg-rose-500',
              },
              {
                  label: 'Libur',
                  value: liburCount,
                  bar: 'bg-muted-foreground/30',
              },
          ]
        : [];

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="flex max-h-[92vh] flex-col gap-0 overflow-hidden p-0 duration-300 sm:max-w-4xl lg:max-w-5xl">
                {/* Header Modal */}
                <DialogHeader className="flex-row items-center gap-3 border-b border-border/60 px-4 py-3 pr-11 text-left sm:px-5">
                    <span
                        aria-hidden="true"
                        className="grid size-9 shrink-0 place-items-center rounded-full bg-primary/10 text-xs font-semibold text-primary"
                    >
                        {initials(currentName)}
                    </span>
                    <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                            <DialogTitle className="truncate text-base font-semibold tracking-tight text-foreground">
                                {currentName}
                            </DialogTitle>
                            {activePayload && (
                                <StatusBadge
                                    status={
                                        placementStatusTone[
                                            activePayload.placement.status
                                        ] ?? 'inactive'
                                    }
                                    label={`Penempatan ${activePayload.placement.status}`}
                                />
                            )}
                        </div>
                        <DialogDescription className="mt-1 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[11px] text-muted-foreground tabular-nums">
                            {activePayload ? (
                                <>
                                    <span className="font-mono">
                                        NIS{' '}
                                        {activePayload.placement.student.nis}
                                    </span>
                                    <span
                                        aria-hidden="true"
                                        className="text-muted-foreground/40"
                                    >
                                        ·
                                    </span>
                                    <span>
                                        {activePayload.placement.student
                                            .classroom?.name ?? 'Kelas'}
                                    </span>
                                    <span
                                        aria-hidden="true"
                                        className="text-muted-foreground/40"
                                    >
                                        ·
                                    </span>
                                    <span>
                                        {activePayload.placement.student.major
                                            ?.name ?? 'Jurusan'}
                                    </span>
                                    <span
                                        aria-hidden="true"
                                        className="text-muted-foreground/40"
                                    >
                                        ·
                                    </span>
                                    <span>
                                        Rekap 30 hari s/d{' '}
                                        {formatShortDate(date)}
                                    </span>
                                </>
                            ) : (
                                <span>
                                    Memuat rincian rekap kehadiran 30 hari…
                                </span>
                            )}
                        </DialogDescription>
                    </div>
                </DialogHeader>

                {/* Konten Scrollable */}
                <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-4 py-4 sm:px-5">
                    {loading && !activePayload && (
                        <div
                            aria-busy="true"
                            className="space-y-4"
                            role="status"
                        >
                            <span className="sr-only">
                                Memuat data rekap 30 hari…
                            </span>
                            <div className="space-y-3 rounded-lg bg-muted/30 p-4">
                                <Skeleton className="h-4 w-48" />
                                <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                                    <Skeleton className="h-12 w-full" />
                                    <Skeleton className="h-12 w-full" />
                                    <Skeleton className="h-12 w-full" />
                                    <Skeleton className="h-12 w-full" />
                                </div>
                            </div>
                            <div className="space-y-3 rounded-lg bg-muted/30 p-4">
                                <Skeleton className="h-14 w-full" />
                                <Skeleton className="h-3 w-full rounded-full" />
                            </div>
                            <div className="space-y-2.5">
                                <Skeleton className="h-5 w-52" />
                                <Skeleton className="h-44 w-full" />
                            </div>
                        </div>
                    )}

                    {failed && (
                        <Alert variant="destructive">
                            <WarningCircle className="size-4" />
                            <AlertTitle>Gagal memuat rekap 30 hari</AlertTitle>
                            <AlertDescription className="mt-2 flex items-center gap-3">
                                <span>
                                    Terjadi kesalahan saat mengambil rincian
                                    data presensi siswa.
                                </span>
                                <Button
                                    type="button"
                                    variant="outline"
                                    size="sm"
                                    className="h-7 gap-1.5 text-xs"
                                    onClick={() => setRetry((r) => r + 1)}
                                >
                                    <RefreshDouble className="size-3" />
                                    Coba lagi
                                </Button>
                            </AlertDescription>
                        </Alert>
                    )}

                    {activePayload && (
                        <>
                            {/* Rincian Penempatan PKL */}
                            <section className="rounded-lg bg-muted/30 px-3.5 py-3">
                                <dl className="grid grid-cols-1 gap-x-5 gap-y-2.5 sm:grid-cols-2 lg:grid-cols-4">
                                    <div className="min-w-0">
                                        <dt className="text-[10px] font-semibold tracking-wider text-muted-foreground uppercase">
                                            Tempat Magang (DUDI)
                                        </dt>
                                        <dd className="mt-0.5 text-[13px] leading-snug font-semibold text-foreground">
                                            {activePayload.placement.place.name}
                                            {activePayload.placement.place
                                                .address && (
                                                <span className="mt-0.5 block text-[11px] leading-snug font-normal text-muted-foreground">
                                                    {
                                                        activePayload.placement
                                                            .place.address
                                                    }
                                                </span>
                                            )}
                                        </dd>
                                    </div>

                                    <div className="min-w-0">
                                        <dt className="text-[10px] font-semibold tracking-wider text-muted-foreground uppercase">
                                            Guru Pembimbing
                                        </dt>
                                        <dd className="mt-0.5 text-[13px] leading-snug font-medium text-foreground">
                                            {activePayload.placement.teacher
                                                ?.name ?? '—'}
                                        </dd>
                                        <dd className="text-[11px] leading-snug text-muted-foreground">
                                            Pembimbing Sekolah
                                        </dd>
                                    </div>

                                    <div className="min-w-0">
                                        <dt className="text-[10px] font-semibold tracking-wider text-muted-foreground uppercase">
                                            Pembimbing Lapangan
                                        </dt>
                                        <dd className="mt-0.5 text-[13px] leading-snug font-medium text-foreground">
                                            {activePayload.placement.supervisor
                                                ?.name ?? '—'}
                                        </dd>
                                        <dd className="text-[11px] leading-snug text-muted-foreground">
                                            Mentor Industri
                                        </dd>
                                    </div>

                                    <div className="min-w-0">
                                        <dt className="text-[10px] font-semibold tracking-wider text-muted-foreground uppercase">
                                            Periode PKL
                                        </dt>
                                        <dd className="mt-0.5 text-[13px] leading-snug font-medium text-foreground tabular-nums">
                                            {formatPeriodDate(
                                                activePayload.placement
                                                    .start_date,
                                            )}{' '}
                                            –{' '}
                                            {formatPeriodDate(
                                                activePayload.placement
                                                    .end_date,
                                            )}
                                        </dd>
                                        <dd className="text-[11px] leading-snug text-muted-foreground">
                                            Masa penempatan siswa
                                        </dd>
                                    </div>
                                </dl>
                            </section>

                            {/* Statistik & Komposisi Kehadiran 30 Hari */}
                            <section className="rounded-lg bg-muted/30 px-3.5 py-3">
                                <dl className="grid grid-cols-2 gap-x-4 gap-y-3 sm:grid-cols-3 xl:grid-cols-6">
                                    {summaryCards.map((item) => (
                                        <div
                                            key={item.label}
                                            className="min-w-0"
                                        >
                                            <dt className="text-[10px] font-semibold tracking-wider text-muted-foreground uppercase">
                                                <Tooltip>
                                                    <TooltipTrigger asChild>
                                                        <span
                                                            tabIndex={0}
                                                            className="cursor-help"
                                                        >
                                                            {item.label}
                                                        </span>
                                                    </TooltipTrigger>
                                                    <TooltipContent side="top">
                                                        <span className="block max-w-xs">
                                                            {item.tip}
                                                        </span>
                                                    </TooltipContent>
                                                </Tooltip>
                                            </dt>
                                            <dd className="mt-1">
                                                <span
                                                    className={cn(
                                                        'block text-lg leading-none font-semibold tracking-tight tabular-nums',
                                                        item.valueClass,
                                                    )}
                                                >
                                                    {item.value}
                                                </span>
                                                <span className="mt-1 block text-[11px] leading-snug text-muted-foreground">
                                                    {item.note}
                                                </span>
                                            </dd>
                                        </div>
                                    ))}
                                </dl>

                                <div className="mt-3 border-t border-border/60 pt-3">
                                    <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                                        <p className="text-[11px] font-medium text-muted-foreground">
                                            Komposisi kehadiran 30 hari
                                            pengamatan
                                        </p>
                                        <span className="text-[11px] text-muted-foreground tabular-nums">
                                            Akumulasi s/d {formatLongDate(date)}
                                        </span>
                                    </div>
                                    <div
                                        role="img"
                                        aria-label={compositionItems
                                            .map((c) => `${c.label} ${c.value}`)
                                            .join(', ')}
                                        className="mt-2 flex h-3 gap-px overflow-hidden rounded-full bg-muted"
                                    >
                                        {compositionItems.map((c, i) =>
                                            c.value > 0 ? (
                                                <span
                                                    key={i}
                                                    className={c.bar}
                                                    style={{
                                                        width: `${(c.value / Math.max(totalDays, 1)) * 100}%`,
                                                    }}
                                                />
                                            ) : null,
                                        )}
                                    </div>
                                    <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1">
                                        {compositionItems.map((c) => (
                                            <span
                                                key={c.label}
                                                className="inline-flex items-center gap-1.5 text-[11px] text-muted-foreground"
                                            >
                                                <span
                                                    aria-hidden="true"
                                                    className={cn(
                                                        'size-2 shrink-0 rounded-full',
                                                        c.bar,
                                                    )}
                                                />
                                                <span>{c.label}</span>
                                                <span className="font-medium text-foreground tabular-nums">
                                                    {c.value}
                                                </span>
                                            </span>
                                        ))}
                                    </div>
                                    <p className="mt-2 text-[11px] leading-relaxed text-muted-foreground">
                                        Hari libur dan akhir pekan dikecualikan
                                        dari perhitungan persentase tingkat
                                        kehadiran siswa.
                                    </p>
                                </div>
                            </section>

                            {/* Tabel Histori Kehadiran Harian */}
                            <section>
                                <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 px-0.5">
                                    <div>
                                        <h3 className="text-sm font-semibold text-foreground">
                                            Histori Kehadiran Harian
                                        </h3>
                                        <p className="mt-0.5 text-[11px] text-muted-foreground">
                                            Rincian status presensi dan jam
                                            masuk/pulang dalam 30 hari jendela
                                            pengamatan.
                                        </p>
                                    </div>
                                    <span className="text-[11px] text-muted-foreground tabular-nums">
                                        Total {activePayload.days.length} hari
                                    </span>
                                </div>

                                <div className="mt-2 hidden md:block">
                                    <Table className="md:min-w-[640px]">
                                        <caption className="sr-only">
                                            Tabel histori presensi harian siswa
                                            PKL
                                        </caption>
                                        <TableHeader className="bg-muted/30">
                                            <TableRow className="border-b border-border/60 hover:bg-transparent">
                                                <TableHead className="h-8 pr-3 pl-3 text-[11px] font-semibold">
                                                    Tanggal
                                                </TableHead>
                                                <TableHead className="h-8 px-3 text-[11px] font-semibold">
                                                    Status kehadiran
                                                </TableHead>
                                                <TableHead className="h-8 px-3 text-[11px] font-semibold">
                                                    <span className="inline-flex items-center gap-1">
                                                        Jam presensi
                                                        <span className="font-normal text-muted-foreground/70">
                                                            (masuk → pulang)
                                                        </span>
                                                    </span>
                                                </TableHead>
                                                <TableHead className="h-8 pr-3 pl-3 text-[11px] font-semibold">
                                                    Catatan / keterangan
                                                </TableHead>
                                            </TableRow>
                                        </TableHeader>
                                        <TableBody>
                                            {activePayload.days.length === 0 ? (
                                                <TableRow>
                                                    <TableCell
                                                        colSpan={4}
                                                        className="py-8 text-center text-xs text-muted-foreground"
                                                    >
                                                        Tidak ada data kehadiran
                                                        untuk periode ini.
                                                    </TableCell>
                                                </TableRow>
                                            ) : (
                                                activePayload.days.map((d) => {
                                                    const {
                                                        day,
                                                        dateFormatted,
                                                        isWeekend,
                                                    } = formatDayAndDate(
                                                        d.date,
                                                    );
                                                    const isCurrentDate =
                                                        d.date === date;

                                                    return (
                                                        <TableRow
                                                            key={d.date}
                                                            className={cn(
                                                                'border-b border-border/50 hover:bg-muted/30',
                                                                isCurrentDate &&
                                                                    'bg-primary/[0.03] dark:bg-primary/[0.05]',
                                                            )}
                                                        >
                                                            <TableCell className="py-2 pr-3 pl-3 text-[13px] tabular-nums">
                                                                <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-0.5">
                                                                    <span
                                                                        className={cn(
                                                                            'w-7 shrink-0 text-[11px] font-semibold tracking-wide uppercase',
                                                                            isWeekend
                                                                                ? 'text-muted-foreground/60'
                                                                                : 'text-muted-foreground',
                                                                        )}
                                                                    >
                                                                        {day}
                                                                    </span>
                                                                    <span className="font-medium text-foreground">
                                                                        {
                                                                            dateFormatted
                                                                        }
                                                                    </span>
                                                                    {isCurrentDate && (
                                                                        <span className="inline-flex items-center gap-1 text-[10px] font-medium text-primary">
                                                                            <span
                                                                                aria-hidden="true"
                                                                                className="size-1.5 rounded-full bg-primary"
                                                                            />
                                                                            Dipilih
                                                                        </span>
                                                                    )}
                                                                </div>
                                                            </TableCell>

                                                            <TableCell className="px-3 py-2">
                                                                <div className="min-w-0">
                                                                    <StatusBadge
                                                                        status={
                                                                            toneByStatus[
                                                                                d
                                                                                    .status
                                                                            ] ??
                                                                            'inactive'
                                                                        }
                                                                        label={
                                                                            d.status_label
                                                                        }
                                                                    />
                                                                </div>
                                                            </TableCell>

                                                            <TableCell className="px-3 py-2 text-[13px] tabular-nums">
                                                                <div className="min-w-0">
                                                                    {d.check_in_at ||
                                                                    d.check_out_at ? (
                                                                        <span className="inline-flex flex-wrap items-center gap-1">
                                                                            <span className="font-medium text-foreground">
                                                                                {d.check_in_at ??
                                                                                    '–'}
                                                                            </span>
                                                                            <ArrowRight
                                                                                className="size-3 shrink-0 text-muted-foreground/60"
                                                                                aria-hidden="true"
                                                                            />
                                                                            <span className="font-medium text-foreground">
                                                                                {d.check_out_at ??
                                                                                    '–'}
                                                                            </span>
                                                                        </span>
                                                                    ) : (
                                                                        <span className="text-muted-foreground">
                                                                            —
                                                                        </span>
                                                                    )}
                                                                </div>
                                                            </TableCell>

                                                            <TableCell className="py-2 pr-3 pl-3 text-[11px] leading-snug text-muted-foreground">
                                                                <div className="min-w-0">
                                                                    {d.note ? (
                                                                        <span className="text-foreground/80">
                                                                            {
                                                                                d.note
                                                                            }
                                                                        </span>
                                                                    ) : d.status ===
                                                                      'libur' ? (
                                                                        <span className="text-muted-foreground/60 italic">
                                                                            Hari
                                                                            libur
                                                                        </span>
                                                                    ) : (
                                                                        <span>
                                                                            —
                                                                        </span>
                                                                    )}
                                                                </div>
                                                            </TableCell>
                                                        </TableRow>
                                                    );
                                                })
                                            )}
                                        </TableBody>
                                    </Table>
                                </div>

                                <ul className="mt-2 grid gap-2 md:hidden">
                                    {activePayload.days.length === 0 ? (
                                        <li className="rounded-xl border border-border/60 bg-card p-3.5 text-center text-xs text-muted-foreground">
                                            Tidak ada data kehadiran untuk
                                            periode ini.
                                        </li>
                                    ) : (
                                        activePayload.days.map((d) => {
                                            const {
                                                day,
                                                dateFormatted,
                                                isWeekend,
                                            } = formatDayAndDate(d.date);
                                            const isCurrentDate =
                                                d.date === date;

                                            return (
                                                <li
                                                    key={d.date}
                                                    className={cn(
                                                        'rounded-xl border border-border/60 bg-card p-3.5',
                                                        isCurrentDate &&
                                                            'border-primary/30 bg-primary/[0.03] dark:bg-primary/[0.05]',
                                                    )}
                                                >
                                                    <div className="flex flex-wrap items-center justify-between gap-2">
                                                        <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-0.5">
                                                            <span
                                                                className={cn(
                                                                    'w-7 shrink-0 text-[11px] font-semibold tracking-wide uppercase',
                                                                    isWeekend
                                                                        ? 'text-muted-foreground/60'
                                                                        : 'text-muted-foreground',
                                                                )}
                                                            >
                                                                {day}
                                                            </span>
                                                            <span className="text-sm font-medium text-foreground">
                                                                {dateFormatted}
                                                            </span>
                                                            {isCurrentDate && (
                                                                <span className="inline-flex items-center gap-1 text-[10px] font-medium text-primary">
                                                                    <span
                                                                        aria-hidden="true"
                                                                        className="size-1.5 rounded-full bg-primary"
                                                                    />
                                                                    Dipilih
                                                                </span>
                                                            )}
                                                        </div>
                                                        <StatusBadge
                                                            status={
                                                                toneByStatus[
                                                                    d.status
                                                                ] ?? 'inactive'
                                                            }
                                                            label={
                                                                d.status_label
                                                            }
                                                            showDot={false}
                                                        />
                                                    </div>
                                                    <dl className="mt-2.5 grid gap-2">
                                                        <div className="min-w-0 rounded-lg bg-muted/30 p-2.5">
                                                            <dt className="text-[10px] font-medium tracking-wide text-muted-foreground uppercase">
                                                                Jam presensi
                                                            </dt>
                                                            <dd className="mt-0.5 text-xs tabular-nums">
                                                                {d.check_in_at ||
                                                                d.check_out_at ? (
                                                                    <span className="inline-flex flex-wrap items-center gap-1">
                                                                        <span className="font-medium text-foreground">
                                                                            {d.check_in_at ??
                                                                                '–'}
                                                                        </span>
                                                                        <ArrowRight
                                                                            className="size-3 shrink-0 text-muted-foreground/60"
                                                                            aria-hidden="true"
                                                                        />
                                                                        <span className="font-medium text-foreground">
                                                                            {d.check_out_at ??
                                                                                '–'}
                                                                        </span>
                                                                    </span>
                                                                ) : (
                                                                    <span className="text-muted-foreground">
                                                                        —
                                                                    </span>
                                                                )}
                                                            </dd>
                                                        </div>
                                                        <div className="min-w-0 rounded-lg bg-muted/30 p-2.5">
                                                            <dt className="text-[10px] font-medium tracking-wide text-muted-foreground uppercase">
                                                                Catatan
                                                            </dt>
                                                            <dd className="mt-0.5 text-[11px] leading-snug text-muted-foreground">
                                                                {d.note ? (
                                                                    <span className="text-foreground/80">
                                                                        {d.note}
                                                                    </span>
                                                                ) : d.status ===
                                                                  'libur' ? (
                                                                    <span className="text-muted-foreground/60 italic">
                                                                        Hari
                                                                        libur
                                                                    </span>
                                                                ) : (
                                                                    <span>
                                                                        —
                                                                    </span>
                                                                )}
                                                            </dd>
                                                        </div>
                                                    </dl>
                                                </li>
                                            );
                                        })
                                    )}
                                </ul>
                            </section>
                        </>
                    )}
                </div>

                {/* Footer Modal */}
                <DialogFooter className="flex flex-row items-center justify-end gap-2 border-t border-border/60 bg-muted/20 px-4 py-2.5 sm:px-5">
                    {(activePayload?.canDecide ?? canDecide) && (
                        <Button
                            asChild
                            variant="outline"
                            size="sm"
                            className="h-8 text-xs"
                        >
                            <Link href="/attendance/review">
                                Review pengajuan
                            </Link>
                        </Button>
                    )}
                    <Button
                        type="button"
                        variant="secondary"
                        size="sm"
                        className="h-8 text-xs"
                        onClick={() => onOpenChange(false)}
                    >
                        Tutup
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}
