import { OpenBook } from 'iconoir-react';

import LiquidGauge from '@/components/kokonutui/liquid-gauge';
import SpendingRing, {
    type SpendingCategory,
} from '@/components/kokonutui/spending-ring';

type Summary = {
    hadir: number;
    terlambat: number;
    izin: number;
    sakit: number;
    present: number;
    total: number;
};

type Cumulative = {
    hadir: number;
    terlambat: number;
    izin: number;
    attendance_rate: number;
    total_presensi: number;
    validated_journals: number;
    total_journals: number;
    pending_journals: number;
    finalized_assessments: number;
    active_placements: number;
};

export default function DashboardStatCards({
    summary,
    cumulative,
    isWeekend = false,
    onlyToday = false,
}: {
    summary?: Summary;
    cumulative?: Cumulative;
    isWeekend?: boolean;
    onlyToday?: boolean;
}) {
    const hadir = summary?.hadir ?? 0;
    const terlambat = summary?.terlambat ?? 0;
    const izinSakit = (summary?.izin ?? 0) + (summary?.sakit ?? 0);
    const belumTercatat = Math.max(
        (summary?.total ?? 0) - (hadir + terlambat + izinSakit),
        0,
    );

    const presensiCategories: SpendingCategory[] = [
        {
            name: 'Hadir',
            amount: hadir,
            stroke: 'stroke-emerald-500 dark:stroke-emerald-400',
            dot: 'bg-emerald-500 dark:bg-emerald-400',
        },
        {
            name: 'Telat',
            amount: terlambat,
            stroke: 'stroke-amber-500 dark:stroke-amber-400',
            dot: 'bg-amber-500 dark:bg-amber-400',
        },
        {
            name: 'Izin/Sakit',
            amount: izinSakit,
            stroke: 'stroke-sky-500 dark:stroke-sky-400',
            dot: 'bg-sky-500 dark:bg-sky-400',
        },
        {
            name: 'Belum tercatat',
            amount: belumTercatat,
            stroke: 'stroke-zinc-300 dark:stroke-zinc-600',
            dot: 'bg-zinc-300 dark:bg-zinc-600',
        },
    ];

    return (
        <div className="grid grid-cols-2 items-stretch gap-2 sm:gap-3">
            <div
                className={`flex min-w-0 flex-col ${onlyToday ? 'col-span-2' : ''}`}
            >
                <SpendingRing
                    title="Presensi Hari Ini"
                    categories={presensiCategories}
                    format="number"
                    unit="peserta"
                    hideChange
                    className="w-full max-w-none flex-1 p-3 sm:p-5"
                />
                {isWeekend && (
                    <p className="mt-2 text-xs text-muted-foreground">
                        Hari ini libur akhir pekan.
                    </p>
                )}
            </div>

            {!onlyToday && (
                <>
                    <LiquidGauge
                        readOnly
                        value={cumulative?.attendance_rate ?? 0}
                        label="Tingkat Kehadiran"
                        total={cumulative?.total_presensi ?? 0}
                        unit="presensi"
                        warnAt={101}
                        className="h-full min-h-[22.5rem] w-full min-w-0"
                    />

                    <div className="col-span-2 flex h-full flex-col rounded-xl bg-muted/40 p-3 text-card-foreground sm:p-4">
                        <p className="flex items-center gap-1.5 text-xs text-muted-foreground sm:text-sm">
                            <OpenBook className="size-3.5 shrink-0 sm:size-4" />
                            Jurnal &amp; Penilaian
                        </p>
                        <div className="mt-2 flex flex-wrap items-baseline gap-1.5">
                            <span className="text-2xl font-semibold tracking-tight text-sky-600 tabular-nums sm:text-3xl dark:text-sky-400">
                                {cumulative?.validated_journals ?? 0}
                            </span>
                            <span className="text-xs text-muted-foreground">
                                / {cumulative?.total_journals ?? 0} jurnal valid
                            </span>
                        </div>
                        <p className="mt-1 text-xs text-muted-foreground">
                            {cumulative?.pending_journals ?? 0} jurnal menunggu
                            verifikasi pembimbing.
                        </p>
                        <div className="mt-auto pt-3">
                            <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-xs text-muted-foreground">
                                <span>
                                    Nilai Masuk:{' '}
                                    <span className="font-medium text-foreground tabular-nums">
                                        {cumulative?.finalized_assessments ?? 0}
                                    </span>
                                </span>
                                <span>
                                    Peserta Aktif:{' '}
                                    <span className="font-medium text-foreground tabular-nums">
                                        {cumulative?.active_placements ?? 0}
                                    </span>
                                </span>
                            </div>
                        </div>
                    </div>
                </>
            )}
        </div>
    );
}
