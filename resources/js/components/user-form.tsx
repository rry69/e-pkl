import { Link, router, useForm } from '@inertiajs/react';
import { FormEvent } from 'react';
import InputError from '@/components/input-error';
import { HoldButton } from '@/components/kokonutui/hold-button';
import PasswordInput from '@/components/password-input';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import type { PlaceOption, UserRow } from '@/pages/users/index';

type RoleOption = {
    name: string;
    label: string;
};

type Props = {
    roles: RoleOption[];
    user?: UserRow;
    isSelf?: boolean;
    onSuccess?: () => void;
    onCancel?: () => void;
    places: PlaceOption[];
};

type FormData = {
    name: string;
    username: string;
    email: string;
    role: string;
    is_active: boolean;
    password_mode: 'manual' | 'generate';
    password: string;
    password_confirmation: string;
    place_id: string;
};

export function UserForm({ roles, user, isSelf = false, onSuccess, onCancel, places }: Props) {
    const isEdit = user !== undefined;

    const form = useForm<FormData>({
        name: user?.name ?? '',
        username: user?.username ?? '',
        email: user?.email ?? '',
        role: user?.role?.name ?? roles[0]?.name ?? '',
        is_active: user?.is_active ?? true,
        password_mode: 'manual',
        password: '',
        password_confirmation: '',
        place_id: user?.place?.id?.toString() ?? '',
    });

    const submit = (event: FormEvent) => {
        event.preventDefault();

        if (isEdit) {
            form.patch(`/users/${user.id}`, { onSuccess });
        } else {
            form.post('/users', { onSuccess });
        }
    };

    return (
        <form onSubmit={submit} className="max-w-xl space-y-6">
            <div className="grid gap-2">
                <Label htmlFor="name">Nama</Label>
                <Input
                    id="name"
                    value={form.data.name}
                    onChange={(e) => form.setData('name', e.target.value)}
                    autoComplete="name"
                    required
                />
                <InputError message={form.errors.name} />
            </div>

            <div className="grid gap-2">
                <Label htmlFor="username">Nama pengguna</Label>
                <Input
                    id="username"
                    value={form.data.username}
                    onChange={(e) => form.setData('username', e.target.value)}
                    autoComplete="username"
                    required
                />
                <p className="text-xs text-muted-foreground">
                    Huruf kecil, angka, titik, garis bawah, atau tanda hubung.
                </p>
                <InputError message={form.errors.username} />
            </div>

            <div className="grid gap-2">
                <Label htmlFor="email">Email (opsional)</Label>
                <Input
                    id="email"
                    type="email"
                    value={form.data.email}
                    onChange={(e) => form.setData('email', e.target.value)}
                    autoComplete="email"
                />
                <InputError message={form.errors.email} />
            </div>

            <div className="grid gap-2">
                <Label>Peran</Label>
                <Select
                    value={form.data.role}
                    onValueChange={(value) => form.setData('role', value)}
                    disabled={isSelf}
                >
                    <SelectTrigger className="w-full">
                        <SelectValue placeholder="Pilih peran" />
                    </SelectTrigger>
                    <SelectContent>
                        {roles.map((role) => (
                            <SelectItem key={role.name} value={role.name}>
                                {role.label}
                            </SelectItem>
                        ))}
                    </SelectContent>
                </Select>
                <InputError message={form.errors.role} />
            </div>

            {form.data.role === 'pembimbing_lapangan' && (
                <div className="grid gap-2">
                    <Label>Tempat Magang</Label>
                    <Select value={form.data.place_id} onValueChange={(value) => form.setData('place_id', value)}>
                        <SelectTrigger className="w-full"><SelectValue placeholder="Pilih tempat magang" /></SelectTrigger>
                        <SelectContent>
                            {places.filter((place) => place.is_active || place.id.toString() === form.data.place_id).map((place) => (
                                <SelectItem key={place.id} value={place.id.toString()}>{place.name}</SelectItem>
                            ))}
                        </SelectContent>
                    </Select>
                    <InputError message={form.errors.place_id} />
                </div>
            )}

            <div className="flex items-center gap-3">
                <Checkbox
                    id="is_active"
                    checked={form.data.is_active}
                    onCheckedChange={(checked) =>
                        form.setData('is_active', checked === true)
                    }
                    disabled={isSelf}
                />
                <Label htmlFor="is_active">Akun aktif</Label>
                <InputError message={form.errors.is_active} />
            </div>

            {!isEdit && (
                <div className="space-y-4">
                    <div className="flex items-center gap-3">
                        <Checkbox
                            id="generate"
                            checked={form.data.password_mode === 'generate'}
                            onCheckedChange={(checked) =>
                                form.setData(
                                    'password_mode',
                                    checked === true ? 'generate' : 'manual',
                                )
                            }
                        />
                        <Label htmlFor="generate">Buat password otomatis</Label>
                    </div>

                    {form.data.password_mode === 'manual' && (
                        <>
                            <div className="grid gap-2">
                                <Label htmlFor="password">Password</Label>
                                <PasswordInput
                                    id="password"
                                    value={form.data.password}
                                    onChange={(e) =>
                                        form.setData('password', e.target.value)
                                    }
                                    autoComplete="new-password"
                                />
                                <InputError message={form.errors.password} />
                            </div>

                            <div className="grid gap-2">
                                <Label htmlFor="password_confirmation">
                                    Konfirmasi password
                                </Label>
                                <PasswordInput
                                    id="password_confirmation"
                                    value={form.data.password_confirmation}
                                    onChange={(e) =>
                                        form.setData(
                                            'password_confirmation',
                                            e.target.value,
                                        )
                                    }
                                    autoComplete="new-password"
                                />
                            </div>
                        </>
                    )}
                </div>
            )}

            <div className="flex flex-wrap items-center gap-3">
                <Button type="submit" disabled={form.processing}>
                    Simpan
                </Button>
                {onCancel ? (
                    <Button type="button" variant="ghost" onClick={onCancel}>
                        Batal
                    </Button>
                ) : (
                    <Button variant="ghost" asChild>
                        <Link href="/users">Batal</Link>
                    </Button>
                )}
                {isEdit && !isSelf && user && (
                    <HoldButton
                        variant="red"
                        holdingLabel="Tahan..."
                        completeLabel="Dihapus"
                        onHoldComplete={() => router.delete(`/users/${user.id}`)}
                    >
                        Hapus akun
                    </HoldButton>
                )}
            </div>
        </form>
    );
}
