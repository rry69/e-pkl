import { lazy, Suspense, useMemo, useState } from 'react';
import { Head, router, useForm } from '@inertiajs/react';
import {
    AlertCircle,
    Ban,
    Briefcase,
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
import { KpiStatCard } from '@/components/kpi-stat-strip';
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
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import InputError from '@/components/input-error';
import { useDebouncedValue, useInstantFilters } from '@/hooks/use-instant-filters';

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
        trends?: Record<'aktif' | 'nonaktif' | 'total_quota' | 'terisi', number[]>;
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

export default function PlacesIndex({ places, filters, canManage, stats }: Props) {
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

    return (
        <>
            <Head title="Tempat Magang" />

            <div className="flex min-w-0 flex-1 flex-col gap-4 p-4 md:p-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="max-w-[68ch]">
                        <h1 className="text-xl font-semibold tracking-tight">
                            <MaskReveal>Tempat Magang</MaskReveal>
                        </h1>
                        <p className="mt-0.5 text-sm text-muted-foreground">
                            Kelola data DUDI/tempat magang beserta kontak,
                            kuota, koordinat, dan radius absensi.
                        </p>
                    </div>

                    {canManage && (
                        <Button
                            onClick={openCreateDialog}
                            size="sm"
                        >
                            <Plus className="size-4" />
                            Tambah Tempat
                        </Button>
                    )}
                </div>

                {stats && (
                    <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
                        {([
                            { key: 'aktif', label: 'Tempat Aktif', icon: <Building2 className="size-3.5" />, value: stats.aktif, valueClass: 'text-emerald-600 dark:text-emerald-400', tone: 'good' as const, ringClass: 'ring-emerald-500/40 [&>div]:border-emerald-500/70', bars: stats.trends?.aktif ?? [], footerNote: 'Tren 6 bulan terakhir', footerValue: `${statsTotalPlaces > 0 ? Math.round((stats.aktif / statsTotalPlaces) * 100) : 0}% dari total`, filterable: true },
                            { key: 'nonaktif', label: 'Tempat Nonaktif', icon: <Ban className="size-3.5" />, value: stats.nonaktif, valueClass: 'text-muted-foreground', tone: 'danger' as const, ringClass: 'ring-rose-500/40 [&>div]:border-rose-500/70', bars: stats.trends?.nonaktif ?? [], footerNote: 'Mitra tidak aktif', footerValue: `${stats.nonaktif} tempat`, filterable: true },
                            { key: 'total_quota', label: 'Total Kapasitas', icon: <Users className="size-3.5" />, value: stats.total_quota, valueClass: 'text-sky-600 dark:text-sky-400', tone: 'muted' as const, ringClass: '', bars: stats.trends?.total_quota ?? [], footerNote: 'Kapasitas seluruh mitra', footerValue: `${stats.total_quota} slot kuota`, filterable: false },
                            { key: 'terisi', label: 'Siswa Ditempatkan', icon: <Briefcase className="size-3.5" />, value: stats.terisi, valueClass: 'text-indigo-600 dark:text-indigo-400', tone: 'good' as const, ringClass: '', bars: stats.trends?.terisi ?? [], footerNote: 'Tingkat keterisian', footerValue: `${stats.total_quota > 0 ? Math.round((stats.terisi / stats.total_quota) * 100) : 0}% terisi`, filterable: false },
                        ] as const).map((card) => {
                            const content = (
                                <KpiStatCard
                                    label={card.label}
                                    value={card.value}
                                    icon={card.icon}
                                    valueClass={card.valueClass}
                                    variant="sparkline"
                                    bars={card.bars}
                                    footerNote={card.footerNote}
                                    footerValue={card.footerValue}
                                    footerTone={card.tone}
                                />
                            );

                            if (card.filterable) {
                                return (
                                    <button
                                        key={card.key}
                                        type="button"
                                        aria-pressed={status === card.key}
                                        onClick={() => setStatus(status === card.key ? 'all' : card.key)}
                                        className={`cursor-pointer rounded-xl text-left transition-shadow focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none [&>div]:h-full [&>div]:transition-colors ${
                                            status === card.key
                                                ? `ring-2 ${card.ringClass}`
                                                : '[&>div]:hover:bg-muted/40'
                                        }`}
                                    >
                                        {content}
                                    </button>
                                );
                            }

                            return (
                                <div key={card.key} className="rounded-xl text-left [&>div]:h-full">
                                    {content}
                                </div>
                            );
                        })}
                    </div>
                )}

                <Card className="gap-0 overflow-hidden rounded-xl border border-border bg-card py-0 shadow-xs">
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-4 py-2">
                        <p className="text-xs text-muted-foreground">
                            <span className="font-medium text-foreground tabular-nums">
                                {places.total}
                            </span>{' '}
                            tempat magang
                        </p>
                        <div className="flex flex-wrap items-center gap-2">
                            <div className="relative w-full sm:w-56">
                                <Search className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground" />
                                <Input
                                    value={search}
                                    onChange={(e) => setSearch(e.target.value)}
                                    aria-label="Cari tempat magang"
                                    placeholder="Cari nama tempat, alamat, atau kontak..."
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
                        value={status}
                        onValueChange={(val) => setStatus(val)}
                    >
                        <SelectTrigger className="h-8 w-[160px]">
                            <SelectValue placeholder="Status" />
                        </SelectTrigger>
                        <SelectContent>
                            <SelectItem value="all">Semua Status</SelectItem>
                            <SelectItem value="aktif">Aktif</SelectItem>
                            <SelectItem value="nonaktif">Nonaktif</SelectItem>
                        </SelectContent>
                    </Select>
                        </div>
                    </div>
                    <Table className="min-w-[880px]">
                        <TableHeader>
                            <TableRow className="border-b border-border bg-muted/40 hover:bg-muted/40">
                                <TableHead className="pl-4">Nama & Alamat</TableHead>
                                <TableHead>Kontak</TableHead>
                                <TableHead>Kuota</TableHead>
                                <TableHead>Radius</TableHead>
                                <TableHead>Koordinat</TableHead>
                                <TableHead>Status</TableHead>
                                {canManage && (
                                    <TableHead className="pr-4 text-right">
                                        <span className="sr-only">Aksi</span>
                                    </TableHead>
                                )}
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {places.data.length === 0 ? (
                                <TableRow>
                                    <TableCell
                                        colSpan={canManage ? 7 : 6}
                                        className="px-4 py-2"
                                    >
                                        {places.total === 0 ? (
                                            <Empty className="gap-3 p-6 md:p-6">
                                                <EmptyHeader>
                                                    <EmptyMedia variant="icon">
                                                        <Building2 />
                                                    </EmptyMedia>
                                                    <EmptyTitle className="text-sm">
                                                        Belum ada tempat magang
                                                    </EmptyTitle>
                                                    <EmptyDescription className="text-xs whitespace-normal">
                                                        Tambahkan tempat magang (DUDI) pertama untuk penempatan peserta PKL.
                                                    </EmptyDescription>
                                                </EmptyHeader>
                                                {canManage && (
                                                    <EmptyContent>
                                                        <Button
                                                            size="sm"
                                                            onClick={openCreateDialog}
                                                        >
                                                            <Plus className="size-4" />
                                                            Tambah Tempat
                                                        </Button>
                                                    </EmptyContent>
                                                )}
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
                                                        Tidak ada tempat magang yang cocok dengan pencarian atau filter.
                                                    </EmptyDescription>
                                                </EmptyHeader>
                                                <EmptyContent>
                                                    <Button
                                                        size="sm"
                                                        variant="outline"
                                                        onClick={() => {
                                                            setSearch('');
                                                            setStatus('all');
                                                        }}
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
                                places.data.map((place) => (
                                    <TableRow
                                        key={place.id}
                                        className="transition-colors hover:bg-muted/30"
                                    >
                                        <TableCell className="max-w-xs pl-4 whitespace-normal">
                                            <div className="flex items-start gap-2">
                                                <Building2 className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
                                                <div>
                                                    <div className="font-semibold">
                                                        {place.name}
                                                    </div>
                                                    <div className="text-xs text-muted-foreground">
                                                        {place.address}
                                                    </div>
                                                    <div className="mt-1 flex items-center gap-1.5 text-[11px]">
                                                        {place.supervisors_count && place.supervisors_count > 0 ? (
                                                            <span
                                                                className="inline-flex items-center gap-1 rounded bg-secondary px-1.5 py-0.5 text-muted-foreground font-medium"
                                                                title={place.supervisors?.map((s) => s.name).join(', ')}
                                                            >
                                                                <Users className="size-3" /> {place.supervisors_count} Pembimbing
                                                            </span>
                                                        ) : (
                                                            <span className="inline-flex items-center gap-1 rounded bg-amber-500/10 px-1.5 py-0.5 text-amber-600 dark:text-amber-400 font-medium">
                                                                <AlertCircle className="size-3" /> Belum ada pembimbing
                                                            </span>
                                                        )}
                                                    </div>
                                                </div>
                                            </div>
                                        </TableCell>
                                        <TableCell>
                                            <div className="text-sm">
                                                {place.contact_name || '-'}
                                            </div>
                                            <div className="text-xs text-muted-foreground">
                                                {place.phone || '-'}
                                            </div>
                                        </TableCell>
                                        <TableCell>
                                            <div className="font-semibold text-foreground">
                                                {place.quota} kuota
                                            </div>
                                            <div className="text-xs text-muted-foreground">
                                                Terisi {place.active_placements_count ?? 0} • Sisa {Math.max(0, place.quota - (place.active_placements_count ?? 0))}
                                            </div>
                                        </TableCell>
                                        <TableCell>
                                            {place.radius_m} m
                                        </TableCell>
                                        <TableCell>
                                            <div className="text-xs text-muted-foreground font-mono">
                                                <div>
                                                    {place.latitude.toFixed(6)}
                                                </div>
                                                <div>
                                                    {place.longitude.toFixed(6)}
                                                </div>
                                            </div>
                                        </TableCell>
                                        <TableCell>
                                            {!place.is_active ? (
                                                <StatusBadge
                                                    status="inactive"
                                                    label="Nonaktif"
                                                    showDot={false}
                                                />
                                            ) : (place.active_placements_count ?? 0) >= place.quota ? (
                                                <StatusBadge
                                                    status="warning"
                                                    label="Penuh"
                                                    showDot={false}
                                                />
                                            ) : (
                                                <StatusBadge
                                                    status="active"
                                                    label="Tersedia"
                                                    showDot={false}
                                                />
                                            )}
                                        </TableCell>
                                        {canManage && (
                                            <TableCell className="text-right">
                                                <div className="flex items-center justify-end gap-2">
                                                    <Tooltip>
                                                        <TooltipTrigger asChild>
                                                            <Button
                                                                variant="ghost"
                                                                size="icon"
                                                                onClick={() =>
                                                                    openEditDialog(
                                                                        place,
                                                                    )
                                                                }
                                                                aria-label={`Ubah ${place.name}`}
                                                                className="size-8"
                                                            >
                                                                <Pencil className="size-3.5" />
                                                            </Button>
                                                        </TooltipTrigger>
                                                        <TooltipContent>Ubah</TooltipContent>
                                                    </Tooltip>

                                                    <HoldButton
                                                        size="sm"
                                                        variant="red"
                                                        holdingLabel="Tahan..."
                                                        completeLabel="Dihapus"
                                                        onHoldComplete={() =>
                                                            handleDelete(place)
                                                        }
                                                    >
                                                        Hapus
                                                    </HoldButton>
                                                </div>
                                            </TableCell>
                                        )}
                                    </TableRow>
                                ))
                            )}
                        </TableBody>
                    </Table>

                    {places.last_page > 1 && (
                        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border px-4 py-2">
                            <p className="text-xs text-muted-foreground">
                                Menampilkan{' '}
                                <span className="font-medium text-foreground tabular-nums">
                                    {places.data.length}
                                </span>{' '}
                                dari{' '}
                                <span className="font-medium text-foreground tabular-nums">
                                    {places.total}
                                </span>{' '}
                                tempat magang
                            </p>
                            <Pagination
                                aria-label="Navigasi halaman tempat magang"
                                className="mx-0 w-auto justify-end"
                            >
                                <PaginationContent>
                                    <PaginationItem>
                                        <PaginationLink
                                            href="#"
                                            aria-label="Halaman sebelumnya"
                                            aria-disabled={!places.links[0].url}
                                            className={
                                                !places.links[0].url
                                                    ? 'pointer-events-none size-8 opacity-50'
                                                    : 'size-8'
                                            }
                                            onClick={(event) => {
                                                event.preventDefault();
                                                if (places.links[0].url) {
                                                    router.get(places.links[0].url, {}, { preserveState: true, only: ['places', 'filters'] });
                                                }
                                            }}
                                        >
                                            <ChevronLeft aria-hidden="true" />
                                        </PaginationLink>
                                    </PaginationItem>
                                    {places.links.slice(1, -1).map((link, idx) => {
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
                                                        if (link.url) {
                                                            router.get(link.url, {}, { preserveState: true, only: ['places', 'filters'] });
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
                                                !places.links[places.links.length - 1].url
                                            }
                                            className={
                                                !places.links[places.links.length - 1].url
                                                    ? 'pointer-events-none size-8 opacity-50'
                                                    : 'size-8'
                                            }
                                            onClick={(event) => {
                                                event.preventDefault();
                                                const url =
                                                    places.links[places.links.length - 1].url;
                                                if (url) {
                                                    router.get(url, {}, { preserveState: true, only: ['places', 'filters'] });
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
