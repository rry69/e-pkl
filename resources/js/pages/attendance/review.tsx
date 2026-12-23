import { FormEvent, MouseEvent, ReactNode, useMemo, useState } from 'react';
import { Head, router, useForm, usePage } from '@inertiajs/react';
import {
    CalendarCheck,
    Check,
    ClipboardCheck,
    Download,
    Eye,
    MailIn,
    NavArrowLeft,
    NavArrowRight,
    Search,
    Xmark,
} from 'iconoir-react';
import { MaskReveal } from '@/components/animata/text/mask-reveal';
import { AnimatePresence, motion } from 'motion/react';
import { DashboardSegmentedToggle } from '@/components/dashboard/dashboard-segmented-toggle';
import { StatusBadge } from '@/components/kokonutui/status-badge';
import { UserAvatar } from '@/components/user-avatar';
import { Button } from '@/components/ui/button';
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
    EmptyContent,
    EmptyDescription,
    EmptyHeader,
    EmptyMedia,
    EmptyTitle,
} from '@/components/ui/empty';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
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
import { cn } from '@/lib/utils';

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

type SubmissionKind = 'correction' | 'leave';

const badgeStatus = (status: string): 'active' | 'inactive' | 'warning' => {
    if (status === 'disetujui') return 'active';
    if (status === 'ditolak') return 'inactive';
    return 'warning';
};

const formatDate = (val: string): string => {
    if (!val) return '-';
    return `${val.slice(8, 10)}/${val.slice(5, 7)}/${val.slice(0, 4)}`;
};

const attachmentUrl = (kind: SubmissionKind, id: number): string =>
    kind === 'correction'
        ? `/attendance/corrections/${id}/attachment`
        : `/leaves/${id}/attachment`;

const isImagePath = (path: string): boolean =>
    /\.(jpe?g|png|webp|gif)$/i.test(path);

const isPdfPath = (path: string): boolean => /\.pdf$/i.test(path);

const dateLabelFor = (
    kind: SubmissionKind,
    item: Correction | Leave,
): string => {
    if (kind === 'correction') {
        return formatDate((item as Correction).date);
    }
    const leave = item as Leave;
    return leave.start_date === leave.end_date
        ? formatDate(leave.start_date)
        : `${formatDate(leave.start_date)} – ${formatDate(leave.end_date)}`;
};

