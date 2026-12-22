import {
    FormEvent,
    Fragment,
    useEffect,
    useLayoutEffect,
    useRef,
    useState,
} from 'react';
import { Head, router, useForm } from '@inertiajs/react';
import {
    Check,
    ChevronDown,
    ChevronLeft,
    ChevronRight,
    Image as ImageIcon,
    Inbox,
    MessageCircle,
    X,
} from 'lucide-react';
import { ShineSweep } from '@/components/animata/button/shine-sweep';
import { MaskReveal } from '@/components/animata/text/mask-reveal';
import SmoothTab from '@/components/kokonutui/smooth-tab';
import { StatusBadge } from '@/components/kokonutui/status-badge';
import InputError from '@/components/input-error';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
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
import { Progress } from '@/components/ui/progress';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { Separator } from '@/components/ui/separator';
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

type JournalComment = {
    id: number;
    body: string;
    created_at: string;
    updated_at: string;
    commenter: { id: number; name: string } | null;
};

type JournalAudit = {
    id: number;
    action: string;
    note: string | null;
    created_at: string;
    user: { id: number; name: string } | null;
};

type Journal = {
    id: number;
    date: string;
    title: string;
    description: string;
    photos: string[] | null;
    status: 'menunggu' | 'divalidasi' | 'ditolak';
    review_note: string | null;
    reviewed_at: string | null;
    rejection_note: string | null;
    rejection_at: string | null;
    placement: {
        id: number;
        student: { id: number; name: string };
        place: { name: string };
        teacher: { id: number; name: string } | null;
        supervisor: { id: number; name: string } | null;
    };
    reviewer: { name: string } | null;
    rejecter: { name: string } | null;
    comments: JournalComment[];
    audits: JournalAudit[];
    can_review: boolean;
    can_comment: boolean;
};

type Paginated<T> = {
    data: T[];
    current_page: number;
    last_page: number;
    per_page: number;
    total: number;
};

type JournalProgress = {
    target: number;
    validated_count: number;
    percentage: number;
    remaining: number;
};

type Props = {
    journals: Paginated<Journal>;
    students: { id: number; name: string }[];
    progress: Record<string, JournalProgress>;
    filters: {
        student_id: string;
        date: string;
        date_from: string;
        date_to: string;
        status: string;
    };
    pendingCount: number;
    canReview: boolean;
    canComment: boolean;
    currentUserId: number;
};

const statusLabel: Record<Journal['status'], string> = {
    menunggu: 'Menunggu validasi',
    divalidasi: 'Divalidasi',
    ditolak: 'Ditolak',
};
const auditLabel: Record<string, string> = {
    submitted: 'Jurnal dikirim',
    edited: 'Jurnal diubah',
    resubmitted: 'Jurnal diperbaiki dan dikirim ulang',
    validated: 'Jurnal divalidasi',
    rejected: 'Jurnal ditolak',
    commented: 'Komentar ditambahkan',
    comment_edited: 'Komentar diubah',
};
const statusTabs: { value: string; label: string }[] = [
    { value: '', label: 'Semua' },
    { value: 'menunggu', label: 'Menunggu' },
    { value: 'divalidasi', label: 'Divalidasi' },
    { value: 'ditolak', label: 'Ditolak' },
];
const badgeStatus = (
    status: Journal['status'],
): 'active' | 'inactive' | 'warning' =>
    status === 'divalidasi'
        ? 'active'
        : status === 'menunggu'
          ? 'warning'
          : 'inactive';
const formatDate = (value: string): string =>
    `${value.slice(8, 10)}/${value.slice(5, 7)}/${value.slice(0, 4)}`;
const formatDateTime = (value: string): string =>
    value.length > 10
        ? `${formatDate(value.slice(0, 10))} ${value.slice(11, 19)}`
        : formatDate(value);
