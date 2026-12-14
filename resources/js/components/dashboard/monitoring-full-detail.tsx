import { useEffect, useState } from 'react';
import { AlertCircle, CheckCircle2, XCircle } from 'lucide-react';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import {
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from '@/components/ui/table';

type Placement = {
    status: string;
    start_date: string;
    end_date: string;
    student: {
        name: string;
        nis: string;
        classroom?: { name: string } | null;
        major?: { name: string } | null;
    };
    place: { name: string };
    teacher: { name: string } | null;
    supervisor: { name: string } | null;
};

type DayItem = {
    date: string;
    status_label: string;
    badge_variant: string;
    check_in_at: string | null;
    check_out_at: string | null;
    note: string | null;
};

type Payload = {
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

const badgeMap = (variant: string): 'active' | 'inactive' | 'warning' => {
    if (variant === 'success') return 'active';
    if (variant === 'danger') return 'inactive';
    return 'warning';
};

const statusBadgeConfig = {
    active: {
        className:
            'border-emerald-500/20 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400',
        Icon: CheckCircle2,
    },
    inactive: {
        className:
            'border-zinc-500/20 bg-zinc-500/10 text-zinc-600 dark:text-zinc-400',
        Icon: XCircle,
    },
    warning: {
        className:
            'border-amber-500/20 bg-amber-500/10 text-amber-700 dark:text-amber-400',
        Icon: AlertCircle,
    },
} as const;

function DayStatusBadge({
    variant,
    label,
}: {
    variant: string;
    label: string;
}) {
    const config = statusBadgeConfig[badgeMap(variant)];
    const Icon = config.Icon;

    return (
        <Badge
            variant="outline"
            className={`gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium ${config.className}`}
        >
            <Icon aria-hidden="true" />
            {label}
        </Badge>
    );
}

const formatDate = (val: string): string => {
    if (!val) return '-';
    return `${val.slice(8, 10)}/${val.slice(5, 7)}/${val.slice(0, 4)}`;
};

// Seluruh isi halaman /monitoring/{id} dirender di dalam modal dashboard.
// canDecide dilaporkan ke dialog agar tombol Review bisa duduk di footer sticky.
export default function MonitoringFullDetail({
    detailUrl,
    active,
    onCanDecideChange,
}: {
    detailUrl: string;
    active: boolean;
    onCanDecideChange?: (canDecide: boolean) => void;
}) {
    const [data, setData] = useState<Payload | null>(null);
    const [failed, setFailed] = useState(false);
    const [retry, setRetry] = useState(0);

    useEffect(() => {
        onCanDecideChange?.(data?.canDecide ?? false);
    }, [data, onCanDecideChange]);

    // Saat modal ditutup, data terakhir sengaja tidak dibersihkan di sini:
    // Radix mempertahankan konten selama animasi keluar, lalu meng-unmount
    // komponen ini — membersihkan data di tengah animasi membuat modal
    // menyusut mendadak (tampak patah/pop).
    useEffect(() => {
        if (!active || !detailUrl) {
            return;
        }

        const controller = new AbortController();
        setData(null);
        setFailed(false);

        fetch(`${detailUrl}/detail`, {
            headers: { Accept: 'application/json' },
            credentials: 'same-origin',
            signal: controller.signal,
        })
            .then((response) => {
                if (!response.ok) {
                    throw new Error(`HTTP ${response.status}`);
                }
                return response.json() as Promise<Payload>;
            })
            .then(setData)
            .catch((error: unknown) => {
                if (
                    !(
                        error instanceof DOMException &&
                        error.name === 'AbortError'
                    )
                ) {
                    setFailed(true);
                }
            });

        return () => controller.abort();
    }, [active, detailUrl, retry]);

    if (!detailUrl) {
        return null;
    }

    if (failed) {
        return (
            <Alert variant="destructive" className="mt-5">
                <AlertCircle />
                <AlertTitle>Gagal memuat rekap 30 hari.</AlertTitle>
                <AlertDescription>
                    <Button
                        type="button"
                        variant="link"
                        className="h-auto p-0 text-sm"
                        onClick={() => setRetry((value) => value + 1)}
                    >
                        Coba lagi
                    </Button>
                </AlertDescription>
            </Alert>
        );
    }

    if (!data) {
        return (
            <div aria-busy="true" className="mt-5 space-y-5 border-t pt-5">
                <p className="sr-only" role="status">
                    Memuat rekap 30 hari…
                </p>
                <div aria-hidden="true" className="space-y-3">
                    <Skeleton className="h-4 w-44 bg-muted motion-reduce:animate-none" />
                    <Skeleton className="h-2.5 w-full rounded-full bg-muted motion-reduce:animate-none" />
                    <div className="space-y-2">
                        <Skeleton className="h-4 w-2/3 bg-muted motion-reduce:animate-none" />
                        <Skeleton className="h-4 w-1/2 bg-muted motion-reduce:animate-none" />
                        <Skeleton className="h-4 w-3/5 bg-muted motion-reduce:animate-none" />
                    </div>
                </div>
                <div aria-hidden="true" className="space-y-2">
                    <Skeleton className="h-4 w-52 bg-muted motion-reduce:animate-none" />
                    <Skeleton className="h-40 rounded-lg bg-muted motion-reduce:animate-none" />
                </div>
            </div>
        );
    }

    const { placement, summary } = data;
    const summaryRows = [
        {
            label: 'Hadir Tepat Waktu',
            value: summary.hadir,
            dotClassName: 'bg-emerald-500 dark:bg-emerald-400',
            textClassName: 'text-emerald-600 dark:text-emerald-400',
        },
        {
            label: 'Terlambat (Dihitung Hadir)',
            value: summary.terlambat,
            dotClassName: 'bg-amber-500 dark:bg-amber-400',
            textClassName: 'text-amber-600 dark:text-amber-400',
        },
        {
            label: 'Izin',
            value: summary.izin,
            dotClassName: 'bg-sky-500 dark:bg-sky-400',
            textClassName: 'text-sky-600 dark:text-sky-400',
        },
        {
            label: 'Sakit',
            value: summary.sakit,
            dotClassName: 'bg-violet-500 dark:bg-violet-400',
            textClassName: 'text-violet-600 dark:text-violet-400',
        },
        {
            label: 'Alpha (Termasuk Luar Radius)',
            value: summary.alpha,
            dotClassName: 'bg-rose-500 dark:bg-rose-400',
            textClassName: 'text-destructive',
        },
    ];
    const summaryTotal = summaryRows.reduce(
        (total, row) => total + row.value,
        0,
    );
    const placementInfo = [
        { label: 'Tempat Magang', value: placement.place.name },
        {
            label: 'Kelas & Jurusan',
            value: `${placement.student.classroom?.name ?? '-'} - ${placement.student.major?.name ?? '-'}`,
        },
        { label: 'Guru Pembimbing', value: placement.teacher?.name ?? '-' },
        {
            label: 'Pembimbing Lapangan (DUDI)',
            value: placement.supervisor?.name ?? '-',
        },
        {
            label: 'Periode Penempatan',
            value: `${formatDate(placement.start_date)} s/d ${formatDate(placement.end_date)}`,
        },
        { label: 'Status Penempatan', value: placement.status },
    ];

    return (
        <section className="mt-5 animate-in border-t pt-5 duration-200 fade-in-0 motion-reduce:animate-none">
            <div className="grid gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(240px,1fr)]">
                <div className="min-w-0 space-y-6">
                    <div>
                        <h3 className="text-sm font-semibold text-foreground">
                            Rekap Kehadiran 30 Hari
                        </h3>
                        <p className="mt-0.5 text-xs text-muted-foreground">
                            Akumulasi kehadiran sampai {formatDate(data.date)}
                        </p>

                        {summaryTotal > 0 ? (
                            <div
                                aria-hidden="true"
                                className="mt-3 flex h-2.5 w-full overflow-hidden rounded-full bg-muted"
                            >
                                {summaryRows
                                    .filter((row) => row.value > 0)
                                    .map((row) => (
                                        <span
                                            key={row.label}
                                            className={row.dotClassName}
                                            style={{
                                                width: `${(row.value / summaryTotal) * 100}%`,
                                            }}
                                        />
                                    ))}
                            </div>
                        ) : (
                            <p className="mt-3 text-sm text-muted-foreground">
                                Belum ada data kehadiran pada 30 hari terakhir.
                            </p>
                        )}

                        <dl className="mt-3 divide-y text-sm">
                            {summaryRows.map((row) => (
                                <div
                                    key={row.label}
                                    className="flex items-center justify-between gap-6 py-1.5"
                                >
                                    <dt className="flex items-center gap-2 text-muted-foreground">
                                        <span
                                            aria-hidden="true"
                                            className={`size-2 shrink-0 rounded-full ${row.dotClassName}`}
                                        />
                                        {row.label}
                                    </dt>
                                    <dd
                                        className={`font-semibold tabular-nums ${row.textClassName}`}
                                    >
                                        {row.value} hari
                                    </dd>
                                </div>
                            ))}
                        </dl>
                    </div>

                    <div>
                        <h3 className="text-sm font-semibold text-foreground">
                            Tabel Histori Kehadiran Harian
                        </h3>
                        <p className="mt-0.5 text-xs text-muted-foreground">
                            Rincian status hari kerja dalam 30 hari jendela
                            pengamatan
                        </p>
                        <div className="mt-2 max-h-[420px] overflow-auto rounded-lg border">
                            <table className="w-full min-w-[560px] text-sm">
                                <TableHeader className="text-xs">
                                    <TableRow className="text-left text-muted-foreground hover:bg-transparent">
                                        <TableHead className="sticky top-0 z-10 h-auto border-b bg-muted px-3 py-2.5 font-medium">
                                            Tanggal
                                        </TableHead>
                                        <TableHead className="sticky top-0 z-10 h-auto border-b bg-muted px-3 py-2.5 font-medium">
                                            Status
                                        </TableHead>
                                        <TableHead className="sticky top-0 z-10 h-auto border-b bg-muted px-3 py-2.5 font-medium">
                                            Jam Masuk
                                        </TableHead>
                                        <TableHead className="sticky top-0 z-10 h-auto border-b bg-muted px-3 py-2.5 font-medium">
                                            Jam Pulang
                                        </TableHead>
                                        <TableHead className="sticky top-0 z-10 h-auto border-b bg-muted px-3 py-2.5 font-medium">
                                            Catatan / Keterangan
                                        </TableHead>
                                    </TableRow>
                                </TableHeader>
                                <TableBody>
                                    {data.days.map((day) => (
                                        <TableRow
                                            key={day.date}
                                            className="bg-background last:border-0 hover:bg-muted/50"
                                        >
                                            <TableCell className="px-3 py-2.5 font-medium whitespace-normal tabular-nums">
                                                {formatDate(day.date)}
                                            </TableCell>
                                            <TableCell className="px-3 py-2.5 whitespace-normal">
                                                <DayStatusBadge
                                                    variant={day.badge_variant}
                                                    label={day.status_label}
                                                />
                                            </TableCell>
                                            <TableCell className="px-3 py-2.5 whitespace-normal tabular-nums">
                                                {day.check_in_at || '-'}
                                            </TableCell>
                                            <TableCell className="px-3 py-2.5 whitespace-normal tabular-nums">
                                                {day.check_out_at || '-'}
                                            </TableCell>
                                            <TableCell className="px-3 py-2.5 text-xs whitespace-normal text-muted-foreground">
                                                {day.note || '-'}
                                            </TableCell>
                                        </TableRow>
                                    ))}
                                </TableBody>
                            </table>
                        </div>
                    </div>
                </div>

                <aside className="min-w-0 lg:border-l lg:pl-6">
                    <h3 className="text-sm font-semibold text-foreground">
                        Informasi penempatan
                    </h3>
                    <dl className="mt-2 divide-y border-y text-sm">
                        {placementInfo.map((item) => (
                            <div key={item.label} className="py-2.5">
                                <dt className="text-xs text-muted-foreground">
                                    {item.label}
                                </dt>
                                <dd className="mt-0.5 font-medium text-foreground capitalize">
                                    {item.value}
                                </dd>
                            </div>
                        ))}
                    </dl>
                </aside>
            </div>
        </section>
    );
}
