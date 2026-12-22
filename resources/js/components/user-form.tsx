import { Link, useForm } from '@inertiajs/react';
import { AlertCircle, Check, Loader2 } from 'lucide-react';
import { FormEvent } from 'react';
import InputError from '@/components/input-error';
import PasswordInput from '@/components/password-input';
import { SmoothSwitch } from '@/components/kokonutui/smooth-switch';
import {
    Tooltip,
    TooltipContent,
    TooltipTrigger,
} from '@/components/ui/tooltip';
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
import type { PlaceOption, UserRow } from '@/pages/users/index';

type RoleOption = {
    name: string;
    label: string;
};

type Props = {
    roles: RoleOption[];
    user?: UserRow;
    isSelf?: boolean;
    modal?: boolean;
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

const fieldInputClass =
    'h-11 border-foreground/50 bg-background text-base shadow-none focus-visible:border-ring focus-visible:ring-ring/40 sm:h-10 sm:text-sm dark:border-foreground/40 dark:bg-background';
const selectTriggerClass =
    fieldInputClass +
    ' w-full data-[size=default]:h-11 sm:data-[size=default]:h-10';

function FieldError({ id, message }: { id: string; message?: string }) {
    if (!message) return null;

    return (
        <div className="flex items-start gap-1.5">
            <AlertCircle
                className="mt-px size-3.5 shrink-0 text-destructive"
                aria-hidden="true"
            />
            <InputError id={id} message={message} />
        </div>
    );
}

export function UserForm({
    roles,
    user,
    isSelf = false,
    modal = false,
    onSuccess,
    onCancel,
    places,
}: Props) {
    const isEdit = user !== undefined;
    const submitLabel = isEdit ? 'Simpan perubahan' : 'Simpan pengguna';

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
        <form onSubmit={submit} className="flex max-w-xl flex-col">
            <div className="space-y-4">
                <div className="space-y-1.5">
                    <Label htmlFor="name" className="text-[13px] font-medium">
                        Nama
                    </Label>
                    <Input
                        id="name"
                        value={form.data.name}
                        onChange={(e) => form.setData('name', e.target.value)}
                        autoComplete="name"
                        required
                        aria-invalid={Boolean(form.errors.name)}
                        aria-describedby={
                            form.errors.name ? 'name-error' : undefined
                        }
                        className={fieldInputClass}
                    />
                    <FieldError id="name-error" message={form.errors.name} />
                </div>

                <div className="space-y-1.5">
                    <Label
                        htmlFor="username"
                        className="text-[13px] font-medium"
                    >
                        Nama pengguna
                    </Label>
                    <Input
                        id="username"
                        value={form.data.username}
                        onChange={(e) =>
                            form.setData('username', e.target.value)
                        }
                        autoComplete="username"
                        required
                        aria-invalid={Boolean(form.errors.username)}
                        aria-describedby={
                            form.errors.username
                                ? 'username-error'
                                : 'username-help'
                        }
                        className={fieldInputClass}
                    />
                    <p
                        id="username-help"
                        className="text-xs leading-relaxed text-muted-foreground"
                    >
                        Huruf kecil, angka, titik, garis bawah, atau tanda
                        hubung.
                    </p>
                    <FieldError
                        id="username-error"
                        message={form.errors.username}
                    />
                </div>

                <div className="space-y-1.5">
                    <Label htmlFor="email" className="text-[13px] font-medium">
                        Email (opsional)
                    </Label>
                    <Input
                        id="email"
                        type="email"
                        value={form.data.email}
                        onChange={(e) => form.setData('email', e.target.value)}
                        autoComplete="email"
                        aria-invalid={Boolean(form.errors.email)}
                        aria-describedby={
                            form.errors.email ? 'email-error' : undefined
                        }
                        className={fieldInputClass}
                    />
                    <FieldError id="email-error" message={form.errors.email} />
                </div>

                <div className="space-y-1.5">
                    <Label
                        htmlFor="user-role"
                        className="text-[13px] font-medium"
                    >
                        Peran
                    </Label>
                    <Select
                        value={form.data.role}
                        onValueChange={(value) => form.setData('role', value)}
                        disabled={isSelf}
                    >
                        <SelectTrigger
                            id="user-role"
                            className={selectTriggerClass}
                            aria-invalid={Boolean(form.errors.role)}
                            aria-describedby={
                                form.errors.role ? 'role-error' : undefined
                            }
                        >
                            <SelectValue placeholder="Pilih peran" />
                        </SelectTrigger>
                        <SelectContent className="max-w-[calc(100vw-2rem)]">
                            {roles.map((role) => (
                                <SelectItem key={role.name} value={role.name}>
                                    {role.label}
                                </SelectItem>
                            ))}
                        </SelectContent>
                    </Select>
                    <FieldError id="role-error" message={form.errors.role} />
                </div>

                {form.data.role === 'pembimbing_lapangan' && (
                    <div className="space-y-1.5">
                        <Label
                            htmlFor="user-place"
                            className="text-[13px] font-medium"
                        >
                            Tempat Magang
                        </Label>
                        <Select
                            value={form.data.place_id}
                            onValueChange={(value) =>
                                form.setData('place_id', value)
                            }
                        >
                            <SelectTrigger
                                id="user-place"
                                className={selectTriggerClass}
                                aria-invalid={Boolean(form.errors.place_id)}
                                aria-describedby={
                                    form.errors.place_id
                                        ? 'place-id-error'
                                        : undefined
                                }
                            >
                                <SelectValue placeholder="Pilih tempat magang" />
                            </SelectTrigger>
                            <SelectContent className="max-w-[calc(100vw-2rem)]">
                                {places
                                    .filter(
                                        (place) =>
                                            place.is_active ||
                                            place.id.toString() ===
                                                form.data.place_id,
                                    )
                                    .map((place) => (
                                        <SelectItem
                                            key={place.id}
                                            value={place.id.toString()}
                                        >
                                            {place.name}
                                        </SelectItem>
                                    ))}
                            </SelectContent>
                        </Select>
                        <FieldError
                            id="place-id-error"
                            message={form.errors.place_id}
                        />
                    </div>
                )}

                <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-4 rounded-lg bg-muted px-3.5 py-3">
                        <Label
                            htmlFor="is_active"
                            className="cursor-pointer text-[13px] font-medium"
                        >
                            Akun aktif
                        </Label>
                        <SmoothSwitch
                            id="is_active"
                            checked={form.data.is_active}
                            onCheckedChange={(checked) =>
                                form.setData('is_active', checked)
                            }
                            disabled={isSelf}
                        />
                    </div>
                    <FieldError
                        id="is-active-error"
                        message={form.errors.is_active}
                    />
                </div>

                {!isEdit && (
                    <div className="space-y-4">
                        <div className="flex items-center justify-between gap-4 rounded-lg bg-muted px-3.5 py-3">
                            <div className="min-w-0 space-y-1">
                                <Label
                                    htmlFor="generate"
                                    className="cursor-pointer text-[13px] font-medium"
                                >
                                    Buat password otomatis
                                </Label>
                                <p className="text-xs leading-relaxed text-muted-foreground">
                                    Buat password acak sementara (12 karakter).
                                    Pengguna wajib menggantinya saat masuk.
                                </p>
                            </div>
                            <SmoothSwitch
                                id="generate"
                                checked={form.data.password_mode === 'generate'}
                                onCheckedChange={(checked) =>
                                    form.setData(
                                        'password_mode',
                                        checked ? 'generate' : 'manual',
                                    )
                                }
                            />
                        </div>

                        {form.data.password_mode === 'manual' && (
                            <>
                                <div className="space-y-1.5">
                                    <Label
                                        htmlFor="password"
                                        className="text-[13px] font-medium"
                                    >
                                        Password
                                    </Label>
                                    <PasswordInput
                                        id="password"
                                        value={form.data.password}
                                        onChange={(e) =>
                                            form.setData(
                                                'password',
                                                e.target.value,
                                            )
                                        }
                                        autoComplete="new-password"
                                        aria-invalid={Boolean(
                                            form.errors.password,
                                        )}
                                        aria-describedby={
                                            form.errors.password
                                                ? 'password-error'
                                                : undefined
                                        }
                                        className={fieldInputClass}
                                    />
                                    <FieldError
                                        id="password-error"
                                        message={form.errors.password}
                                    />
                                </div>

                                <div className="space-y-1.5">
                                    <Label
                                        htmlFor="password_confirmation"
                                        className="text-[13px] font-medium"
                                    >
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
                                        className={fieldInputClass}
                                    />
                                </div>
                            </>
                        )}
                    </div>
                )}
            </div>

            <div className="flex flex-row flex-wrap items-center justify-end gap-2 pt-6">
                {!modal &&
                    (onCancel ? (
                        <Button
                            type="button"
                            variant="ghost"
                            onClick={onCancel}
                            className="h-11 px-4 text-muted-foreground hover:text-foreground sm:h-10"
                        >
                            Batal
                        </Button>
                    ) : (
                        <Button
                            variant="ghost"
                            asChild
                            className="h-11 px-4 text-muted-foreground hover:text-foreground sm:h-10"
                        >
                            <Link href="/users">Batal</Link>
                        </Button>
                    ))}
                {modal ? (
                    <Tooltip>
                        <TooltipTrigger asChild>
                            <Button
                                type="submit"
                                size="icon"
                                disabled={form.processing}
                                aria-label={
                                    form.processing
                                        ? 'Menyimpan...'
                                        : submitLabel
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
                        <TooltipContent>{submitLabel}</TooltipContent>
                    </Tooltip>
                ) : (
                    <Button
                        type="submit"
                        disabled={form.processing}
                        className="h-11 px-4 sm:h-10"
                    >
                        {form.processing ? (
                            <>
                                <Loader2
                                    className="size-4 animate-spin motion-reduce:animate-none!"
                                    aria-hidden="true"
                                />
                                Menyimpan...
                            </>
                        ) : (
                            'Simpan'
                        )}
                    </Button>
                )}
            </div>
        </form>
    );
}