function PageLinks<T>({ page, noun }: { page: Paginated<T>; noun: string }) {
    if (page.last_page <= 1) return null;

    return (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-border/50 pt-4">
            <span className="text-xs text-muted-foreground tabular-nums">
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
                                        <NavArrowLeft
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
                                        <NavArrowRight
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

function ReviewStatCard({
    label,
    value,
    hint,
    icon: Icon,
}: {
    label: string;
    value: number;
    hint: string;
    icon: typeof ClipboardCheck;
}) {
    return (
        <div className="flex min-w-0 flex-col rounded-xl border border-border/60 bg-card p-3.5 sm:p-4">
            <div className="flex items-start justify-between gap-2">
                <span className="text-[11px] font-medium text-muted-foreground">
                    {label}
                </span>
                <Icon
                    aria-hidden="true"
                    className="size-4 shrink-0 text-muted-foreground/70"
                />
            </div>
            <span className="mt-2 text-2xl leading-none font-semibold tracking-tight text-foreground tabular-nums">
                {value}
            </span>
            <p className="mt-2 text-[11px] leading-snug text-muted-foreground">
                {hint}
            </p>
        </div>
    );
}

function DetailField({
    label,
    children,
}: {
    label: string;
    children: ReactNode;
}) {
    return (
        <div className="grid min-w-0 gap-0.5">
            <dt className="text-[10px] font-semibold tracking-wider text-muted-foreground uppercase">
                {label}
            </dt>
            <dd className="text-[13px] leading-snug break-words text-foreground">
                {children}
            </dd>
        </div>
    );
}

function AttachmentPreview({ url, path }: { url: string; path: string }) {
    const [failed, setFailed] = useState(false);

    if (!failed && isImagePath(path)) {
        return (
            <a
                href={url}
                target="_blank"
                rel="noreferrer"
                className="block overflow-hidden rounded-lg bg-muted/30"
                aria-label="Buka lampiran di tab baru"
            >
                <img
                    src={url}
                    alt="Lampiran pengajuan"
                    className="max-h-64 w-full object-contain"
                    onError={() => setFailed(true)}
                />
            </a>
        );
    }

    if (!failed && isPdfPath(path)) {
        return (
            <iframe
                src={url}
                title="Pratinjau lampiran pengajuan"
                className="h-64 w-full rounded-lg border border-border/50 bg-muted/30"
                onError={() => setFailed(true)}
            />
        );
    }

    return (
        <p className="rounded-lg bg-muted/30 px-3 py-2.5 text-xs text-muted-foreground">
            Pratinjau tidak tersedia. Gunakan tautan unduh lampiran di atas.
        </p>
    );
}

function SubmissionDetailDialog({
    kind,
    item,
    canDecide,
    onClose,
    onDecision,
}: {
    kind: SubmissionKind;
    item: Correction | Leave;
    canDecide: boolean;
    onClose: () => void;
    onDecision: (
        action: 'approve' | 'reject',
        item: Correction | Leave,
    ) => void;
}) {
    const student = item.placement?.student;
    const studentName = student?.name ?? '-';
    const avatar = student?.avatar ?? null;
    const placeName = item.placement?.place?.name ?? '-';
    const dateLabel = dateLabelFor(kind, item);
    const attachment = item.attachment_path;
    const url = attachmentUrl(kind, item.id);
    const canAct = canDecide && item.can_decide && item.status === 'diajukan';
    const leaveType = kind === 'leave' ? (item as Leave).type : null;

    return (
        <Dialog open onOpenChange={(open) => !open && onClose()}>
            <DialogContent className="flex max-h-[90dvh] flex-col gap-0 overflow-hidden p-0 sm:max-w-xl">
                <DialogHeader className="shrink-0 border-b border-border/50 px-5 pt-5 pr-12 pb-4 text-left">
                    <div className="flex items-start gap-3">
                        <UserAvatar
                            photoOnly
                            user={{ name: studentName, avatar }}
                            className="size-10 shrink-0"
                        />
                        <div className="min-w-0 flex-1">
                            <DialogTitle className="truncate text-base font-semibold">
                                {studentName}
                            </DialogTitle>
                            <DialogDescription className="mt-0.5 truncate text-xs">
                                {placeName}
                            </DialogDescription>
                            <div className="mt-2 flex flex-wrap items-center gap-1.5">
                                <StatusBadge
                                    status={badgeStatus(item.status)}
                                    label={item.status}
                                    showDot={false}
                                    className="px-2 py-0 text-[11px]"
                                />
                                {kind === 'correction' ? (
                                    <span className="rounded-full bg-primary/10 px-2 py-0.5 text-[11px] font-medium text-primary">
                                        Koreksi Absensi
                                    </span>
                                ) : (
                                    <span
                                        className={cn(
                                            'rounded-full px-2 py-0.5 text-[11px] font-medium',
                                            leaveType === 'sakit'
                                                ? 'bg-rose-500/10 text-rose-700 dark:text-rose-400'
                                                : 'bg-sky-500/10 text-sky-700 dark:text-sky-400',
                                        )}
                                    >
                                        {leaveType === 'sakit'
                                            ? 'Sakit'
                                            : 'Izin'}
                                    </span>
                                )}
                            </div>
                        </div>
                    </div>
                </DialogHeader>
                <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4">
                    <dl className="grid gap-3 sm:grid-cols-2">
                        <DetailField
                            label={
                                kind === 'correction'
                                    ? 'Tanggal absensi'
                                    : 'Rentang tanggal'
                            }
                        >
                            <span className="tabular-nums">{dateLabel}</span>
                        </DetailField>
                        <DetailField label="Tempat PKL">
                            {placeName}
                        </DetailField>
                        <DetailField label="Status pengajuan">
                            <span className="capitalize">{item.status}</span>
                        </DetailField>
                        <DetailField label="Keputusan">
                            {item.status === 'diajukan'
                                ? 'Menunggu keputusan'
                                : item.decider
                                  ? `${item.decider.name}${item.decided_at ? ` · ${formatDate(item.decided_at.slice(0, 10))}` : ''}`
                                  : '-'}
                        </DetailField>
                    </dl>
                    <div className="mt-4 grid gap-1.5">
                        <h3 className="text-[10px] font-semibold tracking-wider text-muted-foreground uppercase">
                            Alasan pengajuan
                        </h3>
                        <p className="rounded-lg bg-muted/30 px-3 py-2.5 text-[13px] leading-relaxed break-words whitespace-pre-wrap text-foreground">
                            {item.reason}
                        </p>
                    </div>
                    {item.decision_note && (
                        <div className="mt-4 grid gap-1.5">
                            <h3 className="text-[10px] font-semibold tracking-wider text-muted-foreground uppercase">
                                Catatan keputusan
                            </h3>
                            <p className="rounded-lg bg-muted/30 px-3 py-2.5 text-[13px] leading-relaxed break-words whitespace-pre-wrap text-foreground">
                                {item.decision_note}
                            </p>
                        </div>
                    )}
                    <div className="mt-4 grid gap-1.5">
                        <div className="flex items-center justify-between gap-2">
                            <h3 className="text-[10px] font-semibold tracking-wider text-muted-foreground uppercase">
                                Lampiran
                            </h3>
                            {attachment && (
                                <a
                                    href={url}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="inline-flex items-center gap-1 text-[11px] font-medium text-primary underline-offset-4 hover:underline"
                                >
                                    <Download
                                        aria-hidden="true"
                                        className="size-3.5"
                                    />
                                    Unduh lampiran
                                </a>
                            )}
                        </div>
                        {attachment ? (
                            <AttachmentPreview url={url} path={attachment} />
                        ) : (
                            <p className="text-xs text-muted-foreground">
                                Tidak ada lampiran yang diunggah.
                            </p>
                        )}
                    </div>
                </div>
                <div className="flex shrink-0 flex-wrap items-center justify-end gap-2 border-t border-border/50 px-5 py-3.5">
                    <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={onClose}
                    >
                        Tutup
                    </Button>
                    {canAct && (
                        <>
                            <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                className="text-destructive hover:text-destructive/80"
                                onClick={() => onDecision('reject', item)}
                            >
                                <Xmark className="mr-1 size-3.5" />
                                Tolak
                            </Button>
                            <Button
                                type="button"
                                size="sm"
                                onClick={() => onDecision('approve', item)}
                            >
                                <Check className="mr-1 size-3.5" />
                                Setujui
                            </Button>
                        </>
                    )}
                </div>
            </DialogContent>
        </Dialog>
    );
}

export default function AttendanceReview({
    corrections,
    leaves,
    pendingCounts,
    canDecide,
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
    const [detail, setDetail] = useState<{
        type: SubmissionKind;
        item: Correction | Leave;
    } | null>(null);
    const [query, setQuery] = useState('');
    const [statusFilter, setStatusFilter] = useState('all');
    const [leaveTypeFilter, setLeaveTypeFilter] = useState('all');

    const form = useForm<{ decision_note: string }>({
        decision_note: '',
    });

    const filteredCorrections = useMemo(() => {
        const keyword = query.trim().toLowerCase();
        return corrections.data.filter((item) => {
            if (statusFilter !== 'all' && item.status !== statusFilter) {
                return false;
            }
            if (!keyword) return true;
            return [
                item.placement?.student?.name ?? '',
                item.placement?.place?.name ?? '',
                item.reason ?? '',
                item.decision_note ?? '',
            ]
                .join(' ')
                .toLowerCase()
                .includes(keyword);
        });
    }, [corrections.data, query, statusFilter]);

    const filteredLeaves = useMemo(() => {
        const keyword = query.trim().toLowerCase();
        return leaves.data.filter((item) => {
            if (statusFilter !== 'all' && item.status !== statusFilter) {
                return false;
            }
            if (leaveTypeFilter !== 'all' && item.type !== leaveTypeFilter) {
                return false;
            }
            if (!keyword) return true;
            return [
                item.placement?.student?.name ?? '',
                item.placement?.place?.name ?? '',
                item.reason ?? '',
                item.decision_note ?? '',
            ]
                .join(' ')
                .toLowerCase()
                .includes(keyword);
        });
    }, [leaves.data, query, statusFilter, leaveTypeFilter]);

    const activeFilterCount = [
        query.trim() !== '',
        statusFilter !== 'all',
        activeTab === 'leaves' && leaveTypeFilter !== 'all',
    ].filter(Boolean).length;

    const resetFilters = () => {
        setQuery('');
        setStatusFilter('all');
        setLeaveTypeFilter('all');
    };

    const openAction = (
        type: SubmissionKind,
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
            dateLabel: dateLabelFor(type, item),
        });
    };

    const attachmentAction = (kind: SubmissionKind, item: Correction | Leave) =>
        item.attachment_path ? (
            <Tooltip delayDuration={0}>
                <TooltipTrigger asChild>
                    <Button
                        asChild
                        variant="ghost"
                        size="icon"
                        className="-ml-1 size-8 text-primary hover:text-primary"
                        aria-label="Unduh lampiran"
                    >
                        <a
                            href={attachmentUrl(kind, item.id)}
                            target="_blank"
                            rel="noreferrer"
                        >
                            <Download className="size-4" />
                        </a>
                    </Button>
                </TooltipTrigger>
                <TooltipContent side="top">Unduh lampiran</TooltipContent>
            </Tooltip>
        ) : (
            <span className="text-muted-foreground">—</span>
        );

    const rowActions = (kind: SubmissionKind, item: Correction | Leave) => {
        const canAct =
            canDecide && item.can_decide && item.status === 'diajukan';
        return (
            <div className="flex shrink-0 items-center justify-end gap-1.5">
                <Tooltip delayDuration={0}>
                    <TooltipTrigger asChild>
                        <Button
                            type="button"
                            size="icon"
                            variant="ghost"
                            className="size-8 text-muted-foreground hover:text-foreground"
                            onClick={() => setDetail({ type: kind, item })}
                            aria-label="Lihat detail"
                        >
                            <Eye className="size-4" />
                        </Button>
                    </TooltipTrigger>
                    <TooltipContent side="top">Lihat detail</TooltipContent>
                </Tooltip>
                {canAct && (
                    <>
                        <Tooltip delayDuration={0}>
                            <TooltipTrigger asChild>
                                <Button
                                    type="button"
                                    size="icon"
                                    variant="outline"
                                    className="size-8 text-green-600 hover:text-green-700"
                                    onClick={() =>
                                        openAction(kind, 'approve', item)
                                    }
                                    aria-label="Setujui"
                                >
                                    <Check className="size-4" />
                                </Button>
                            </TooltipTrigger>
                            <TooltipContent side="top">Setujui</TooltipContent>
                        </Tooltip>
                        <Tooltip delayDuration={0}>
                            <TooltipTrigger asChild>
                                <Button
                                    type="button"
                                    size="icon"
                                    variant="outline"
                                    className="size-8 text-destructive hover:text-destructive/80"
                                    onClick={() =>
                                        openAction(kind, 'reject', item)
                                    }
                                    aria-label="Tolak"
                                >
                                    <Xmark className="size-4" />
                                </Button>
                            </TooltipTrigger>
                            <TooltipContent side="top">Tolak</TooltipContent>
                        </Tooltip>
                    </>
                )}
            </div>
        );
    };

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

    const activeDataCount =
        activeTab === 'corrections'
            ? corrections.data.length
            : leaves.data.length;
    const tableHeadClass =
        'h-auto px-4 py-2.5 text-[11px] font-semibold tracking-wide text-muted-foreground uppercase';

    return (
        <>
            <Head title="Review Absensi & Izin" />
            <div className="flex min-w-0 flex-1 flex-col gap-4 p-4 md:p-6">
                <div className="flex flex-wrap items-end justify-between gap-3">
                    <div className="min-w-0">
                        <h1 className="text-xl font-bold tracking-tight sm:text-2xl">
                            <MaskReveal>
                                Review Absensi &amp; Izin PKL
                            </MaskReveal>
                        </h1>
                        <p className="mt-1 max-w-2xl text-sm text-muted-foreground">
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

                <div
                    role="group"
                    aria-label="Ringkasan pengajuan absensi"
                    className="grid grid-cols-1 gap-3 min-[360px]:grid-cols-2 lg:grid-cols-4"
                >
                    <ReviewStatCard
                        label="Total Pengajuan"
                        value={corrections.total + leaves.total}
                        hint="Seluruh koreksi absensi dan izin/sakit"
                        icon={ClipboardCheck}
                    />
                    <ReviewStatCard
                        label="Menunggu Keputusan"
                        value={pendingCounts.corrections + pendingCounts.leaves}
                        hint={`${pendingCounts.corrections} koreksi · ${pendingCounts.leaves} izin/sakit`}
                        icon={CalendarCheck}
                    />
                    <ReviewStatCard
                        label="Koreksi Absensi"
                        value={corrections.total}
                        hint={`${pendingCounts.corrections} menunggu keputusan`}
                        icon={ClipboardCheck}
                    />
                    <ReviewStatCard
                        label="Izin & Sakit"
                        value={leaves.total}
                        hint={`${pendingCounts.leaves} menunggu keputusan`}
                        icon={CalendarCheck}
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
                            <div className="overflow-hidden rounded-xl border border-border/60 bg-card">
                                <div className="flex flex-wrap items-start justify-between gap-2 px-4 pt-4 pb-3">
                                    <div>
                                        <h2 className="text-sm font-semibold text-foreground">
                                            Daftar Pengajuan Koreksi Absensi
                                        </h2>
                                        <p className="mt-0.5 text-xs text-muted-foreground">
                                            Pengajuan koreksi status kehadiran
                                            oleh siswa
                                        </p>
                                    </div>
                                    <span className="text-[11px] text-muted-foreground tabular-nums">
                                        {filteredCorrections.length} dari{' '}
                                        {activeDataCount} pengajuan
                                    </span>
                                </div>
                                <div className="flex flex-col gap-2 border-t border-border/50 px-4 py-3 sm:flex-row sm:items-center">
                                    <div className="relative min-w-0 flex-1">
                                        <Label
                                            htmlFor="review-search-corrections"
                                            className="sr-only"
                                        >
                                            Cari pengajuan koreksi
                                        </Label>
                                        <Search
                                            aria-hidden="true"
                                            className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
                                        />
                                        <Input
                                            id="review-search-corrections"
                                            type="search"
                                            value={query}
                                            onChange={(event) =>
                                                setQuery(event.target.value)
                                            }
                                            placeholder="Cari siswa, tempat PKL, atau alasan"
                                            className="h-9 pl-9 text-[13px]"
                                        />
                                    </div>
                                    <Select
                                        value={statusFilter}
                                        onValueChange={setStatusFilter}
                                    >
                                        <SelectTrigger
                                            className="h-9 w-full text-[13px] sm:w-40"
                                            aria-label="Filter status pengajuan"
                                        >
                                            <SelectValue />
                                        </SelectTrigger>
                                        <SelectContent>
                                            <SelectItem value="all">
                                                Semua status
                                            </SelectItem>
                                            <SelectItem value="diajukan">
                                                Diajukan
                                            </SelectItem>
                                            <SelectItem value="disetujui">
                                                Disetujui
                                            </SelectItem>
                                            <SelectItem value="ditolak">
                                                Ditolak
                                            </SelectItem>
                                        </SelectContent>
                                    </Select>
                                    {activeFilterCount > 0 && (
                                        <Button
                                            type="button"
                                            variant="ghost"
                                            size="sm"
                                            onClick={resetFilters}
                                            className="h-9 shrink-0 text-xs text-muted-foreground hover:text-foreground"
                                        >
                                            <Xmark
                                                aria-hidden="true"
                                                className="mr-1 size-3.5"
                                            />
                                            Reset
                                        </Button>
                                    )}
                                </div>
                                {corrections.data.length === 0 ? (
                                    <div className="border-t border-border/50 px-4 py-4">
                                        <Empty className="border-0 p-4">
                                            <EmptyHeader>
                                                <EmptyMedia variant="icon">
                                                    <MailIn />
                                                </EmptyMedia>
                                                <EmptyTitle>
                                                    Belum ada pengajuan koreksi
                                                </EmptyTitle>
                                                <EmptyDescription>
                                                    Tidak ada data pengajuan
                                                    koreksi absensi.
                                                </EmptyDescription>
                                            </EmptyHeader>
                                        </Empty>
                                    </div>
                                ) : filteredCorrections.length === 0 ? (
                                    <div className="border-t border-border/50 px-4 py-4">
                                        <Empty className="border-0 p-4">
                                            <EmptyHeader>
                                                <EmptyTitle className="text-sm">
                                                    Tidak ada pengajuan yang
                                                    cocok dengan filter.
                                                </EmptyTitle>
                                                <EmptyDescription>
                                                    Coba ubah kata kunci atau
                                                    reset filter.
                                                </EmptyDescription>
                                            </EmptyHeader>
                                            <EmptyContent>
                                                <Button
                                                    type="button"
                                                    size="sm"
                                                    variant="outline"
                                                    onClick={resetFilters}
                                                >
                                                    <Xmark className="size-4" />
                                                    Reset filter
                                                </Button>
                                            </EmptyContent>
                                        </Empty>
                                    </div>
                                ) : (
                                    <div className="hidden xl:block">
                                        <Table className="min-w-[720px]">
                                            <TableHeader>
                                                <TableRow className="border-b-0 bg-muted/30 text-left hover:bg-muted/30">
                                                    <TableHead
                                                        scope="col"
                                                        className={cn(
                                                            tableHeadClass,
                                                            'pr-2 pl-4',
                                                        )}
                                                    >
                                                        Siswa
                                                    </TableHead>
                                                    <TableHead
                                                        scope="col"
                                                        className={
                                                            tableHeadClass
                                                        }
                                                    >
                                                        Tanggal
                                                    </TableHead>
                                                    <TableHead
                                                        scope="col"
                                                        className={
                                                            tableHeadClass
                                                        }
                                                    >
                                                        Alasan
                                                    </TableHead>
                                                    <TableHead
                                                        scope="col"
                                                        className={
                                                            tableHeadClass
                                                        }
                                                    >
                                                        Lampiran
                                                    </TableHead>
                                                    <TableHead
                                                        scope="col"
                                                        className={
                                                            tableHeadClass
                                                        }
                                                    >
                                                        Status
                                                    </TableHead>
                                                    <TableHead
                                                        scope="col"
                                                        className={cn(
                                                            tableHeadClass,
                                                            'pr-4 pl-2 text-right',
                                                        )}
                                                    >
                                                        Aksi
                                                    </TableHead>
                                                </TableRow>
                                            </TableHeader>
                                            <TableBody>
                                                {filteredCorrections.map(
                                                    (item) => (
                                                        <TableRow
                                                            key={item.id}
                                                            className="border-b border-border/50 transition-colors last:border-b-0 hover:bg-muted/30"
                                                        >
                                                            <TableCell className="px-4 py-3 pl-4 align-top whitespace-normal">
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
                                                                        <p className="text-[13px] font-semibold break-words text-foreground">
                                                                            {
                                                                                item
                                                                                    .placement
                                                                                    ?.student
                                                                                    ?.name
                                                                            }
                                                                        </p>
                                                                        <p className="mt-0.5 text-[11px] break-words text-muted-foreground">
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
                                                            <TableCell className="px-4 py-3 align-top whitespace-nowrap tabular-nums">
                                                                <span className="text-[13px]">
                                                                    {formatDate(
                                                                        item.date,
                                                                    )}
                                                                </span>
                                                            </TableCell>
                                                            <TableCell className="max-w-[260px] px-4 py-3 align-top whitespace-normal">
                                                                <TruncatedText
                                                                    text={
                                                                        item.reason
                                                                    }
                                                                    className="line-clamp-2 cursor-help text-[13px] leading-snug"
                                                                />
                                                            </TableCell>
                                                            <TableCell className="px-4 py-3 align-top whitespace-nowrap">
                                                                {attachmentAction(
                                                                    'correction',
                                                                    item,
                                                                )}
                                                            </TableCell>
                                                            <TableCell className="max-w-[260px] min-w-[190px] px-4 py-3 align-top whitespace-normal">
                                                                <StatusBadge
                                                                    status={badgeStatus(
                                                                        item.status,
                                                                    )}
                                                                    label={
                                                                        item.status
                                                                    }
                                                                    showDot={
                                                                        false
                                                                    }
                                                                    className="px-2 py-0 text-[11px]"
                                                                />
                                                                {item.status !==
                                                                    'diajukan' &&
                                                                    item.decider && (
                                                                        <p className="mt-1.5 text-[11px] leading-snug text-muted-foreground">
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
                                                                        className="mt-0.5 line-clamp-2 cursor-help text-[11px] leading-snug text-muted-foreground italic"
                                                                    />
                                                                )}
                                                            </TableCell>
                                                            <TableCell className="py-3 pr-4 pl-2 text-right align-top whitespace-nowrap">
                                                                {rowActions(
                                                                    'correction',
                                                                    item,
                                                                )}
                                                            </TableCell>
                                                        </TableRow>
                                                    ),
                                                )}
                                            </TableBody>
                                        </Table>
                                    </div>
                                )}
                            </div>

                            {filteredCorrections.length > 0 && (
                                <ul className="grid gap-3 md:grid-cols-2 xl:hidden">
                                    {filteredCorrections.map((item) => (
                                        <li
                                            key={item.id}
                                            className="rounded-xl border border-border/60 bg-card p-3.5 sm:p-4"
                                        >
                                            <div className="flex items-start gap-2.5">
                                                <UserAvatar
                                                    photoOnly
                                                    user={{
                                                        name:
                                                            item.placement
                                                                ?.student
                                                                ?.name ?? '-',
                                                        avatar:
                                                            item.placement
                                                                ?.student
                                                                ?.avatar ??
                                                            null,
                                                    }}
                                                    className="size-8 shrink-0"
                                                />
                                                <div className="min-w-0 flex-1">
                                                    <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
                                                        <p className="min-w-0 text-sm leading-snug font-medium break-words">
                                                            {item.placement
                                                                ?.student
                                                                ?.name ?? '-'}
                                                        </p>
                                                        <StatusBadge
                                                            status={badgeStatus(
                                                                item.status,
                                                            )}
                                                            label={item.status}
                                                            showDot={false}
                                                            className="shrink-0 px-2 py-0 text-[11px]"
                                                        />
                                                    </div>
                                                    <p className="mt-0.5 text-[11px] leading-snug break-words text-muted-foreground">
                                                        {item.placement?.place
                                                            ?.name ?? '-'}
                                                    </p>
                                                </div>
                                            </div>

                                            <dl className="mt-2.5 grid grid-cols-2 gap-x-3 gap-y-2">
                                                <div className="min-w-0">
                                                    <dt className="text-[10px] font-medium tracking-wide text-muted-foreground uppercase">
                                                        Tanggal
                                                    </dt>
                                                    <dd className="mt-0.5 text-xs leading-snug font-medium tabular-nums">
                                                        {formatDate(item.date)}
                                                    </dd>
                                                </div>
                                                <div className="min-w-0">
                                                    <dt className="text-[10px] font-medium tracking-wide text-muted-foreground uppercase">
                                                        Lampiran
                                                    </dt>
                                                    <dd className="mt-0.5">
                                                        {attachmentAction(
                                                            'correction',
                                                            item,
                                                        )}
                                                    </dd>
                                                </div>
                                            </dl>

                                            <div className="mt-2.5">
                                                <p className="text-[10px] font-medium tracking-wide text-muted-foreground uppercase">
                                                    Alasan
                                                </p>
                                                <p className="mt-0.5 text-xs leading-snug break-words">
                                                    {item.reason}
                                                </p>
                                            </div>

                                            <div className="mt-2.5 flex items-end justify-between gap-2">
                                                <div className="min-w-0 flex-1">
                                                    {item.status !==
                                                        'diajukan' &&
                                                        item.decider && (
                                                            <p className="text-[11px] leading-snug text-muted-foreground">
                                                                Diputuskan oleh{' '}
                                                                {
                                                                    item.decider
                                                                        .name
                                                                }
                                                                {item.decided_at
                                                                    ? ` • ${formatDate(item.decided_at.slice(0, 10))}`
                                                                    : ''}
                                                            </p>
                                                        )}
                                                    {item.decision_note && (
                                                        <p className="mt-0.5 text-[11px] leading-snug break-words text-muted-foreground italic">
                                                            “
                                                            {item.decision_note}
                                                            ”
                                                        </p>
                                                    )}
                                                </div>
                                                {rowActions('correction', item)}
                                            </div>
                                        </li>
                                    ))}
                                </ul>
                            )}

                            <div className="px-0.5">
                                <PageLinks
                                    page={corrections}
                                    noun="pengajuan koreksi"
                                />
                            </div>
                        </motion.div>
                    ) : (
                        <motion.div
                            key="leaves"
                            initial={{ opacity: 0, y: 4 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={{ opacity: 0, y: -4 }}
                            transition={{ duration: 0.15 }}
                        >
                            <div className="overflow-hidden rounded-xl border border-border/60 bg-card">
                                <div className="flex flex-wrap items-start justify-between gap-2 px-4 pt-4 pb-3">
                                    <div>
                                        <h2 className="text-sm font-semibold text-foreground">
                                            Daftar Permohonan Izin / Sakit
                                        </h2>
                                        <p className="mt-0.5 text-xs text-muted-foreground">
                                            Permohonan izin atau sakit oleh
                                            siswa
                                        </p>
                                    </div>
                                    <span className="text-[11px] text-muted-foreground tabular-nums">
                                        {filteredLeaves.length} dari{' '}
                                        {activeDataCount} pengajuan
                                    </span>
                                </div>
                                <div className="flex flex-col gap-2 border-t border-border/50 px-4 py-3 sm:flex-row sm:items-center">
                                    <div className="relative min-w-0 flex-1">
                                        <Label
                                            htmlFor="review-search-leaves"
                                            className="sr-only"
                                        >
                                            Cari permohonan izin/sakit
                                        </Label>
                                        <Search
                                            aria-hidden="true"
                                            className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
                                        />
                                        <Input
                                            id="review-search-leaves"
                                            type="search"
                                            value={query}
                                            onChange={(event) =>
                                                setQuery(event.target.value)
                                            }
                                            placeholder="Cari siswa, tempat PKL, atau alasan"
                                            className="h-9 pl-9 text-[13px]"
                                        />
                                    </div>
                                    <Select
                                        value={leaveTypeFilter}
                                        onValueChange={setLeaveTypeFilter}
                                    >
                                        <SelectTrigger
                                            className="h-9 w-full text-[13px] sm:w-32"
                                            aria-label="Filter jenis izin"
                                        >
                                            <SelectValue />
                                        </SelectTrigger>
                                        <SelectContent>
                                            <SelectItem value="all">
                                                Semua jenis
                                            </SelectItem>
                                            <SelectItem value="izin">
                                                Izin
                                            </SelectItem>
                                            <SelectItem value="sakit">
                                                Sakit
                                            </SelectItem>
                                        </SelectContent>
                                    </Select>
                                    <Select
                                        value={statusFilter}
                                        onValueChange={setStatusFilter}
                                    >
                                        <SelectTrigger
                                            className="h-9 w-full text-[13px] sm:w-40"
                                            aria-label="Filter status pengajuan"
                                        >
                                            <SelectValue />
                                        </SelectTrigger>
                                        <SelectContent>
                                            <SelectItem value="all">
                                                Semua status
                                            </SelectItem>
                                            <SelectItem value="diajukan">
                                                Diajukan
                                            </SelectItem>
                                            <SelectItem value="disetujui">
                                                Disetujui
                                            </SelectItem>
                                            <SelectItem value="ditolak">
                                                Ditolak
                                            </SelectItem>
                                        </SelectContent>
                                    </Select>
                                    {activeFilterCount > 0 && (
                                        <Button
                                            type="button"
                                            variant="ghost"
                                            size="sm"
                                            onClick={resetFilters}
                                            className="h-9 shrink-0 text-xs text-muted-foreground hover:text-foreground"
                                        >
                                            <Xmark
                                                aria-hidden="true"
                                                className="mr-1 size-3.5"
                                            />
                                            Reset
                                        </Button>
                                    )}
                                </div>
                                {leaves.data.length === 0 ? (
                                    <div className="border-t border-border/50 px-4 py-4">
                                        <Empty className="border-0 p-4">
                                            <EmptyHeader>
                                                <EmptyMedia variant="icon">
                                                    <MailIn />
                                                </EmptyMedia>
                                                <EmptyTitle>
                                                    Belum ada permohonan
                                                    izin/sakit
                                                </EmptyTitle>
                                                <EmptyDescription>
                                                    Tidak ada data permohonan
                                                    izin/sakit.
                                                </EmptyDescription>
                                            </EmptyHeader>
                                        </Empty>
                                    </div>
                                ) : filteredLeaves.length === 0 ? (
                                    <div className="border-t border-border/50 px-4 py-4">
                                        <Empty className="border-0 p-4">
                                            <EmptyHeader>
                                                <EmptyTitle className="text-sm">
                                                    Tidak ada permohonan yang
                                                    cocok dengan filter.
                                                </EmptyTitle>
                                                <EmptyDescription>
                                                    Coba ubah kata kunci atau
                                                    reset filter.
                                                </EmptyDescription>
                                            </EmptyHeader>
                                            <EmptyContent>
                                                <Button
                                                    type="button"
                                                    size="sm"
                                                    variant="outline"
                                                    onClick={resetFilters}
                                                >
                                                    <Xmark className="size-4" />
                                                    Reset filter
                                                </Button>
                                            </EmptyContent>
                                        </Empty>
                                    </div>
                                ) : (
                                    <div className="hidden xl:block">
                                        <Table className="min-w-[820px]">
                                            <TableHeader>
                                                <TableRow className="border-b-0 bg-muted/30 text-left hover:bg-muted/30">
                                                    <TableHead
                                                        scope="col"
                                                        className={cn(
                                                            tableHeadClass,
                                                            'pr-2 pl-4',
                                                        )}
                                                    >
                                                        Siswa
                                                    </TableHead>
                                                    <TableHead
                                                        scope="col"
                                                        className={
                                                            tableHeadClass
                                                        }
                                                    >
                                                        Jenis
                                                    </TableHead>
                                                    <TableHead
                                                        scope="col"
                                                        className={
                                                            tableHeadClass
                                                        }
                                                    >
                                                        Rentang Tanggal
                                                    </TableHead>
                                                    <TableHead
                                                        scope="col"
                                                        className={
                                                            tableHeadClass
                                                        }
                                                    >
                                                        Alasan
                                                    </TableHead>
                                                    <TableHead
                                                        scope="col"
                                                        className={
                                                            tableHeadClass
                                                        }
                                                    >
                                                        Lampiran
                                                    </TableHead>
                                                    <TableHead
                                                        scope="col"
                                                        className={
                                                            tableHeadClass
                                                        }
                                                    >
                                                        Status
                                                    </TableHead>
                                                    <TableHead
                                                        scope="col"
                                                        className={cn(
                                                            tableHeadClass,
                                                            'pr-4 pl-2 text-right',
                                                        )}
                                                    >
                                                        Aksi
                                                    </TableHead>
                                                </TableRow>
                                            </TableHeader>
                                            <TableBody>
                                                {filteredLeaves.map((item) => (
                                                    <TableRow
                                                        key={item.id}
                                                        className="border-b border-border/50 transition-colors last:border-b-0 hover:bg-muted/30"
                                                    >
                                                        <TableCell className="px-4 py-3 pl-4 align-top whitespace-normal">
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
                                                                    <p className="text-[13px] font-semibold break-words text-foreground">
                                                                        {
                                                                            item
                                                                                .placement
                                                                                ?.student
                                                                                ?.name
                                                                        }
                                                                    </p>
                                                                    <p className="mt-0.5 text-[11px] break-words text-muted-foreground">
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
                                                        <TableCell className="px-4 py-3 align-top whitespace-nowrap">
                                                            <span
                                                                className={cn(
                                                                    'inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-medium uppercase',
                                                                    item.type ===
                                                                        'sakit'
                                                                        ? 'bg-rose-500/10 text-rose-700 dark:text-rose-400'
                                                                        : 'bg-sky-500/10 text-sky-700 dark:text-sky-400',
                                                                )}
                                                            >
                                                                {item.type}
                                                            </span>
                                                        </TableCell>
                                                        <TableCell className="px-4 py-3 align-top whitespace-nowrap tabular-nums">
                                                            <span className="text-[13px]">
                                                                {dateLabelFor(
                                                                    'leave',
                                                                    item,
                                                                )}
                                                            </span>
                                                        </TableCell>
                                                        <TableCell className="max-w-[260px] px-4 py-3 align-top whitespace-normal">
                                                            <TruncatedText
                                                                text={
                                                                    item.reason
                                                                }
                                                                className="line-clamp-2 cursor-help text-[13px] leading-snug"
                                                            />
                                                        </TableCell>
                                                        <TableCell className="px-4 py-3 align-top whitespace-nowrap">
                                                            {attachmentAction(
                                                                'leave',
                                                                item,
                                                            )}
                                                        </TableCell>
                                                        <TableCell className="max-w-[260px] min-w-[190px] px-4 py-3 align-top whitespace-normal">
                                                            <StatusBadge
                                                                status={badgeStatus(
                                                                    item.status,
                                                                )}
                                                                label={
                                                                    item.status
                                                                }
                                                                showDot={false}
                                                                className="px-2 py-0 text-[11px]"
                                                            />
                                                            {item.status !==
                                                                'diajukan' &&
                                                                item.decider && (
                                                                    <p className="mt-1.5 text-[11px] leading-snug text-muted-foreground">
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
                                                                    className="mt-0.5 line-clamp-2 cursor-help text-[11px] leading-snug text-muted-foreground italic"
                                                                />
                                                            )}
                                                        </TableCell>
                                                        <TableCell className="py-3 pr-4 pl-2 text-right align-top whitespace-nowrap">
                                                            {rowActions(
                                                                'leave',
                                                                item,
                                                            )}
                                                        </TableCell>
                                                    </TableRow>
                                                ))}
                                            </TableBody>
                                        </Table>
                                    </div>
                                )}
                            </div>

                            {filteredLeaves.length > 0 && (
                                <ul className="grid gap-3 md:grid-cols-2 xl:hidden">
                                    {filteredLeaves.map((item) => (
                                        <li
                                            key={item.id}
                                            className="rounded-xl border border-border/60 bg-card p-3.5 sm:p-4"
                                        >
                                            <div className="flex items-start gap-2.5">
                                                <UserAvatar
                                                    photoOnly
                                                    user={{
                                                        name:
                                                            item.placement
                                                                ?.student
                                                                ?.name ?? '-',
                                                        avatar:
                                                            item.placement
                                                                ?.student
                                                                ?.avatar ??
                                                            null,
                                                    }}
                                                    className="size-8 shrink-0"
                                                />
                                                <div className="min-w-0 flex-1">
                                                    <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
                                                        <p className="min-w-0 text-sm leading-snug font-medium break-words">
                                                            {item.placement
                                                                ?.student
                                                                ?.name ?? '-'}
                                                        </p>
                                                        <div className="flex shrink-0 items-center gap-1.5">
                                                            <span
                                                                className={cn(
                                                                    'inline-flex items-center rounded-full px-2 py-0 text-[11px] font-medium uppercase',
                                                                    item.type ===
                                                                        'sakit'
                                                                        ? 'bg-rose-500/10 text-rose-700 dark:text-rose-400'
                                                                        : 'bg-sky-500/10 text-sky-700 dark:text-sky-400',
                                                                )}
                                                            >
                                                                {item.type}
                                                            </span>
                                                            <StatusBadge
                                                                status={badgeStatus(
                                                                    item.status,
                                                                )}
                                                                label={
                                                                    item.status
                                                                }
                                                                showDot={false}
                                                                className="px-2 py-0 text-[11px]"
                                                            />
                                                        </div>
                                                    </div>
                                                    <p className="mt-0.5 text-[11px] leading-snug break-words text-muted-foreground">
                                                        {item.placement?.place
                                                            ?.name ?? '-'}
                                                    </p>
                                                </div>
                                            </div>

                                            <dl className="mt-2.5 grid grid-cols-2 gap-x-3 gap-y-2">
                                                <div className="min-w-0">
                                                    <dt className="text-[10px] font-medium tracking-wide text-muted-foreground uppercase">
                                                        Rentang Tanggal
                                                    </dt>
                                                    <dd className="mt-0.5 text-xs leading-snug font-medium tabular-nums">
                                                        {dateLabelFor(
                                                            'leave',
                                                            item,
                                                        )}
                                                    </dd>
                                                </div>
                                                <div className="min-w-0">
                                                    <dt className="text-[10px] font-medium tracking-wide text-muted-foreground uppercase">
                                                        Lampiran
                                                    </dt>
                                                    <dd className="mt-0.5">
                                                        {attachmentAction(
                                                            'leave',
                                                            item,
                                                        )}
                                                    </dd>
                                                </div>
                                            </dl>

                                            <div className="mt-2.5">
                                                <p className="text-[10px] font-medium tracking-wide text-muted-foreground uppercase">
                                                    Alasan
                                                </p>
                                                <p className="mt-0.5 text-xs leading-snug break-words">
                                                    {item.reason}
                                                </p>
                                            </div>

                                            <div className="mt-2.5 flex items-end justify-between gap-2">
                                                <div className="min-w-0 flex-1">
                                                    {item.status !==
                                                        'diajukan' &&
                                                        item.decider && (
                                                            <p className="text-[11px] leading-snug text-muted-foreground">
                                                                Diputuskan oleh{' '}
                                                                {
                                                                    item.decider
                                                                        .name
                                                                }
                                                                {item.decided_at
                                                                    ? ` • ${formatDate(item.decided_at.slice(0, 10))}`
                                                                    : ''}
                                                            </p>
                                                        )}
                                                    {item.decision_note && (
                                                        <p className="mt-0.5 text-[11px] leading-snug break-words text-muted-foreground italic">
                                                            “
                                                            {item.decision_note}
                                                            ”
                                                        </p>
                                                    )}
                                                </div>
                                                {rowActions('leave', item)}
                                            </div>
                                        </li>
                                    ))}
                                </ul>
                            )}

                            <div className="px-0.5">
                                <PageLinks
                                    page={leaves}
                                    noun="pengajuan izin/sakit"
                                />
                            </div>
                        </motion.div>
                    )}
                </AnimatePresence>
            </div>

            {detail && (
                <SubmissionDetailDialog
                    kind={detail.type}
                    item={detail.item}
                    canDecide={canDecide}
                    onClose={() => setDetail(null)}
                    onDecision={(action, item) => {
                        const kind = detail.type;
                        setDetail(null);
                        openAction(kind, action, item);
                    }}
                />
            )}

            {/* Modal Konfirmasi Persetujuan / Penolakan */}
            <Dialog
                open={!!actionModal}
                onOpenChange={(open: boolean) => !open && setActionModal(null)}
            >
                <DialogContent className="max-h-[85dvh] overflow-y-auto p-5 sm:max-w-md sm:p-6">
                    <DialogHeader>
                        <DialogTitle className="text-base">
                            {actionModal?.action === 'approve'
                                ? 'Setujui Pengajuan'
                                : 'Tolak Pengajuan'}
                        </DialogTitle>
                        <DialogDescription className="text-xs leading-relaxed">
                            {actionModal?.action === 'approve'
                                ? 'Berikan catatan persetujuan jika diperlukan (opsional).'
                                : 'Wajib mencantumkan alasan penolakan agar siswa memahami alasannya.'}
                        </DialogDescription>
                    </DialogHeader>
                    <div className="grid gap-1.5 rounded-lg bg-muted/40 px-3.5 py-3 text-[13px]">
                        <div className="flex items-center justify-between gap-3">
                            <span className="text-xs text-muted-foreground">
                                Siswa
                            </span>
                            <span className="min-w-0 truncate text-right font-medium">
                                {actionModal?.studentName}
                            </span>
                        </div>
                        <div className="flex items-center justify-between gap-3">
                            <span className="text-xs text-muted-foreground">
                                Tanggal pengajuan
                            </span>
                            <span className="text-right font-medium tabular-nums">
                                {actionModal?.dateLabel}
                            </span>
                        </div>
                    </div>
                    <p className="text-xs leading-relaxed text-muted-foreground">
                        {actionModal?.action === 'approve'
                            ? actionModal.type === 'correction'
                                ? 'Absensi siswa pada tanggal tersebut akan ditandai hadir dan siswa menerima pemberitahuan. Keputusan ini tidak dapat diubah.'
                                : 'Izin/sakit siswa pada rentang tersebut akan disetujui dan siswa menerima pemberitahuan. Keputusan ini tidak dapat diubah.'
                            : 'Pengajuan akan ditolak, status kehadiran siswa tidak berubah, dan siswa menerima pemberitahuan beserta catatan penolakan Anda.'}
                    </p>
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
