'use client';

import { useForm } from '@inertiajs/react';
import { AlertCircle, Check, Loader2, X } from 'lucide-react';
import {
    Dialog,
    DialogClose,
    DialogContent,
    DialogDescription,
    DialogFooter,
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
import {
    Tooltip,
    TooltipContent,
    TooltipTrigger,
} from '@/components/ui/tooltip';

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
    'h-11 border-foreground/50 bg-background text-base shadow-none focus-visible:border-ring focus-visible:ring-ring/40 sm:h-10 sm:text-sm dark:border-foreground/40 dark:bg-background';
const selectTriggerClass =
    fieldInputClass +
    ' w-full data-[size=default]:h-11 sm:data-[size=default]:h-10';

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
            <DialogContent className="max-h-[calc(100dvh-2rem)] gap-0 overflow-y-auto border-0 bg-card p-0 shadow-xl motion-reduce:animate-none! sm:max-w-md [&>button]:hidden">
                <form onSubmit={handleSubmit} className="flex flex-col">
                    <DialogHeader className="gap-1.5 px-5 pt-5 pr-14 pb-4 text-left sm:px-6 sm:pt-6 sm:pr-16">
                        <DialogTitle className="text-base leading-tight font-semibold tracking-tight sm:text-lg">
                            Tambah Pengguna Baru
                        </DialogTitle>
                        <DialogDescription className="text-[13px] leading-relaxed">
                            Buat akun staf atau pembimbing untuk akses sistem.
                        </DialogDescription>
                    </DialogHeader>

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

                    <div className="space-y-4 px-5 sm:px-6">
                        <div className="space-y-1.5">
                            <Label
                                htmlFor="create-user-name"
                                className="text-[13px] font-medium"
                            >
                                Nama lengkap{' '}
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
                            {form.errors.name && (
                                <div className="flex items-start gap-1.5">
                                    <AlertCircle
                                        className="mt-px size-3.5 shrink-0 text-destructive"
                                        aria-hidden="true"
                                    />
                                    <InputError
                                        id="create-user-name-error"
                                        message={form.errors.name}
                                    />
                                </div>
                            )}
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
                                    placeholder="Contoh: budi.santoso"
                                    value={form.data.username}
                                    onChange={(e) =>
                                        form.setData('username', e.target.value)
                                    }
                                    required
                                    aria-invalid={Boolean(form.errors.username)}
                                    aria-describedby={
                                        form.errors.username
                                            ? 'create-user-username-error'
                                            : undefined
                                    }
                                    className={fieldInputClass}
                                />
                                {form.errors.username && (
                                    <div className="flex items-start gap-1.5">
                                        <AlertCircle
                                            className="mt-px size-3.5 shrink-0 text-destructive"
                                            aria-hidden="true"
                                        />
                                        <InputError
                                            id="create-user-username-error"
                                            message={form.errors.username}
                                        />
                                    </div>
                                )}
                            </div>

                            <div className="space-y-1.5">
                                <Label
                                    htmlFor="create-user-role"
                                    className="text-[13px] font-medium"
                                >
                                    Peran akun{' '}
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
                                        aria-invalid={Boolean(form.errors.role)}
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
                                {form.errors.role && (
                                    <div className="flex items-start gap-1.5">
                                        <AlertCircle
                                            className="mt-px size-3.5 shrink-0 text-destructive"
                                            aria-hidden="true"
                                        />
                                        <InputError
                                            id="create-user-role-error"
                                            message={form.errors.role}
                                        />
                                    </div>
                                )}
                            </div>
                        </div>

                        {form.data.role === 'pembimbing_lapangan' && (
                            <div className="space-y-1.5">
                                <Label
                                    htmlFor="create-user-place"
                                    className="text-[13px] font-medium"
                                >
                                    Tempat magang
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
                                            .filter((place) => place.is_active)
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
                                {form.errors.place_id && (
                                    <div className="flex items-start gap-1.5">
                                        <AlertCircle
                                            className="mt-px size-3.5 shrink-0 text-destructive"
                                            aria-hidden="true"
                                        />
                                        <InputError
                                            id="create-user-place-error"
                                            message={form.errors.place_id}
                                        />
                                    </div>
                                )}
                            </div>
                        )}

                        <div className="space-y-1.5">
                            <Label
                                htmlFor="create-user-email"
                                className="text-[13px] font-medium"
                            >
                                Email (Opsional)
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
                            {form.errors.email && (
                                <div className="flex items-start gap-1.5">
                                    <AlertCircle
                                        className="mt-px size-3.5 shrink-0 text-destructive"
                                        aria-hidden="true"
                                    />
                                    <InputError
                                        id="create-user-email-error"
                                        message={form.errors.email}
                                    />
                                </div>
                            )}
                        </div>

                        <div className="space-y-2">
                            <div className="flex items-center justify-between gap-4 rounded-lg bg-muted px-3.5 py-3">
                                <div className="min-w-0 space-y-1">
                                    <Label
                                        htmlFor="create-user-generate"
                                        className="cursor-pointer text-[13px] font-medium"
                                    >
                                        Generate Password Otomatis
                                    </Label>
                                    <p className="text-xs leading-relaxed text-muted-foreground">
                                        Buat password acak sementara (12
                                        karakter). Pengguna wajib menggantinya
                                        saat masuk.
                                    </p>
                                </div>
                                <SmoothSwitch
                                    id="create-user-generate"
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
                            </div>

                            <div className="flex items-center justify-between gap-4 rounded-lg bg-muted px-3.5 py-3">
                                <div className="min-w-0 space-y-1">
                                    <Label
                                        htmlFor="create-user-active"
                                        className="cursor-pointer text-[13px] font-medium"
                                    >
                                        Status Akun Aktif
                                    </Label>
                                    <p className="text-xs leading-relaxed text-muted-foreground">
                                        Pengguna dapat langsung masuk ke
                                        aplikasi jika aktif.
                                    </p>
                                </div>
                                <SmoothSwitch
                                    id="create-user-active"
                                    checked={form.data.is_active}
                                    onCheckedChange={(checked) =>
                                        form.setData('is_active', checked)
                                    }
                                />
                            </div>
                        </div>

                        {form.data.password_mode === 'manual' && (
                            <div className="animate-in space-y-4 duration-150 fade-in-50 motion-reduce:animate-none!">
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
                                    {form.errors.password && (
                                        <div className="flex items-start gap-1.5">
                                            <AlertCircle
                                                className="mt-px size-3.5 shrink-0 text-destructive"
                                                aria-hidden="true"
                                            />
                                            <InputError
                                                id="create-user-pwd-error"
                                                message={form.errors.password}
                                            />
                                        </div>
                                    )}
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
                                        value={form.data.password_confirmation}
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

                    <DialogFooter className="flex-row items-center justify-end gap-2 px-5 pt-6 pb-5 sm:px-6 sm:pb-6">
                        <Tooltip>
                            <TooltipTrigger asChild>
                                <Button
                                    type="submit"
                                    size="icon"
                                    disabled={form.processing}
                                    aria-label={
                                        form.processing
                                            ? 'Menyimpan...'
                                            : 'Simpan pengguna'
                                    }
                                    className="size-11 sm:size-10"
                                >
                                    {form.processing ? (
                                        <Loader2
                                            className="size-4 animate-spin motion-reduce:animate-none!"
                                            aria-hidden="true"
                                        />
                                    ) : (
                                        <Check
                                            className="size-4"
                                            aria-hidden="true"
                                        />
                                    )}
                                </Button>
                            </TooltipTrigger>
                            <TooltipContent>Simpan pengguna</TooltipContent>
                        </Tooltip>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
}
