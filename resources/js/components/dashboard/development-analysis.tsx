import { useState, type FormEvent } from 'react';
import { Link, router } from '@inertiajs/react';
import {
    ChevronLeft,
    ChevronRight,
    Filter,
    TrendingDown,
    TrendingUp,
} from 'lucide-react';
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

export type DevelopmentWeek = {
    week_start: string;
    expected_days: number;
    present_days: number;
    rate: number | null;
    validated_journals: number;
    created_journals: number;
};

export type DevelopmentMini = {
    placement_id: number;
    student_name: string;
    delta_pp: number | null;
};

export type DevelopmentRow = {
    placement_id: number;
    student: { id: number | null; name: string; nis: string | null };
    place: { id: number; name: string };
    placement_status: string;
    assessment_label: string;
    trend: 'membaik' | 'stabil' | 'menurun' | 'data_belum_cukup';
    trend_label: string;
    delta_pp: number | null;
    current_week: {
        week_start: string;
        rate: number | null;
        present_days: number;
        expected_days: number;
        alpha_days: number;
        journals_validated: number;
    } | null;
    previous_week: {
        week_start: string;
        rate: number | null;
        present_days: number;
        expected_days: number;
        alpha_days: number;
        journals_validated: number;
    } | null;
    reasons: string[];
    detail_url: string | null;
};

export type DevelopmentData = {
    range_start: string;
    range_end: string;
    filters: {
        start: string;
        end: string;
        search: string;
        trend: string | null;
        page: number;
    };
    summary: {
        counts: Record<string, number>;
        total: number;
        decreasing: DevelopmentMini[];
        improving: DevelopmentMini[];
    };
    weeks: DevelopmentWeek[];
    participants: {
        data: DevelopmentRow[];
        current_page: number;
        last_page: number;
        per_page: number;
        total: number;
    };
};

const trendStyle: Record<DevelopmentRow['trend'], string> = {
    menurun:
        'bg-rose-100 text-rose-700 ring-rose-600/20 dark:bg-rose-950/40 dark:text-rose-400',
    membaik:
        'bg-emerald-100 text-emerald-700 ring-emerald-600/20 dark:bg-emerald-950/40 dark:text-emerald-400',
    stabil: 'bg-sky-100 text-sky-700 ring-sky-600/20 dark:bg-sky-950/40 dark:text-sky-400',
    data_belum_cukup:
        'bg-amber-100 text-amber-700 ring-amber-600/20 dark:bg-amber-950/40 dark:text-amber-400',
};

const formatDay = (val: string): string =>
    `${val.slice(8, 10)}/${val.slice(5, 7)}`;

const barColor = (rate: number): string =>
    rate >= 80 ? 'bg-emerald-500' : rate >= 60 ? 'bg-amber-500' : 'bg-rose-500';

