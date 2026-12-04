import { useState } from 'react';
import { Head, router, useForm } from '@inertiajs/react';
import { Plus, Pencil, Building2 } from 'lucide-react';
import { HoldButton } from '@/components/kokonutui/hold-button';
import { StatusBadge } from '@/components/kokonutui/status-badge';
import { SmoothSwitch } from '@/components/kokonutui/smooth-switch';
import { Button } from '@/components/ui/button';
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
import InputError from '@/components/input-error';
import PlaceLocationMap from '@/components/place-location-map';

export type PlaceRow = {
    id: number;
    name: string;
    address: string;
    contact_name: string | null;
    phone: string | null;
    quota: number;
    latitude: number;
    longitude: number;
    radius_m: number;
    is_active: boolean;
};

type Props = {
    places: PlaceRow[];
    canManage: boolean;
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

export default function PlacesIndex({ places, canManage }: Props) {
    const [dialogOpen, setDialogOpen] = useState(false);
    const [editingPlace, setEditingPlace] = useState<PlaceRow | null>(null);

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

            <div className="flex flex-1 flex-col gap-6 p-4 md:p-6">
                <div className="flex flex-wrap items-center justify-between gap-4">
                    <div>
                        <h1 className="text-2xl font-bold tracking-tight">
                            Tempat Magang
                        </h1>
                        <p className="text-sm text-muted-foreground">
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
                                    aria-label="Tambah Tempat Magang"
                                    className="shadow-xs"
                                >
                                    <Plus className="size-4" />
                                </Button>
                            </TooltipTrigger>
                            <TooltipContent>Tambah Tempat Magang</TooltipContent>
                        </Tooltip>
                    )}
                </div>

                <div className="overflow-hidden rounded-xl border bg-card shadow-xs">
                    <Table className="min-w-[880px]">
                        <TableHeader>
                            <TableRow>
                                <TableHead>Nama & Alamat</TableHead>
                                <TableHead>Kontak</TableHead>
                                <TableHead>Kuota</TableHead>
                                <TableHead>Radius</TableHead>
                                <TableHead>Koordinat</TableHead>
                                <TableHead>Status</TableHead>
                                {canManage && (
                                    <TableHead className="text-right">
                                        Aksi
                                    </TableHead>
                                )}
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {places.length === 0 ? (
                                <TableRow>
                                    <TableCell
                                        colSpan={canManage ? 7 : 6}
                                        className="h-32 text-center text-muted-foreground"
                                    >
                                        Belum ada data tempat magang.
                                    </TableCell>
                                </TableRow>
                            ) : (
                                places.map((place) => (
                                    <TableRow
                                        key={place.id}
                                        className="transition-colors hover:bg-muted/50"
                                    >
                                        <TableCell className="max-w-xs whitespace-normal">
                                            <div className="flex items-start gap-2">
                                                <Building2 className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
                                                <div>
                                                    <div className="font-semibold">
                                                        {place.name}
                                                    </div>
                                                    <div className="text-xs text-muted-foreground">
                                                        {place.address}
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
                                            {place.quota} orang
                                        </TableCell>
                                        <TableCell>
                                            {place.radius_m} m
                                        </TableCell>
                                        <TableCell>
                                            <div className="text-xs text-muted-foreground">
                                                <div>
                                                    {place.latitude.toFixed(6)}
                                                </div>
                                                <div>
                                                    {place.longitude.toFixed(6)}
                                                </div>
                                            </div>
                                        </TableCell>
                                        <TableCell>
                                            <StatusBadge
                                                status={
                                                    place.is_active
                                                        ? 'active'
                                                        : 'inactive'
                                                }
                                                label={
                                                    place.is_active
                                                        ? 'Aktif'
                                                        : 'Nonaktif'
                                                }
                                                showDot={false}
                                            />
                                        </TableCell>
                                        {canManage && (
                                            <TableCell className="text-right">
                                                <div className="flex items-center justify-end gap-2">
                                                    <Button
                                                        variant="ghost"
                                                        size="icon"
                                                        onClick={() =>
                                                            openEditDialog(
                                                                place,
                                                            )
                                                        }
                                                        title="Ubah"
                                                        aria-label={`Ubah ${place.name}`}
                                                        className="size-8"
                                                    >
                                                        <Pencil className="size-4" />
                                                    </Button>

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
                </div>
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
                                    <textarea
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
                                        className="flex min-h-20 w-full min-w-0 rounded-md border border-input bg-transparent px-3 py-2 text-base shadow-xs transition-[color,box-shadow] outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-50 aria-invalid:border-destructive aria-invalid:ring-destructive/20 md:text-sm dark:aria-invalid:ring-destructive/40"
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

                                <PlaceLocationMap
                                    latitude={form.data.latitude}
                                    longitude={form.data.longitude}
                                    autoLocate={!editingPlace}
                                    onChange={(latitude, longitude) =>
                                        form.setData((data) => ({
                                            ...data,
                                            latitude,
                                            longitude,
                                        }))
                                    }
                                />

                                <div className="flex items-center justify-between rounded-lg border bg-muted/30 p-3">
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
                                    onClick={() => setDialogOpen(false)}
                                >
                                    Batal
                                </Button>
                                <Button
                                    type="submit"
                                    disabled={form.processing}
                                >
                                    {form.processing
                                        ? 'Menyimpan...'
                                        : 'Simpan'}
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
