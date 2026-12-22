import { lazy, Suspense, useMemo, useState } from 'react';
import { Head, router, useForm } from '@inertiajs/react';
import {
    AlertCircle,
    Building2,
    ChevronLeft,
    ChevronRight,
    Loader2,
    Pencil,
    Plus,
    Search,
    Users,
    X,
} from 'lucide-react';
import { HoldButton } from '@/components/kokonutui/hold-button';
import { StatusBadge } from '@/components/kokonutui/status-badge';
import { SmoothSwitch } from '@/components/kokonutui/smooth-switch';
import { MaskReveal } from '@/components/animata/text/mask-reveal';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import {
    Empty,
    EmptyContent,
    EmptyDescription,
    EmptyHeader,
    EmptyMedia,
    EmptyTitle,
} from '@/components/ui/empty';
import {
    Pagination,
    PaginationContent,
    PaginationEllipsis,
    PaginationItem,
    PaginationLink,
} from '@/components/ui/pagination';
import { Textarea } from '@/components/ui/textarea';
import {
    Tooltip,
    TooltipContent,
    TooltipTrigger,
} from '@/components/ui/tooltip';
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from '@/components/ui/table';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import InputError from '@/components/input-error';
import {
    useDebouncedValue,
    useInstantFilters,
} from '@/hooks/use-instant-filters';
import { cn } from '@/lib/utils';

// Leaflet is heavy and only needed once the create/edit dialog opens.
const PlaceLocationMap = lazy(() => import('@/components/place-location-map'));

export type PlaceRow = {
    id: number;
    name: string;
    address: string;
    contact_name: string | null;
    phone: string | null;
    quota: number;
    active_placements_count?: number;
    latitude: number;
    longitude: number;
    radius_m: number;
    is_active: boolean;
    supervisors_count?: number;
    supervisors?: Array<{ id: number; name: string }>;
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
    places: PaginatedData<PlaceRow>;
    filters: { search: string; status: string };
    canManage: boolean;
    stats?: {
        aktif: number;
        nonaktif: number;
        total_quota: number;
        terisi: number;
        trends?: Record<
            'aktif' | 'nonaktif' | 'total_quota' | 'terisi',
            number[]
        >;
    };
};

const emptyForm = {
    name: '',
    address: '',
    contact_name: '',
    phone: '',
    quota: 1,
    latitude: -6.2,
    longitude: 106.8,
    radius_m: 100,
    is_active: true,
};