export default function DevelopmentAnalysis({
    development,
    own = false,
}: {
    development: DevelopmentData;
    own?: boolean;
}) {
    const [search, setSearch] = useState(development.filters.search);
    const [trend, setTrend] = useState(development.filters.trend ?? 'all');
    const [start, setStart] = useState(development.filters.start);
    const [end, setEnd] = useState(development.filters.end);

    const apply = (nextPage = 1, overrides: Record<string, string> = {}) => {
        router.get(
            '/dashboard',
            {
                analysis_start: overrides.start ?? start,
                analysis_end: overrides.end ?? end,
                analysis_search: overrides.search ?? search,
                analysis_trend:
                    overrides.trend ?? (trend === 'all' ? '' : trend),
                analysis_page: nextPage,
            },
            { preserveScroll: true },
        );
    };

    const handleFilter = (e: FormEvent) => {
        e.preventDefault();
        apply(1);
    };

    const { summary, weeks, participants } = development;
    const hasChartData = weeks.some((week) => week.rate !== null);
    const maxValidated = Math.max(
        1,
        ...weeks.map((week) => week.validated_journals),
    );

    return (
        <Card id="analisis-perkembangan" className="scroll-mt-6">
            <CardHeader className="pb-3">
                <CardTitle className="text-base">
                    {own
                        ? 'Analisis Perkembangan Saya'
                        : 'Analisis Perkembangan Peserta'}
                </CardTitle>
                <CardDescription>
                    Tren kehadiran mingguan memakai hari kerja efektif yang
                    sudah jatuh tempo. Minggu berjalan belum dibandingkan sampai
                    tuntas, dan peserta baru tidak langsung disebut menurun. Ini
                    berbeda dari Kehadiran di monitoring yang memakai presensi
                    tercatat.
                </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
                <div className="flex flex-wrap gap-2 text-xs">
                    <Badge variant="secondary" className="tabular-nums">
                        Menurun: {summary.counts.menurun ?? 0}
                    </Badge>
                    <Badge variant="secondary" className="tabular-nums">
                        Membaik: {summary.counts.membaik ?? 0}
                    </Badge>
                    <Badge variant="secondary" className="tabular-nums">
                        Stabil: {summary.counts.stabil ?? 0}
                    </Badge>
                    <Badge variant="secondary" className="tabular-nums">
                        Data belum cukup: {summary.counts.data_belum_cukup ?? 0}
                    </Badge>
                </div>

                {hasChartData ? (
                    <div className="space-y-2">
                        <div
                            className="flex h-28 items-end gap-2 overflow-x-auto"
                            aria-hidden="true"
                        >
                            {weeks.map((week) => (
                                <div
                                    key={week.week_start}
                                    className="flex min-w-10 flex-1 flex-col items-center justify-end gap-1"
                                    title={`Mulai ${week.week_start}: ${week.rate !== null ? `${week.rate}% (${week.present_days}/${week.expected_days} hari kerja)` : 'belum cukup data'} • Jurnal tervalidasi ${week.validated_journals}`}
                                >
                                    {week.rate !== null ? (
                                        <span className="text-[11px] font-medium tabular-nums">
                                            {week.rate}%
                                        </span>
                                    ) : (
                                        <span className="text-[11px] text-muted-foreground">
                                            —
                                        </span>
                                    )}
                                    <div className="flex h-20 w-full items-end justify-center rounded-t bg-muted/50">
                                        {week.rate !== null && (
                                            <div
                                                className={`w-2/3 rounded-t ${barColor(week.rate)}`}
                                                style={{
                                                    height: `${Math.max(4, week.rate)}%`,
                                                }}
                                            />
                                        )}
                                    </div>
                                    <span className="text-[11px] whitespace-nowrap text-muted-foreground">
                                        {formatDay(week.week_start)}
                                    </span>
                                    <span
                                        className="text-[11px] tabular-nums"
                                        title="Jurnal tervalidasi minggu ini"
                                    >
                                        {week.validated_journals}/{maxValidated}
                                    </span>
                                </div>
                            ))}
                        </div>
                        <p className="text-xs text-muted-foreground">
                            Batang: persentase kehadiran mingguan — hadir,
                            terlambat, atau cuti disetujui per hari kerja
                            efektif yang sudah jatuh tempo. Angka kecil di bawah
                            tanggal: jurnal tervalidasi minggu tersebut.
                        </p>
                    </div>
                ) : (
                    <p className="rounded-lg border border-dashed px-4 py-6 text-center text-sm text-muted-foreground">
                        Belum ada minggu dengan hari kerja efektif pada rentang
                        ini — tren belum dapat dibandingkan.
                    </p>
                )}

                {!own &&
                    (summary.decreasing.length > 0 ||
                        summary.improving.length > 0) && (
                        <div className="grid gap-3 sm:grid-cols-2">
                            {summary.decreasing.length > 0 && (
                                <div className="rounded-lg border border-rose-200 p-3 dark:border-rose-900">
                                    <p className="flex items-center gap-1.5 text-xs font-semibold text-rose-700 dark:text-rose-400">
                                        <TrendingDown className="size-3.5" />{' '}
                                        Mengalami penurunan
                                    </p>
                                    <ul className="mt-1.5 space-y-1 text-sm">
                                        {summary.decreasing.map((item) => (
                                            <li
                                                key={item.placement_id}
                                                className="flex justify-between gap-2"
                                            >
                                                <span className="truncate">
                                                    {item.student_name}
                                                </span>
                                                <span className="text-rose-600 tabular-nums dark:text-rose-400">
                                                    {item.delta_pp !== null
                                                        ? `${item.delta_pp} poin`
                                                        : ''}
                                                </span>
                                            </li>
                                        ))}
                                    </ul>
                                </div>
                            )}
                            {summary.improving.length > 0 && (
                                <div className="rounded-lg border border-emerald-200 p-3 dark:border-emerald-900">
                                    <p className="flex items-center gap-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                                        <TrendingUp className="size-3.5" />{' '}
                                        Mengalami peningkatan
                                    </p>
                                    <ul className="mt-1.5 space-y-1 text-sm">
                                        {summary.improving.map((item) => (
                                            <li
                                                key={item.placement_id}
                                                className="flex justify-between gap-2"
                                            >
                                                <span className="truncate">
                                                    {item.student_name}
                                                </span>
                                                <span className="text-emerald-600 tabular-nums dark:text-emerald-400">
                                                    {item.delta_pp !== null
                                                        ? `+${item.delta_pp} poin`
                                                        : ''}
                                                </span>
                                            </li>
                                        ))}
                                    </ul>
                                </div>
                            )}
                        </div>
                    )}

                {!own && (
                    <form
                        onSubmit={handleFilter}
                        className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5"
                    >
                        <div className="space-y-1.5">
                            <label
                                className="text-xs font-medium text-muted-foreground"
                                htmlFor="analysis-start"
                            >
                                Dari tanggal
                            </label>
                            <Input
                                id="analysis-start"
                                type="date"
                                value={start}
                                onChange={(e) => setStart(e.target.value)}
                            />
                        </div>
                        <div className="space-y-1.5">
                            <label
                                className="text-xs font-medium text-muted-foreground"
                                htmlFor="analysis-end"
                            >
                                Sampai tanggal
                            </label>
                            <Input
                                id="analysis-end"
                                type="date"
                                value={end}
                                onChange={(e) => setEnd(e.target.value)}
                            />
                        </div>
                        <div className="space-y-1.5 lg:col-span-2">
                            <label
                                className="text-xs font-medium text-muted-foreground"
                                htmlFor="analysis-search"
                            >
                                Cari peserta
                            </label>
                            <Input
                                id="analysis-search"
                                value={search}
                                onChange={(e) => setSearch(e.target.value)}
                                placeholder="Nama atau NIS…"
                            />
                        </div>
                        <div className="space-y-1.5">
                            <label className="text-xs font-medium text-muted-foreground">
                                Tren
                            </label>
                            <Select value={trend} onValueChange={setTrend}>
                                <SelectTrigger>
                                    <SelectValue placeholder="Semua Tren" />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="all">
                                        Semua Tren
                                    </SelectItem>
                                    <SelectItem value="menurun">
                                        Menurun
                                    </SelectItem>
                                    <SelectItem value="membaik">
                                        Membaik
                                    </SelectItem>
                                    <SelectItem value="stabil">
                                        Stabil
                                    </SelectItem>
                                    <SelectItem value="data_belum_cukup">
                                        Data belum cukup
                                    </SelectItem>
                                </SelectContent>
                            </Select>
                            <Button type="submit" className="w-full gap-2">
                                <Filter className="size-4" /> Terapkan
                            </Button>
                        </div>
                    </form>
                )}

                {summary.total === 0 ? (
                    <p className="rounded-lg border border-dashed px-4 py-6 text-center text-sm text-muted-foreground">
                        {own
                            ? 'Belum ada penempatan aktif atau selesai yang dapat dianalisis.'
                            : 'Belum ada peserta aktif atau selesai dalam lingkup Anda untuk dianalisis.'}
                    </p>
                ) : participants.data.length === 0 ? (
                    <p className="rounded-lg border border-dashed px-4 py-6 text-center text-sm text-muted-foreground">
                        Tidak ada peserta yang cocok dengan filter. Coba
                        longgarkan pencarian atau filter tren.
                    </p>
                ) : (
                    <>
                        <div className="space-y-3 lg:hidden">
                            {participants.data.map((row) => (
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
                                                {row.place.name}
                                                {row.student.nis
                                                    ? ` • NIS ${row.student.nis}`
                                                    : ''}
                                            </p>
                                        </div>
                                        <span
                                            className={`inline-flex shrink-0 rounded-full px-2 py-0.5 text-xs font-medium whitespace-nowrap ring-1 ${trendStyle[row.trend]}`}
                                        >
                                            {row.trend_label}
                                        </span>
                                    </div>
                                    <dl className="grid grid-cols-2 gap-2 text-sm">
                                        <div>
                                            <dt className="text-xs text-muted-foreground">
                                                Minggu ini (hari kerja efektif)
                                            </dt>
                                            <dd className="tabular-nums">
                                                {row.current_week?.rate !==
                                                    null &&
                                                row.current_week?.rate !==
                                                    undefined
                                                    ? `${row.current_week.rate}%`
                                                    : '—'}
                                                <span className="text-xs text-muted-foreground">
                                                    {' '}
                                                    {row.current_week
                                                        ? `${row.current_week.present_days}/${row.current_week.expected_days} hari kerja efektif`
                                                        : ''}
                                                    {row.current_week &&
                                                    row.current_week
                                                        .alpha_days > 0
                                                        ? ` • ${row.current_week.alpha_days} alpha`
                                                        : ''}
                                                </span>
                                            </dd>
                                        </div>
                                        <div>
                                            <dt className="text-xs text-muted-foreground">
                                                Minggu lalu
                                            </dt>
                                            <dd className="tabular-nums">
                                                {row.previous_week?.rate !==
                                                    null &&
                                                row.previous_week?.rate !==
                                                    undefined
                                                    ? `${row.previous_week.rate}%`
                                                    : '—'}
                                                <span className="text-xs text-muted-foreground">
                                                    {' '}
                                                    {row.previous_week
                                                        ? `${row.previous_week.present_days}/${row.previous_week.expected_days} hari kerja efektif`
                                                        : 'belum ada pembanding'}
                                                </span>
                                                {row.delta_pp !== null && (
                                                    <span className="text-xs whitespace-nowrap">
                                                        {' '}
                                                        (
                                                        {row.delta_pp > 0
                                                            ? '+'
                                                            : ''}
                                                        {row.delta_pp} poin)
                                                    </span>
                                                )}
                                            </dd>
                                        </div>
                                        <div>
                                            <dt className="text-xs text-muted-foreground">
                                                Jurnal tervalidasi
                                            </dt>
                                            <dd className="tabular-nums">
                                                {row.previous_week
                                                    ? `${row.previous_week.journals_validated} → ${row.current_week?.journals_validated ?? 0}`
                                                    : `${row.current_week?.journals_validated ?? 0}`}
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
                                    </dl>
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
                                        <th
                                            className="px-3 py-2 font-medium"
                                            title="Hadir + terlambat + cuti disetujui per hari kerja efektif yang jatuh tempo pada minggu berjalan"
                                        >
                                            Minggu Ini
                                            <span className="block font-normal">
                                                hari kerja efektif
                                            </span>
                                        </th>
                                        <th
                                            className="px-3 py-2 font-medium"
                                            title="Hadir + terlambat + cuti disetujui per hari kerja efektif pada minggu selesai sebelumnya"
                                        >
                                            Minggu Lalu
                                            <span className="block font-normal">
                                                hari kerja efektif
                                            </span>
                                        </th>
                                        <th className="px-3 py-2 font-medium">
                                            Perubahan
                                        </th>
                                        <th className="px-3 py-2 font-medium">
                                            Jurnal Tervalidasi
                                        </th>
                                        <th className="px-3 py-2 font-medium">
                                            Penilaian
                                        </th>
                                        <th className="px-3 py-2 font-medium">
                                            Tren
                                        </th>
                                        <th
                                            className="px-3 py-2 font-medium"
                                            aria-label="Detail"
                                        />
                                    </tr>
                                </thead>
                                <tbody className="divide-y">
                                    {participants.data.map((row) => (
                                        <tr key={row.placement_id}>
                                            <td className="px-3 py-3 align-top">
                                                <div className="font-medium">
                                                    {row.student.name}
                                                </div>
                                                <div className="text-xs text-muted-foreground">
                                                    {row.place.name}
                                                    {row.student.nis
                                                        ? ` • NIS ${row.student.nis}`
                                                        : ''}
                                                </div>
                                                {row.reasons.length > 0 && (
                                                    <ul className="mt-1 space-y-0.5 text-xs text-muted-foreground">
                                                        {row.reasons.map(
                                                            (reason) => (
                                                                <li
                                                                    key={reason}
                                                                >
                                                                    • {reason}
                                                                </li>
                                                            ),
                                                        )}
                                                    </ul>
                                                )}
                                            </td>
                                            <td className="px-3 py-3 align-top whitespace-nowrap tabular-nums">
                                                {row.current_week?.rate !==
                                                    null &&
                                                row.current_week?.rate !==
                                                    undefined
                                                    ? `${row.current_week.rate}%`
                                                    : '—'}
                                                <div className="text-xs text-muted-foreground">
                                                    {row.current_week
                                                        ? `${row.current_week.present_days}/${row.current_week.expected_days} hari kerja efektif`
                                                        : ''}
                                                    {row.current_week &&
                                                    row.current_week
                                                        .alpha_days > 0
                                                        ? ` • ${row.current_week.alpha_days} alpha`
                                                        : ''}
                                                </div>
                                            </td>
                                            <td className="px-3 py-3 align-top whitespace-nowrap tabular-nums">
                                                {row.previous_week?.rate !==
                                                    null &&
                                                row.previous_week?.rate !==
                                                    undefined
                                                    ? `${row.previous_week.rate}%`
                                                    : '—'}
                                                <div className="text-xs text-muted-foreground">
                                                    {row.previous_week
                                                        ? `${row.previous_week.present_days}/${row.previous_week.expected_days} hari kerja efektif`
                                                        : 'belum ada pembanding'}
                                                </div>
                                            </td>
                                            <td className="px-3 py-3 align-top whitespace-nowrap tabular-nums">
                                                {row.delta_pp !== null
                                                    ? `${row.delta_pp > 0 ? '+' : ''}${row.delta_pp} poin`
                                                    : '—'}
                                            </td>
                                            <td className="px-3 py-3 align-top whitespace-nowrap tabular-nums">
                                                {row.previous_week
                                                    ? `${row.previous_week.journals_validated} → ${row.current_week?.journals_validated ?? 0}`
                                                    : `${row.current_week?.journals_validated ?? 0}`}
                                            </td>
                                            <td className="px-3 py-3 align-top">
                                                <Badge variant="outline">
                                                    {row.assessment_label}
                                                </Badge>
                                            </td>
                                            <td className="px-3 py-3 align-top">
                                                <span
                                                    className={`inline-flex rounded-full px-2 py-0.5 text-xs font-medium whitespace-nowrap ring-1 ${trendStyle[row.trend]}`}
                                                >
                                                    {row.trend_label}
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
                                                        <Link
                                                            href={
                                                                row.detail_url
                                                            }
                                                        >
                                                            Detail
                                                        </Link>
                                                    </Button>
                                                )}
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>

                        {!own && participants.last_page > 1 && (
                            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
                                <span className="tabular-nums">
                                    Halaman {participants.current_page} dari{' '}
                                    {participants.last_page} •{' '}
                                    {participants.total} peserta
                                </span>
                                <div className="flex gap-1">
                                    <Button
                                        type="button"
                                        size="sm"
                                        variant="outline"
                                        className="h-7 gap-1"
                                        disabled={
                                            participants.current_page <= 1
                                        }
                                        onClick={() =>
                                            apply(participants.current_page - 1)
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
                                            participants.current_page >=
                                            participants.last_page
                                        }
                                        onClick={() =>
                                            apply(participants.current_page + 1)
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
