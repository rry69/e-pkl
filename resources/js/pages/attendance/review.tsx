import { FormEvent, MouseEvent, useState } from 'react';
import { Head, router, useForm, usePage } from '@inertiajs/react';
import {
    CalendarCheck,
    Check,
    CheckCircle2,
    ChevronLeft,
    ChevronRight,
    ClipboardCheck,
    Download,
    FileText,
    Inbox,
    X,
    XCircle,
} from 'lucide-react';
import { MaskReveal } from '@/components/animata/text/mask-reveal';
import { AnimatePresence, motion } from 'motion/react';
import { DashboardSegmentedToggle } from '@/components/dashboard/dashboard-segmented-toggle';
import { StatusBadge } from '@/components/kokonutui/status-badge';
import { UserAvatar } from '@/components/user-avatar';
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
import {
    Empty,
    EmptyDescription,
    EmptyHeader,
    EmptyMedia,
    EmptyTitle,
} from '@/components/ui/empty';
import { Label } from '@/components/ui/label';
import {
    Pagination,
    PaginationContent,
    PaginationEllipsis,
    PaginationItem,
    PaginationLink,
} from '@/components/ui/pagination';
import { Spinner } from '@/components/ui/spinner';
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from '@/components/ui/table';
import { Textarea } from '@/components/ui/textarea';
import {
    Tooltip,
    TooltipContent,
    TooltipTrigger,
} from '@/components/ui/tooltip';
import InputError from '@/components/input-error';

type Placement = {
    id: number;
    student: { id: number; name: string; avatar: string | null };
    place: { name: string };
};

type Decider = {
    name: string;
};

type Correction = {
    id: number;
    placement_id: number;
    date: string;
    reason: string;
    status: 'diajukan' | 'disetujui' | 'ditolak';
    decision_note: string | null;
    decided_at: string | null;
    attachment_path: string | null;
    can_decide: boolean;
    placement: Placement;
    decider: Decider | null;
};

type Leave = {
    id: number;
    placement_id: number;
    type: 'izin' | 'sakit';
    start_date: string;
    end_date: string;
    reason: string;
    status: 'diajukan' | 'disetujui' | 'ditolak';
    decision_note: string | null;
    decided_at: string | null;
    attachment_path: string | null;
    can_decide: boolean;
    placement: Placement;
    decider: Decider | null;
};

type Paginated<T> = {
    data: T[];
    current_page: number;
    last_page: number;
    total: number;
    links: { url: string | null; label: string; active: boolean }[];
};

type Props = {
    corrections: Paginated<Correction>;
    leaves: Paginated<Leave>;
    pendingCounts: { corrections: number; leaves: number };
    canDecide: boolean;
    isReadOnly: boolean;
};

const badgeStatus = (status: string): 'active' | 'inactive' | 'warning' => {
    if (status === 'disetujui') return 'active';
    if (status === 'ditolak') return 'inactive';
    return 'warning';
};

const formatDate = (val: string): string => {
    if (!val) return '-';
    return `${val.slice(8, 10)}/${val.slice(5, 7)}/${val.slice(0, 4)}`;
};

