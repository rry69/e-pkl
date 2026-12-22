import { useEffect, useState } from 'react';
import { Link } from '@inertiajs/react';
import { AlertCircle, ArrowRight, RefreshCw } from 'lucide-react';
import { StatusBadge } from '@/components/kokonutui/status-badge';
import { KpiStatCell } from '@/components/kpi-stat-strip';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
    Card,
    CardContent,
    CardDescription,
    CardHeader,
    CardTitle,
} from '@/components/ui/card';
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
                <div className="border-b px-5 py-4 pr-12 sm:px-6">
                    <DialogHeader className="flex-row items-center gap-3.5 text-left">
                        <span
                            aria-hidden="true"
                            className="grid size-11 shrink-0 place-items-center rounded-full bg-primary/10 text-sm font-bold text-primary"
                        >
                            {initials(currentName)}
                        </span>
                        <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-2">
                                <DialogTitle className="truncate text-lg font-bold tracking-tight text-foreground">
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
                            <DialogDescription className="mt-2 flex flex-wrap items-center gap-1.5 text-xs tabular-nums">
                                {activePayload ? (
                                    <>
                                        <span className="inline-flex items-center rounded-md border border-border/60 bg-muted/40 px-2 py-0.5 font-mono text-[11px] text-muted-foreground">
                                            NIS{' '}
                                            {
                                                activePayload.placement.student
                                                    .nis
                                            }
                                        </span>
                                        <span className="inline-flex items-center rounded-md border border-border/60 bg-muted/40 px-2 py-0.5 text-[11px] text-muted-foreground">
                                            {activePayload.placement.student
                                                .classroom?.name ?? 'Kelas'}
                                        </span>
                                        <span className="inline-flex items-center rounded-md border border-border/60 bg-muted/40 px-2 py-0.5 text-[11px] text-muted-foreground">
                                            {activePayload.placement.student
                                                .major?.name ?? 'Jurusan'}
                                        </span>
                                        <span className="inline-flex items-center rounded-md border border-border/80 bg-background px-2 py-0.5 text-[11px] font-medium text-foreground shadow-2xs">
                                            Rekap 30 hari s/d{' '}
                                            {formatShortDate(date)}
                                        </span>
                                    </>
                                ) : (
                                    <span className="text-muted-foreground">
                                        Memuat rincian rekap kehadiran 30 hari…
                                    </span>
                                )}
                            </DialogDescription>
                        </div>
                    </DialogHeader>
                </div>

                {/* Konten Scrollable */}
                <div className="min-h-0 flex-1 space-y-5 overflow-y-auto px-5 py-5 sm:px-6">
                    {loading && !activePayload && (
                        <div
                            aria-busy="true"
                            className="space-y-5"
                            role="status"
                        >
                            <span className="sr-only">
                                Memuat data rekap 30 hari…
                            </span>
                            <div className="space-y-4 rounded-xl border p-5">
                                <Skeleton className="h-5 w-48" />
                                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                                    <Skeleton className="h-14 w-full" />
                                    <Skeleton className="h-14 w-full" />
                                    <Skeleton className="h-14 w-full" />
                                    <Skeleton className="h-14 w-full" />
                                </div>
                            </div>
                            <div className="space-y-3 rounded-xl border p-4">
                                <Skeleton className="h-16 w-full" />
                                <Skeleton className="h-2.5 w-full rounded-full" />
                            </div>
                            <div className="space-y-3 rounded-xl border p-5">
                                <Skeleton className="h-6 w-52" />
                                <Skeleton className="h-44 w-full" />
                            </div>
                        </div>
                    )}

                    {failed && (
                        <Alert variant="destructive">
                            <AlertCircle className="size-4" />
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
                                    <RefreshCw className="size-3" />
                                    Coba lagi
                                </Button>
                            </AlertDescription>
                        </Alert>
                    )}

                    {activePayload && (
                        <>
                            {/* Rincian Penempatan PKL (Tanpa Icon, Minimalis) */}
                            <div className="rounded-lg border bg-muted/20 p-4">
                                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4 lg:divide-x lg:divide-border">
                                    <div className="space-y-1 lg:pr-4">
                                        <p className="text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">
                                            Tempat Magang (DUDI)
                                        </p>
                                        <p className="text-sm font-semibold text-foreground">
                                            {activePayload.placement.place.name}
                                        </p>
                                        {activePayload.placement.place
                                            .address && (
                                            <p className="line-clamp-1 text-xs text-muted-foreground">
                                                {
                                                    activePayload.placement
                                                        .place.address
                                                }
                                            </p>
                                        )}
                                    </div>

                                    <div className="space-y-1 lg:px-4">
                                        <p className="text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">
                                            Guru Pembimbing
                                        </p>
                                        <p className="text-sm font-medium text-foreground">
                                            {activePayload.placement.teacher
                                                ?.name ?? '—'}
                                        </p>
                                        <p className="text-xs text-muted-foreground">
                                            Pembimbing Sekolah
                                        </p>
                                    </div>

                                    <div className="space-y-1 lg:px-4">
                                        <p className="text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">
                                            Pembimbing Lapangan
                                        </p>
                                        <p className="text-sm font-medium text-foreground">
                                            {activePayload.placement.supervisor
                                                ?.name ?? '—'}
                                        </p>
                                        <p className="text-xs text-muted-foreground">
                                            Mentor Industri
                                        </p>
                                    </div>

                                    <div className="space-y-1 lg:pl-4">
                                        <p className="text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">
                                            Periode PKL
                                        </p>
                                        <p className="text-sm font-medium text-foreground tabular-nums">
                                            {formatPeriodDate(
                                                activePayload.placement
                                                    .start_date,
                                            )}{' '}
                                            –{' '}
                                            {formatPeriodDate(
                                                activePayload.placement
                                                    .end_date,
                                            )}
                                        </p>
                                        <p className="text-xs text-muted-foreground">
                                            Masa penempatan siswa
                                        </p>
                                    </div>
                                </div>
                            </div>

                            {/* KPI Stat Strip 30 Hari */}
                            <Card className="gap-0 overflow-hidden py-0 shadow-none">
                                <dl className="grid grid-cols-2 gap-px bg-border sm:grid-cols-3 xl:grid-cols-6">
                                    {summaryCards.map((item) => (
                                        <KpiStatCell
                                            key={item.label}
                                            label={item.label}
                                            value={item.value}
                                            note={item.note}
                                            valueClass={item.valueClass}
                                            tip={item.tip}
                                        />
                                    ))}
                                </dl>

                                <div className="space-y-3 border-t p-3 sm:p-4">
                                    <div className="flex flex-wrap items-center justify-between gap-2">
                                        <p className="text-xs font-medium text-muted-foreground">
                                            Komposisi kehadiran 30 hari
                                            pengamatan
                                        </p>
                                        <span className="text-xs text-muted-foreground tabular-nums">
                                            Akumulasi s/d {formatLongDate(date)}
                                        </span>
                                    </div>
                                    <div
                                        role="img"
                                        aria-label={compositionItems
                                            .map((c) => `${c.label} ${c.value}`)
                                            .join(', ')}
                                        className="flex h-2.5 gap-px overflow-hidden rounded-full bg-muted"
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
                                    <p className="text-xs text-muted-foreground">
                                        Hari libur dan akhir pekan dikecualikan
                                        dari perhitungan persentase tingkat
                                        kehadiran siswa.
                                    </p>
                                </div>
                            </Card>

                            {/* Tabel Histori Kehadiran Harian */}
                            <Card className="gap-0 pb-0 shadow-none">
                                <CardHeader className="px-4 pt-4 sm:px-5">
                                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                                        <div>
                                            <CardTitle className="text-base sm:text-lg">
                                                Histori Kehadiran Harian
                                            </CardTitle>
                                            <CardDescription className="mt-1">
                                                Rincian status presensi dan jam
                                                masuk/pulang dalam 30 hari
                                                jendela pengamatan.
                                            </CardDescription>
                                        </div>
                                        <span className="text-xs text-muted-foreground tabular-nums">
                                            Total {activePayload.days.length}{' '}
                                            hari
                                        </span>
                                    </div>
                                </CardHeader>

                                <CardContent className="px-0">
                                    <div className="overflow-x-auto border-t">
                                        <Table className="max-md:block md:min-w-[680px]">
                                            <caption className="sr-only">
                                                Tabel histori presensi harian
                                                siswa PKL
                                            </caption>
                                            <TableHeader className="bg-muted/40 max-md:hidden">
                                                <TableRow className="hover:bg-transparent">
                                                    <TableHead className="h-9 pr-3 pl-4 text-xs font-semibold sm:pl-5">
                                                        Tanggal
                                                    </TableHead>
                                                    <TableHead className="h-9 px-3 text-xs font-semibold">
                                                        Status kehadiran
                                                    </TableHead>
                                                    <TableHead className="h-9 px-3 text-xs font-semibold">
                                                        <span className="inline-flex items-center gap-1">
                                                            Jam presensi
                                                            <span className="font-normal text-muted-foreground/70">
                                                                (masuk → pulang)
                                                            </span>
                                                        </span>
                                                    </TableHead>
                                                    <TableHead className="h-9 pr-4 pl-3 text-xs font-semibold sm:pr-5">
                                                        Catatan / keterangan
                                                    </TableHead>
                                                </TableRow>
                                            </TableHeader>
                                            <TableBody className="max-md:block">
                                                {activePayload.days.length ===
                                                0 ? (
                                                    <TableRow className="max-md:block">
                                                        <TableCell
                                                            colSpan={4}
                                                            className="py-10 text-center text-sm text-muted-foreground max-md:block"
                                                        >
                                                            Tidak ada data
                                                            kehadiran untuk
                                                            periode ini.
                                                        </TableCell>
                                                    </TableRow>
                                                ) : (
                                                    activePayload.days.map(
                                                        (d) => {
                                                            const {
                                                                day,
                                                                dateFormatted,
                                                                isWeekend,
                                                            } =
                                                                formatDayAndDate(
                                                                    d.date,
                                                                );
                                                            const isCurrentDate =
                                                                d.date === date;

                                                            return (
                                                                <TableRow
                                                                    key={d.date}
                                                                    className={cn(
                                                                        'hover:bg-muted/40 max-md:block max-md:border-b max-md:border-border max-md:px-4 max-md:py-3',
                                                                        isCurrentDate &&
                                                                            'bg-primary/[0.03] dark:bg-primary/[0.05]',
                                                                        isWeekend &&
                                                                            'opacity-80',
                                                                    )}
                                                                >
                                                                    <TableCell className="py-2.5 pr-3 pl-4 text-sm tabular-nums max-md:grid max-md:grid-cols-[4rem_minmax(0,1fr)] max-md:items-start max-md:gap-x-3 max-md:px-0 max-md:py-1 max-md:whitespace-normal sm:pl-5">
                                                                        <span className="text-xs font-medium text-muted-foreground md:hidden">
                                                                            Tanggal
                                                                        </span>
                                                                        <div className="flex min-w-0 flex-wrap items-center gap-2">
                                                                            <Badge
                                                                                variant="outline"
                                                                                className={cn(
                                                                                    'w-11 justify-center text-[10px] font-semibold uppercase',
                                                                                    isWeekend
                                                                                        ? 'border-muted-foreground/30 text-muted-foreground'
                                                                                        : 'border-primary/20 bg-primary/5 text-primary',
                                                                                )}
                                                                            >
                                                                                {
                                                                                    day
                                                                                }
                                                                            </Badge>
                                                                            <span className="font-medium">
                                                                                {
                                                                                    dateFormatted
                                                                                }
                                                                            </span>
                                                                            {isCurrentDate && (
                                                                                <span className="rounded-full bg-primary/10 px-1.5 py-0.5 text-[10px] font-medium text-primary">
                                                                                    Dipilih
                                                                                </span>
                                                                            )}
                                                                        </div>
                                                                    </TableCell>

                                                                    <TableCell className="px-3 py-2.5 max-md:grid max-md:grid-cols-[4rem_minmax(0,1fr)] max-md:items-start max-md:gap-x-3 max-md:px-0 max-md:py-1 max-md:whitespace-normal">
                                                                        <span className="text-xs font-medium text-muted-foreground md:hidden">
                                                                            Status
                                                                        </span>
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

                                                                    <TableCell className="px-3 py-2.5 text-sm tabular-nums max-md:grid max-md:grid-cols-[4rem_minmax(0,1fr)] max-md:items-start max-md:gap-x-3 max-md:px-0 max-md:py-1 max-md:whitespace-normal">
                                                                        <span className="text-xs font-medium text-muted-foreground md:hidden">
                                                                            Jam
                                                                        </span>
                                                                        <div className="min-w-0">
                                                                            {d.check_in_at ||
                                                                            d.check_out_at ? (
                                                                                <div className="flex flex-wrap items-center gap-1.5">
                                                                                    <span className="font-medium">
                                                                                        {d.check_in_at ??
                                                                                            '–'}
                                                                                    </span>
                                                                                    <ArrowRight
                                                                                        className="size-3 shrink-0 text-muted-foreground/50"
                                                                                        aria-hidden="true"
                                                                                    />
                                                                                    <span className="font-medium">
                                                                                        {d.check_out_at ??
                                                                                            '–'}
                                                                                    </span>
                                                                                </div>
                                                                            ) : (
                                                                                <span className="text-muted-foreground">
                                                                                    —
                                                                                </span>
                                                                            )}
                                                                        </div>
                                                                    </TableCell>

                                                                    <TableCell className="py-2.5 pr-4 pl-3 text-xs text-muted-foreground max-md:grid max-md:grid-cols-[4rem_minmax(0,1fr)] max-md:items-start max-md:gap-x-3 max-md:px-0 max-md:py-1 max-md:whitespace-normal sm:pr-5">
                                                                        <span className="text-xs font-medium text-muted-foreground md:hidden">
                                                                            Catatan
                                                                        </span>
                                                                        <div className="min-w-0">
                                                                            {d.note ? (
                                                                                <span className="text-foreground/90">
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
                                                        },
                                                    )
                                                )}
                                            </TableBody>
                                        </Table>
                                    </div>
                                </CardContent>
                            </Card>
                        </>
                    )}
                </div>

                {/* Footer Modal */}
                <DialogFooter className="flex flex-row items-center justify-end gap-2 border-t bg-muted/20 px-5 py-3 sm:px-6">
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
