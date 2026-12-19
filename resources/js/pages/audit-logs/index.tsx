import { useMemo, useState } from 'react';
import { Head, router } from '@inertiajs/react';
import {
    ChevronLeft,
    ChevronRight,
    Clock,
    Eye,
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
    Dialog,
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
import { useDebouncedValue, useInstantFilters } from '@/hooks/use-instant-filters';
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
    return String(value);
}

function renderChangeDiff(log: AuditLog) {
    const keys = Array.from(
        new Set([
            ...Object.keys(log.old_values ?? {}),
            ...Object.keys(log.new_values ?? {}),
        ])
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
                className="inline-flex items-center gap-1.5 rounded-md bg-muted/50 px-2 py-0.5 border border-border/50 font-mono text-[11px]"
            >
                <span className="font-bold text-muted-foreground uppercase tracking-tight">
                    {key}:
                </span>
                {hasOld && (
                    <span className="text-muted-foreground line-through font-medium">
                        {formatValue(oldVal)}
                    </span>
                )}
                {hasOld && hasNew && (
                    <span className="font-bold text-foreground">→</span>
                )}
                {hasNew && (
                    <span className="font-bold text-foreground">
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

    const debouncedSearch = useDebouncedValue(search, 300);

    const displayedEntityTypes = useMemo(
        () => (entityTypes.length > 0 ? entityTypes : Object.keys(entityLabels)),
        [entityTypes]
    );

    const displayedActions = useMemo(
        () => (actions.length > 0 ? actions : Object.keys(actionLabels)),
        [actions]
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

    const resetFilters = () => {
        setSearch('');
        setEntityType('all');
        setAction('all');
    };

    return (
        <>
            <Head title="Log Aktivitas" />

            <div className="flex min-w-0 flex-1 flex-col gap-4 p-4 md:p-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="max-w-[68ch]">
                        <h1 className="text-xl font-semibold tracking-tight">
                            <MaskReveal>Log Aktivitas</MaskReveal>
                        </h1>
                        <p className="mt-0.5 text-sm text-muted-foreground">
                            Catatan audit keamanan dan riwayat perubahan data master sistem.
                        </p>
                    </div>
                </div>

                <Card className="gap-0 overflow-hidden rounded-xl border border-border bg-card py-0 shadow-xs">
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-4 py-2">
                        <p className="text-xs text-muted-foreground">
                            <span className="font-medium text-foreground tabular-nums">
                                {auditLogs.total}
                            </span>{' '}
                            catatan
                        </p>
                        <div className="flex flex-wrap items-center gap-2">
                            <div className="relative w-full sm:w-56">
                                <Search className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground" />
                                <Input
                                    value={search}
                                    onChange={(e) => setSearch(e.target.value)}
                                    aria-label="Cari catatan audit"
                                    placeholder="Cari nama pengguna..."
                                    className="h-8 pr-8 pl-8"
                                />
                                {search && (
                                    <button
                                        type="button"
                                        onClick={() => setSearch('')}
                                        aria-label="Hapus pencarian"
                                        className="absolute top-1/2 right-1 inline-flex size-6 -translate-y-1/2 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50 focus-visible:outline-none"
                                    >
                                        <X className="size-3.5" />
                                    </button>
                                )}
                            </div>

                            <Select
                                value={entityType}
                                onValueChange={(val) => setEntityType(val)}
                            >
                                <SelectTrigger className="h-8 w-full sm:w-44">
                                    <SelectValue placeholder="Semua Jenis Data" />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="all">Semua Jenis Data</SelectItem>
                                    {displayedEntityTypes.map((type) => (
                                        <SelectItem key={type} value={type}>
                                            {entityLabels[type] ?? type}
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>

                            <Select
                                value={action}
                                onValueChange={(val) => setAction(val)}
                            >
                                <SelectTrigger className="h-8 w-full sm:w-40">
                                    <SelectValue placeholder="Semua Aktivitas" />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="all">Semua Aktivitas</SelectItem>
                                    {displayedActions.map((act) => (
                                        <SelectItem key={act} value={act}>
                                            {actionLabels[act] ?? act}
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                        </div>
                    </div>

                    <Table>
                        <TableHeader>
                            <TableRow className="border-b border-border bg-muted/40 hover:bg-muted/40">
                                <TableHead className="pl-4 w-[150px]">Waktu</TableHead>
                                <TableHead className="w-[200px]">Pengguna</TableHead>
                                <TableHead className="w-[180px]">Aktivitas</TableHead>
                                <TableHead>Ringkasan Perubahan</TableHead>
                                <TableHead className="pr-4 text-right">
                                    <span className="sr-only">Aksi</span>
                                </TableHead>
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {auditLogs.data.length === 0 ? (
                                <TableRow>
                                    <TableCell colSpan={5} className="px-4 py-2">
                                        {auditLogs.total === 0 ? (
                                            <Empty className="gap-3 p-6 md:p-6">
                                                <EmptyHeader>
                                                    <EmptyMedia variant="icon">
                                                        <Clock />
                                                    </EmptyMedia>
                                                    <EmptyTitle className="text-sm">
                                                        Belum ada catatan aktivitas
                                                    </EmptyTitle>
                                                    <EmptyDescription className="text-xs whitespace-normal">
                                                        Belum ada riwayat aktivitas sistem yang tercatat.
                                                    </EmptyDescription>
                                                </EmptyHeader>
                                            </Empty>
                                        ) : (
                                            <Empty className="gap-3 p-6 md:p-6">
                                                <EmptyHeader>
                                                    <EmptyMedia variant="icon">
                                                        <Search />
                                                    </EmptyMedia>
                                                    <EmptyTitle className="text-sm">
                                                        Tidak ada hasil
                                                    </EmptyTitle>
                                                    <EmptyDescription className="text-xs whitespace-normal">
                                                        Tidak ada log aktivitas yang cocok dengan pencarian atau filter.
                                                    </EmptyDescription>
                                                </EmptyHeader>
                                                <EmptyContent>
                                                    <Button
                                                        size="sm"
                                                        variant="outline"
                                                        onClick={resetFilters}
                                                    >
                                                        <X className="size-4" />
                                                        Reset filter
                                                    </Button>
                                                </EmptyContent>
                                            </Empty>
                                        )}
                                    </TableCell>
                                </TableRow>
                            ) : (
                                auditLogs.data.map((log) => {
                                    const actionLabel = actionLabels[log.action] ?? log.action;
                                    const entityLabel = entityLabels[log.entity_type] ?? log.entity_type;
                                    const dateStr = log.created_at.slice(0, 10);
                                    const timeStr = log.created_at.slice(11, 16);

                                    return (
                                        <TableRow key={log.id} className="transition-colors hover:bg-muted/30">
                                            {/* Column Waktu: No icons, asserted text */}
                                            <TableCell className="pl-4 whitespace-nowrap">
                                                <div className="font-bold text-xs text-foreground tracking-tight tabular-nums">
                                                    {dateStr}
                                                </div>
                                                <div className="font-mono text-[11px] font-semibold text-muted-foreground tabular-nums">
                                                    {timeStr}
                                                </div>
                                            </TableCell>

                                            {/* Column Pengguna */}
                                            <TableCell>
                                                <div className="flex items-center gap-3">
                                                    <UserAvatar
                                                        user={{ name: log.user?.name ?? 'Sistem' }}
                                                        photoOnly
                                                        className="size-9 shrink-0 text-xs"
                                                    />
                                                    <div className="flex flex-col min-w-0">
                                                        <span className="font-semibold text-foreground truncate">
                                                            {log.user?.name ?? 'Sistem'}
                                                        </span>
                                                        {log.ip_address && (
                                                            <span className="font-mono text-xs text-muted-foreground truncate">
                                                                {log.ip_address}
                                                            </span>
                                                        )}
                                                    </div>
                                                </div>
                                            </TableCell>

                                            {/* Column Aktivitas */}
                                            <TableCell>
                                                <div className="flex flex-col items-start gap-1">
                                                    <Badge
                                                        variant="outline"
                                                        className={cn(
                                                            'font-medium text-[11px] px-2 py-0.5',
                                                            getActionBadgeStyle(log.action)
                                                        )}
                                                    >
                                                        {actionLabel}
                                                    </Badge>
                                                    <div className="flex items-center gap-1 text-xs">
                                                        <span className="font-medium text-foreground">
                                                            {entityLabel}
                                                        </span>
                                                        {log.entity_id && (
                                                            <span className="font-mono text-[11px] font-bold text-muted-foreground">
                                                                #{log.entity_id}
                                                            </span>
                                                        )}
                                                    </div>
                                                </div>
                                            </TableCell>

                                            {/* Column Ringkasan Perubahan: Asserted text */}
                                            <TableCell className="text-xs">
                                                {log.reason && (
                                                    <div className="mb-1 text-xs flex items-baseline gap-1.5 flex-wrap">
                                                        <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                                                            Catatan:
                                                        </span>
                                                        <span className="font-bold text-foreground">
                                                            {log.reason}
                                                        </span>
                                                    </div>
                                                )}
                                                <div className="flex flex-wrap items-center gap-1.5">
                                                    {renderChangeDiff(log)}
                                                </div>
                                            </TableCell>

                                            {/* Column Detail */}
                                            <TableCell className="pr-4 text-right">
                                                <Tooltip>
                                                    <TooltipTrigger asChild>
                                                        <Button
                                                            variant="ghost"
                                                            size="icon"
                                                            className="size-8 text-sky-600 hover:text-sky-700 hover:bg-sky-500/10"
                                                            onClick={() => setDetailLog(log)}
                                                            aria-label={`Lihat detail audit log #${log.id}`}
                                                        >
                                                            <Eye className="size-3.5" />
                                                        </Button>
                                                    </TooltipTrigger>
                                                    <TooltipContent>Lihat detail perubahan</TooltipContent>
                                                </Tooltip>
                                            </TableCell>
                                        </TableRow>
                                    );
                                })
                            )}
                        </TableBody>
                    </Table>

                    {auditLogs.last_page > 1 && (
                        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border px-4 py-2">
                            <p className="text-xs text-muted-foreground">
                                Menampilkan{' '}
                                <span className="font-medium text-foreground tabular-nums">
                                    {auditLogs.data.length}
                                </span>{' '}
                                dari{' '}
                                <span className="font-medium text-foreground tabular-nums">
                                    {auditLogs.total}
                                </span>{' '}
                                catatan
                            </p>
                            <Pagination
                                aria-label="Navigasi halaman log aktivitas"
                                className="mx-0 w-auto justify-end"
                            >
                                <PaginationContent>
                                    <PaginationItem>
                                        <PaginationLink
                                            href="#"
                                            aria-label="Halaman sebelumnya"
                                            aria-disabled={!auditLogs.links[0]?.url}
                                            className={
                                                !auditLogs.links[0]?.url
                                                    ? 'pointer-events-none size-8 opacity-50'
                                                    : 'size-8'
                                            }
                                            onClick={(event) => {
                                                event.preventDefault();
                                                if (auditLogs.links[0]?.url) {
                                                    router.get(
                                                        auditLogs.links[0].url,
                                                        {},
                                                        { preserveState: true, only: ['auditLogs', 'filters'] }
                                                    );
                                                }
                                            }}
                                        >
                                            <ChevronLeft aria-hidden="true" />
                                        </PaginationLink>
                                    </PaginationItem>
                                    {auditLogs.links.slice(1, -1).map((link, idx) => {
                                        const label = link.label.replace(/<[^>]*>/g, '').trim();
                                        return label.includes('...') || label.includes('…') ? (
                                            <PaginationItem key={idx}>
                                                <PaginationEllipsis />
                                            </PaginationItem>
                                        ) : (
                                            <PaginationItem key={idx}>
                                                <PaginationLink
                                                    href="#"
                                                    isActive={link.active}
                                                    aria-label={`Halaman ${label}`}
                                                    className="size-8 tabular-nums"
                                                    onClick={(event) => {
                                                        event.preventDefault();
                                                        if (link.url && !link.active) {
                                                            router.get(
                                                                link.url,
                                                                {},
                                                                { preserveState: true, only: ['auditLogs', 'filters'] }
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
                                            aria-disabled={!auditLogs.links[auditLogs.links.length - 1]?.url}
                                            className={
                                                !auditLogs.links[auditLogs.links.length - 1]?.url
                                                    ? 'pointer-events-none size-8 opacity-50'
                                                    : 'size-8'
                                            }
                                            onClick={(event) => {
                                                event.preventDefault();
                                                const lastLink = auditLogs.links[auditLogs.links.length - 1];
                                                if (lastLink?.url) {
                                                    router.get(
                                                        lastLink.url,
                                                        {},
                                                        { preserveState: true, only: ['auditLogs', 'filters'] }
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

            {/* Audit Log Detail Dialog */}
            <Dialog open={detailLog !== null} onOpenChange={(open) => !open && setDetailLog(null)}>
                <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-xl">
                    <DialogHeader>
                        <DialogTitle className="flex items-center gap-2 text-base">
                            <Shield className="size-4 text-muted-foreground" />
                            Detail Log Aktivitas #{detailLog?.id}
                        </DialogTitle>
                        <DialogDescription>
                            Rincian data perubahan dan informasi jejak audit.
                        </DialogDescription>
                    </DialogHeader>

                    {detailLog && (
                        <div className="flex flex-col gap-4 text-xs">
                            <div className="grid grid-cols-2 gap-3 rounded-lg border border-border bg-muted/30 p-3">
                                <div>
                                    <span className="text-muted-foreground block text-[11px]">Pengguna</span>
                                    <span className="font-semibold text-foreground">{detailLog.user?.name ?? 'Sistem'}</span>
                                </div>
                                <div>
                                    <span className="text-muted-foreground block text-[11px]">Waktu</span>
                                    <span className="font-bold text-foreground font-mono">
                                        {detailLog.created_at.slice(0, 19).replace('T', ' ')}
                                    </span>
                                </div>
                                <div>
                                    <span className="text-muted-foreground block text-[11px]">Entitas & Aksi</span>
                                    <div className="flex items-center gap-1.5 mt-0.5">
                                        <Badge
                                            variant="outline"
                                            className={cn('text-[10px] px-1.5 py-0 font-medium', getActionBadgeStyle(detailLog.action))}
                                        >
                                            {actionLabels[detailLog.action] ?? detailLog.action}
                                        </Badge>
                                        <span className="font-semibold">
                                            {entityLabels[detailLog.entity_type] ?? detailLog.entity_type}
                                            {detailLog.entity_id ? ` #${detailLog.entity_id}` : ''}
                                        </span>
                                    </div>
                                </div>
                                <div>
                                    <span className="text-muted-foreground block text-[11px]">IP Address</span>
                                    <span className="font-mono font-semibold text-foreground">{detailLog.ip_address ?? '-'}</span>
                                </div>
                                {detailLog.user_agent && (
                                    <div className="col-span-2">
                                        <span className="text-muted-foreground block text-[11px]">Perangkat / User Agent</span>
                                        <span className="text-[11px] font-mono text-muted-foreground break-all">{detailLog.user_agent}</span>
                                    </div>
                                )}
                                {detailLog.reason && (
                                    <div className="col-span-2">
                                        <span className="text-muted-foreground block text-[11px]">Alasan Perubahan</span>
                                        <span className="font-bold text-foreground">{detailLog.reason}</span>
                                    </div>
                                )}
                            </div>

                            {/* Section Perubahan Nilai: Assertive structured text */}
                            <div className="flex flex-col gap-2.5">
                                <div className="flex items-center justify-between">
                                    <h4 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                                        Perubahan Nilai
                                    </h4>
                                    <button
                                        type="button"
                                        onClick={() => setShowRawJson((prev) => !prev)}
                                        className="text-[11px] font-semibold text-muted-foreground hover:text-foreground underline underline-offset-2 transition-colors cursor-pointer"
                                    >
                                        {showRawJson ? 'Tampilan Terstruktur' : 'Tampilan JSON Mentah'}
                                    </button>
                                </div>

                                {showRawJson ? (
                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                                        <div className="overflow-hidden rounded-lg border border-border bg-card">
                                            <div className="border-b border-border bg-muted/40 px-3.5 py-2">
                                                <span className="text-xs font-bold uppercase tracking-wide text-foreground">
                                                    Nilai Lama (Sebelum)
                                                </span>
                                            </div>
                                            <div className="p-3">
                                                {detailLog.old_values && Object.keys(detailLog.old_values).length > 0 ? (
                                                    <pre className="text-xs font-mono font-medium text-muted-foreground whitespace-pre-wrap max-h-60 overflow-y-auto">
                                                        {JSON.stringify(detailLog.old_values, null, 2)}
                                                    </pre>
                                                ) : (
                                                    <span className="text-xs font-medium text-muted-foreground italic">
                                                        Tidak ada data sebelumnya
                                                    </span>
                                                )}
                                            </div>
                                        </div>
                                        <div className="overflow-hidden rounded-lg border border-border bg-card">
                                            <div className="border-b border-border bg-muted/40 px-3.5 py-2">
                                                <span className="text-xs font-bold uppercase tracking-wide text-foreground">
                                                    Nilai Baru (Sesudah)
                                                </span>
                                            </div>
                                            <div className="p-3">
                                                {detailLog.new_values && Object.keys(detailLog.new_values).length > 0 ? (
                                                    <pre className="text-xs font-mono font-bold text-foreground whitespace-pre-wrap max-h-60 overflow-y-auto">
                                                        {JSON.stringify(detailLog.new_values, null, 2)}
                                                    </pre>
                                                ) : (
                                                    <span className="text-xs font-medium text-muted-foreground italic">
                                                        Tidak ada data sesudahnya
                                                    </span>
                                                )}
                                            </div>
                                        </div>
                                    </div>
                                ) : (
                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                                        {/* Card Nilai Lama */}
                                        <div className="overflow-hidden rounded-lg border border-border bg-card">
                                            <div className="flex items-center justify-between border-b border-border bg-muted/40 px-3.5 py-2">
                                                <span className="text-xs font-bold uppercase tracking-wide text-foreground">
                                                    Nilai Lama (Sebelum)
                                                </span>
                                                {detailLog.old_values && Object.keys(detailLog.old_values).length > 0 && (
                                                    <span className="font-mono text-[10px] font-bold text-muted-foreground uppercase">
                                                        {Object.keys(detailLog.old_values).length} Kolom
                                                    </span>
                                                )}
                                            </div>
                                            <div className="p-3 space-y-2 max-h-72 overflow-y-auto">
                                                {detailLog.old_values && Object.keys(detailLog.old_values).length > 0 ? (
                                                    Object.entries(detailLog.old_values).map(([key, val]) => (
                                                        <div
                                                            key={key}
                                                            className="flex flex-col gap-1 rounded-md border border-border/50 bg-muted/20 p-2.5"
                                                        >
                                                            <span className="font-mono text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                                                                {key}
                                                            </span>
                                                            <span className="font-mono text-xs font-semibold text-foreground/90 break-all">
                                                                {formatValue(val)}
                                                            </span>
                                                        </div>
                                                    ))
                                                ) : (
                                                    <div className="py-4 text-center text-xs font-medium text-muted-foreground italic">
                                                        Tidak ada data sebelumnya (Data baru)
                                                    </div>
                                                )}
                                            </div>
                                        </div>

                                        {/* Card Nilai Baru */}
                                        <div className="overflow-hidden rounded-lg border border-border bg-card">
                                            <div className="flex items-center justify-between border-b border-border bg-muted/40 px-3.5 py-2">
                                                <span className="text-xs font-bold uppercase tracking-wide text-foreground">
                                                    Nilai Baru (Sesudah)
                                                </span>
                                                {detailLog.new_values && Object.keys(detailLog.new_values).length > 0 && (
                                                    <span className="font-mono text-[10px] font-bold text-muted-foreground uppercase">
                                                        {Object.keys(detailLog.new_values).length} Kolom
                                                    </span>
                                                )}
                                            </div>
                                            <div className="p-3 space-y-2 max-h-72 overflow-y-auto">
                                                {detailLog.new_values && Object.keys(detailLog.new_values).length > 0 ? (
                                                    Object.entries(detailLog.new_values).map(([key, val]) => (
                                                        <div
                                                            key={key}
                                                            className="flex flex-col gap-1 rounded-md border border-border/50 bg-muted/20 p-2.5"
                                                        >
                                                            <span className="font-mono text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                                                                {key}
                                                            </span>
                                                            <span className="font-mono text-xs font-bold text-foreground break-all">
                                                                {formatValue(val)}
                                                            </span>
                                                        </div>
                                                    ))
                                                ) : (
                                                    <div className="py-4 text-center text-xs font-bold text-rose-600 dark:text-rose-400 italic">
                                                        Data telah dihapus
                                                    </div>
                                                )}
                                            </div>
                                        </div>
                                    </div>
                                )}
                            </div>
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