function PageLinks<T>({ page, noun }: { page: Paginated<T>; noun: string }) {
    if (page.last_page <= 1) return null;

    return (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t pt-4">
            <span className="text-sm text-muted-foreground">
                Menampilkan {page.data.length} dari {page.total} {noun}
            </span>
            <Pagination
                aria-label={`Navigasi halaman ${noun}`}
                className="mx-0 w-auto justify-end max-sm:w-full max-sm:justify-center"
            >
                <PaginationContent className="flex-wrap">
                    {page.links.map((link, index) => {
                        const label = link.label
                            .replace(/<[^>]*>/g, '')
                            .replace(/&laquo;|&raquo;|«|»/g, '')
                            .trim();
                        const onClick = (
                            event: MouseEvent<HTMLAnchorElement>,
                        ) => {
                            event.preventDefault();
                            if (link.url) {
                                router.get(
                                    link.url,
                                    {},
                                    { preserveState: true },
                                );
                            }
                        };

                        if (label === '...' || label === '…') {
                            return (
                                <PaginationItem key={index}>
                                    <PaginationEllipsis />
                                </PaginationItem>
                            );
                        }

                        if (label.includes('Previous')) {
                            return (
                                <PaginationItem key={index}>
                                    <PaginationLink
                                        href={link.url ?? '#'}
                                        aria-label="Halaman sebelumnya"
                                        aria-disabled={!link.url}
                                        className={
                                            !link.url
                                                ? 'pointer-events-none size-8 opacity-50'
                                                : 'size-8'
                                        }
                                        onClick={onClick}
                                    >
                                        <ChevronLeft
                                            aria-hidden="true"
                                            className="size-4"
                                        />
                                    </PaginationLink>
                                </PaginationItem>
                            );
                        }

                        if (label.includes('Next')) {
                            return (
                                <PaginationItem key={index}>
                                    <PaginationLink
                                        href={link.url ?? '#'}
                                        aria-label="Halaman berikutnya"
                                        aria-disabled={!link.url}
                                        className={
                                            !link.url
                                                ? 'pointer-events-none size-8 opacity-50'
                                                : 'size-8'
                                        }
                                        onClick={onClick}
                                    >
                                        <ChevronRight
                                            aria-hidden="true"
                                            className="size-4"
                                        />
                                    </PaginationLink>
                                </PaginationItem>
                            );
                        }

                        return (
                            <PaginationItem key={index}>
                                <PaginationLink
                                    href={link.url ?? '#'}
                                    isActive={link.active}
                                    aria-label={`Halaman ${label}`}
                                    className="size-8 tabular-nums"
                                    onClick={onClick}
                                >
                                    {label}
                                </PaginationLink>
                            </PaginationItem>
                        );
                    })}
                </PaginationContent>
            </Pagination>
        </div>
    );
}

function TruncatedText({
    text,
    className,
}: {
    text: string;
    className?: string;
}) {
    return (
        <Tooltip>
            <TooltipTrigger asChild>
                <p className={className} tabIndex={0}>
                    {text}
                </p>
            </TooltipTrigger>
            <TooltipContent side="top" className="max-w-xs">
                {text}
            </TooltipContent>
        </Tooltip>
    );
}