export default function PlacesIndex({
    places,
    filters,
    canManage,
    stats,
}: Props) {
    const [dialogOpen, setDialogOpen] = useState(false);
    const [editingPlace, setEditingPlace] = useState<PlaceRow | null>(null);
    const [search, setSearch] = useState(filters.search || '');
    const [status, setStatus] = useState(filters.status || 'all');

    const statsTotalPlaces = useMemo(() => {
        if (!stats) return 0;
        return (stats.aktif ?? 0) + (stats.nonaktif ?? 0);
    }, [stats]);

    const debouncedSearch = useDebouncedValue(search);
    useInstantFilters(
        '/places',
        {
            ...(debouncedSearch ? { search: debouncedSearch } : {}),
            ...(status !== 'all' ? { status } : {}),
        },
        ['places', 'filters'],
    );

    const form = useForm({ ...emptyForm });

    const openCreateDialog = () => {
        setEditingPlace(null);
        form.setData({ ...emptyForm });
        form.clearErrors();
        setDialogOpen(true);
    };

    const openEditDialog = (place: PlaceRow) => {
        setEditingPlace(place);
        form.setData({
            name: place.name,
            address: place.address,
            contact_name: place.contact_name ?? '',
            phone: place.phone ?? '',
            quota: place.quota,
            latitude: place.latitude,
            longitude: place.longitude,
            radius_m: place.radius_m,
            is_active: place.is_active,
        });
        form.clearErrors();
        setDialogOpen(true);
    };

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        if (editingPlace) {
            form.patch(`/places/${editingPlace.id}`, {
                onSuccess: () => setDialogOpen(false),
            });
        } else {
            form.post('/places', {
                onSuccess: () => setDialogOpen(false),
            });
        }
    };

    const handleDelete = (place: PlaceRow) => {
        router.delete(`/places/${place.id}`);
    };

    const activePct =
        stats && statsTotalPlaces > 0
            ? Math.round((stats.aktif / statsTotalPlaces) * 100)
            : 0;
    const inactivePct =
        stats && statsTotalPlaces > 0
            ? Math.round((stats.nonaktif / statsTotalPlaces) * 100)
            : 0;
    const filledPct =
        stats && stats.total_quota > 0
            ? Math.round((stats.terisi / stats.total_quota) * 100)
            : 0;
    const hasFilters = Boolean(search.trim() || status !== 'all');

    const summaryItems = stats
        ? [
              {
                  key: 'aktif',
                  label: 'Tempat Aktif',
                  value: stats.aktif,
                  unit: 'tempat',
                  note: activePct + '% dari total',
                  dot: 'bg-emerald-500',
                  tip: 'Tempat magang aktif dapat dipakai untuk penempatan baru.',
                  filterable: true,
              },
              {
                  key: 'nonaktif',
                  label: 'Tempat Nonaktif',
                  value: stats.nonaktif,
                  unit: 'tempat',
                  note: inactivePct + '% dari total',
                  dot: 'bg-muted-foreground/50',
                  tip: 'Tempat magang nonaktif tidak dipakai untuk penempatan baru, tetapi datanya tetap tersimpan.',
                  filterable: true,
              },
              {
                  key: 'total_quota',
                  label: 'Total Kapasitas',
                  value: stats.total_quota,
                  unit: 'slot',
                  note: 'kuota tempat aktif',
                  dot: 'bg-sky-500',
                  tip: 'Total kuota peserta dari seluruh tempat magang yang aktif.',
                  filterable: false,
              },
              {
                  key: 'terisi',
                  label: 'Siswa Ditempatkan',
                  value: stats.terisi,
                  unit: 'siswa',
                  note: filledPct + '% terisi',
                  dot: 'bg-indigo-500',
                  tip: 'Peserta dengan penempatan aktif atau selesai pada tahun ajaran aktif.',
                  filterable: false,
              },
          ]
        : [];

    const renderSupervisorBadge = (place: PlaceRow) =>
        place.supervisors_count && place.supervisors_count > 0 ? (
            <span
                className="inline-flex items-center gap-1 rounded bg-secondary px-1.5 py-0.5 text-[11px] font-medium text-muted-foreground"
                title={place.supervisors?.map((s) => s.name).join(', ')}
            >
                <Users className="size-3" aria-hidden="true" />{' '}
                {place.supervisors_count} Pembimbing
            </span>
        ) : (
            <span className="inline-flex items-center gap-1 rounded bg-amber-500/10 px-1.5 py-0.5 text-[11px] font-medium text-amber-700 dark:text-amber-300">
                <AlertCircle className="size-3" aria-hidden="true" /> Belum ada
                pembimbing
            </span>
        );

    const renderStatus = (place: PlaceRow) =>
        !place.is_active ? (
            <StatusBadge status="inactive" label="Nonaktif" showDot={false} />
        ) : (place.active_placements_count ?? 0) >= place.quota ? (
            <StatusBadge status="warning" label="Penuh" showDot={false} />
        ) : (
            <StatusBadge status="active" label="Tersedia" showDot={false} />
        );

    const renderActions = (place: PlaceRow, mobile = false) => (
        <>
            <Tooltip>
                <TooltipTrigger asChild>
                    <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => openEditDialog(place)}
                        aria-label={'Ubah ' + place.name}
                        className={mobile ? 'size-10' : 'size-8'}
                    >
                        <Pencil className="size-3.5" aria-hidden="true" />
                    </Button>
                </TooltipTrigger>
                <TooltipContent>Ubah</TooltipContent>
            </Tooltip>

            <HoldButton
                size="sm"
                variant="red"
                holdingLabel="Tahan..."
                completeLabel="Dihapus"
                className={mobile ? 'h-10 w-24 min-w-24' : 'h-8 w-24 min-w-24'}
                onHoldComplete={() => handleDelete(place)}
            >
                Hapus
            </HoldButton>
        </>
    );

    return (
        <>
            <Head title="Tempat Magang" />

            <div className="flex min-w-0 flex-1 flex-col gap-4 p-3 sm:p-4 md:p-5">
                <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
                    <div className="min-w-0 flex-1">
                        <h1 className="text-xl font-semibold tracking-tight sm:text-2xl">
                            <MaskReveal>Tempat Magang</MaskReveal>
                        </h1>
                        <p className="mt-1 max-w-[75ch] text-xs leading-relaxed text-muted-foreground sm:text-sm">
                            Kelola data DUDI/tempat magang beserta kontak,
                            kuota, koordinat, dan radius absensi.
                        </p>
                    </div>

                    {canManage && (
                        <Tooltip>
                            <TooltipTrigger asChild>
                                <Button
                                    onClick={openCreateDialog}
                                    size="icon"
                                    className="size-8"
                                    aria-label="Tambah Tempat"
                                >
                                    <Plus className="size-4" />
                                </Button>
                            </TooltipTrigger>
                            <TooltipContent>Tambah Tempat</TooltipContent>
                        </Tooltip>
                    )}
                </div>

                <Card className="gap-0 overflow-hidden rounded-xl border border-border bg-card py-0 shadow-xs">
                    {stats && (
                        <div className="bg-muted px-3.5 py-3.5 sm:px-4">
                            <ul
                                aria-label="Ringkasan tempat magang"
                                className="grid grid-cols-2 gap-x-3 gap-y-3 min-[480px]:grid-cols-4 sm:gap-x-4"
                            >
                                {summaryItems.map((item) => {
                                    const content = (
                                        <>
                                            <span className="flex min-w-0 items-center gap-1.5 text-[11px] font-medium text-muted-foreground">
                                                <span
                                                    className={cn(
                                                        'size-1.5 shrink-0 rounded-full',
                                                        item.dot,
                                                    )}
                                                    aria-hidden="true"
                                                />
                                                <span className="min-w-0">
                                                    {item.label}
                                                </span>
                                            </span>
                                            <span className="mt-1 flex min-w-0 flex-wrap items-baseline gap-x-1.5">
                                                <span className="text-xl leading-none font-semibold tracking-tight text-foreground tabular-nums sm:text-2xl">
                                                    {item.value}
                                                </span>
                                                <span className="text-[11px] text-muted-foreground">
                                                    {item.unit}
                                                </span>
                                            </span>
                                            <span className="mt-1 block text-[11px] leading-snug text-muted-foreground tabular-nums">
                                                {item.note}
                                            </span>
                                        </>
                                    );

                                    return (
                                        <li key={item.key} className="min-w-0">
                                            <Tooltip>
                                                <TooltipTrigger asChild>
                                                    {item.filterable ? (
                                                        <button
                                                            type="button"
                                                            aria-pressed={
                                                                status ===
                                                                item.key
                                                            }
                                                            onClick={() =>
                                                                setStatus(
                                                                    status ===
                                                                        item.key
                                                                        ? 'all'
                                                                        : item.key,
                                                                )
                                                            }
                                                            className={cn(
                                                                '-mx-1.5 -my-1 flex h-[calc(100%+0.5rem)] w-[calc(100%+0.75rem)] flex-col rounded-lg px-1.5 py-1 text-left transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring/50',
                                                                status ===
                                                                    item.key
                                                                    ? 'bg-background shadow-xs ring-1 ring-border'
                                                                    : 'hover:bg-background/50',
                                                            )}
                                                        >
                                                            {content}
                                                        </button>
                                                    ) : (
                                                        <div
                                                            tabIndex={0}
                                                            className="-mx-1.5 -my-1 flex h-[calc(100%+0.5rem)] w-[calc(100%+0.75rem)] cursor-help flex-col rounded-lg px-1.5 py-1 focus-visible:ring-2 focus-visible:ring-ring/50 focus-visible:outline-none"
                                                        >
                                                            {content}
                                                        </div>
                                                    )}
                                                </TooltipTrigger>
                                                <TooltipContent
                                                    side="top"
                                                    className="max-w-xs"
                                                >
                                                    {item.tip}
                                                </TooltipContent>
                                            </Tooltip>
                                        </li>
                                    );
                                })}
                            </ul>
                        </div>
                    )}

                    <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2 px-3.5 pt-3 pb-2.5 sm:px-4">
                        <p className="text-[11px] text-muted-foreground sm:text-xs">
                            <span className="font-medium text-foreground tabular-nums">
                                {places.total}
                            </span>{' '}
                            tempat magang
                        </p>
                        <div className="flex min-w-0 flex-1 basis-56 items-center gap-2 sm:flex-none sm:basis-auto">
                            <div className="relative min-w-0 flex-1 sm:w-56 sm:flex-none">
                                <Search
                                    className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground"
                                    aria-hidden="true"
                                />
                                <Input
                                    value={search}
                                    onChange={(e) => setSearch(e.target.value)}
                                    aria-label="Cari tempat magang"
                                    placeholder="Cari tempat magang..."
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
                            <Select
                                value={status}
                                onValueChange={(val) => setStatus(val)}
                            >
                                <SelectTrigger
                                    aria-label="Filter status tempat magang"
                                    className="h-8 w-auto shrink-0 text-xs"
                                >
                                    <SelectValue placeholder="Status" />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="all">
                                        Semua Status
                                    </SelectItem>
                                    <SelectItem value="aktif">Aktif</SelectItem>
                                    <SelectItem value="nonaktif">
                                        Nonaktif
                                    </SelectItem>
                                </SelectContent>
                            </Select>
                        </div>
                    </div>

                    {places.data.length === 0 ? (
                        <Empty className="gap-3 rounded-none border-0 px-4 py-10 md:py-12">
                            <EmptyHeader>
                                <EmptyMedia variant="icon">
                                    {hasFilters ? <Search /> : <Building2 />}
                                </EmptyMedia>
                                <EmptyTitle className="text-base">
                                    {hasFilters
                                        ? 'Tidak ada hasil'
                                        : 'Belum ada tempat magang'}
                                </EmptyTitle>
                                <EmptyDescription className="text-xs leading-relaxed sm:text-sm">
                                    {hasFilters
                                        ? 'Tidak ada tempat magang yang cocok dengan pencarian atau filter.'
                                        : 'Tambahkan tempat magang (DUDI) pertama untuk penempatan peserta PKL.'}
                                </EmptyDescription>
                            </EmptyHeader>
                            {hasFilters ? (
                                <EmptyContent>
                                    <Button
                                        variant="ghost"
                                        size="sm"
                                        onClick={() => {
                                            setSearch('');
                                            setStatus('all');
                                        }}
                                    >
                                        <X
                                            className="size-3.5"
                                            aria-hidden="true"
                                        />
                                        Reset filter
                                    </Button>
                                </EmptyContent>
                            ) : (
                                canManage && (
                                    <EmptyContent>
                                        <Tooltip>
                                            <TooltipTrigger asChild>
                                                <Button
                                                    size="icon"
                                                    className="size-8"
                                                    onClick={openCreateDialog}
                                                    aria-label="Tambah Tempat"
                                                >
                                                    <Plus className="size-4" />
                                                </Button>
                                            </TooltipTrigger>
                                            <TooltipContent>
                                                Tambah Tempat
                                            </TooltipContent>
                                        </Tooltip>
                                    </EmptyContent>
                                )
                            )}
                        </Empty>
                    ) : (
                        <>
                            <div className="hidden lg:block">
                                <Table className="text-[13px]">
                                    <caption className="sr-only">
                                        Daftar tempat magang
                                    </caption>
                                    <TableHeader>
                                        <TableRow className="border-b-0! bg-muted/40 hover:bg-muted/40">
                                            <TableHead className="h-8 pr-2 pl-4 text-xs">
                                                Nama & Alamat
                                            </TableHead>
                                            <TableHead className="h-8 px-2.5 text-xs">
                                                Kontak
                                            </TableHead>
                                            <TableHead className="h-8 px-2.5 text-xs">
                                                Kuota
                                            </TableHead>
                                            <TableHead className="h-8 px-2.5 text-xs">
                                                Radius
                                            </TableHead>
                                            <TableHead className="h-8 px-2.5 text-xs">
                                                Koordinat
                                            </TableHead>
                                            <TableHead className="h-8 px-2.5 text-xs">
                                                Status
                                            </TableHead>
                                            {canManage && (
                                                <TableHead className="h-8 pr-4 pl-2.5 text-right text-xs">
                                                    <span className="sr-only">
                                                        Aksi
                                                    </span>
                                                </TableHead>
                                            )}
                                        </TableRow>
                                    </TableHeader>
                                    <TableBody>
                                        {places.data.map((place) => {
                                            const filled =
                                                place.active_placements_count ??
                                                0;
                                            return (
                                                <TableRow
                                                    key={place.id}
                                                    className="border-b-0 transition-colors hover:bg-muted/40"
                                                >
                                                    <TableCell className="max-w-xs py-2.5 pr-2 pl-4 whitespace-normal">
                                                        <div className="font-medium break-words">
                                                            {place.name}
                                                        </div>
                                                        <div className="mt-0.5 text-xs leading-snug break-words text-muted-foreground">
                                                            {place.address}
                                                        </div>
                                                        <div className="mt-1 flex items-center gap-1.5">
                                                            {renderSupervisorBadge(
                                                                place,
                                                            )}
                                                        </div>
                                                    </TableCell>
                                                    <TableCell className="px-2.5 py-2.5">
                                                        <div className="text-sm">
                                                            {place.contact_name ||
                                                                '-'}
                                                        </div>
                                                        <div className="text-xs text-muted-foreground tabular-nums">
                                                            {place.phone || '-'}
                                                        </div>
                                                    </TableCell>
                                                    <TableCell className="px-2.5 py-2.5">
                                                        <div className="font-medium tabular-nums">
                                                            {place.quota} kuota
                                                        </div>
                                                        <div className="text-xs text-muted-foreground tabular-nums">
                                                            Terisi {filled} ·
                                                            Sisa{' '}
                                                            {Math.max(
                                                                0,
                                                                place.quota -
                                                                    filled,
                                                            )}
                                                        </div>
                                                    </TableCell>
                                                    <TableCell className="px-2.5 py-2.5 text-sm tabular-nums">
                                                        {place.radius_m} m
                                                    </TableCell>
                                                    <TableCell className="px-2.5 py-2.5">
                                                        <div className="font-mono text-[11px] leading-snug text-muted-foreground tabular-nums">
                                                            <div>
                                                                {place.latitude.toFixed(
                                                                    6,
                                                                )}
                                                            </div>
                                                            <div>
                                                                {place.longitude.toFixed(
                                                                    6,
                                                                )}
                                                            </div>
                                                        </div>
                                                    </TableCell>
                                                    <TableCell className="px-2.5 py-2.5">
                                                        {renderStatus(place)}
                                                    </TableCell>
                                                    {canManage && (
                                                        <TableCell className="py-2.5 pr-4 pl-2.5 text-right">
                                                            <div className="flex items-center justify-end gap-1">
                                                                {renderActions(
                                                                    place,
                                                                )}
                                                            </div>
                                                        </TableCell>
                                                    )}
                                                </TableRow>
                                            );
                                        })}
                                    </TableBody>
                                </Table>
                            </div>

                            <ul className="grid gap-2 px-3 pb-3 sm:grid-cols-2 lg:hidden">
                                {places.data.map((place) => {
                                    const filled =
                                        place.active_placements_count ?? 0;
                                    return (
                                        <li
                                            key={place.id}
                                            className="min-w-0 rounded-lg bg-muted p-3"
                                        >
                                            <div className="flex flex-wrap items-start justify-between gap-x-2 gap-y-1">
                                                <div className="min-w-0 flex-1 basis-40">
                                                    <p className="text-sm leading-snug font-medium break-words">
                                                        {place.name}
                                                    </p>
                                                    <p className="mt-0.5 text-xs leading-relaxed break-words text-muted-foreground">
                                                        {place.address}
                                                    </p>
                                                </div>
                                                {renderStatus(place)}
                                            </div>
                                            <div className="mt-2 flex items-center gap-1.5">
                                                {renderSupervisorBadge(place)}
                                            </div>
                                            <dl className="mt-2.5 grid grid-cols-2 gap-x-3 gap-y-2 text-xs">
                                                <div className="min-w-0">
                                                    <dt className="text-[11px] font-medium text-muted-foreground">
                                                        Kontak
                                                    </dt>
                                                    <dd className="mt-0.5 break-words">
                                                        {place.contact_name ||
                                                            '-'}
                                                    </dd>
                                                    <dd className="break-words text-muted-foreground tabular-nums">
                                                        {place.phone || '-'}
                                                    </dd>
                                                </div>
                                                <div className="min-w-0">
                                                    <dt className="text-[11px] font-medium text-muted-foreground">
                                                        Kuota
                                                    </dt>
                                                    <dd className="mt-0.5 font-medium tabular-nums">
                                                        {place.quota} kuota
                                                    </dd>
                                                    <dd className="text-[11px] text-muted-foreground tabular-nums">
                                                        Terisi {filled} · Sisa{' '}
                                                        {Math.max(
                                                            0,
                                                            place.quota -
                                                                filled,
                                                        )}
                                                    </dd>
                                                </div>
                                                <div className="min-w-0">
                                                    <dt className="text-[11px] font-medium text-muted-foreground">
                                                        Radius
                                                    </dt>
                                                    <dd className="mt-0.5 tabular-nums">
                                                        {place.radius_m} m
                                                    </dd>
                                                </div>
                                                <div className="min-w-0">
                                                    <dt className="text-[11px] font-medium text-muted-foreground">
                                                        Koordinat
                                                    </dt>
                                                    <dd className="mt-0.5 font-mono text-[11px] leading-snug text-muted-foreground tabular-nums">
                                                        <span className="block">
                                                            {place.latitude.toFixed(
                                                                6,
                                                            )}
                                                        </span>
                                                        <span className="block">
                                                            {place.longitude.toFixed(
                                                                6,
                                                            )}
                                                        </span>
                                                    </dd>
                                                </div>
                                            </dl>
                                            {canManage && (
                                                <div className="mt-2.5 flex flex-wrap items-center justify-end gap-1">
                                                    {renderActions(place, true)}
                                                </div>
                                            )}
                                        </li>
                                    );
                                })}
                            </ul>
                        </>
                    )}

                    {places.last_page > 1 && (
                        <div className="flex items-center justify-between gap-2 px-3 pt-1 pb-3 sm:px-4 sm:pb-4">
                            <p
                                className="min-w-0 text-[11px] text-muted-foreground tabular-nums sm:text-xs"
                                aria-live="polite"
                            >
                                Halaman{' '}
                                <span className="font-medium text-foreground">
                                    {places.current_page}
                                </span>{' '}
                                dari {places.last_page}
                                <span className="hidden sm:inline">
                                    {' '}
                                    · {places.total} tempat magang
                                </span>
                                <span className="sr-only sm:hidden">
                                    , {places.total} tempat magang
                                </span>
                            </p>
                            <Pagination
                                aria-label="Navigasi halaman tempat magang"
                                className="mx-0 w-auto shrink-0 justify-end"
                            >
                                <PaginationContent className="flex-nowrap gap-1">
                                    <PaginationItem>
                                        <PaginationLink
                                            href="#"
                                            aria-label="Halaman sebelumnya"
                                            aria-disabled={!places.links[0].url}
                                            className={cn(
                                                'size-8',
                                                !places.links[0].url &&
                                                    'pointer-events-none opacity-50',
                                            )}
                                            onClick={(event) => {
                                                event.preventDefault();
                                                if (places.links[0].url) {
                                                    router.get(
                                                        places.links[0].url,
                                                        {},
                                                        {
                                                            preserveState: true,
                                                            only: [
                                                                'places',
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
                                    {places.links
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
                                                        aria-label={
                                                            'Halaman ' + label
                                                        }
                                                        className="size-8 tabular-nums"
                                                        onClick={(event) => {
                                                            event.preventDefault();
                                                            if (link.url) {
                                                                router.get(
                                                                    link.url,
                                                                    {},
                                                                    {
                                                                        preserveState: true,
                                                                        only: [
                                                                            'places',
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
                                                !places.links[
                                                    places.links.length - 1
                                                ].url
                                            }
                                            className={cn(
                                                'size-8',
                                                !places.links[
                                                    places.links.length - 1
                                                ].url &&
                                                    'pointer-events-none opacity-50',
                                            )}
                                            onClick={(event) => {
                                                event.preventDefault();
                                                const url =
                                                    places.links[
                                                        places.links.length - 1
                                                    ].url;
                                                if (url) {
                                                    router.get(
                                                        url,
                                                        {},
                                                        {
                                                            preserveState: true,
                                                            only: [
                                                                'places',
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

            {canManage && (
                <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
                    <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
                        <form
                            onSubmit={handleSubmit}
                            className="min-w-0 space-y-4"
                        >
                            <DialogHeader>
                                <DialogTitle>
                                    {editingPlace
                                        ? 'Ubah Tempat Magang'
                                        : 'Tambah Tempat Magang'}
                                </DialogTitle>
                                <DialogDescription>
                                    Isi data tempat magang. Koordinat dan radius
                                    dipakai untuk validasi absensi GPS.
                                </DialogDescription>
                            </DialogHeader>

                            <div className="space-y-4 py-2">
                                <div className="space-y-2">
                                    <Label htmlFor="name">Nama DUDI</Label>
                                    <Input
                                        id="name"
                                        placeholder="Contoh: PT Mitra Industri"
                                        value={form.data.name}
                                        onChange={(e) =>
                                            form.setData('name', e.target.value)
                                        }
                                        required
                                    />
                                    <InputError message={form.errors.name} />
                                </div>

                                <div className="space-y-2">
                                    <Label htmlFor="address">Alamat</Label>
                                    <Textarea
                                        id="address"
                                        rows={3}
                                        placeholder="Alamat lengkap tempat magang"
                                        value={form.data.address}
                                        onChange={(e) =>
                                            form.setData(
                                                'address',
                                                e.target.value,
                                            )
                                        }
                                        required
                                    />
                                    <InputError message={form.errors.address} />
                                </div>

                                <div className="grid gap-4 sm:grid-cols-2">
                                    <div className="space-y-2">
                                        <Label htmlFor="contact_name">
                                            Nama Kontak
                                        </Label>
                                        <Input
                                            id="contact_name"
                                            placeholder="Opsional"
                                            value={form.data.contact_name}
                                            onChange={(e) =>
                                                form.setData(
                                                    'contact_name',
                                                    e.target.value,
                                                )
                                            }
                                        />
                                        <InputError
                                            message={form.errors.contact_name}
                                        />
                                    </div>

                                    <div className="space-y-2">
                                        <Label htmlFor="phone">
                                            Nomor Telepon
                                        </Label>
                                        <Input
                                            id="phone"
                                            inputMode="tel"
                                            placeholder="Opsional"
                                            value={form.data.phone}
                                            onChange={(e) =>
                                                form.setData(
                                                    'phone',
                                                    e.target.value,
                                                )
                                            }
                                        />
                                        <InputError
                                            message={form.errors.phone}
                                        />
                                    </div>
                                </div>

                                <div className="grid gap-4 sm:grid-cols-2">
                                    <div className="space-y-2">
                                        <Label htmlFor="quota">
                                            Kuota Peserta
                                        </Label>
                                        <Input
                                            id="quota"
                                            type="number"
                                            min={1}
                                            step={1}
                                            value={form.data.quota}
                                            onChange={(e) =>
                                                form.setData(
                                                    'quota',
                                                    Number(e.target.value),
                                                )
                                            }
                                            required
                                        />
                                        <InputError
                                            message={form.errors.quota}
                                        />
                                    </div>

                                    <div className="space-y-2">
                                        <Label htmlFor="radius_m">
                                            Radius Absensi (meter)
                                        </Label>
                                        <Input
                                            id="radius_m"
                                            type="number"
                                            min={1}
                                            max={10000}
                                            step={1}
                                            value={form.data.radius_m}
                                            onChange={(e) =>
                                                form.setData(
                                                    'radius_m',
                                                    Number(e.target.value),
                                                )
                                            }
                                            required
                                        />
                                        <InputError
                                            message={form.errors.radius_m}
                                        />
                                    </div>
                                </div>

                                <div className="grid gap-4 sm:grid-cols-2">
                                    <div className="space-y-2">
                                        <Label htmlFor="latitude">
                                            Latitude
                                        </Label>
                                        <Input
                                            id="latitude"
                                            type="number"
                                            min={-90}
                                            max={90}
                                            step="any"
                                            value={form.data.latitude}
                                            onChange={(e) =>
                                                form.setData(
                                                    'latitude',
                                                    Number(e.target.value),
                                                )
                                            }
                                            required
                                        />
                                        <InputError
                                            message={form.errors.latitude}
                                        />
                                    </div>

                                    <div className="space-y-2">
                                        <Label htmlFor="longitude">
                                            Longitude
                                        </Label>
                                        <Input
                                            id="longitude"
                                            type="number"
                                            min={-180}
                                            max={180}
                                            step="any"
                                            value={form.data.longitude}
                                            onChange={(e) =>
                                                form.setData(
                                                    'longitude',
                                                    Number(e.target.value),
                                                )
                                            }
                                            required
                                        />
                                        <InputError
                                            message={form.errors.longitude}
                                        />
                                    </div>
                                </div>

                                <Suspense
                                    fallback={
                                        <div className="flex h-40 items-center justify-center rounded-lg border border-border text-sm text-muted-foreground">
                                            Memuat peta...
                                        </div>
                                    }
                                >
                                    <PlaceLocationMap
                                        latitude={form.data.latitude}
                                        longitude={form.data.longitude}
                                        radius_m={form.data.radius_m}
                                        autoLocate={!editingPlace}
                                        onChange={(latitude, longitude) =>
                                            form.setData((data) => ({
                                                ...data,
                                                latitude,
                                                longitude,
                                            }))
                                        }
                                    />
                                </Suspense>

                                <div className="flex items-center justify-between rounded-lg border border-border bg-muted/30 p-3">
                                    <div>
                                        <Label
                                            htmlFor="place_is_active"
                                            className="cursor-pointer font-medium"
                                        >
                                            Status Aktif
                                        </Label>
                                        <p className="text-xs text-muted-foreground">
                                            Tempat nonaktif tetap tersimpan,
                                            tetapi tidak dipakai untuk
                                            penempatan baru.
                                        </p>
                                    </div>
                                    <SmoothSwitch
                                        id="place_is_active"
                                        checked={form.data.is_active}
                                        onCheckedChange={(checked) =>
                                            form.setData('is_active', checked)
                                        }
                                    />
                                </div>
                            </div>

                            <DialogFooter className="gap-2 sm:gap-0">
                                <Button
                                    type="button"
                                    variant="outline"
                                    size="sm"
                                    onClick={() => setDialogOpen(false)}
                                >
                                    Batal
                                </Button>
                                <Button
                                    type="submit"
                                    size="sm"
                                    disabled={form.processing}
                                >
                                    {form.processing ? (
                                        <>
                                            <Loader2 className="size-4 animate-spin" />
                                            Menyimpan...
                                        </>
                                    ) : (
                                        'Simpan'
                                    )}
                                </Button>
                            </DialogFooter>
                        </form>
                    </DialogContent>
                </Dialog>
            )}
        </>
    );
}

PlacesIndex.layout = {
    breadcrumbs: [
        {
            title: 'Tempat Magang',
            href: '/places',
        },
    ],
};