export default function JournalsReview({
    journals,
    students = [],
    progress = {},
    filters,
    pendingCount = 0,
    canReview,
    canComment,
    currentUserId,
}: Props) {
    const [studentId, setStudentId] = useState(filters.student_id || 'all');
    const [dateFrom, setDateFrom] = useState(
        filters.date_from || filters.date || '',
    );
    const [dateTo, setDateTo] = useState(filters.date_to || filters.date || '');
    const [expandedId, setExpandedId] = useState<number | null>(null);
    const [commentFor, setCommentFor] = useState<number | null>(null);
    const [rejectJournal, setRejectJournal] = useState<Journal | null>(null);
    const [validateFor, setValidateFor] = useState<Journal | null>(null);
    const [validating, setValidating] = useState(false);
    const [photoView, setPhotoView] = useState<string | null>(null);
    const [editingCommentId, setEditingCommentId] = useState<number | null>(
        null,
    );
    const [isFiltering, setIsFiltering] = useState(false);
    const [clientPage, setClientPage] = useState(1);
    const [renderPage, setRenderPage] = useState(1);
    const [pagePhase, setPagePhase] = useState<'idle' | 'out' | 'in'>('idle');
    const [pageDirection, setPageDirection] = useState(1);
    const pageTimerRef = useRef<number | null>(null);
    const pendingScrollRef = useRef<number | null>(null);
    const comment = useForm<{ body: string }>({ body: '' });
    const reject = useForm<{ review_note: string }>({ review_note: '' });
    const editComment = useForm<{ body: string }>({ body: '' });

    const filtering = {
        onStart: () => setIsFiltering(true),
        onFinish: () => setIsFiltering(false),
    };
    const applyFilters = (event: FormEvent) => {
        event.preventDefault();
        router.get(
            '/journals/review',
            {
                student_id: studentId === 'all' ? '' : studentId,
                date_from: dateFrom,
                date_to: dateTo,
                status: filters.status,
            },
            { preserveState: true, ...filtering },
        );
    };
    const applyStatusTab = (tabId: string) => {
        router.get(
            '/journals/review',
            {
                student_id: filters.student_id,
                date_from: filters.date_from || filters.date,
                date_to: filters.date_to || filters.date,
                status: tabId === 'semua' ? '' : tabId,
            },
            { preserveState: true, ...filtering },
        );
    };
    const resetFilters = () => {
        setStudentId('all');
        setDateFrom('');
        setDateTo('');
        router.get(
            '/journals/review',
            {},
            { preserveState: true, ...filtering },
        );
    };
    const submitComment = (event: FormEvent, journalId: number) => {
        event.preventDefault();
        comment.post(`/journals/${journalId}/comments`, {
            preserveScroll: true,
            onSuccess: () => {
                comment.reset();
                setCommentFor(null);
            },
        });
    };
    const submitEditComment = (
        event: FormEvent,
        journalId: number,
        commentId: number,
    ) => {
        event.preventDefault();
        editComment.patch(`/journals/${journalId}/comments/${commentId}`, {
            preserveScroll: true,
            onSuccess: () => {
                editComment.reset();
                setEditingCommentId(null);
            },
        });
    };
    const submitValidate = () => {
        if (!validateFor || validating) return;
        setValidating(true);
        router.patch(
            `/journals/${validateFor.id}/validate`,
            {},
            {
                preserveScroll: true,
                onSuccess: () => setValidateFor(null),
                onFinish: () => setValidating(false),
            },
        );
    };
    const openReject = (journal: Journal) => {
        setRejectJournal(journal);
        reject.reset();
        reject.clearErrors();
    };
    const submitReject = (event: FormEvent) => {
        event.preventDefault();
        if (rejectJournal) {
            reject.patch(`/journals/${rejectJournal.id}/reject`, {
                preserveScroll: true,
                onSuccess: () => {
                    setRejectJournal(null);
                },
            });
        }
    };

    const hasActiveFilters =
        filters.student_id !== '' ||
        filters.status !== '' ||
        filters.date !== '' ||
        filters.date_from !== '' ||
        filters.date_to !== '';
    const noAssignments = students.length === 0;
    const showActionColumn = canReview || canComment;

    // All filtered rows ship once; paging only slices them, so next/prev
    // never request or show loading (same pattern as participant-monitoring).
    const perPage = journals.per_page || 20;
    const lastPage = journals.last_page;
    const currentPage = Math.min(
        Math.max(clientPage, 1),
        Math.max(lastPage, 1),
    );
    const renderCurrentPage = Math.min(
        Math.max(renderPage, 1),
        Math.max(lastPage, 1),
    );
    const visibleJournals = journals.data.slice(
        (renderCurrentPage - 1) * perPage,
        renderCurrentPage * perPage,
    );
    const paginationItems: Array<number | null> = (() => {
        if (lastPage <= 7) {
            return Array.from({ length: lastPage }, (_, i) => i + 1);
        }
        const pages = [
            1,
            lastPage,
            currentPage - 1,
            currentPage,
            currentPage + 1,
        ]
            .filter((p, i, a) => p >= 1 && p <= lastPage && a.indexOf(p) === i)
            .sort((a, b) => a - b);
        const items: Array<number | null> = [];
        pages.forEach((p, i) => {
            if (i > 0 && p - pages[i - 1] > 1) {
                items.push(null);
            }
            items.push(p);
        });
        return items;
    })();
    const pageAnimClass =
        pagePhase === 'out'
            ? pageDirection > 0
                ? 'animate-out fade-out-0 slide-out-to-top-1 duration-150'
                : 'animate-out fade-out-0 slide-out-to-bottom-1 duration-150'
            : pagePhase === 'in'
              ? pageDirection > 0
                  ? 'animate-in fade-in-0 slide-in-from-bottom-1 duration-200'
                  : 'animate-in fade-in-0 slide-in-from-top-1 duration-200'
              : '';

    const goToPage = (next: number) => {
        const target = Math.min(Math.max(next, 1), lastPage);
        if (target === currentPage) {
            return;
        }
        if (pageTimerRef.current !== null) {
            window.clearTimeout(pageTimerRef.current);
            pageTimerRef.current = null;
        }
        pendingScrollRef.current = window.scrollY;
        if (target === renderCurrentPage) {
            setClientPage(target);
            setPagePhase('idle');
            return;
        }
        setPageDirection(target > renderCurrentPage ? 1 : -1);
        setClientPage(target);
        if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
            setRenderPage(target);
            setPagePhase('idle');
            return;
        }
        setPagePhase('out');
        pageTimerRef.current = window.setTimeout(() => {
            setRenderPage(target);
            setPagePhase('in');
            pageTimerRef.current = null;
        }, 150);
    };

    useEffect(() => {
        setClientPage(1);
        setRenderPage(1);
        setPagePhase('idle');
        setPageDirection(1);
        if (pageTimerRef.current !== null) {
            window.clearTimeout(pageTimerRef.current);
            pageTimerRef.current = null;
        }
    }, [
        filters.student_id,
        filters.date,
        filters.date_from,
        filters.date_to,
        filters.status,
    ]);

    useEffect(
        () => () => {
            if (pageTimerRef.current !== null) {
                window.clearTimeout(pageTimerRef.current);
            }
        },
        [],
    );

    useLayoutEffect(() => {
        if (pendingScrollRef.current === null) {
            return;
        }
        window.scrollTo(0, pendingScrollRef.current);
        pendingScrollRef.current = null;
    }, [renderCurrentPage]);

    return (
        <>
            <Head title="Review Jurnal" />
            <div className="flex min-w-0 flex-1 flex-col gap-6 p-4 md:p-6">
                <div className="flex flex-wrap items-end justify-between gap-3">
                    <div className="min-w-0">
                        <h1 className="text-2xl font-bold tracking-tight">
                            <MaskReveal>Review Jurnal</MaskReveal>
                        </h1>
                        <p className="mt-1 text-sm text-muted-foreground">
                            Periksa jurnal binaan, beri catatan, dan validasi
                            atau tolak entri.
                        </p>
                    </div>
                    {!noAssignments && (
                        <SmoothTab
                            label="Saring status jurnal"
                            className="w-full max-w-none sm:w-auto [&>div]:justify-start"
                            activeColor="bg-background"
                            activeTextColor="text-foreground"
                            trackClassName="bg-muted dark:bg-muted rounded-xl"
                            indicatorRadius={8}
                            showPanel={false}
                            value={filters.status || 'semua'}
                            onChange={applyStatusTab}
                            items={statusTabs.map((tab) => ({
                                id: tab.value || 'semua',
                                title:
                                    tab.value === 'menunggu'
                                        ? `Menunggu (${pendingCount})`
                                        : tab.label,
                            }))}
                        />
                    )}
                </div>

                <Card className="shadow-xs">
                    <CardHeader>
                        <CardTitle>Filter jurnal</CardTitle>
                    </CardHeader>
                    <CardContent>
                        <form onSubmit={applyFilters} className="grid gap-4">
                            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                                <div className="grid gap-2">
                                    <Label htmlFor="journal-student">
                                        Peserta
                                    </Label>
                                    <Select
                                        value={studentId}
                                        onValueChange={setStudentId}
                                    >
                                        <SelectTrigger
                                            id="journal-student"
                                            className="w-full"
                                        >
                                            <SelectValue placeholder="Semua peserta" />
                                        </SelectTrigger>
                                        <SelectContent>
                                            <SelectItem value="all">
                                                Semua peserta
                                            </SelectItem>
                                            {students.map((student) => (
                                                <SelectItem
                                                    key={student.id}
                                                    value={String(student.id)}
                                                >
                                                    {student.name}
                                                </SelectItem>
                                            ))}
                                        </SelectContent>
                                    </Select>
                                </div>
                                <div className="grid gap-2">
                                    <Label htmlFor="filter-date-from">
                                        Dari tanggal
                                    </Label>
                                    <Input
                                        id="filter-date-from"
                                        type="date"
                                        value={dateFrom}
                                        onChange={(event) =>
                                            setDateFrom(event.target.value)
                                        }
                                    />
                                </div>
                                <div className="grid gap-2">
                                    <Label htmlFor="filter-date-to">
                                        Sampai tanggal
                                    </Label>
                                    <Input
                                        id="filter-date-to"
                                        type="date"
                                        value={dateTo}
                                        onChange={(event) =>
                                            setDateTo(event.target.value)
                                        }
                                    />
                                </div>
                            </div>
                            <div className="flex flex-wrap gap-2">
                                <Button
                                    type="submit"
                                    className="group relative overflow-hidden"
                                    disabled={isFiltering}
                                >
                                    {isFiltering && <Spinner />}
                                    Terapkan filter
                                    <ShineSweep />
                                </Button>
                                <Button
                                    type="button"
                                    variant="outline"
                                    onClick={resetFilters}
                                >
                                    <X className="size-4" />
                                    Reset filter
                                </Button>
                            </div>
                        </form>
                    </CardContent>
                </Card>

                <Card className="gap-0 overflow-hidden py-0">
                    <CardHeader className="py-5">
                        <CardTitle>Daftar Jurnal Kegiatan</CardTitle>
                        <CardDescription>
                            Jurnal kegiatan peserta binaan
                        </CardDescription>
                    </CardHeader>
                    <CardContent className="px-0">
                        {journals.data.length === 0 ? (
                            <div className="px-6 pb-6">
                                <Empty className="border">
                                    <EmptyHeader>
                                        <EmptyMedia variant="icon">
                                            <Inbox />
                                        </EmptyMedia>
                                        {noAssignments ? (
                                            <>
                                                <EmptyTitle>
                                                    Belum ada peserta binaan
                                                </EmptyTitle>
                                                <EmptyDescription>
                                                    Anda belum memiliki peserta
                                                    binaan. Jurnal akan muncul
                                                    di sini setelah penempatan
                                                    ditetapkan.
                                                </EmptyDescription>
                                            </>
                                        ) : hasActiveFilters ? (
                                            <>
                                                <EmptyTitle>
                                                    Tidak ada jurnal sesuai
                                                    filter
                                                </EmptyTitle>
                                                <EmptyDescription>
                                                    Coba ubah atau reset filter
                                                    untuk melihat entri lain.
                                                </EmptyDescription>
                                            </>
                                        ) : (
                                            <>
                                                <EmptyTitle>
                                                    Belum ada jurnal
                                                </EmptyTitle>
                                                <EmptyDescription>
                                                    Jurnal dari peserta binaan
                                                    akan muncul di sini setelah
                                                    peserta mengirimkannya.
                                                </EmptyDescription>
                                            </>
                                        )}
                                    </EmptyHeader>
                                    {hasActiveFilters && (
                                        <EmptyContent>
                                            <Button
                                                type="button"
                                                variant="outline"
                                                size="sm"
                                                onClick={resetFilters}
                                            >
                                                <X className="size-4" />
                                                Reset filter
                                            </Button>
                                        </EmptyContent>
                                    )}
                                </Empty>
                            </div>
                        ) : (
                            <>
                                <div
                                    key={renderCurrentPage}
                                    className={`motion-reduce:animate-none ${pageAnimClass}`}
                                >
                                    <Table
                                        className={
                                            showActionColumn
                                                ? 'min-w-[860px]'
                                                : 'min-w-[720px]'
                                        }
                                    >
                                        <TableHeader className="bg-muted/50">
                                            <TableRow className="text-left text-xs text-muted-foreground hover:bg-transparent">
                                                <TableHead
                                                    scope="col"
                                                    className="h-auto px-4 py-2.5 pl-6 font-semibold"
                                                >
                                                    Peserta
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
                                                    Jurnal
                                                </TableHead>
                                                <TableHead
                                                    scope="col"
                                                    className="h-auto px-4 py-2.5 font-semibold"
                                                >
                                                    Foto
                                                </TableHead>
                                                <TableHead
                                                    scope="col"
                                                    className="h-auto px-4 py-2.5 font-semibold"
                                                >
                                                    Status
                                                </TableHead>
                                                {showActionColumn && (
                                                    <TableHead
                                                        scope="col"
                                                        className="h-auto px-4 py-2.5 pr-6 text-right font-semibold"
                                                    >
                                                        Aksi
                                                    </TableHead>
                                                )}
                                            </TableRow>
                                        </TableHeader>
                                        <TableBody>
                                            {visibleJournals.map((journal) => {
                                                const journalProgress =
                                                    progress[
                                                        journal.placement.id
                                                    ];
                                                const showReviewActions =
                                                    canReview &&
                                                    journal.can_review &&
                                                    journal.status ===
                                                        'menunggu';
                                                const showCommentAction =
                                                    canComment &&
                                                    journal.can_comment;
                                                const detailOpen =
                                                    expandedId === journal.id ||
                                                    commentFor === journal.id;
                                                const decider =
                                                    journal.status === 'ditolak'
                                                        ? (journal.rejecter
                                                              ?.name ??
                                                          journal.reviewer
                                                              ?.name)
                                                        : journal.reviewer
                                                              ?.name;
                                                const decidedAt =
                                                    journal.status === 'ditolak'
                                                        ? (journal.rejection_at ??
                                                          journal.reviewed_at)
                                                        : journal.reviewed_at;
                                                const decisionNote =
                                                    journal.status === 'ditolak'
                                                        ? (journal.rejection_note ??
                                                          journal.review_note)
                                                        : journal.review_note;
                                                const progressText =
                                                    journalProgress &&
                                                    journalProgress.target > 0
                                                        ? `${journalProgress.validated_count}/${journalProgress.target} jurnal tervalidasi (${journalProgress.percentage}%)${journalProgress.remaining > 0 ? ` • ${journalProgress.remaining} jurnal tersisa` : ' • target tercapai'}`
                                                        : 'Target jurnal belum ditetapkan';
                                                return (
                                                    <Fragment key={journal.id}>
                                                        <TableRow className="hover:bg-muted/40">
                                                            <TableCell className="px-4 py-3 pl-6 align-top whitespace-normal">
                                                                <p className="font-medium">
                                                                    {
                                                                        journal
                                                                            .placement
                                                                            .student
                                                                            .name
                                                                    }
                                                                </p>
                                                                <p className="mt-0.5 text-xs text-muted-foreground">
                                                                    {
                                                                        journal
                                                                            .placement
                                                                            .place
                                                                            .name
                                                                    }
                                                                </p>
                                                            </TableCell>
                                                            <TableCell className="px-4 py-3 align-top tabular-nums">
                                                                {formatDate(
                                                                    journal.date,
                                                                )}
                                                            </TableCell>
                                                            <TableCell className="max-w-[320px] px-4 py-3 align-top whitespace-normal">
                                                                <p className="leading-snug font-medium">
                                                                    {
                                                                        journal.title
                                                                    }
                                                                </p>
                                                                <p
                                                                    className="mt-0.5 line-clamp-2 leading-snug text-muted-foreground"
                                                                    title={
                                                                        journal.description
                                                                    }
                                                                >
                                                                    {
                                                                        journal.description
                                                                    }
                                                                </p>
                                                                <Button
                                                                    type="button"
                                                                    variant="link"
                                                                    aria-expanded={
                                                                        detailOpen
                                                                    }
                                                                    onClick={() =>
                                                                        setExpandedId(
                                                                            detailOpen &&
                                                                                expandedId ===
                                                                                    journal.id
                                                                                ? null
                                                                                : journal.id,
                                                                        )
                                                                    }
                                                                    className="mt-1 h-auto gap-1 px-0 py-0 text-xs font-medium text-muted-foreground hover:text-foreground"
                                                                >
                                                                    {detailOpen
                                                                        ? 'Tutup detail'
                                                                        : 'Detail'}
                                                                    <ChevronDown
                                                                        aria-hidden
                                                                        className={`size-3.5 transition-transform motion-reduce:transition-none ${detailOpen ? 'rotate-180' : ''}`}
                                                                    />
                                                                </Button>
                                                            </TableCell>
                                                            <TableCell className="px-4 py-3 align-top whitespace-normal">
                                                                {journal.photos &&
                                                                journal.photos
                                                                    .length >
                                                                    0 ? (
                                                                    <div className="flex flex-wrap items-center gap-1">
                                                                        {journal.photos.map(
                                                                            (
                                                                                path,
                                                                                index,
                                                                            ) => (
                                                                                <Tooltip
                                                                                    key={
                                                                                        path
                                                                                    }
                                                                                    delayDuration={
                                                                                        0
                                                                                    }
                                                                                >
                                                                                    <TooltipTrigger
                                                                                        asChild
                                                                                    >
                                                                                        <Button
                                                                                            type="button"
                                                                                            variant="ghost"
                                                                                            size="icon"
                                                                                            onClick={() =>
                                                                                                setPhotoView(
                                                                                                    `/journals/${journal.id}/photos/${index}`,
                                                                                                )
                                                                                            }
                                                                                            className="size-8 text-primary hover:text-primary"
                                                                                            aria-label={`Foto ${index + 1}`}
                                                                                        >
                                                                                            <ImageIcon className="size-4" />
                                                                                        </Button>
                                                                                    </TooltipTrigger>
                                                                                    <TooltipContent side="top">
                                                                                        Foto{' '}
                                                                                        {index +
                                                                                            1}
                                                                                    </TooltipContent>
                                                                                </Tooltip>
                                                                            ),
                                                                        )}
                                                                    </div>
                                                                ) : (
                                                                    <span className="text-muted-foreground">
                                                                        —
                                                                    </span>
                                                                )}
                                                            </TableCell>
                                                            <TableCell className="max-w-[240px] min-w-[190px] px-4 py-3 align-top whitespace-normal">
                                                                <StatusBadge
                                                                    status={badgeStatus(
                                                                        journal.status,
                                                                    )}
                                                                    label={
                                                                        statusLabel[
                                                                            journal
                                                                                .status
                                                                        ]
                                                                    }
                                                                />
                                                                {journal.status !==
                                                                    'menunggu' &&
                                                                    decider && (
                                                                        <p className="mt-1.5 text-xs leading-snug text-muted-foreground">
                                                                            {journal.status ===
                                                                            'ditolak'
                                                                                ? 'Ditolak'
                                                                                : 'Divalidasi'}{' '}
                                                                            oleh{' '}
                                                                            {
                                                                                decider
                                                                            }
                                                                            {decidedAt
                                                                                ? ` • ${formatDateTime(decidedAt)}`
                                                                                : ''}
                                                                        </p>
                                                                    )}
                                                                {journal.status !==
                                                                    'menunggu' &&
                                                                    decisionNote && (
                                                                        <p
                                                                            className="mt-0.5 line-clamp-2 text-xs leading-snug text-muted-foreground italic"
                                                                            title={
                                                                                decisionNote
                                                                            }
                                                                        >
                                                                            &ldquo;
                                                                            {
                                                                                decisionNote
                                                                            }
                                                                            &rdquo;
                                                                        </p>
                                                                    )}
                                                            </TableCell>
                                                            {showActionColumn && (
                                                                <TableCell className="px-4 py-3 pr-6 text-right align-top whitespace-nowrap">
                                                                    {showReviewActions ? (
                                                                        <div className="flex items-center justify-end gap-1.5">
                                                                            <Tooltip
                                                                                delayDuration={
                                                                                    0
                                                                                }
                                                                            >
                                                                                <TooltipTrigger
                                                                                    asChild
                                                                                >
                                                                                    <Button
                                                                                        type="button"
                                                                                        size="icon"
                                                                                        variant="outline"
                                                                                        className="size-8 text-green-600 hover:text-green-700"
                                                                                        onClick={() =>
                                                                                            setValidateFor(
                                                                                                journal,
                                                                                            )
                                                                                        }
                                                                                        aria-label="Validasi"
                                                                                    >
                                                                                        <Check className="h-4 w-4" />
                                                                                    </Button>
                                                                                </TooltipTrigger>
                                                                                <TooltipContent side="top">
                                                                                    Validasi
                                                                                </TooltipContent>
                                                                            </Tooltip>
                                                                            <Tooltip
                                                                                delayDuration={
                                                                                    0
                                                                                }
                                                                            >
                                                                                <TooltipTrigger
                                                                                    asChild
                                                                                >
                                                                                    <Button
                                                                                        type="button"
                                                                                        size="icon"
                                                                                        variant="outline"
                                                                                        className="size-8 text-destructive hover:text-destructive/80"
                                                                                        onClick={() =>
                                                                                            openReject(
                                                                                                journal,
                                                                                            )
                                                                                        }
                                                                                        aria-label="Tolak"
                                                                                    >
                                                                                        <X className="h-4 w-4" />
                                                                                    </Button>
                                                                                </TooltipTrigger>
                                                                                <TooltipContent side="top">
                                                                                    Tolak
                                                                                </TooltipContent>
                                                                            </Tooltip>
                                                                        </div>
                                                                    ) : showCommentAction ? (
                                                                        <Button
                                                                            size="sm"
                                                                            variant="outline"
                                                                            className="h-8 gap-1"
                                                                            onClick={() => {
                                                                                setCommentFor(
                                                                                    journal.id,
                                                                                );
                                                                                comment.reset();
                                                                                comment.clearErrors();
                                                                            }}
                                                                        >
                                                                            <MessageCircle className="h-3.5 w-3.5" />
                                                                            Komentar
                                                                            {journal
                                                                                .comments
                                                                                .length >
                                                                            0
                                                                                ? ` (${journal.comments.length})`
                                                                                : ''}
                                                                        </Button>
                                                                    ) : (
                                                                        <span className="text-muted-foreground">
                                                                            —
                                                                        </span>
                                                                    )}
                                                                </TableCell>
                                                            )}
                                                        </TableRow>
                                                        {detailOpen && (
                                                            <TableRow className="bg-muted/30 hover:bg-transparent">
                                                                <TableCell
                                                                    colSpan={
                                                                        showActionColumn
                                                                            ? 6
                                                                            : 5
                                                                    }
                                                                    className="px-6 py-4 whitespace-normal"
                                                                >
                                                                    <div className="space-y-4 text-sm">
                                                                        <p className="leading-relaxed whitespace-pre-wrap">
                                                                            {
                                                                                journal.description
                                                                            }
                                                                        </p>
                                                                        <p className="text-xs text-muted-foreground">
                                                                            Guru
                                                                            pembimbing:{' '}
                                                                            {journal
                                                                                .placement
                                                                                .teacher
                                                                                ?.name ??
                                                                                '-'}{' '}
                                                                            ·
                                                                            Pembimbing
                                                                            lapangan:{' '}
                                                                            {journal
                                                                                .placement
                                                                                .supervisor
                                                                                ?.name ??
                                                                                '-'}{' '}
                                                                            ·{' '}
                                                                            {
                                                                                progressText
                                                                            }
                                                                        </p>
                                                                        {journalProgress &&
                                                                            journalProgress.target >
                                                                                0 && (
                                                                                <Progress
                                                                                    aria-hidden="true"
                                                                                    value={Math.min(
                                                                                        100,
                                                                                        journalProgress.percentage,
                                                                                    )}
                                                                                    className="h-1.5 bg-muted [&>div]:bg-foreground"
                                                                                />
                                                                            )}
                                                                        {journal.status !==
                                                                            'menunggu' &&
                                                                            decisionNote && (
                                                                                <Alert className="border-transparent bg-muted shadow-none">
                                                                                    <AlertTitle>
                                                                                        Catatan
                                                                                        keputusan
                                                                                    </AlertTitle>
                                                                                    <AlertDescription className="whitespace-pre-wrap text-foreground">
                                                                                        {
                                                                                            decisionNote
                                                                                        }
                                                                                    </AlertDescription>
                                                                                </Alert>
                                                                            )}
                                                                        {journal.rejection_note &&
                                                                            journal.status !==
                                                                                'ditolak' && (
                                                                                <Alert className="border-transparent bg-muted shadow-none">
                                                                                    <AlertTitle>
                                                                                        Catatan
                                                                                        penolakan
                                                                                        sebelumnya
                                                                                    </AlertTitle>
                                                                                    <AlertDescription className="whitespace-pre-wrap text-foreground">
                                                                                        {journal
                                                                                            .rejecter
                                                                                            ?.name ??
                                                                                            'guru'}
                                                                                        {journal.rejection_at
                                                                                            ? ` • ${formatDateTime(journal.rejection_at)}`
                                                                                            : ''}
                                                                                        :{' '}
                                                                                        {
                                                                                            journal.rejection_note
                                                                                        }
                                                                                    </AlertDescription>
                                                                                </Alert>
                                                                            )}
                                                                        {journal
                                                                            .comments
                                                                            .length >
                                                                            0 && (
                                                                            <div className="space-y-3">
                                                                                <p className="font-medium">
                                                                                    Komentar
                                                                                    (
                                                                                    {
                                                                                        journal
                                                                                            .comments
                                                                                            .length
                                                                                    }
                                                                                    )
                                                                                </p>
                                                                                {journal.comments.map(
                                                                                    (
                                                                                        commentItem,
                                                                                    ) => (
                                                                                        <div
                                                                                            key={
                                                                                                commentItem.id
                                                                                            }
                                                                                        >
                                                                                            {editingCommentId ===
                                                                                            commentItem.id ? (
                                                                                                <form
                                                                                                    onSubmit={(
                                                                                                        event,
                                                                                                    ) =>
                                                                                                        submitEditComment(
                                                                                                            event,
                                                                                                            journal.id,
                                                                                                            commentItem.id,
                                                                                                        )
                                                                                                    }
                                                                                                    className="grid gap-2"
                                                                                                >
                                                                                                    <Textarea
                                                                                                        rows={
                                                                                                            2
                                                                                                        }
                                                                                                        value={
                                                                                                            editComment
                                                                                                                .data
                                                                                                                .body
                                                                                                        }
                                                                                                        onChange={(
                                                                                                            event,
                                                                                                        ) =>
                                                                                                            editComment.setData(
                                                                                                                'body',
                                                                                                                event
                                                                                                                    .target
                                                                                                                    .value,
                                                                                                            )
                                                                                                        }
                                                                                                        placeholder="Ubah komentar (3-500 karakter)."
                                                                                                    />
                                                                                                    <InputError
                                                                                                        message={
                                                                                                            editComment
                                                                                                                .errors
                                                                                                                .body
                                                                                                        }
                                                                                                    />
                                                                                                    <div className="flex gap-2">
                                                                                                        <Button
                                                                                                            type="submit"
                                                                                                            size="sm"
                                                                                                            className="group relative overflow-hidden"
                                                                                                            disabled={
                                                                                                                editComment.processing
                                                                                                            }
                                                                                                        >
                                                                                                            {editComment.processing && (
                                                                                                                <Spinner />
                                                                                                            )}
                                                                                                            Simpan
                                                                                                            perubahan
                                                                                                            <ShineSweep />
                                                                                                        </Button>
                                                                                                        <Button
                                                                                                            type="button"
                                                                                                            size="sm"
                                                                                                            variant="outline"
                                                                                                            onClick={() => {
                                                                                                                setEditingCommentId(
                                                                                                                    null,
                                                                                                                );
                                                                                                                editComment.reset();
                                                                                                            }}
                                                                                                        >
                                                                                                            Batal
                                                                                                        </Button>
                                                                                                    </div>
                                                                                                </form>
                                                                                            ) : (
                                                                                                <>
                                                                                                    <p className="text-sm">
                                                                                                        <span className="font-medium">
                                                                                                            {commentItem
                                                                                                                .commenter
                                                                                                                ?.name ??
                                                                                                                'Pembimbing'}
                                                                                                        </span>{' '}
                                                                                                        <span className="text-xs text-muted-foreground">
                                                                                                            {formatDateTime(
                                                                                                                commentItem.created_at,
                                                                                                            )}
                                                                                                            {commentItem.updated_at !==
                                                                                                                commentItem.created_at &&
                                                                                                                ` • diedit ${formatDateTime(commentItem.updated_at)}`}
                                                                                                        </span>
                                                                                                    </p>
                                                                                                    <p className="mt-0.5 leading-relaxed">
                                                                                                        {
                                                                                                            commentItem.body
                                                                                                        }
                                                                                                    </p>
                                                                                                    {canComment &&
                                                                                                        journal.can_comment &&
                                                                                                        commentItem
                                                                                                            .commenter
                                                                                                            ?.id ===
                                                                                                            currentUserId && (
                                                                                                            <Button
                                                                                                                type="button"
                                                                                                                variant="link"
                                                                                                                size="sm"
                                                                                                                className="mt-1 h-auto px-0 text-xs"
                                                                                                                onClick={() => {
                                                                                                                    setEditingCommentId(
                                                                                                                        commentItem.id,
                                                                                                                    );
                                                                                                                    editComment.setData(
                                                                                                                        'body',
                                                                                                                        commentItem.body,
                                                                                                                    );
                                                                                                                    editComment.clearErrors();
                                                                                                                }}
                                                                                                            >
                                                                                                                Ubah
                                                                                                            </Button>
                                                                                                        )}
                                                                                                </>
                                                                                            )}
                                                                                        </div>
                                                                                    ),
                                                                                )}
                                                                            </div>
                                                                        )}
                                                                        {showCommentAction &&
                                                                            commentFor ===
                                                                                journal.id && (
                                                                                <>
                                                                                    <Separator />
                                                                                    <form
                                                                                        onSubmit={(
                                                                                            event,
                                                                                        ) =>
                                                                                            submitComment(
                                                                                                event,
                                                                                                journal.id,
                                                                                            )
                                                                                        }
                                                                                        className="grid gap-2"
                                                                                    >
                                                                                        <Textarea
                                                                                            rows={
                                                                                                2
                                                                                            }
                                                                                            value={
                                                                                                comment
                                                                                                    .data
                                                                                                    .body
                                                                                            }
                                                                                            onChange={(
                                                                                                event,
                                                                                            ) =>
                                                                                                comment.setData(
                                                                                                    'body',
                                                                                                    event
                                                                                                        .target
                                                                                                        .value,
                                                                                                )
                                                                                            }
                                                                                            placeholder="Tulis komentar untuk peserta (3–500 karakter)."
                                                                                        />
                                                                                        <InputError
                                                                                            message={
                                                                                                comment
                                                                                                    .errors
                                                                                                    .body
                                                                                            }
                                                                                        />
                                                                                        <div className="flex gap-2">
                                                                                            <Button
                                                                                                type="submit"
                                                                                                size="sm"
                                                                                                className="group relative overflow-hidden"
                                                                                                disabled={
                                                                                                    comment.processing
                                                                                                }
                                                                                            >
                                                                                                {comment.processing && (
                                                                                                    <Spinner />
                                                                                                )}
                                                                                                Kirim
                                                                                                komentar
                                                                                                <ShineSweep />
                                                                                            </Button>
                                                                                            <Button
                                                                                                type="button"
                                                                                                size="sm"
                                                                                                variant="outline"
                                                                                                onClick={() => {
                                                                                                    setCommentFor(
                                                                                                        null,
                                                                                                    );
                                                                                                    comment.reset();
                                                                                                }}
                                                                                            >
                                                                                                Batal
                                                                                            </Button>
                                                                                        </div>
                                                                                    </form>
                                                                                </>
                                                                            )}
                                                                        {journal
                                                                            .audits
                                                                            ?.length >
                                                                            0 && (
                                                                            <>
                                                                                <Separator />
                                                                                <div>
                                                                                    <p className="font-medium">
                                                                                        Riwayat
                                                                                        aktivitas
                                                                                    </p>
                                                                                    <ul className="mt-1.5 flex flex-col gap-1 text-xs text-muted-foreground">
                                                                                        {journal.audits.map(
                                                                                            (
                                                                                                audit,
                                                                                            ) => (
                                                                                                <li
                                                                                                    key={
                                                                                                        audit.id
                                                                                                    }
                                                                                                >
                                                                                                    {auditLabel[
                                                                                                        audit
                                                                                                            .action
                                                                                                    ] ??
                                                                                                        audit.action}
                                                                                                    {audit.user
                                                                                                        ? ` oleh ${audit.user.name}`
                                                                                                        : ''}{' '}
                                                                                                    •{' '}
                                                                                                    {formatDateTime(
                                                                                                        audit.created_at,
                                                                                                    )}
                                                                                                    {audit.note
                                                                                                        ? ` — ${audit.note}`
                                                                                                        : ''}
                                                                                                </li>
                                                                                            ),
                                                                                        )}
                                                                                    </ul>
                                                                                </div>
                                                                            </>
                                                                        )}
                                                                    </div>
                                                                </TableCell>
                                                            </TableRow>
                                                        )}
                                                    </Fragment>
                                                );
                                            })}
                                        </TableBody>
                                    </Table>
                                </div>
                                {journals.total > 0 && (
                                    <div className="flex flex-wrap items-center justify-between gap-2 border-t px-4 py-4 sm:px-6">
                                        <span className="text-sm text-muted-foreground tabular-nums">
                                            Menampilkan {visibleJournals.length}{' '}
                                            dari {journals.total} jurnal
                                            <span
                                                className="sr-only"
                                                aria-live="polite"
                                            >
                                                , halaman {currentPage} dari{' '}
                                                {lastPage}
                                            </span>
                                        </span>
                                        {lastPage > 1 && (
                                            <Pagination
                                                aria-label="Navigasi halaman jurnal"
                                                className="w-auto"
                                            >
                                                <PaginationContent>
                                                    <PaginationItem>
                                                        <PaginationLink
                                                            href="#"
                                                            aria-label="Halaman sebelumnya"
                                                            aria-disabled={
                                                                currentPage <= 1
                                                            }
                                                            className={
                                                                currentPage <= 1
                                                                    ? 'pointer-events-none size-8 opacity-50'
                                                                    : 'size-8'
                                                            }
                                                            onClick={(
                                                                event,
                                                            ) => {
                                                                event.preventDefault();
                                                                goToPage(
                                                                    currentPage -
                                                                        1,
                                                                );
                                                            }}
                                                        >
                                                            <ChevronLeft aria-hidden="true" />
                                                        </PaginationLink>
                                                    </PaginationItem>
                                                    {paginationItems.map(
                                                        (item, i) =>
                                                            item === null ? (
                                                                <PaginationItem
                                                                    key={`ellipsis-${i}`}
                                                                >
                                                                    <PaginationEllipsis />
                                                                </PaginationItem>
                                                            ) : (
                                                                <PaginationItem
                                                                    key={item}
                                                                >
                                                                    <PaginationLink
                                                                        href="#"
                                                                        isActive={
                                                                            item ===
                                                                            currentPage
                                                                        }
                                                                        aria-label={`Halaman ${item}`}
                                                                        className="size-8 tabular-nums"
                                                                        onClick={(
                                                                            event,
                                                                        ) => {
                                                                            event.preventDefault();
                                                                            goToPage(
                                                                                item,
                                                                            );
                                                                        }}
                                                                    >
                                                                        {item}
                                                                    </PaginationLink>
                                                                </PaginationItem>
                                                            ),
                                                    )}
                                                    <PaginationItem>
                                                        <PaginationLink
                                                            href="#"
                                                            aria-label="Halaman berikutnya"
                                                            aria-disabled={
                                                                currentPage >=
                                                                lastPage
                                                            }
                                                            className={
                                                                currentPage >=
                                                                lastPage
                                                                    ? 'pointer-events-none size-8 opacity-50'
                                                                    : 'size-8'
                                                            }
                                                            onClick={(
                                                                event,
                                                            ) => {
                                                                event.preventDefault();
                                                                goToPage(
                                                                    currentPage +
                                                                        1,
                                                                );
                                                            }}
                                                        >
                                                            <ChevronRight aria-hidden="true" />
                                                        </PaginationLink>
                                                    </PaginationItem>
                                                </PaginationContent>
                                            </Pagination>
                                        )}
                                    </div>
                                )}
                            </>
                        )}
                    </CardContent>
                </Card>
            </div>

            <Dialog
                open={validateFor !== null}
                onOpenChange={(value) => !value && setValidateFor(null)}
            >
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle>Validasi jurnal?</DialogTitle>
                        <DialogDescription>
                            Jurnal
                            {validateFor
                                ? ` tanggal ${formatDate(validateFor.date.slice(0, 10))} oleh ${validateFor.placement.student.name}`
                                : ''}{' '}
                            akan ditandai tervalidasi dan peserta akan menerima
                            pemberitahuan. Keputusan ini tidak dapat diubah.
                        </DialogDescription>
                    </DialogHeader>
                    <DialogFooter>
                        <Button
                            type="button"
                            variant="outline"
                            onClick={() => setValidateFor(null)}
                        >
                            Batal
                        </Button>
                        <Button
                            type="button"
                            onClick={submitValidate}
                            className="group relative overflow-hidden"
                            disabled={validating}
                        >
                            {validating && <Spinner />}
                            Validasi jurnal
                            <ShineSweep />
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>

            <Dialog
                open={photoView !== null}
                onOpenChange={(value) => !value && setPhotoView(null)}
            >
                <DialogContent className="sm:max-w-3xl">
                    <DialogHeader>
                        <DialogTitle>Foto kegiatan</DialogTitle>
                        <DialogDescription>
                            Foto ukuran penuh. Gunakan zoom browser untuk
                            memperbesar.
                        </DialogDescription>
                    </DialogHeader>
                    {photoView && (
                        <img
                            src={photoView}
                            alt="Foto kegiatan peserta"
                            className="max-h-[75vh] w-full object-contain"
                        />
                    )}
                </DialogContent>
            </Dialog>

            <Dialog
                open={rejectJournal !== null}
                onOpenChange={(value) => !value && setRejectJournal(null)}
            >
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle>Tolak jurnal</DialogTitle>
                        <DialogDescription>
                            Jurnal
                            {rejectJournal
                                ? ` tanggal ${formatDate(rejectJournal.date.slice(0, 10))} oleh ${rejectJournal.placement.student.name}`
                                : ''}{' '}
                            akan ditolak dan peserta diminta memperbaikinya.
                            Catatan penolakan wajib diisi.
                        </DialogDescription>
                    </DialogHeader>
                    <form onSubmit={submitReject} className="grid gap-4">
                        <div className="grid gap-2">
                            <Label htmlFor="reject-note">
                                Catatan penolakan
                            </Label>
                            <Textarea
                                id="reject-note"
                                rows={4}
                                value={reject.data.review_note}
                                onChange={(event) =>
                                    reject.setData(
                                        'review_note',
                                        event.target.value,
                                    )
                                }
                                className="min-h-20"
                                placeholder="Jelaskan bagian yang perlu diperbaiki."
                            />
                            <InputError message={reject.errors.review_note} />
                        </div>
                        <DialogFooter>
                            <Button
                                type="button"
                                variant="outline"
                                onClick={() => setRejectJournal(null)}
                            >
                                Batal
                            </Button>
                            <Button
                                type="submit"
                                variant="destructive"
                                className="group relative overflow-hidden"
                                disabled={
                                    reject.processing ||
                                    !reject.data.review_note.trim()
                                }
                            >
                                {reject.processing && <Spinner />}
                                Tolak jurnal
                                <ShineSweep />
                            </Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>
        </>
    );
}
