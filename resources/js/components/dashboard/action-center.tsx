import { Link } from '@inertiajs/react';
import { ArrowUpRight } from 'iconoir-react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { useState, type ReactNode } from 'react';
import Counter from '@/components/animata/text/counter';
import AppleActivityCard, {
    type ActivityData,
} from '@/components/kokonutui/apple-activity-card';
import { DashboardSegmentedToggle } from '@/components/dashboard/dashboard-segmented-toggle';
import { Button } from '@/components/ui/button';
import {
    Empty,
    EmptyDescription,
    EmptyHeader,
    EmptyTitle,
} from '@/components/ui/empty';
import SectionHeader from '@/components/dashboard/section-header';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import {
    Tooltip,
    TooltipContent,
    TooltipTrigger,
} from '@/components/ui/tooltip';
export type ActionItem = {
    key: string;
    label: string;
    count: number;
    url: string;
    priority: 'tinggi' | 'sedang' | 'rendah';
};

// Only where it adds information the label does not carry: the count unit
// here is participants, unlike the document counts on the other cells.
const descriptionByKey: Record<string, string> = {
    penilaian_belum_selesai: 'Jumlah peserta yang penilaiannya belum lengkap.',
};

const ctaByKey: Record<string, string> = {
    cuti_menunggu: 'Tinjau pengajuan',
    koreksi_menunggu: 'Periksa absensi',
    penempatan_menunggu: 'Tinjau penempatan',
    penilaian_belum_selesai: 'Lengkapi penilaian',
    peserta_bermasalah: 'Lihat peserta',
    belum_checkin: 'Check-in sekarang',
    jurnal_hari_ini: 'Tulis jurnal',
    jurnal_ditolak: 'Perbaiki jurnal',
    hari_tanpa_presensi: 'Ajukan koreksi',
};

// The comment-only journal label must not promise validation.
function ctaFor(item: ActionItem): string {
    if (item.key === 'jurnal_menunggu') {
        return item.label.includes('validasi')
            ? 'Validasi jurnal'
            : 'Tinjau jurnal';
    }

    return ctaByKey[item.key] ?? 'Tangani';
}

type Priority = ActionItem['priority'];

const PRIORITIES: Priority[] = ['tinggi', 'sedang', 'rendah'];

const priorityMeta: Record<
    Priority,
    {
        name: string;
        hint: string | null;
        legendLabel: string;
        nameClass: string;
        color: string;
        colorEnd: string;
    }
> = {
    tinggi: {
        name: 'Perlu keputusan sekarang',
        hint: 'prioritas tinggi',
        legendLabel: 'Tinggi',
        nameClass: 'text-rose-600 dark:text-rose-400',
        color: '#E11D48',
        colorEnd: '#FB7185',
    },
    sedang: {
        name: 'Menunggu giliran',
        hint: 'prioritas sedang',
        legendLabel: 'Sedang',
        nameClass: 'text-amber-700 dark:text-amber-400',
        color: '#D97706',
        colorEnd: '#FBBF24',
    },
    rendah: {
        name: 'Prioritas rendah',
        hint: null,
        legendLabel: 'Rendah',
        nameClass: 'text-blue-600 dark:text-blue-400',
        color: '#2563EB',
        colorEnd: '#60A5FA',
    },
};

