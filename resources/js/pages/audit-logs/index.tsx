import { useMemo, useState } from 'react';
import { Head, router } from '@inertiajs/react';
import {
    Braces,
    ChevronLeft,
    ChevronRight,
    Clock,
    Eye,
    Filter,
    RotateCcw,
    Search,
    Shield,
    X,
} from 'lucide-react';
import { MaskReveal } from '@/components/animata/text/mask-reveal';
import { UserAvatar } from '@/components/user-avatar';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import {
    Collapsible,
    CollapsibleContent,
    CollapsibleTrigger,
} from '@/components/ui/collapsible';
import {
    Dialog,
    DialogClose,
    DialogContent,
    DialogDescription,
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
import {
    useDebouncedValue,
    useInstantFilters,
} from '@/hooks/use-instant-filters';
import { useIsCompact } from '@/hooks/use-mobile';
import { cn } from '@/lib/utils';

type AuditLog = {
    id: number;
    entity_type: string;
    entity_id: number | null;
    action: string;
    reason?: string | null;
    old_values: Record<string, unknown> | null;
    new_values: Record<string, unknown> | null;
    ip_address?: string | null;
    user_agent?: string | null;
    created_at: string;
    user: { id: number; name: string } | null;
};

type PaginatedData<T> = {
    data: T[];
    current_page: number;
    last_page: number;
    per_page: number;
    total: number;
    links: { url: string | null; label: string; active: boolean }[];
};

type Props = {
    auditLogs: PaginatedData<AuditLog>;
    filters: { search: string; entity_type: string; action: string };
    entityTypes?: string[];
    actions?: string[];
};

const entityLabels: Record<string, string> = {
    auth: 'Autentikasi',
    user: 'Pengguna',
    role: 'Peran',
    place: 'Tempat Magang',
    placement: 'Penempatan',
    major: 'Jurusan',
    classroom: 'Kelas',
    academic_year: 'Tahun Ajaran',
};

const actionLabels: Record<string, string> = {
    create: 'Ditambahkan',
    update: 'Diubah',
    delete: 'Dihapus',
    password_reset: 'Reset Password',
    login: 'Login Berhasil',
    login_failed: 'Login Gagal',
    logout: 'Logout',
    lockout: 'Limit Login (Terkunci)',
    approve: 'Disetujui',
    reject: 'Ditolak',
    withdraw: 'Ditarik',
    complete: 'Diselesaikan',
    archive: 'Diarsipkan',
    reopen: 'Dibuka kembali',
    'settings.update': 'Pengaturan diubah',
};

function getActionBadgeStyle(action: string) {
    switch (action) {
        case 'create':
        case 'approve':
        case 'complete':
        case 'login':
            return 'border-emerald-500/25 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400';
        case 'update':
        case 'settings.update':
        case 'reopen':
            return 'border-sky-500/25 bg-sky-500/10 text-sky-700 dark:text-sky-400';
        case 'delete':
        case 'reject':
        case 'withdraw':
        case 'login_failed':
        case 'lockout':
            return 'border-rose-500/25 bg-rose-500/10 text-rose-700 dark:text-rose-400';
        case 'password_reset':
            return 'border-amber-500/25 bg-amber-500/10 text-amber-700 dark:text-amber-400';
        default:
            return 'border-muted-foreground/25 bg-muted/50 text-muted-foreground';
    }
}

function formatValue(value: unknown): string {
    if (value === null || value === undefined) return '-';
    if (typeof value === 'boolean') return value ? 'Ya' : 'Tidak';
    if (typeof value === 'object') return JSON.stringify(value);
    return String(value as string | number | bigint | boolean | symbol);
}

function renderChangeDiff(log: AuditLog) {
    const keys = Array.from(
        new Set([
            ...Object.keys(log.old_values ?? {}),
            ...Object.keys(log.new_values ?? {}),
        ]),
    );

    if (keys.length === 0) {
        return (
            <span className="text-[11px] font-medium text-muted-foreground italic">
                Tidak ada perubahan nilai
            </span>
        );
    }

    return keys.map((key) => {
        const hasOld = log.old_values !== null && key in (log.old_values ?? {});
        const hasNew = log.new_values !== null && key in (log.new_values ?? {});
        const oldVal = log.old_values?.[key];
        const newVal = log.new_values?.[key];

        return (
            <div
                key={key}
                className="inline-flex max-w-full min-w-0 flex-wrap items-center gap-x-1 gap-y-0.5 rounded-md bg-muted px-1.5 py-0.5 font-mono text-[11px] leading-snug"
            >
                <span className="font-medium break-all text-muted-foreground">
                    {key}:
                </span>
                {hasOld && (
                    <span className="break-all text-muted-foreground line-through">
                        {formatValue(oldVal)}
                    </span>
                )}
                {hasOld && hasNew && (
                    <>
                        <span
                            aria-hidden="true"
                            className="font-semibold text-foreground"
                        >
                            →
                        </span>
                        <span className="sr-only"> menjadi </span>
                    </>
                )}
                {hasNew && (
                    <span className="font-semibold break-all text-foreground">
                        {formatValue(newVal)}
                    </span>
                )}
            </div>
        );
    });
}

export default function AuditLogsIndex({
    auditLogs,
    filters,
    entityTypes = [],
    actions = [],
}: Props) {
    const [search, setSearch] = useState(filters.search || '');
    const [entityType, setEntityType] = useState(filters.entity_type || 'all');
    const [action, setAction] = useState(filters.action || 'all');
    const [detailLog, setDetailLog] = useState<AuditLog | null>(null);
    const [showRawJson, setShowRawJson] = useState(false);
    const isCompact = useIsCompact();
    const [filterPanel, setFilterPanel] = useState<boolean | null>(null);
    const filterOpen = filterPanel ?? !isCompact;

    const debouncedSearch = useDebouncedValue(search, 300);

    const displayedEntityTypes = useMemo(
        () =>
            entityTypes.length > 0 ? entityTypes : Object.keys(entityLabels),
        [entityTypes],
    );

    const displayedActions = useMemo(
        () => (actions.length > 0 ? actions : Object.keys(actionLabels)),
        [actions],
    );

    useInstantFilters(
        '/audit-logs',
        {
            ...(debouncedSearch ? { search: debouncedSearch } : {}),
            ...(entityType !== 'all' ? { entity_type: entityType } : {}),
            ...(action !== 'all' ? { action } : {}),
        },
        ['auditLogs', 'filters'],
    );

    const activeFilterCount =
        (entityType !== 'all' ? 1 : 0) + (action !== 'all' ? 1 : 0);
    const filterLabel =
        activeFilterCount > 0
            ? `Filter (${activeFilterCount} aktif)`
            : 'Filter aktivitas';

    const resetFilters = () => {
        setSearch('');
        setEntityType('all');
        setAction('all');
    };

    const renderActionBadge = (logAction: string) => (
        <Badge
            variant="outline"
            className={cn(
                'max-w-full justify-start px-1.5 py-0 text-left text-[11px] leading-snug font-medium whitespace-normal',
                getActionBadgeStyle(logAction),
            )}
        >
            {actionLabels[logAction] ?? logAction}
        </Badge>
    );

    const renderDetailButton = (log: AuditLog) => (
        <Tooltip>
            <TooltipTrigger asChild>
                <Button
                    variant="ghost"
                    size="icon"
                    className="size-8 shrink-0 text-sky-600 hover:bg-sky-500/10 hover:text-sky-700"
                    onClick={() => setDetailLog(log)}
                    aria-label={`Lihat detail audit log #${log.id}`}
                >
                    <Eye className="size-3.5" aria-hidden="true" />
                </Button>
            </TooltipTrigger>
            <TooltipContent>Lihat detail perubahan</TooltipContent>
        </Tooltip>
    );

    const hasOldValues =
        detailLog?.old_values !== null &&
        detailLog?.old_values !== undefined &&
        Object.keys(detailLog.old_values).length > 0;
    const hasNewValues =
        detailLog?.new_values !== null &&
        detailLog?.new_values !== undefined &&
        Object.keys(detailLog.new_values).length > 0;

    return (
        <>
            <Head title="Log Aktivitas" />

            <div className="flex min-w-0 flex-1 flex-col gap-4 p-3 sm:p-4 md:p-5">
                <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
                    <div className="min-w-0 flex-1">
                        <h1 className="text-xl font-semibold tracking-tight sm:text-2xl">
                            <MaskReveal>Log Aktivitas</MaskReveal>
                        </h1>
                        <p className="mt-1 max-w-[75ch] text-xs leading-relaxed text-muted-foreground sm:text-sm">
                            Catatan audit keamanan dan riwayat perubahan data
                            master sistem.
                        </p>
                    </div>
                </div>

                <Card className="gap-0 overflow-hidden rounded-xl border border-border bg-card py-0 shadow-xs">
                    <Collapsible
                        open={filterOpen}
                        onOpenChange={setFilterPanel}
                    >
                        <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2 px-3.5 pt-3 pb-2.5 sm:px-4">
                            <p className="text-[11px] text-muted-foreground sm:text-xs">
                                <span className="font-medium text-foreground tabular-nums">
                                    {auditLogs.total}
                                </span>{' '}
                                catatan
                            </p>
                            <div className="flex min-w-0 flex-1 basis-56 items-center gap-2 sm:flex-none sm:basis-auto">
                                <div className="relative min-w-0 flex-1 sm:w-56 sm:flex-none">
                                    <Search
                                        className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground"
                                        aria-hidden="true"
                                    />
                                    <Input
                                        value={search}
                                        onChange={(e) =>
                                            setSearch(e.target.value)
                                        }
                                        aria-label="Cari catatan audit"
                                        placeholder="Cari nama pengguna..."
                                        className="h-8 pr-8 pl-8 text-xs sm:text-sm"
                                    />
                                    {search && (
                                        <button
                                            type="button"
                                            onClick={() => setSearch('')}
                                            aria-label="Hapus pencarian"
                                            className="absolute top-1/2 right-1 inline-flex size-6 -translate-y-1/2 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50 focus-visible:outline-none"
                                        >
                                            <X
                                                className="size-3.5"
                                                aria-hidden="true"
                                            />
                                        </button>
                                    )}
                                </div>

                                <Tooltip>
                                    <TooltipTrigger asChild>
                                        <CollapsibleTrigger asChild>
                                            <Button
                                                type="button"
                                                variant="ghost"
                                                size="icon"
                                                className="relative size-8 shrink-0 text-muted-foreground hover:text-foreground"
                                                aria-label={filterLabel}
                                            >
                                                <Filter
                                                    className="size-3.5"
                                                    aria-hidden="true"
                                                />
                                                {activeFilterCount > 0 && (
                                                    <span
                                                        aria-hidden="true"
                                                        className="absolute top-1.5 right-1.5 size-1.5 rounded-full bg-primary"
                                                    />
                                                )}
                                            </Button>
                                        </CollapsibleTrigger>
                                    </TooltipTrigger>
                                    <TooltipContent>
                                        {filterLabel}
                                    </TooltipContent>
                                </Tooltip>
                            </div>
                        </div>

                        <CollapsibleContent className="overflow-hidden data-[state=closed]:animate-collapsible-up data-[state=open]:animate-collapsible-down motion-reduce:animate-none">
                            <div className="grid grid-cols-2 gap-2.5 px-3.5 pb-3 sm:max-w-xl sm:gap-3 sm:px-4">
                                <div className="min-w-0 space-y-1">
                                    <label
                                        htmlFor="audit-filter-entity"
                                        className="text-[11px] font-medium text-muted-foreground"
                                    >
                                        Jenis Data
                                    </label>
                                    <Select
                                        value={entityType}
                                        onValueChange={(val) =>
                                            setEntityType(val)
                                        }
                                    >
                                        <SelectTrigger
                                            id="audit-filter-entity"
                                            className="w-full gap-1 px-2 text-xs data-[size=default]:h-11 min-[380px]:gap-2 min-[380px]:px-3 min-[380px]:text-sm sm:data-[size=default]:h-9"
                                        >
                                            <SelectValue placeholder="Semua Jenis Data" />
                                        </SelectTrigger>
                                        <SelectContent className="max-w-[calc(100vw-2rem)]">
                                            <SelectItem value="all">
                                                Semua Jenis Data
                                            </SelectItem>
                                            {displayedEntityTypes.map(
                                                (type) => (
                                                    <SelectItem
                                                        key={type}
                                                        value={type}
                                                    >
                                                        {entityLabels[type] ??
                                                            type}
                                                    </SelectItem>
                                                ),
                                            )}
                                        </SelectContent>
                                    </Select>
                                </div>

                                <div className="min-w-0 space-y-1">
                                    <label
                                        htmlFor="audit-filter-action"
                                        className="text-[11px] font-medium text-muted-foreground"
                                    >
                                        Aktivitas
                                    </label>
                                    <Select
                                        value={action}
                                        onValueChange={(val) => setAction(val)}
                                    >
                                        <SelectTrigger
                                            id="audit-filter-action"
                                            className="w-full gap-1 px-2 text-xs data-[size=default]:h-11 min-[380px]:gap-2 min-[380px]:px-3 min-[380px]:text-sm sm:data-[size=default]:h-9"
                                        >
                                            <SelectValue placeholder="Semua Aktivitas" />
                                        </SelectTrigger>
                                        <SelectContent className="max-w-[calc(100vw-2rem)]">
                                            <SelectItem value="all">
                                                Semua Aktivitas
                                            </SelectItem>
                                            {displayedActions.map((act) => (
                                                <SelectItem
                                                    key={act}
                                                    value={act}
                                                >
                                                    {actionLabels[act] ?? act}
                                                </SelectItem>
                                            ))}
                                        </SelectContent>
                                    </Select>
                                </div>

                                {activeFilterCount > 0 && (
                                    <div className="col-span-2 flex justify-end">
                                        <Tooltip>
                                            <TooltipTrigger asChild>
                                                <Button
                                                    type="button"
                                                    variant="ghost"
                                                    size="icon"
                                                    onClick={resetFilters}
                                                    aria-label="Reset filter"
                                                    className="size-8 text-muted-foreground hover:text-foreground"
                                                >
                                                    <RotateCcw
                                                        className="size-3.5"
                                                        aria-hidden="true"
                                                    />
                                                </Button>
                                            </TooltipTrigger>
                                            <TooltipContent>
                                                Reset filter
                                            </TooltipContent>
                                        </Tooltip>
                                    </div>
                                )}
                            </div>
                        </CollapsibleContent>
                    </Collapsible>

                    {auditLogs.data.length === 0 ? (
                        <Empty className="gap-3 rounded-none border-0 px-4 py-10 md:py-12">
                            <EmptyHeader>
                                <EmptyMedia variant="icon">
                                    {auditLogs.total === 0 ? (
                                        <Clock />
                                    ) : (
                                        <Search />
                                    )}
                                </EmptyMedia>
                                <EmptyTitle className="text-base">
                                    {auditLogs.total === 0
                                        ? 'Belum ada catatan aktivitas'
                                        : 'Tidak ada hasil'}
                                </EmptyTitle>
                                <EmptyDescription className="text-xs leading-relaxed sm:text-sm">
                                    {auditLogs.total === 0
                                        ? 'Belum ada riwayat aktivitas sistem yang tercatat.'
                                        : 'Tidak ada log aktivitas yang cocok dengan pencarian atau filter.'}
                                </EmptyDescription>
                            </EmptyHeader>
                            {auditLogs.total > 0 && (
                                <EmptyContent>
                                    <Tooltip>
                                        <TooltipTrigger asChild>
                                            <Button
                                                variant="ghost"
                                                size="icon"
                                                onClick={resetFilters}
                                                aria-label="Reset filter"
                                                className="size-8 text-muted-foreground hover:text-foreground"
                                            >
                                                <RotateCcw
                                                    className="size-3.5"
                                                    aria-hidden="true"
                                                />
                                            </Button>
                                        </TooltipTrigger>
                                        <TooltipContent>
                                            Reset filter
                                        </TooltipContent>
                                    </Tooltip>
                                </EmptyContent>
                            )}
                        </Empty>
                    ) : (
                        <>
                            <div className="hidden lg:block">
                                <Table className="table-fixed text-[13px]">
                                    <caption className="sr-only">
                                        Daftar log aktivitas
                                    </caption>
                                    <colgroup>
                                        <col className="w-[16%]" />
                                        <col className="w-[21%]" />
                                        <col className="w-[21%]" />
                                        <col className="w-[33%]" />
                                        <col className="w-[9%]" />
                                    </colgroup>
                                    <TableHeader>
                                        <TableRow className="border-b-0! bg-muted/40 hover:bg-muted/40">
                                            <TableHead className="h-8 pr-2 pl-4 text-xs">
                                                Waktu
                                            </TableHead>
                                            <TableHead className="h-8 px-2.5 text-xs">
                                                Pengguna
                                            </TableHead>
                                            <TableHead className="h-8 px-2.5 text-xs">
                                                Aktivitas
                                            </TableHead>
                                            <TableHead className="h-8 px-2.5 text-xs">
                                                Ringkasan Perubahan
                                            </TableHead>
                                            <TableHead className="h-8 pr-4 pl-2.5 text-right text-xs">
                                                <span className="sr-only">
                                                    Aksi
                                                </span>
                                            </TableHead>
                                        </TableRow>
                                    </TableHeader>
                                    <TableBody>
                                        {auditLogs.data.map((log) => {
                                            const entityLabel =
                                                entityLabels[log.entity_type] ??
                                                log.entity_type;
                                            const dateStr =
                                                log.created_at.slice(0, 10);
                                            const timeStr =
                                                log.created_at.slice(11, 16);

                                            return (
                                                <TableRow
                                                    key={log.id}
                                                    className="border-b-0 transition-colors hover:bg-muted/40"
                                                >
                                                    <TableCell className="py-2.5 pr-2 pl-4 whitespace-nowrap">
                                                        <div className="text-xs font-semibold tracking-tight text-foreground tabular-nums">
                                                            {dateStr}
                                                        </div>
                                                        <div className="font-mono text-[11px] text-muted-foreground tabular-nums">
                                                            {timeStr}
                                                        </div>
                                                    </TableCell>

                                                    <TableCell className="px-2.5 py-2.5 whitespace-normal">
                                                        <div className="flex items-center gap-2">
                                                            <UserAvatar
                                                                user={{
                                                                    name:
                                                                        log.user
                                                                            ?.name ??
                                                                        'Sistem',
                                                                }}
                                                                photoOnly
                                                                className="size-7 shrink-0 text-[11px]"
                                                            />
                                                            <div className="flex min-w-0 flex-1 flex-col">
                                                                <span
                                                                    className="truncate text-xs font-medium text-foreground"
                                                                    title={
                                                                        log.user
                                                                            ?.name ??
                                                                        'Sistem'
                                                                    }
                                                                >
                                                                    {log.user
                                                                        ?.name ??
                                                                        'Sistem'}
                                                                </span>
                                                                {log.ip_address && (
                                                                    <span
                                                                        className="truncate font-mono text-[11px] text-muted-foreground"
                                                                        title={
                                                                            log.ip_address
                                                                        }
                                                                    >
                                                                        {
                                                                            log.ip_address
                                                                        }
                                                                    </span>
                                                                )}
                                                            </div>
                                                        </div>
                                                    </TableCell>

                                                    <TableCell className="px-2.5 py-2.5 whitespace-normal">
                                                        <div className="flex flex-col items-start gap-1">
                                                            {renderActionBadge(
                                                                log.action,
                                                            )}
                                                            <div className="flex flex-wrap items-center gap-x-1 gap-y-0.5 text-xs">
                                                                <span className="font-medium break-words text-foreground">
                                                                    {
                                                                        entityLabel
                                                                    }
                                                                </span>
                                                                {log.entity_id && (
                                                                    <span className="font-mono text-[11px] text-muted-foreground">
                                                                        #
                                                                        {
                                                                            log.entity_id
                                                                        }
                                                                    </span>
                                                                )}
                                                            </div>
                                                        </div>
                                                    </TableCell>

                                                    <TableCell className="px-2.5 py-2.5 text-xs whitespace-normal">
                                                        {log.reason && (
                                                            <div className="mb-1 flex flex-wrap items-baseline gap-x-1.5 gap-y-0.5 text-xs">
                                                                <span className="text-[10px] font-medium tracking-wide text-muted-foreground uppercase">
                                                                    Catatan:
                                                                </span>
                                                                <span className="font-medium break-words text-foreground">
                                                                    {log.reason}
                                                                </span>
                                                            </div>
                                                        )}
                                                        <div className="flex flex-wrap items-center gap-1">
                                                            {renderChangeDiff(
                                                                log,
                                                            )}
                                                        </div>
                                                    </TableCell>

                                                    <TableCell className="py-2.5 pr-4 pl-2.5 text-right whitespace-normal">
                                                        {renderDetailButton(
                                                            log,
                                                        )}
                                                    </TableCell>
                                                </TableRow>
                                            );
                                        })}
                                    </TableBody>
                                </Table>
                            </div>

                            <ul className="grid gap-2 px-3 pb-3 sm:grid-cols-2 lg:hidden">
                                {auditLogs.data.map((log) => {
                                    const entityLabel =
                                        entityLabels[log.entity_type] ??
                                        log.entity_type;
                                    const dateStr = log.created_at.slice(0, 10);
                                    const timeStr = log.created_at.slice(
                                        11,
                                        16,
                                    );

                                    return (
                                        <li
                                            key={log.id}
                                            className="min-w-0 rounded-lg bg-muted p-3"
                                        >
                                            <div className="flex items-start justify-between gap-2">
                                                <div className="min-w-0 flex-1">
                                                    <div className="flex flex-wrap items-center gap-1.5">
                                                        {renderActionBadge(
                                                            log.action,
                                                        )}
                                                        <span className="text-xs font-medium break-words text-foreground">
                                                            {entityLabel}
                                                            {log.entity_id
                                                                ? ` #${log.entity_id}`
                                                                : ''}
                                                        </span>
                                                    </div>
                                                    <div className="mt-1.5 flex items-center gap-1.5 text-xs">
                                                        <UserAvatar
                                                            user={{
                                                                name:
                                                                    log.user
                                                                        ?.name ??
                                                                    'Sistem',
                                                            }}
                                                            photoOnly
                                                            className="size-5 shrink-0 text-[10px]"
                                                        />
                                                        <span className="min-w-0 font-medium break-words text-foreground">
                                                            {log.user?.name ??
                                                                'Sistem'}
                                                        </span>
                                                    </div>
                                                    <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-muted-foreground">
                                                        <span className="tabular-nums">
                                                            <span className="font-medium text-foreground">
                                                                {dateStr}
                                                            </span>{' '}
                                                            · {timeStr}
                                                        </span>
                                                        {log.ip_address && (
                                                            <span className="font-mono break-all">
                                                                {log.ip_address}
                                                            </span>
                                                        )}
                                                    </div>
                                                </div>
                                                {renderDetailButton(log)}
                                            </div>
                                            {log.reason && (
                                                <p className="mt-2 text-xs leading-relaxed break-words text-foreground">
                                                    <span className="font-medium text-muted-foreground">
                                                        Catatan:{' '}
                                                    </span>
                                                    {log.reason}
                                                </p>
                                            )}
                                            <div
                                                className={cn(
                                                    'flex flex-wrap items-center gap-1',
                                                    log.reason
                                                        ? 'mt-1.5'
                                                        : 'mt-2',
                                                )}
                                            >
                                                {renderChangeDiff(log)}
                                            </div>
                                        </li>
                                    );
                                })}
                            </ul>
                        </>
                    )}

                    {auditLogs.last_page > 1 && (
                        <div className="flex items-center justify-between gap-2 px-3 pt-1 pb-3 sm:px-4 sm:pb-4">
                            <p
                                className="min-w-0 text-[11px] text-muted-foreground tabular-nums sm:text-xs"
                                aria-live="polite"
                            >
                                Halaman{' '}
                                <span className="font-medium text-foreground">
                                    {auditLogs.current_page}
                                </span>{' '}
                                dari {auditLogs.last_page}
                                <span className="hidden sm:inline">
                                    {' '}
                                    · {auditLogs.total} catatan
                                </span>
                                <span className="sr-only sm:hidden">
                                    , {auditLogs.total} catatan
                                </span>
                            </p>
                            <Pagination
                                aria-label="Navigasi halaman log aktivitas"
                                className="mx-0 w-auto shrink-0 justify-end"
                            >
                                <PaginationContent className="flex-nowrap gap-1">
                                    <PaginationItem>
                                        <PaginationLink
                                            href="#"
                                            aria-label="Halaman sebelumnya"
                                            aria-disabled={
                                                !auditLogs.links[0]?.url
                                            }
                                            className={cn(
                                                'size-8',
                                                !auditLogs.links[0]?.url &&
                                                    'pointer-events-none opacity-50',
                                            )}
                                            onClick={(event) => {
                                                event.preventDefault();
                                                if (auditLogs.links[0]?.url) {
                                                    router.get(
                                                        auditLogs.links[0].url,
                                                        {},
                                                        {
                                                            preserveState: true,
                                                            only: [
                                                                'auditLogs',
                                                                'filters',
                                                            ],
                                                        },
                                                    );
                                                }
                                            }}
                                        >
                                            <ChevronLeft aria-hidden="true" />
                                        </PaginationLink>
                                    </PaginationItem>
                                    {auditLogs.links
                                        .slice(1, -1)
                                        .map((link, idx) => {
                                            const label = link.label
                                                .replace(/<[^>]*>/g, '')
                                                .trim();
                                            return label.includes('...') ||
                                                label.includes('…') ? (
                                                <PaginationItem
                                                    key={idx}
                                                    className="hidden sm:block"
                                                >
                                                    <PaginationEllipsis className="size-8" />
                                                </PaginationItem>
                                            ) : (
                                                <PaginationItem
                                                    key={idx}
                                                    className="hidden sm:block"
                                                >
                                                    <PaginationLink
                                                        href="#"
                                                        isActive={link.active}
                                                        aria-label={`Halaman ${label}`}
                                                        className="size-8 tabular-nums"
                                                        onClick={(event) => {
                                                            event.preventDefault();
                                                            if (
                                                                link.url &&
                                                                !link.active
                                                            ) {
                                                                router.get(
                                                                    link.url,
                                                                    {},
                                                                    {
                                                                        preserveState: true,
                                                                        only: [
                                                                            'auditLogs',
                                                                            'filters',
                                                                        ],
                                                                    },
                                                                );
                                                            }
                                                        }}
                                                    >
                                                        {label}
                                                    </PaginationLink>
                                                </PaginationItem>
                                            );
                                        })}
                                    <PaginationItem>
                                        <PaginationLink
                                            href="#"
                                            aria-label="Halaman berikutnya"
                                            aria-disabled={
                                                !auditLogs.links[
                                                    auditLogs.links.length - 1
                                                ]?.url
                                            }
                                            className={cn(
                                                'size-8',
                                                !auditLogs.links[
                                                    auditLogs.links.length - 1
                                                ]?.url &&
                                                    'pointer-events-none opacity-50',
                                            )}
                                            onClick={(event) => {
                                                event.preventDefault();
                                                const lastLink =
                                                    auditLogs.links[
                                                        auditLogs.links.length -
                                                            1
                                                    ];
                                                if (lastLink?.url) {
                                                    router.get(
                                                        lastLink.url,
                                                        {},
                                                        {
                                                            preserveState: true,
                                                            only: [
                                                                'auditLogs',
                                                                'filters',
                                                            ],
                                                        },
                                                    );
                                                }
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
            </div>

            <Dialog
                open={detailLog !== null}
                onOpenChange={(open) => !open && setDetailLog(null)}
            >
                <DialogContent className="max-h-[calc(100dvh-2rem)] gap-0 overflow-y-auto border-0 bg-card p-0 shadow-xl motion-reduce:animate-none! sm:max-w-xl [&>button]:hidden">
                    <DialogHeader className="gap-1.5 px-5 pt-5 pr-14 pb-4 text-left sm:px-6 sm:pt-6 sm:pr-16">
                        <DialogTitle className="flex items-center gap-2 text-base leading-tight font-semibold tracking-tight sm:text-lg">
                            <Shield
                                className="size-4 shrink-0 text-muted-foreground"
                                aria-hidden="true"
                            />
                            <span>
                                Detail Log Aktivitas
                                {detailLog ? ` #${detailLog.id}` : ''}
                            </span>
                        </DialogTitle>
                        <DialogDescription className="text-[13px] leading-relaxed">
                            Rincian data perubahan dan informasi jejak audit.
                        </DialogDescription>
                        <DialogClose asChild>
                            <Button
                                type="button"
                                variant="ghost"
                                size="icon"
                                aria-label="Tutup dialog"
                                className="absolute top-2 right-2 size-11 rounded-lg text-muted-foreground hover:bg-accent hover:text-foreground sm:top-3 sm:right-3 sm:size-9"
                            >
                                <X className="size-4" aria-hidden="true" />
                            </Button>
                        </DialogClose>
                    </DialogHeader>

                    {detailLog && (
                        <div className="space-y-4 px-5 pb-5 sm:px-6 sm:pb-6">
                            <dl className="grid grid-cols-2 gap-x-3 gap-y-3 rounded-lg bg-muted/60 px-3.5 py-3 text-xs">
                                <div className="min-w-0">
                                    <dt className="text-[11px] font-medium text-muted-foreground">
                                        Pengguna
                                    </dt>
                                    <dd className="mt-0.5 font-medium break-words text-foreground">
                                        {detailLog.user?.name ?? 'Sistem'}
                                    </dd>
                                </div>
                                <div className="min-w-0">
                                    <dt className="text-[11px] font-medium text-muted-foreground">
                                        Waktu
                                    </dt>
                                    <dd className="mt-0.5 font-mono font-medium break-words text-foreground tabular-nums">
                                        {detailLog.created_at
                                            .slice(0, 19)
                                            .replace('T', ' ')}
                                    </dd>
                                </div>
                                <div className="col-span-2 min-w-0">
                                    <dt className="text-[11px] font-medium text-muted-foreground">
                                        Entitas & Aksi
                                    </dt>
                                    <dd className="mt-1 flex flex-wrap items-center gap-1.5">
                                        {renderActionBadge(detailLog.action)}
                                        <span className="font-medium break-words text-foreground">
                                            {entityLabels[
                                                detailLog.entity_type
                                            ] ?? detailLog.entity_type}
                                            {detailLog.entity_id
                                                ? ` #${detailLog.entity_id}`
                                                : ''}
                                        </span>
                                    </dd>
                                </div>
                                <div className="min-w-0">
                                    <dt className="text-[11px] font-medium text-muted-foreground">
                                        IP Address
                                    </dt>
                                    <dd className="mt-0.5 font-mono font-medium break-all text-foreground">
                                        {detailLog.ip_address ?? '-'}
                                    </dd>
                                </div>
                                {detailLog.reason && (
                                    <div className="min-w-0">
                                        <dt className="text-[11px] font-medium text-muted-foreground">
                                            Alasan Perubahan
                                        </dt>
                                        <dd className="mt-0.5 font-medium break-words text-foreground">
                                            {detailLog.reason}
                                        </dd>
                                    </div>
                                )}
                                {detailLog.user_agent && (
                                    <div className="col-span-2 min-w-0">
                                        <dt className="text-[11px] font-medium text-muted-foreground">
                                            Perangkat / User Agent
                                        </dt>
                                        <dd className="mt-0.5 font-mono text-[11px] leading-relaxed break-all text-muted-foreground">
                                            {detailLog.user_agent}
                                        </dd>
                                    </div>
                                )}
                            </dl>

                            <section
                                className="space-y-2.5"
                                aria-labelledby="audit-change-title"
                            >
                                <div className="flex items-center justify-between gap-2">
                                    <h4
                                        id="audit-change-title"
                                        className="text-[13px] font-semibold text-foreground"
                                    >
                                        Perubahan Nilai
                                    </h4>
                                    <Tooltip>
                                        <TooltipTrigger asChild>
                                            <Button
                                                type="button"
                                                variant="ghost"
                                                size="icon"
                                                onClick={() =>
                                                    setShowRawJson(
                                                        (prev) => !prev,
                                                    )
                                                }
                                                aria-label={
                                                    showRawJson
                                                        ? 'Tampilkan tampilan terstruktur'
                                                        : 'Tampilkan JSON mentah'
                                                }
                                                aria-pressed={showRawJson}
                                                className={cn(
                                                    'size-8 shrink-0 text-muted-foreground hover:text-foreground',
                                                    showRawJson &&
                                                        'bg-muted text-foreground',
                                                )}
                                            >
                                                <Braces
                                                    className="size-3.5"
                                                    aria-hidden="true"
                                                />
                                            </Button>
                                        </TooltipTrigger>
                                        <TooltipContent>
                                            {showRawJson
                                                ? 'Tampilkan tampilan terstruktur'
                                                : 'Tampilkan JSON mentah'}
                                        </TooltipContent>
                                    </Tooltip>
                                </div>

                                {showRawJson ? (
                                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                                        <section className="min-w-0 space-y-1.5">
                                            <h5 className="text-[11px] font-medium text-muted-foreground">
                                                Nilai Lama (Sebelum)
                                            </h5>
                                            {hasOldValues ? (
                                                <pre className="max-h-60 overflow-y-auto rounded-lg bg-muted/60 p-3 font-mono text-[11px] leading-relaxed break-all whitespace-pre-wrap text-muted-foreground">
                                                    {JSON.stringify(
                                                        detailLog.old_values,
                                                        null,
                                                        2,
                                                    )}
                                                </pre>
                                            ) : (
                                                <p className="rounded-lg bg-muted/60 px-3 py-2.5 text-xs leading-relaxed text-muted-foreground italic">
                                                    Tidak ada data sebelumnya
                                                </p>
                                            )}
                                        </section>
                                        <section className="min-w-0 space-y-1.5">
                                            <h5 className="text-[11px] font-medium text-muted-foreground">
                                                Nilai Baru (Sesudah)
                                            </h5>
                                            {hasNewValues ? (
                                                <pre className="max-h-60 overflow-y-auto rounded-lg bg-muted/60 p-3 font-mono text-[11px] leading-relaxed break-all whitespace-pre-wrap text-foreground">
                                                    {JSON.stringify(
                                                        detailLog.new_values,
                                                        null,
                                                        2,
                                                    )}
                                                </pre>
                                            ) : (
                                                <p className="rounded-lg bg-muted/60 px-3 py-2.5 text-xs leading-relaxed text-muted-foreground italic">
                                                    Tidak ada data sesudahnya
                                                </p>
                                            )}
                                        </section>
                                    </div>
                                ) : (
                                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                                        <section className="min-w-0 space-y-1.5">
                                            <div className="flex items-center justify-between gap-2">
                                                <h5 className="text-[11px] font-medium text-muted-foreground">
                                                    Nilai Lama (Sebelum)
                                                </h5>
                                                {hasOldValues && (
                                                    <span className="font-mono text-[10px] font-medium text-muted-foreground tabular-nums">
                                                        {
                                                            Object.keys(
                                                                detailLog.old_values ??
                                                                    {},
                                                            ).length
                                                        }{' '}
                                                        Kolom
                                                    </span>
                                                )}
                                            </div>
                                            {hasOldValues ? (
                                                <dl className="max-h-60 space-y-2.5 overflow-y-auto rounded-lg bg-muted/60 p-3">
                                                    {Object.entries(
                                                        detailLog.old_values ??
                                                            {},
                                                    ).map(([key, val]) => (
                                                        <div
                                                            key={key}
                                                            className="min-w-0"
                                                        >
                                                            <dt className="font-mono text-[11px] font-medium break-all text-muted-foreground">
                                                                {key}
                                                            </dt>
                                                            <dd className="mt-0.5 font-mono text-xs font-medium break-all text-foreground">
                                                                {formatValue(
                                                                    val,
                                                                )}
                                                            </dd>
                                                        </div>
                                                    ))}
                                                </dl>
                                            ) : (
                                                <p className="rounded-lg bg-muted/60 px-3 py-3 text-xs leading-relaxed font-medium text-muted-foreground italic">
                                                    Tidak ada data sebelumnya
                                                    (Data baru)
                                                </p>
                                            )}
                                        </section>

                                        <section className="min-w-0 space-y-1.5">
                                            <div className="flex items-center justify-between gap-2">
                                                <h5 className="text-[11px] font-medium text-muted-foreground">
                                                    Nilai Baru (Sesudah)
                                                </h5>
                                                {hasNewValues && (
                                                    <span className="font-mono text-[10px] font-medium text-muted-foreground tabular-nums">
                                                        {
                                                            Object.keys(
                                                                detailLog.new_values ??
                                                                    {},
                                                            ).length
                                                        }{' '}
                                                        Kolom
                                                    </span>
                                                )}
                                            </div>
                                            {hasNewValues ? (
                                                <dl className="max-h-60 space-y-2.5 overflow-y-auto rounded-lg bg-muted/60 p-3">
                                                    {Object.entries(
                                                        detailLog.new_values ??
                                                            {},
                                                    ).map(([key, val]) => (
                                                        <div
                                                            key={key}
                                                            className="min-w-0"
                                                        >
                                                            <dt className="font-mono text-[11px] font-medium break-all text-muted-foreground">
                                                                {key}
                                                            </dt>
                                                            <dd className="mt-0.5 font-mono text-xs font-semibold break-all text-foreground">
                                                                {formatValue(
                                                                    val,
                                                                )}
                                                            </dd>
                                                        </div>
                                                    ))}
                                                </dl>
                                            ) : (
                                                <p className="rounded-lg bg-muted/60 px-3 py-3 text-xs leading-relaxed font-medium text-rose-600 italic dark:text-rose-400">
                                                    Data telah dihapus
                                                </p>
                                            )}
                                        </section>
                                    </div>
                                )}
                            </section>
                        </div>
                    )}
                </DialogContent>
            </Dialog>
        </>
    );
}

AuditLogsIndex.layout = {
    breadcrumbs: [
        {
            title: 'Log Aktivitas',
            href: '/audit-logs',
        },
    ],
};
