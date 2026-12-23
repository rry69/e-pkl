'use client';

import { useForm } from '@inertiajs/react';
import { AlertCircle } from 'lucide-react';
import { Check, RefreshDouble, Xmark } from 'iconoir-react';
import {
    Dialog,
    DialogClose,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import PasswordInput from '@/components/password-input';
import InputError from '@/components/input-error';
import { SmoothSwitch } from '@/components/kokonutui/smooth-switch';

interface RoleOption {
    name: string;
    label: string;
}

interface PlaceOption {
    id: number;
    name: string;
    is_active: boolean;
}

interface CreateUserDialogProps {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    roles: RoleOption[];
    places: PlaceOption[];
}

const fieldInputClass =
    'h-10 border-input bg-background text-sm shadow-none focus-visible:border-ring focus-visible:ring-ring/40';
const selectTriggerClass = fieldInputClass + ' w-full data-[size=default]:h-10';

function FieldError({ id, message }: { id: string; message?: string }) {
    if (!message) return null;

    return (
        <div className="flex items-start gap-1.5">
            <AlertCircle
                className="mt-0.5 size-3.5 shrink-0 text-destructive"
                aria-hidden="true"
            />
            <InputError id={id} message={message} />
        </div>
    );
}

function SettingRow({
    id,
    label,
    description,
    checked,
    onCheckedChange,
}: {
    id: string;
    label: string;
    description: string;
    checked: boolean;
    onCheckedChange: (checked: boolean) => void;
}) {
    return (
        <div className="flex items-center justify-between gap-4 py-3">
            <div className="min-w-0 space-y-0.5">
                <Label
                    htmlFor={id}
                    className="cursor-pointer text-[13px] font-medium text-foreground"
                >
                    {label}
                </Label>
                <p className="text-xs leading-relaxed text-muted-foreground">
                    {description}
                </p>
            </div>
            <SmoothSwitch
                id={id}
                checked={checked}
                onCheckedChange={onCheckedChange}
            />
        </div>
    );
}

export function CreateUserDialog({
    open,
    onOpenChange,
    roles,
    places,
}: CreateUserDialogProps) {
    const form = useForm({
        name: '',
        username: '',
        email: '',
        role: roles[0]?.name ?? '',
        is_active: true,
        password_mode: 'generate' as 'generate' | 'manual',
        password: '',
        password_confirmation: '',
        place_id: '',
    });

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        form.post('/users', {
            onSuccess: () => {
                form.reset();
                onOpenChange(false);
            },
        });
    };

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="flex max-h-[calc(100dvh-2rem)] flex-col gap-0 overflow-hidden border border-border/60 bg-card p-0 shadow-sm motion-reduce:animate-none! sm:max-w-[540px] [&>button]:hidden">
                <form
                    onSubmit={handleSubmit}
                    className="flex min-h-0 flex-1 flex-col"
                >
                    <DialogHeader className="shrink-0 gap-1 px-5 py-4 pr-14 text-left sm:px-6">
                        <DialogTitle className="text-base leading-tight font-semibold tracking-tight">
                            Tambah Pengguna Baru
                        </DialogTitle>
                        <DialogDescription className="text-xs leading-relaxed">
                            Buat akun staf atau pembimbing untuk akses sistem.
                        </DialogDescription>
                    </DialogHeader>

                    <DialogClose asChild>
                        <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            aria-label="Tutup dialog"
                            className="absolute top-3 right-3 size-8 rounded-md text-muted-foreground hover:bg-accent hover:text-foreground sm:top-3.5 sm:right-4"
                        >
                            <Xmark className="size-4" aria-hidden="true" />
                        </Button>
                    </DialogClose>

                    <div className="min-h-0 flex-1 overflow-y-auto px-5 pb-5 sm:px-6 sm:pb-6">
                        <div className="space-y-4">
                            <div className="space-y-1.5">
                                <Label
                                    htmlFor="create-user-name"
                                    className="text-[13px] font-medium"
                                >
                                    Nama Lengkap{' '}
                                    <span
                                        aria-hidden="true"
                                        className="text-destructive"
                                    >
                                        *
                                    </span>
                                </Label>
                                <Input
                                    id="create-user-name"
                                    placeholder="Contoh: Budi Santoso, M.Kom"
                                    value={form.data.name}
                                    onChange={(e) =>
                                        form.setData('name', e.target.value)
                                    }
                                    required
                                    autoFocus
                                    aria-invalid={Boolean(form.errors.name)}
                                    aria-describedby={
                                        form.errors.name
                                            ? 'create-user-name-error'
                                            : undefined
                                    }
                                    className={fieldInputClass}
                                />
                                <FieldError
                                    id="create-user-name-error"
                                    message={form.errors.name}
                                />
                            </div>

                            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                                <div className="space-y-1.5">
                                    <Label
                                        htmlFor="create-user-username"
                                        className="text-[13px] font-medium"
                                    >
                                        Username{' '}
                                        <span
                                            aria-hidden="true"
                                            className="text-destructive"
                                        >
                                            *
                                        </span>
                                    </Label>
                                    <Input
                                        id="create-user-username"
                                        placeholder="budi.santoso"
                                        value={form.data.username}
                                        onChange={(e) =>
                                            form.setData(
                                                'username',
                                                e.target.value,
                                            )
                                        }
                                        required
                                        aria-invalid={Boolean(
                                            form.errors.username,
                                        )}
                                        aria-describedby={
                                            form.errors.username
                                                ? 'create-user-username-error'
                                                : 'create-user-username-help'
                                        }
                                        className={fieldInputClass}
                                    />
                                    <p
                                        id="create-user-username-help"
                                        className="text-[11px] leading-relaxed text-muted-foreground"
                                    >
                                        Huruf kecil, angka, titik, garis bawah,
                                        atau tanda hubung.
                                    </p>
                                    <FieldError
                                        id="create-user-username-error"
                                        message={form.errors.username}
                                    />
                                </div>

                                <div className="space-y-1.5">
                                    <Label
                                        htmlFor="create-user-role"
                                        className="text-[13px] font-medium"
                                    >
                                        Peran Akun{' '}
                                        <span
                                            aria-hidden="true"
                                            className="text-destructive"
                                        >
                                            *
                                        </span>
                                    </Label>
                                    <Select
                                        value={form.data.role}
                                        onValueChange={(val) =>
                                            form.setData('role', val)
                                        }
                                    >
                                        <SelectTrigger
                                            id="create-user-role"
                                            className={selectTriggerClass}
                                            aria-invalid={Boolean(
                                                form.errors.role,
                                            )}
                                            aria-describedby={
                                                form.errors.role
                                                    ? 'create-user-role-error'
                                                    : undefined
                                            }
                                        >
                                            <SelectValue placeholder="Pilih peran" />
                                        </SelectTrigger>
                                        <SelectContent className="max-w-[calc(100vw-2rem)]">
                                            {roles.map((r) => (
                                                <SelectItem
                                                    key={r.name}
                                                    value={r.name}
                                                >
                                                    {r.label}
                                                </SelectItem>
                                            ))}
                                        </SelectContent>
                                    </Select>
                                    <FieldError
                                        id="create-user-role-error"
                                        message={form.errors.role}
                                    />
                                </div>
                            </div>

                            {form.data.role === 'pembimbing_lapangan' && (
                                <div className="space-y-1.5">
                                    <Label
                                        htmlFor="create-user-place"
                                        className="text-[13px] font-medium"
                                    >
                                        Tempat Magang
                                    </Label>
                                    <Select
                                        value={form.data.place_id}
                                        onValueChange={(val) =>
                                            form.setData('place_id', val)
                                        }
                                    >
                                        <SelectTrigger
                                            id="create-user-place"
                                            className={selectTriggerClass}
                                            aria-invalid={Boolean(
                                                form.errors.place_id,
                                            )}
                                            aria-describedby={
                                                form.errors.place_id
                                                    ? 'create-user-place-error'
                                                    : undefined
                                            }
                                        >
                                            <SelectValue placeholder="Pilih tempat magang" />
                                        </SelectTrigger>
                                        <SelectContent className="max-w-[calc(100vw-2rem)]">
                                            {places
                                                .filter(
                                                    (place) => place.is_active,
                                                )
                                                .map((place) => (
                                                    <SelectItem
                                                        key={place.id}
                                                        value={String(place.id)}
                                                    >
                                                        {place.name}
                                                    </SelectItem>
                                                ))}
                                        </SelectContent>
                                    </Select>
                                    <FieldError
                                        id="create-user-place-error"
                                        message={form.errors.place_id}
                                    />
                                </div>
                            )}

                            <div className="space-y-1.5">
                                <Label
                                    htmlFor="create-user-email"
                                    className="text-[13px] font-medium"
                                >
                                    Email{' '}
                                    <span className="font-normal text-muted-foreground">
                                        (Opsional)
                                    </span>
                                </Label>
                                <Input
                                    id="create-user-email"
                                    type="email"
                                    placeholder="budi@sekolah.sch.id"
                                    value={form.data.email}
                                    onChange={(e) =>
                                        form.setData('email', e.target.value)
                                    }
                                    aria-invalid={Boolean(form.errors.email)}
                                    aria-describedby={
                                        form.errors.email
                                            ? 'create-user-email-error'
                                            : undefined
                                    }
                                    className={fieldInputClass}
                                />
                                <FieldError
                                    id="create-user-email-error"
                                    message={form.errors.email}
                                />
                            </div>

                            <div className="divide-y divide-border/60 border-y border-border/60">
                                <SettingRow
                                    id="create-user-generate"
                                    label="Generate Password Otomatis"
                                    description="Buat password acak 12 karakter. Pengguna wajib menggantinya saat masuk."
                                    checked={
                                        form.data.password_mode === 'generate'
                                    }
                                    onCheckedChange={(checked) =>
                                        form.setData(
                                            'password_mode',
                                            checked ? 'generate' : 'manual',
                                        )
                                    }
                                />
                                <SettingRow
                                    id="create-user-active"
                                    label="Status Akun Aktif"
                                    description="Akun aktif dapat langsung masuk ke aplikasi."
                                    checked={form.data.is_active}
                                    onCheckedChange={(checked) =>
                                        form.setData('is_active', checked)
                                    }
                                />
                            </div>

                            {form.data.password_mode === 'manual' && (
                                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                                    <div className="space-y-1.5">
                                        <Label
                                            htmlFor="create-user-pwd"
                                            className="text-[13px] font-medium"
                                        >
                                            Password Baru{' '}
                                            <span
                                                aria-hidden="true"
                                                className="text-destructive"
                                            >
                                                *
                                            </span>
                                        </Label>
                                        <PasswordInput
                                            id="create-user-pwd"
                                            value={form.data.password}
                                            onChange={(e) =>
                                                form.setData(
                                                    'password',
                                                    e.target.value,
                                                )
                                            }
                                            required
                                            aria-invalid={Boolean(
                                                form.errors.password,
                                            )}
                                            aria-describedby={
                                                form.errors.password
                                                    ? 'create-user-pwd-error'
                                                    : undefined
                                            }
                                            className={fieldInputClass}
                                        />
                                        <FieldError
                                            id="create-user-pwd-error"
                                            message={form.errors.password}
                                        />
                                    </div>
                                    <div className="space-y-1.5">
                                        <Label
                                            htmlFor="create-user-pwd-confirm"
                                            className="text-[13px] font-medium"
                                        >
                                            Konfirmasi Password{' '}
                                            <span
                                                aria-hidden="true"
                                                className="text-destructive"
                                            >
                                                *
                                            </span>
                                        </Label>
                                        <PasswordInput
                                            id="create-user-pwd-confirm"
                                            value={
                                                form.data.password_confirmation
                                            }
                                            onChange={(e) =>
                                                form.setData(
                                                    'password_confirmation',
                                                    e.target.value,
                                                )
                                            }
                                            required
                                            className={fieldInputClass}
                                        />
                                    </div>
                                </div>
                            )}
                        </div>
                    </div>

                    <div className="flex shrink-0 items-center justify-end gap-2 border-t border-border/60 bg-background px-5 py-4 sm:px-6">
                        <DialogClose asChild>
                            <Button
                                type="button"
                                variant="ghost"
                                disabled={form.processing}
                                className="h-9 px-3 text-sm text-muted-foreground hover:text-foreground"
                            >
                                Batal
                            </Button>
                        </DialogClose>
                        <Button
                            type="submit"
                            disabled={form.processing}
                            className="h-9 gap-2 px-4 text-sm"
                        >
                            {form.processing ? (
                                <RefreshDouble
                                    className="size-4 animate-spin motion-reduce:animate-none"
                                    aria-hidden="true"
                                />
                            ) : (
                                <Check className="size-4" aria-hidden="true" />
                            )}
                            {form.processing
                                ? 'Menyimpan...'
                                : 'Simpan Pengguna'}
                        </Button>
                    </div>
                </form>
            </DialogContent>
        </Dialog>
    );
}