export default function ActionCenter({
    items,
    own = false,
}: {
    items: ActionItem[];
    own?: boolean;
}) {
    const reduceMotion = useReducedMotion() ?? false;
    const [activeTab, setActiveTab] = useState<'ringkasan' | 'daftar'>(
        'ringkasan',
    );

    const visibleItems = items.filter((item) => item.count > 0);
    const subtotalByPriority: Record<Priority, number> = {
        tinggi: 0,
        sedang: 0,
        rendah: 0,
    };
    for (const item of visibleItems) {
        subtotalByPriority[item.priority] =
            (subtotalByPriority[item.priority] ?? 0) + item.count;
    }
    const total = visibleItems.reduce((sum, item) => sum + item.count, 0);
    const hasItems = visibleItems.length > 0;
    const activePriorities = PRIORITIES.filter(
        (priority) => subtotalByPriority[priority] > 0,
    );
    const groups = PRIORITIES.map((priority) => ({
        priority,
        items: visibleItems.filter((item) => item.priority === priority),
    })).filter((group) => group.items.length > 0);
    const showTabs = hasItems;

    const tabPanelClass =
        'animate-in fade-in-0 slide-in-from-bottom-1 duration-200 [--tw-ease:cubic-bezier(0.16,1,0.3,1)] motion-reduce:animate-none';

    const { tinggi, sedang, rendah } = subtotalByPriority;
    const summaryParts: ReactNode[] = [];
    if (tinggi > 0) {
        summaryParts.push(
            <span key="tinggi">
                <strong className="font-semibold text-foreground">
                    {tinggi}
                </strong>{' '}
                {own
                    ? 'perlu Anda selesaikan sekarang'
                    : 'perlu ditangani sekarang'}
            </span>,
        );
    }
    if (sedang > 0) {
        summaryParts.push(
            <span key="sedang">
                <strong className="font-semibold text-foreground">
                    {sedang}
                </strong>{' '}
                {own ? 'masih menunggu giliran Anda' : 'menunggu giliran'}
            </span>,
        );
    }
    if (rendah > 0) {
        summaryParts.push(
            <span key="rendah">
                <strong className="font-semibold text-foreground">
                    {rendah}
                </strong>{' '}
                prioritas rendah
            </span>,
        );
    }

    const totalLabel = own
        ? 'kewajiban menunggu penyelesaian'
        : 'item menunggu tindak lanjut';

    // Kokonut AppleActivityCard for the priority mix: one concentric ring
    // per active priority, filled to that priority's share of the total.
    // The header sentence above stays the accessible source of the counts.
    const ringSizes = [200, 160, 120];
    const rings: ActivityData[] = activePriorities.map((priority, index) => ({
        label: priorityMeta[priority].legendLabel,
        color: priorityMeta[priority].color,
        colorEnd: priorityMeta[priority].colorEnd,
        size: ringSizes[index] ?? 120,
        current: subtotalByPriority[priority],
        target: total,
        unit: 'item',
    }));

    return (
        <Card id="action-center" className="gap-2 py-3 sm:py-4">
            <CardHeader className="px-3 sm:px-4">
                <SectionHeader
                    title={own ? 'Kewajiban Saya' : 'Pusat Tindakan'}
                    description={
                        hasItems ? (
                            <>
                                {summaryParts.map((part, index) => (
                                    <span key={index}>
                                        {index > 0 ? '. ' : null}
                                        {part}
                                    </span>
                                ))}
                                . Mulai dari yang paling atas.
                            </>
                        ) : own ? (
                            'Hal yang masih perlu Anda selesaikan sendiri.'
                        ) : (
                            'Item yang membutuhkan perhatian dan tindak lanjut Anda.'
                        )
                    }
                    meta={
                        hasItems ? (
                            <div className="shrink-0">
                                <div
                                    aria-hidden="true"
                                    className="flex items-baseline gap-2 md:block md:text-right"
                                >
                                    <span className="block text-xl leading-none font-bold tracking-tight tabular-nums sm:text-2xl">
                                        {reduceMotion ? (
                                            total
                                        ) : (
                                            <Counter
                                                targetValue={total}
                                                className="text-xl leading-none font-bold tracking-tight sm:text-2xl"
                                            />
                                        )}
                                    </span>
                                    <span className="block text-[11px] font-semibold text-muted-foreground md:mt-1">
                                        {totalLabel}
                                    </span>
                                </div>
                                <span className="sr-only">
                                    {total} {totalLabel}
                                </span>
                            </div>
                        ) : undefined
                    }
                />
            </CardHeader>
            <CardContent className="px-3 sm:px-4">
                {showTabs && (
                    <div className="mb-3">
                        <DashboardSegmentedToggle<'ringkasan' | 'daftar'>
                            ariaLabel={`Bagian ${own ? 'Kewajiban Saya' : 'Pusat Tindakan'}`}
                            value={activeTab}
                            onChange={(id) => setActiveTab(id)}
                            layoutId="action-center-subtab-indicator"
                            items={[
                                { id: 'ringkasan', label: 'Ringkasan' },
                                { id: 'daftar', label: 'Daftar tindakan' },
                            ]}
                        />
                    </div>
                )}

                {!hasItems ? (
                    <Empty className="px-3 py-4 md:p-5">
                        <EmptyHeader className="max-w-none items-start gap-1 text-left">
                            <EmptyTitle className="text-sm font-medium text-foreground">
                                Tidak ada tindakan tertunda
                            </EmptyTitle>
                            <EmptyDescription className="text-left">
                                {own
                                    ? 'Semua kewajiban tercatat Anda sudah terpenuhi saat ini.'
                                    : 'Semua pekerjaan yang menjadi tanggung jawab Anda sudah ditindaklanjuti.'}
                            </EmptyDescription>
                        </EmptyHeader>
                    </Empty>
                ) : (
                    <AnimatePresence mode="wait" initial={false}>
                        <motion.div
                            key={activeTab}
                            initial={{ opacity: 0, y: 6 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={{ opacity: 0, y: -6 }}
                            transition={{ duration: 0.18, ease: 'easeOut' }}
                        >
                            {activeTab === 'ringkasan' ? (
                                <div
                                    role="tabpanel"
                                    id="action-center-panel-ringkasan"
                                    className={tabPanelClass}
                                >
                                    {rings.length > 0 && (
                                        <div className="mt-1">
                                            <AppleActivityCard
                                                title="Komposisi prioritas"
                                                titleAs="h3"
                                                activities={rings}
                                                className="w-full max-w-none border-0 bg-transparent p-2 shadow-none sm:p-4"
                                            />
                                        </div>
                                    )}
                                </div>
                            ) : (
                                <div
                                    role="tabpanel"
                                    id="action-center-panel-daftar"
                                    className={tabPanelClass}
                                >
                                    {groups.map((group) => {
                                        const meta =
                                            priorityMeta[group.priority];
                                        const groupTotal = group.items.reduce(
                                            (sum, item) => sum + item.count,
                                            0,
                                        );

                                        return (
                                            <section
                                                key={group.priority}
                                                aria-label={meta.name}
                                                className="mt-4"
                                            >
                                                <div className="mb-0.5 flex items-baseline justify-between gap-4">
                                                    <p
                                                        className={`text-xs font-semibold ${meta.nameClass}`}
                                                    >
                                                        {meta.name}
                                                        {meta.hint && (
                                                            <span className="hidden font-normal text-muted-foreground md:inline">
                                                                {' '}
                                                                ({meta.hint})
                                                            </span>
                                                        )}
                                                    </p>
                                                    <p className="shrink-0 text-xs text-muted-foreground tabular-nums">
                                                        <strong className="font-semibold text-foreground">
                                                            {groupTotal}
                                                        </strong>{' '}
                                                        item
                                                    </p>
                                                </div>
                                                <ul className="border-t border-border">
                                                    {group.items.map((item) => {
                                                        const description =
                                                            descriptionByKey[
                                                                item.key
                                                            ];
                                                        const cta =
                                                            ctaFor(item);

                                                        return (
                                                            <li
                                                                key={item.key}
                                                                className="grid grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-x-2 gap-y-1 border-t border-border py-2 first:border-t-0 md:grid-cols-[minmax(0,1fr)_2.5rem_2.25rem] md:gap-x-3 md:py-2.5"
                                                            >
                                                                <div className="min-w-0">
                                                                    <p className="text-[13px] leading-[1.4] font-medium text-foreground">
                                                                        {
                                                                            item.label
                                                                        }
                                                                    </p>
                                                                    {description && (
                                                                        <p className="mt-0.5 text-xs leading-[1.4] text-muted-foreground">
                                                                            {
                                                                                description
                                                                            }
                                                                        </p>
                                                                    )}
                                                                </div>
                                                                <p className="text-right text-sm font-semibold text-foreground tabular-nums">
                                                                    <span className="sr-only">
                                                                        Jumlah{' '}
                                                                    </span>
                                                                    {item.count}
                                                                </p>
                                                                <Tooltip>
                                                                    <TooltipTrigger
                                                                        asChild
                                                                    >
                                                                        <Button
                                                                            asChild
                                                                            variant="ghost"
                                                                            size="icon"
                                                                            className="size-9 text-muted-foreground hover:text-foreground"
                                                                        >
                                                                            <Link
                                                                                href={
                                                                                    item.url
                                                                                }
                                                                                aria-label={`${cta}: ${item.label}`}
                                                                            >
                                                                                <ArrowUpRight
                                                                                    aria-hidden="true"
                                                                                    className="size-4"
                                                                                />
                                                                            </Link>
                                                                        </Button>
                                                                    </TooltipTrigger>
                                                                    <TooltipContent side="left">
                                                                        {cta}
                                                                    </TooltipContent>
                                                                </Tooltip>
                                                            </li>
                                                        );
                                                    })}
                                                </ul>
                                            </section>
                                        );
                                    })}
                                </div>
                            )}
                        </motion.div>
                    </AnimatePresence>
                )}
            </CardContent>
        </Card>
    );
}
