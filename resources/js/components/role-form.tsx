import { Link, router, useForm } from '@inertiajs/react';
import { FormEvent } from 'react';
import InputError from '@/components/input-error';
import { HoldButton } from '@/components/kokonutui/hold-button';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

export type PermissionGroups = Record<
    string,
    { value: string; label: string }[]
>;

export type RoleDetail = {
    id: number;
    name: string;
    label: string;
    permissions: string[];
    is_system?: boolean;
    users_count?: number;
};

type Props = {
    role?: RoleDetail;
    permissionGroups: PermissionGroups;
    locked?: boolean;
    canManageSensitive?: boolean;
    sensitivePermissions?: string[];
    onSuccess?: () => void;
    onCancel?: () => void;
};

export function RoleForm({
    role,
    permissionGroups,
    locked = false,
    canManageSensitive = true,
    sensitivePermissions = [],
    onSuccess,
    onCancel,
}: Props) {
    const isEdit = role !== undefined;

    const form = useForm({
        name: role?.name ?? '',
        label: role?.label ?? '',
        permissions: role?.permissions ?? [],
    });

    const togglePermission = (value: string, checked: boolean) => {
        form.setData(
            'permissions',
            checked
                ? [...form.data.permissions, value]
                : form.data.permissions.filter((item) => item !== value),
        );
    };

    const submit = (event: FormEvent) => {
        event.preventDefault();

        if (isEdit) {
            form.patch(`/roles/${role.id}`, { onSuccess });
        } else {
            form.post('/roles', { onSuccess });
        }
    };

    return (
        <form onSubmit={submit} className="space-y-6">
            {locked && (
                <Alert>
                    <AlertTitle>Peran admin terkunci</AlertTitle>
                    <AlertDescription>
                        Peran admin selalu memiliki seluruh hak akses dan tidak
                        dapat diubah atau dihapus.
                    </AlertDescription>
                </Alert>
            )}

            {!locked && role?.is_system && (
                <Alert>
                    <AlertTitle>Peran sistem</AlertTitle>
                    <AlertDescription>
                        Perubahan hak akses langsung berlaku untuk semua
                        pengguna peran ini dan dapat memengaruhi alur utama
                        aplikasi.
                    </AlertDescription>
                </Alert>
            )}

            {!locked && !canManageSensitive && (
                <p className="text-xs text-muted-foreground">
                    Izin sensitif (bertanda khusus admin) hanya dapat diubah
                    oleh admin.
                </p>
            )}

            <div className="grid gap-2">
                <Label htmlFor="label">Nama peran</Label>
                <Input
                    id="label"
                    value={form.data.label}
                    onChange={(e) => form.setData('label', e.target.value)}
                    disabled={locked}
                    required
                />
                <InputError message={form.errors.label} />
            </div>

            <div className="grid gap-2">
                <Label htmlFor="name">Kode peran</Label>
                <Input
                    id="name"
                    value={form.data.name}
                    onChange={(e) => form.setData('name', e.target.value)}
                    disabled={isEdit || locked}
                    required
                />
                <p className="text-xs text-muted-foreground">
                    Huruf kecil dan garis bawah, contoh: wakil_kepala_sekolah.
                </p>
                <InputError message={form.errors.name} />
            </div>

            <div className="space-y-4">
                <Label>Hak akses</Label>

                {Object.entries(permissionGroups).map(
                    ([group, permissions]) => (
                        <div key={group} className="rounded-lg border border-border bg-card p-4">
                            <p className="mb-3 text-sm font-medium">{group}</p>
                            <div className="grid gap-3 sm:grid-cols-2">
                                {permissions.map((permission) => {
                                    const adminOnly =
                                        !canManageSensitive &&
                                        sensitivePermissions.includes(
                                            permission.value,
                                        );

                                    return (
                                        <div
                                            key={permission.value}
                                            className="flex items-start gap-3"
                                        >
                                            <Checkbox
                                                id={permission.value}
                                                checked={form.data.permissions.includes(
                                                    permission.value,
                                                )}
                                                onCheckedChange={(checked) =>
                                                    togglePermission(
                                                        permission.value,
                                                        checked === true,
                                                    )
                                                }
                                                disabled={locked || adminOnly}
                                            />
                                            <Label
                                                htmlFor={permission.value}
                                                className={
                                                    adminOnly
                                                        ? 'font-normal text-muted-foreground'
                                                        : 'font-normal'
                                                }
                                            >
                                                {permission.label}
                                                {adminOnly && (
                                                    <span className="ml-1 text-xs text-muted-foreground">
                                                        (khusus admin)
                                                    </span>
                                                )}
                                            </Label>
                                        </div>
                                    );
                                })}
                            </div>
                        </div>
                    ),
                )}
                <InputError message={form.errors.permissions} />
            </div>

            {(!locked || onCancel) && (
                <div className="flex flex-wrap items-center gap-3">
                    {!locked && (
                        <Button type="submit" disabled={form.processing}>
                            {form.processing ? 'Menyimpan...' : 'Simpan'}
                        </Button>
                    )}
                    {onCancel ? (
                        <Button type="button" variant="ghost" onClick={onCancel}>
                            Batal
                        </Button>
                    ) : (
                        !onSuccess && (
                            <Button variant="ghost" asChild>
                                <Link href="/roles">Batal</Link>
                            </Button>
                        )
                    )}
                    {!locked &&
                        isEdit &&
                        role &&
                        role.name !== 'admin' &&
                        !role.is_system && (
                            <HoldButton
                                variant="red"
                                holdingLabel="Tahan..."
                                completeLabel="Dihapus"
                                onHoldComplete={() =>
                                    router.delete(`/roles/${role.id}`, {
                                        preserveState: false,
                                        onSuccess: () => onSuccess?.(),
                                    })
                                }
                            >
                                Hapus peran
                            </HoldButton>
                        )}
                </div>
            )}
        </form>
    );
}