export default function AttendanceReview({
    corrections,
    leaves,
    pendingCounts = { corrections: 0, leaves: 0 },
    canDecide,
    isReadOnly,
}: Props) {
    // Restore the tab whose page was requested so paging one list does not
    // bounce the reviewer back to the other tab.
    const pageParams = new URLSearchParams(usePage().url.split('?')[1] ?? '');
    const leavesPage = Number(pageParams.get('leaves_page') ?? 1);
    const correctionsPage = Number(pageParams.get('corrections_page') ?? 1);
    const [activeTab, setActiveTab] = useState<'corrections' | 'leaves'>(
        leavesPage > correctionsPage ? 'leaves' : 'corrections',
    );
    const [actionModal, setActionModal] = useState<{
        type: 'correction' | 'leave';
        action: 'approve' | 'reject';
        id: number;
        studentName: string;
        dateLabel: string;
    } | null>(null);

    const form = useForm<{ decision_note: string }>({
        decision_note: '',
    });

    const openAction = (
        type: 'correction' | 'leave',
        action: 'approve' | 'reject',
        item: Correction | Leave,
    ) => {
        form.reset();
        form.clearErrors();
        setActionModal({
            type,
            action,
            id: item.id,
            studentName: item.placement?.student?.name ?? '-',
            dateLabel:
                type === 'correction'
                    ? formatDate((item as Correction).date)
                    : (item as Leave).start_date === (item as Leave).end_date
                      ? formatDate((item as Leave).start_date)
                      : `${formatDate((item as Leave).start_date)} - ${formatDate((item as Leave).end_date)}`,
        });
    };

    const decisionActions = (
        kind: 'correction' | 'leave',
        item: Correction | Leave,
    ) => (
        <div className="flex shrink-0 items-center justify-end gap-1.5">
            <Tooltip delayDuration={0}>
                <TooltipTrigger asChild>
                    <Button
                        size="icon"
                        variant="outline"
                        className="size-8 text-green-600 hover:text-green-700"
                        onClick={() => openAction(kind, 'approve', item)}
                        aria-label="Setujui"
                    >
                        <Check className="h-4 w-4" />
                    </Button>
                </TooltipTrigger>
                <TooltipContent side="top">Setujui</TooltipContent>
            </Tooltip>
            <Tooltip delayDuration={0}>
                <TooltipTrigger asChild>
                    <Button
                        size="icon"
                        variant="outline"
                        className="size-8 text-destructive hover:text-destructive/80"
                        onClick={() => openAction(kind, 'reject', item)}
                        aria-label="Tolak"
                    >
                        <X className="h-4 w-4" />
                    </Button>
                </TooltipTrigger>
                <TooltipContent side="top">Tolak</TooltipContent>
            </Tooltip>
        </div>
    );

    const submitDecision = (e: FormEvent) => {
        e.preventDefault();
        if (!actionModal) return;

        const url =
            actionModal.type === 'correction'
                ? `/attendance/corrections/${actionModal.id}/${actionModal.action}`
                : `/leaves/${actionModal.id}/${actionModal.action}`;

        form.patch(url, {
            onSuccess: () => {
                setActionModal(null);
                form.reset();
            },
        });
    };

    return (
        <>
            <Head title="Review Absensi & Izin" />
            <div className="flex flex-1 flex-col gap-6 p-4 md:p-6">
                <div className="flex flex-wrap items-end justify-between gap-3">
                    <div className="min-w-0">
                        <h1 className="text-xl font-bold tracking-tight sm:text-2xl">
                            <MaskReveal>
                                Review Absensi &amp; Izin PKL
                            </MaskReveal>
                        </h1>
                        <p className="mt-1 text-sm text-muted-foreground">
                            {canDecide
                                ? 'Verifikasi dan putuskan pengajuan koreksi kehadiran serta permohonan izin/sakit siswa binaan.'
                                : 'Daftar pengajuan koreksi kehadiran dan izin siswa tempat PKL Anda (Mode Tinjauan).'}
                        </p>
                    </div>
                    <DashboardSegmentedToggle<'corrections' | 'leaves'>
                        ariaLabel="Jenis pengajuan absensi"
                        className="w-full max-w-none justify-center sm:w-auto sm:justify-end max-sm:[&>button]:flex-1 max-sm:[&>button]:px-1.5"
                        value={activeTab}
                        onChange={setActiveTab}
                        layoutId="attendance-review-tab-toggle"
                        items={[
                            {
                                id: 'corrections',
                                label: `Koreksi Absensi (${pendingCounts.corrections})`,
                                icon: ClipboardCheck,
                            },
                            {
                                id: 'leaves',
                                label: `Izin & Sakit (${pendingCounts.leaves})`,
                                icon: CalendarCheck,
                            },
                        ]}
                    />
                </div>

                <AnimatePresence mode="wait">
                    {activeTab === 'corrections' ? (
                        <motion.div
                            key="corrections"
                            initial={{ opacity: 0, y: 4 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={{ opacity: 0, y: -4 }}
                            transition={{ duration: 0.15 }}
                        >
                            <Card className="gap-0 overflow-hidden rounded-xl border border-border bg-card py-0 shadow-xs">
                                <CardHeader className="py-5">
                                    <CardTitle>
                                        Daftar Pengajuan Koreksi Absensi
                                    </CardTitle>
                                    <CardDescription>
                                        Pengajuan koreksi status kehadiran oleh
                                        siswa
                                    </CardDescription>
                                </CardHeader>
                                <CardContent className="px-0">
                                    {corrections.data.length === 0 ? (
                                        <div className="px-6 pb-6">
                                            <Empty className="border">
                                                <EmptyHeader>
                                                    <EmptyMedia variant="icon">
                                                        <Inbox />
                                                    </EmptyMedia>
                                                    <EmptyTitle>
                                                        Belum ada pengajuan
                                                        koreksi
                                                    </EmptyTitle>
                                                    <EmptyDescription>
                                                        Tidak ada data pengajuan
                                                        koreksi absensi.
                                                    </EmptyDescription>
                                                </EmptyHeader>
                                            </Empty>
                                        </div>
                                    ) : (
                                        <Table className="max-lg:block lg:min-w-[680px]">
                                            <TableHeader className="max-lg:hidden">
                                                <TableRow className="border-b-0! bg-muted/40 text-left text-xs text-muted-foreground hover:bg-muted/40">
                                                    <TableHead
                                                        scope="col"
                                                        className="h-auto py-2.5 pr-2 pl-4 font-semibold"
                                                    >
                                                        Siswa
                                                    </TableHead>
                                                    <TableHead
                                                        scope="col"
                                                        className="h-auto px-4 py-2.5 font-semibold"
                                                    >
                                                        Tanggal
                                                    </TableHead>
                                                    <TableHead
                                                        scope="col"
                                                        className="h-auto px-4 py-2.5 font-semibold"
                                                    >
                                                        Alasan
                                                    </TableHead>
                                                    <TableHead
                                                        scope="col"
                                                        className="h-auto px-4 py-2.5 font-semibold"
                                                    >
                                                        Lampiran
                                                    </TableHead>
                                                    <TableHead
                                                        scope="col"
                                                        className="h-auto px-4 py-2.5 font-semibold"
                                                    >
                                                        Status
                                                    </TableHead>
                                                    {canDecide && (
                                                        <TableHead
                                                            scope="col"
                                                            className="h-auto py-2.5 pr-4 pl-2 text-right font-semibold"
                                                        >
                                                            Aksi
                                                        </TableHead>
                                                    )}
                                                </TableRow>
                                            </TableHeader>
                                            <TableBody className="max-lg:block">
                                                {corrections.data.map(
                                                    (item) => (
                                                        <TableRow
                                                            key={item.id}
                                                            className="border-b-0 transition-colors hover:bg-muted/40 max-lg:mx-2 max-lg:my-2 max-lg:block max-lg:rounded-lg max-lg:bg-muted max-lg:px-2 max-lg:py-3 max-lg:hover:bg-muted"
                                                        >
                                                            <TableCell className="px-4 py-3 pl-4 align-top whitespace-normal max-lg:block max-lg:w-full max-lg:px-0 max-lg:pt-0 max-lg:pb-1">
                                                                <div className="flex items-center gap-3">
                                                                    <UserAvatar
                                                                        photoOnly
                                                                        user={{
                                                                            name:
                                                                                item
                                                                                    .placement
                                                                                    ?.student
                                                                                    ?.name ??
                                                                                '-',
                                                                            avatar:
                                                                                item
                                                                                    .placement
                                                                                    ?.student
                                                                                    ?.avatar ??
                                                                                null,
                                                                        }}
                                                                        className="size-9 shrink-0"
                                                                    />
                                                                    <div className="min-w-0">
                                                                        <p className="font-medium break-words">
                                                                            {
                                                                                item
                                                                                    .placement
                                                                                    ?.student
                                                                                    ?.name
                                                                            }
                                                                        </p>
                                                                        <p className="mt-0.5 text-xs break-words text-muted-foreground">
                                                                            {
                                                                                item
                                                                                    .placement
                                                                                    ?.place
                                                                                    ?.name
                                                                            }
                                                                        </p>
                                                                    </div>
                                                                </div>
                                                            </TableCell>
                                                            <TableCell className="px-4 py-3 align-top whitespace-nowrap tabular-nums max-lg:flex max-lg:items-center max-lg:justify-between max-lg:gap-3 max-lg:px-0">
                                                                <span className="block text-xs font-medium text-muted-foreground lg:hidden">
                                                                    Tanggal
                                                                </span>
                                                                {formatDate(
                                                                    item.date,
                                                                )}
                                                            </TableCell>
                                                            <TableCell className="max-w-[260px] px-4 py-3 align-top whitespace-normal max-lg:block max-lg:w-full max-lg:max-w-none max-lg:px-0">
                                                                <span className="mb-1 block text-xs font-medium text-muted-foreground lg:hidden">
                                                                    Alasan
                                                                </span>
                                                                <TruncatedText
                                                                    text={
                                                                        item.reason
                                                                    }
                                                                    className="line-clamp-2 cursor-help leading-snug"
                                                                />
                                                            </TableCell>
                                                            <TableCell className="px-4 py-3 align-top whitespace-nowrap max-lg:flex max-lg:items-center max-lg:justify-between max-lg:gap-3 max-lg:px-0">
                                                                <span className="block text-xs font-medium text-muted-foreground lg:hidden">
                                                                    Lampiran
                                                                </span>
                                                                {item.attachment_path ? (
                                                                    <Tooltip
                                                                        delayDuration={
                                                                            0
                                                                        }
                                                                    >
                                                                        <TooltipTrigger
                                                                            asChild
                                                                        >
                                                                            <Button
                                                                                asChild
                                                                                variant="ghost"
                                                                                size="icon"
                                                                                className="-ml-1 size-8 text-primary hover:text-primary"
                                                                                aria-label="Unduh lampiran"
                                                                            >
                                                                                <a
                                                                                    href={`/attendance/corrections/${item.id}/attachment`}
                                                                                    target="_blank"
                                                                                    rel="noreferrer"
                                                                                >
                                                                                    <Download className="size-4" />
                                                                                </a>
                                                                            </Button>
                                                                        </TooltipTrigger>
                                                                        <TooltipContent side="top">
                                                                            Unduh
                                                                            lampiran
                                                                        </TooltipContent>
                                                                    </Tooltip>
                                                                ) : (
                                                                    <span className="text-muted-foreground">
                                                                        —
                                                                    </span>
                                                                )}
                                                            </TableCell>
                                                            <TableCell className="max-w-[240px] min-w-[190px] px-4 py-3 align-top whitespace-normal max-lg:block max-lg:w-full max-lg:max-w-none max-lg:min-w-0 max-lg:px-0">
                                                                <div className="flex flex-wrap items-center justify-between gap-2">
                                                                    <div className="flex min-w-0 flex-wrap items-center gap-2">
                                                                        <span className="text-xs font-medium text-muted-foreground lg:hidden">
                                                                            Status
                                                                        </span>
                                                                        <StatusBadge
                                                                            status={badgeStatus(
                                                                                item.status,
                                                                            )}
                                                                            label={
                                                                                item.status
                                                                            }
                                                                        />
                                                                    </div>
                                                                    {canDecide &&
                                                                        item.can_decide &&
                                                                        item.status ===
                                                                            'diajukan' && (
                                                                            <div className="lg:hidden">
                                                                                {decisionActions(
                                                                                    'correction',
                                                                                    item,
                                                                                )}
                                                                            </div>
                                                                        )}
                                                                </div>
                                                                {item.status !==
                                                                    'diajukan' &&
                                                                    item.decider && (
                                                                        <p className="mt-1.5 text-xs leading-snug text-muted-foreground">
                                                                            Diputuskan
                                                                            oleh{' '}
                                                                            {
                                                                                item
                                                                                    .decider
                                                                                    .name
                                                                            }
                                                                            {item.decided_at
                                                                                ? ` • ${formatDate(item.decided_at.slice(0, 10))}`
                                                                                : ''}
                                                                        </p>
                                                                    )}
                                                                {item.decision_note && (
                                                                    <TruncatedText
                                                                        text={`“${item.decision_note}”`}
                                                                        className="mt-0.5 line-clamp-2 cursor-help text-xs leading-snug text-muted-foreground italic"
                                                                    />
                                                                )}
                                                            </TableCell>
                                                            {canDecide && (
                                                                <TableCell className="py-3 pr-4 pl-2 text-right align-top whitespace-nowrap max-lg:hidden">
                                                                    {item.can_decide &&
                                                                    item.status ===
                                                                        'diajukan' ? (
                                                                        decisionActions(
                                                                            'correction',
                                                                            item,
                                                                        )
                                                                    ) : (
                                                                        <span className="text-muted-foreground">
                                                                            —
                                                                        </span>
                                                                    )}
                                                                </TableCell>
                                                            )}
                                                        </TableRow>
                                                    ),
                                                )}
                                            </TableBody>
                                        </Table>
                                    )}
                                    <div className="px-4 pb-4 sm:px-6">
                                        <PageLinks
                                            page={corrections}
                                            noun="pengajuan koreksi"
                                        />
                                    </div>
                                </CardContent>
                            </Card>
                        </motion.div>
                    ) : (
                        <motion.div
                            key="leaves"
                            initial={{ opacity: 0, y: 4 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={{ opacity: 0, y: -4 }}
                            transition={{ duration: 0.15 }}
                        >
                            <Card className="gap-0 overflow-hidden rounded-xl border border-border bg-card py-0 shadow-xs">
                                <CardHeader className="py-5">
                                    <CardTitle>
                                        Daftar Permohonan Izin / Sakit
                                    </CardTitle>
                                    <CardDescription>
                                        Permohonan izin atau sakit oleh siswa
                                    </CardDescription>
                                </CardHeader>
                                <CardContent className="px-0">
                                    {leaves.data.length === 0 ? (
                                        <div className="px-6 pb-6">
                                            <Empty className="border">
                                                <EmptyHeader>
                                                    <EmptyMedia variant="icon">
                                                        <Inbox />
                                                    </EmptyMedia>
                                                    <EmptyTitle>
                                                        Belum ada permohonan
                                                        izin/sakit
                                                    </EmptyTitle>
                                                    <EmptyDescription>
                                                        Tidak ada data
                                                        permohonan izin/sakit.
                                                    </EmptyDescription>
                                                </EmptyHeader>
                                            </Empty>
                                        </div>
                                    ) : (
                                        <Table className="max-lg:block lg:min-w-[760px]">
                                            <TableHeader className="max-lg:hidden">
                                                <TableRow className="border-b-0! bg-muted/40 text-left text-xs text-muted-foreground hover:bg-muted/40">
                                                    <TableHead
                                                        scope="col"
                                                        className="h-auto py-2.5 pr-2 pl-4 font-semibold"
                                                    >
                                                        Siswa
                                                    </TableHead>
                                                    <TableHead
                                                        scope="col"
                                                        className="h-auto px-4 py-2.5 font-semibold"
                                                    >
                                                        Jenis
                                                    </TableHead>
                                                    <TableHead
                                                        scope="col"
                                                        className="h-auto px-4 py-2.5 font-semibold"
                                                    >
                                                        Rentang Tanggal
                                                    </TableHead>
                                                    <TableHead
                                                        scope="col"
                                                        className="h-auto px-4 py-2.5 font-semibold"
                                                    >
                                                        Alasan
                                                    </TableHead>
                                                    <TableHead
                                                        scope="col"
                                                        className="h-auto px-4 py-2.5 font-semibold"
                                                    >
                                                        Lampiran
                                                    </TableHead>
                                                    <TableHead
                                                        scope="col"
                                                        className="h-auto px-4 py-2.5 font-semibold"
                                                    >
                                                        Status
                                                    </TableHead>
                                                    {canDecide && (
                                                        <TableHead
                                                            scope="col"
                                                            className="h-auto py-2.5 pr-4 pl-2 text-right font-semibold"
                                                        >
                                                            Aksi
                                                        </TableHead>
                                                    )}
                                                </TableRow>
                                            </TableHeader>
                                            <TableBody className="max-lg:block">
                                                {leaves.data.map((item) => (
                                                    <TableRow
                                                        key={item.id}
                                                        className="border-b-0 transition-colors hover:bg-muted/40 max-lg:mx-2 max-lg:my-2 max-lg:block max-lg:rounded-lg max-lg:bg-muted max-lg:px-2 max-lg:py-3 max-lg:hover:bg-muted"
                                                    >
                                                        <TableCell className="px-4 py-3 pl-4 align-top whitespace-normal max-lg:block max-lg:w-full max-lg:px-0 max-lg:pt-0 max-lg:pb-1">
                                                            <div className="flex items-center gap-3">
                                                                <UserAvatar
                                                                    photoOnly
                                                                    user={{
                                                                        name:
                                                                            item
                                                                                .placement
                                                                                ?.student
                                                                                ?.name ??
                                                                            '-',
                                                                        avatar:
                                                                            item
                                                                                .placement
                                                                                ?.student
                                                                                ?.avatar ??
                                                                            null,
                                                                    }}
                                                                    className="size-9 shrink-0"
                                                                />
                                                                <div className="min-w-0">
                                                                    <p className="font-medium break-words">
                                                                        {
                                                                            item
                                                                                .placement
                                                                                ?.student
                                                                                ?.name
                                                                        }
                                                                    </p>
                                                                    <p className="mt-0.5 text-xs break-words text-muted-foreground">
                                                                        {
                                                                            item
                                                                                .placement
                                                                                ?.place
                                                                                ?.name
                                                                        }
                                                                    </p>
                                                                </div>
                                                            </div>
                                                        </TableCell>
                                                        <TableCell className="px-4 py-3 align-top whitespace-nowrap max-lg:flex max-lg:items-center max-lg:justify-between max-lg:gap-3 max-lg:px-0">
                                                            <span className="block text-xs font-medium text-muted-foreground lg:hidden">
                                                                Jenis
                                                            </span>
                                                            <Badge
                                                                variant="outline"
                                                                className={`rounded-full text-[11px] font-semibold uppercase ${
                                                                    item.type ===
                                                                    'sakit'
                                                                        ? 'border-rose-500/20 bg-rose-500/10 text-rose-600 dark:text-rose-400'
                                                                        : 'border-sky-500/20 bg-sky-500/10 text-sky-600 dark:text-sky-400'
                                                                }`}
                                                            >
                                                                {item.type}
                                                            </Badge>
                                                        </TableCell>
                                                        <TableCell className="px-4 py-3 align-top whitespace-nowrap tabular-nums max-lg:flex max-lg:items-center max-lg:justify-between max-lg:gap-3 max-lg:px-0">
                                                            <span className="block text-xs font-medium text-muted-foreground lg:hidden">
                                                                Rentang tanggal
                                                            </span>
                                                            {item.start_date ===
                                                            item.end_date ? (
                                                                formatDate(
                                                                    item.start_date,
                                                                )
                                                            ) : (
                                                                <>
                                                                    {formatDate(
                                                                        item.start_date,
                                                                    )}
                                                                    <span className="text-muted-foreground">
                                                                        {' '}
                                                                        –{' '}
                                                                    </span>
                                                                    {formatDate(
                                                                        item.end_date,
                                                                    )}
                                                                </>
                                                            )}
                                                        </TableCell>
                                                        <TableCell className="max-w-[260px] px-4 py-3 align-top whitespace-normal max-lg:block max-lg:w-full max-lg:max-w-none max-lg:px-0">
                                                            <span className="mb-1 block text-xs font-medium text-muted-foreground lg:hidden">
                                                                Alasan
                                                            </span>
                                                            <TruncatedText
                                                                text={
                                                                    item.reason
                                                                }
                                                                className="line-clamp-2 cursor-help leading-snug"
                                                            />
                                                        </TableCell>
                                                        <TableCell className="px-4 py-3 align-top whitespace-nowrap max-lg:flex max-lg:items-center max-lg:justify-between max-lg:gap-3 max-lg:px-0">
                                                            <span className="block text-xs font-medium text-muted-foreground lg:hidden">
                                                                Lampiran
                                                            </span>
                                                            {item.attachment_path ? (
                                                                <Tooltip
                                                                    delayDuration={
                                                                        0
                                                                    }
                                                                >
                                                                    <TooltipTrigger
                                                                        asChild
                                                                    >
                                                                        <Button
                                                                            asChild
                                                                            variant="ghost"
                                                                            size="icon"
                                                                            className="-ml-1 size-8 text-primary hover:text-primary"
                                                                            aria-label="Unduh lampiran"
                                                                        >
                                                                            <a
                                                                                href={`/leaves/${item.id}/attachment`}
                                                                                target="_blank"
                                                                                rel="noreferrer"
                                                                            >
                                                                                <Download className="size-4" />
                                                                            </a>
                                                                        </Button>
                                                                    </TooltipTrigger>
                                                                    <TooltipContent side="top">
                                                                        Unduh
                                                                        lampiran
                                                                    </TooltipContent>
                                                                </Tooltip>
                                                            ) : (
                                                                <span className="text-muted-foreground">
                                                                    —
                                                                </span>
                                                            )}
                                                        </TableCell>
                                                        <TableCell className="max-w-[240px] min-w-[190px] px-4 py-3 align-top whitespace-normal max-lg:block max-lg:w-full max-lg:max-w-none max-lg:min-w-0 max-lg:px-0">
                                                            <div className="flex flex-wrap items-center justify-between gap-2">
                                                                <div className="flex min-w-0 flex-wrap items-center gap-2">
                                                                    <span className="text-xs font-medium text-muted-foreground lg:hidden">
                                                                        Status
                                                                    </span>
                                                                    <StatusBadge
                                                                        status={badgeStatus(
                                                                            item.status,
                                                                        )}
                                                                        label={
                                                                            item.status
                                                                        }
                                                                    />
                                                                </div>
                                                                {canDecide &&
                                                                    item.can_decide &&
                                                                    item.status ===
                                                                        'diajukan' && (
                                                                        <div className="lg:hidden">
                                                                            {decisionActions(
                                                                                'leave',
                                                                                item,
                                                                            )}
                                                                        </div>
                                                                    )}
                                                            </div>
                                                            {item.status !==
                                                                'diajukan' &&
                                                                item.decider && (
                                                                    <p className="mt-1.5 text-xs leading-snug text-muted-foreground">
                                                                        Diputuskan
                                                                        oleh{' '}
                                                                        {
                                                                            item
                                                                                .decider
                                                                                .name
                                                                        }
                                                                        {item.decided_at
                                                                            ? ` • ${formatDate(item.decided_at.slice(0, 10))}`
                                                                            : ''}
                                                                    </p>
                                                                )}
                                                            {item.decision_note && (
                                                                <TruncatedText
                                                                    text={`“${item.decision_note}”`}
                                                                    className="mt-0.5 line-clamp-2 cursor-help text-xs leading-snug text-muted-foreground italic"
                                                                />
                                                            )}
                                                        </TableCell>
                                                        {canDecide && (
                                                            <TableCell className="py-3 pr-4 pl-2 text-right align-top whitespace-nowrap max-lg:hidden">
                                                                {item.can_decide &&
                                                                item.status ===
                                                                    'diajukan' ? (
                                                                    decisionActions(
                                                                        'leave',
                                                                        item,
                                                                    )
                                                                ) : (
                                                                    <span className="text-muted-foreground">
                                                                        —
                                                                    </span>
                                                                )}
                                                            </TableCell>
                                                        )}
                                                    </TableRow>
                                                ))}
                                            </TableBody>
                                        </Table>
                                    )}
                                    <div className="px-4 pb-4 sm:px-6">
                                        <PageLinks
                                            page={leaves}
                                            noun="pengajuan izin/sakit"
                                        />
                                    </div>
                                </CardContent>
                            </Card>
                        </motion.div>
                    )}
                </AnimatePresence>
            </div>

            {/* Modal Konfirmasi Persetujuan / Penolakan */}
            <Dialog
                open={!!actionModal}
                onOpenChange={(open: boolean) => !open && setActionModal(null)}
            >
                <DialogContent className="max-h-[85dvh] overflow-y-auto p-4 sm:p-6">
                    <DialogHeader>
                        <DialogTitle>
                            {actionModal?.action === 'approve'
                                ? 'Setujui Pengajuan'
                                : 'Tolak Pengajuan'}
                        </DialogTitle>
                        <DialogDescription>
                            {actionModal?.action === 'approve'
                                ? 'Berikan catatan persetujuan jika diperlukan (opsional).'
                                : 'Wajib mencantumkan alasan penolakan agar siswa memahami alasannya.'}
                        </DialogDescription>
                    </DialogHeader>
                    <div className="space-y-1 rounded-lg bg-muted p-3 text-sm break-words">
                        <p>
                            Siswa:{' '}
                            <span className="font-medium">
                                {actionModal?.studentName}
                            </span>
                        </p>
                        <p>
                            Tanggal pengajuan:{' '}
                            <span className="font-medium">
                                {actionModal?.dateLabel}
                            </span>
                        </p>
                        <p className="text-muted-foreground">
                            {actionModal?.action === 'approve'
                                ? actionModal.type === 'correction'
                                    ? 'Absensi siswa pada tanggal tersebut akan ditandai hadir dan siswa menerima pemberitahuan. Keputusan ini tidak dapat diubah.'
                                    : 'Izin/sakit siswa pada rentang tersebut akan disetujui dan siswa menerima pemberitahuan. Keputusan ini tidak dapat diubah.'
                                : 'Pengajuan akan ditolak, status kehadiran siswa tidak berubah, dan siswa menerima pemberitahuan beserta catatan penolakan Anda.'}
                        </p>
                    </div>
                    <form onSubmit={submitDecision} className="space-y-4">
                        <div className="space-y-1.5">
                            <Label htmlFor="decision_note">
                                Catatan Keputusan{' '}
                                {actionModal?.action === 'reject' && (
                                    <span className="text-destructive">*</span>
                                )}
                            </Label>
                            <Textarea
                                id="decision_note"
                                rows={3}
                                placeholder={
                                    actionModal?.action === 'approve'
                                        ? 'Catatan tambahan...'
                                        : 'Alasan penolakan pengajuan...'
                                }
                                value={form.data.decision_note}
                                onChange={(e) =>
                                    form.setData(
                                        'decision_note',
                                        e.target.value,
                                    )
                                }
                                className="min-h-20"
                            />
                            <InputError message={form.errors.decision_note} />
                            {Object.entries(form.errors)
                                .filter(([k]) => k !== 'decision_note')
                                .map(([k, err]) => (
                                    <p
                                        key={k}
                                        className="text-sm font-medium text-destructive"
                                    >
                                        {err}
                                    </p>
                                ))}
                        </div>
                        <DialogFooter>
                            <Button
                                type="button"
                                variant="outline"
                                onClick={() => setActionModal(null)}
                            >
                                Batal
                            </Button>
                            <Button
                                type="submit"
                                variant={
                                    actionModal?.action === 'reject'
                                        ? 'destructive'
                                        : 'default'
                                }
                                disabled={
                                    form.processing ||
                                    (actionModal?.action === 'reject' &&
                                        !form.data.decision_note.trim())
                                }
                            >
                                {form.processing && <Spinner />}
                                {actionModal?.action === 'approve'
                                    ? 'Konfirmasi Setujui'
                                    : 'Konfirmasi Tolak'}
                            </Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>
        </>
    );
}
