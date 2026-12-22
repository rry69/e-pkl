import { Link, router, useForm } from '@inertiajs/react';
import { AlertCircle, Check, Loader2, X } from 'lucide-react';
import { FormEvent, KeyboardEvent, useRef, useState } from 'react';
import InputError from '@/components/input-error';
import { HoldButton } from '@/components/kokonutui/hold-button';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';
import { Label } from '@/components/ui/label';
import {
    Tooltip,
    TooltipContent,
    TooltipTrigger,
} from '@/components/ui/tooltip';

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
    modal?: boolean;
    canManageSensitive?: boolean;
    sensitivePermissions?: string[];
    onSuccess?: () => void;
    onCancel?: () => void;
};

const fieldInputClass =
    'h-11 border-foreground/50 bg-background text-[13px] shadow-none focus-visible:border-ring focus-visible:ring-ring/40 sm:h-10 md:text-[13px] dark:border-foreground/40 dark:bg-background';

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

export function RoleForm({
    role,
    permissionGroups,
    locked = false,
    modal = false,
    canManageSensitive = true,
    sensitivePermissions = [],
    onSuccess,
    onCancel,
}: Props) {
    const isEdit = role !== undefined;
    const submitLabel = isEdit ? 'Simpan perubahan' : 'Simpan peran';

    const form = useForm({
        name: role?.name ?? '',
        label: role?.label ?? '',
        permissions: role?.permissions ?? [],
    });

    const groupEntries = Object.entries(permissionGroups);
    const [activeGroup, setActiveGroup] = useState(groupEntries[0]?.[0] ?? '');
    const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);
    const currentGroup =
        groupEntries.find(([group]) => group === activeGroup)?.[0] ??
        groupEntries[0]?.[0] ??
        '';
    const currentPermissions = permissionGroups[currentGroup] ?? [];
    const currentSelectedCount = currentPermissions.filter((permission) =>
        form.data.permissions.includes(permission.value),
    ).length;

    const handleGroupKeyDown = (
        event: KeyboardEvent<HTMLButtonElement>,
        index: number,
    ) => {
        const last = groupEntries.length - 1;
        let next: number | null = null;

        if (event.key === 'ArrowRight') {
            next = index === last ? 0 : index + 1;
        } else if (event.key === 'ArrowLeft') {
            next = index === 0 ? last : index - 1;
        } else if (event.key === 'Home') {
            next = 0;
        } else if (event.key === 'End') {
            next = last;
        }

        if (next === null || next < 0) return;

        event.preventDefault();
        setActiveGroup(groupEntries[next][0]);
        tabRefs.current[next]?.focus();
    };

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

    const showCancel = !modal;
    const footerVisible = !locked || (showCancel && Boolean(onCancel));
    const showDelete =
        !locked && isEdit && role.name !== 'admin' && !role.is_system;

    return (
        <form onSubmit={submit} className="flex min-w-0 flex-col">
            <div className="space-y-4">
                {locked && (
                    <Alert className="border-0 bg-muted px-3.5 py-2.5">
                        <AlertTitle className="text-[13px]">
                            Peran admin terkunci
                        </AlertTitle>
                        <AlertDescription className="text-xs leading-relaxed">
                            Peran admin selalu memiliki seluruh hak akses dan
                            tidak dapat diubah atau dihapus.
                        </AlertDescription>
                    </Alert>
                )}

                {!locked && role?.is_system && (
                    <Alert className="border-0 bg-muted px-3.5 py-2.5">
                        <AlertTitle className="text-[13px]">
                            Peran sistem
                        </AlertTitle>
                        <AlertDescription className="text-xs leading-relaxed">
                            Perubahan hak akses langsung berlaku untuk semua
                            pengguna peran ini dan dapat memengaruhi alur utama
                            aplikasi.
                        </AlertDescription>
                    </Alert>
                )}

                {!locked && !canManageSensitive && (
                    <p className="text-xs leading-relaxed text-muted-foreground">
                        Izin sensitif (bertanda khusus admin) hanya dapat diubah
                        oleh admin.
                    </p>
                )}

                <div className="grid gap-4 sm:grid-cols-2 sm:items-start">
                    <div className="space-y-1.5">
                        <Label
                            htmlFor="role-label"
                            className="text-[13px] font-medium"
                        >
                            Nama peran
                        </Label>
                        <Input
                            id="role-label"
                            value={form.data.label}
                            onChange={(e) =>
                                form.setData('label', e.target.value)
                            }
                            disabled={locked}
                            required
                            aria-invalid={Boolean(form.errors.label)}
                            aria-describedby={
                                form.errors.label
                                    ? 'role-label-error'
                                    : undefined
                            }
                            className={fieldInputClass}
                        />
                        <FieldError
                            id="role-label-error"
                            message={form.errors.label}
                        />
                    </div>

                    <div className="space-y-1.5">
                        <Label
                            htmlFor="role-name"
                            className="text-[13px] font-medium"
                        >
                            Kode peran
                        </Label>
                        <Input
                            id="role-name"
                            value={form.data.name}
                            onChange={(e) =>
                                form.setData('name', e.target.value)
                            }
                            disabled={isEdit || locked}
                            required
                            aria-invalid={Boolean(form.errors.name)}
                            aria-describedby={
                                form.errors.name
                                    ? 'role-name-error'
                                    : 'role-name-help'
                            }
                            className={fieldInputClass}
                        />
                        <p
                            id="role-name-help"
                            className="text-xs leading-relaxed text-muted-foreground"
                        >
                            Huruf kecil dan garis bawah, contoh:
                            wakil_kepala_sekolah.
                        </p>
                        <FieldError
                            id="role-name-error"
                            message={form.errors.name}
                        />
                    </div>
                </div>

                <div className="space-y-2.5">
                    <div className="flex items-baseline justify-between gap-2">
                        <Label className="text-[13px] font-medium">
                            Hak akses
                        </Label>
                        {currentPermissions.length > 0 && (
                            <span className="text-[11px] text-muted-foreground tabular-nums sm:text-xs">
                                <span className="font-medium text-foreground">
                                    {currentSelectedCount}
                                </span>
                                /{currentPermissions.length} dipilih
                            </span>
                        )}
                    </div>

                    {groupEntries.length > 0 && (
                        <div className="rounded-lg bg-muted/50 p-3">
                            <div
                                role="tablist"
                                aria-label="Kelompok hak akses"
                                className="flex flex-wrap gap-1.5"
                            >
                                {groupEntries.map(
                                    ([group, permissions], index) => {
                                        const active = group === currentGroup;
                                        const groupSelectedCount =
                                            permissions.filter((permission) =>
                                                form.data.permissions.includes(
                                                    permission.value,
                                                ),
                                            ).length;

                                        return (
                                            <button
                                                key={group}
                                                ref={(node) => {
                                                    tabRefs.current[index] =
                                                        node;
                                                }}
                                                type="button"
                                                role="tab"
                                                id={`role-permission-tab-${index}`}
                                                aria-selected={active}
                                                aria-controls={
                                                    active
                                                        ? `role-permission-panel-${index}`
                                                        : undefined
                                                }
                                                aria-label={
                                                    groupSelectedCount > 0
                                                        ? `${group}, ${groupSelectedCount} izin dipilih`
                                                        : group
                                                }
                                                tabIndex={active ? 0 : -1}
                                                onClick={() =>
                                                    setActiveGroup(group)
                                                }
                                                onKeyDown={(event) =>
                                                    handleGroupKeyDown(
                                                        event,
                                                        index,
                                                    )
                                                }
                                                className={cn(
                                                    'inline-flex min-h-11 items-center gap-1.5 rounded-md px-2.5 text-xs font-medium whitespace-nowrap transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring/50 sm:min-h-8 sm:text-[13px]',
                                                    active
                                                        ? 'bg-background text-foreground shadow-xs'
                                                        : 'text-muted-foreground hover:bg-background/60 hover:text-foreground',
                                                )}
                                            >
                                                {group}
                                                {groupSelectedCount > 0 && (
                                                    <span
                                                        aria-hidden="true"
                                                        className={cn(
                                                            'text-[10px] font-medium tabular-nums',
                                                            active
                                                                ? 'text-muted-foreground'
                                                                : 'text-muted-foreground/80',
                                                        )}
                                                    >
                                                        {groupSelectedCount}
                                                    </span>
                                                )}
                                            </button>
                                        );
                                    },
                                )}
                            </div>

                            <div
                                role="tabpanel"
                                id={`role-permission-panel-${groupEntries.findIndex(
                                    ([group]) => group === currentGroup,
                                )}`}
                                aria-labelledby={`role-permission-tab-${groupEntries.findIndex(
                                    ([group]) => group === currentGroup,
                                )}`}
                                className="pt-2.5"
                            >
                                <div className="grid min-w-0 gap-2 sm:grid-cols-2 sm:gap-x-4">
                                    {currentPermissions.map((permission) => {
                                        const adminOnly =
                                            !canManageSensitive &&
                                            sensitivePermissions.includes(
                                                permission.value,
                                            );

                                        return (
                                            <div
                                                key={permission.value}
                                                className="flex items-start gap-2"
                                            >
                                                <Checkbox
                                                    id={permission.value}
                                                    className="mt-0.5"
                                                    checked={form.data.permissions.includes(
                                                        permission.value,
                                                    )}
                                                    onCheckedChange={(
                                                        checked,
                                                    ) =>
                                                        togglePermission(
                                                            permission.value,
                                                            checked === true,
                                                        )
                                                    }
                                                    disabled={
                                                        locked || adminOnly
                                                    }
                                                />
                                                <Label
                                                    htmlFor={permission.value}
                                                    className={cn(
                                                        'min-w-0 text-xs leading-snug font-normal break-words sm:text-[13px]',
                                                        adminOnly &&
                                                            'text-muted-foreground',
                                                    )}
                                                >
                                                    {permission.label}
                                                    {adminOnly && (
                                                        <span className="ml-1 text-[11px] text-muted-foreground sm:text-xs">
                                                            (khusus admin)
                                                        </span>
                                                    )}
                                                </Label>
                                            </div>
                                        );
                                    })}
                                </div>
                            </div>
                        </div>
                    )}

                    <FieldError
                        id="role-permissions-error"
                        message={form.errors.permissions}
                    />
                </div>
            </div>

            {footerVisible && (
                <div className="flex flex-wrap items-center justify-between gap-2 pt-5">
                    <div className="flex items-center gap-2">
                        {showDelete && (
                            <Tooltip>
                                <TooltipTrigger asChild>
                                    <HoldButton
                                        size="icon"
                                        variant="red"
                                        className="size-11 border-0 sm:size-10"
                                        completeLabel="Dihapus"
                                        aria-label={`Tahan untuk menghapus peran ${role.label}`}
                                        onHoldComplete={() =>
                                            router.delete(`/roles/${role.id}`, {
                                                preserveState: false,
                                                onSuccess: () => onSuccess?.(),
                                            })
                                        }
                                    />
                                </TooltipTrigger>
                                <TooltipContent>
                                    Tahan untuk menghapus peran
                                </TooltipContent>
                            </Tooltip>
                        )}
                    </div>

                    <div className="ml-auto flex items-center gap-2">
                        {showCancel &&
                            (onCancel ? (
                                <Tooltip>
                                    <TooltipTrigger asChild>
                                        <Button
                                            type="button"
                                            variant="ghost"
                                            size="icon"
                                            onClick={onCancel}
                                            aria-label="Batal"
                                            className="size-11 text-muted-foreground hover:text-foreground sm:size-10"
                                        >
                                            <X
                                                className="size-4"
                                                aria-hidden="true"
                                            />
                                        </Button>
                                    </TooltipTrigger>
                                    <TooltipContent>Batal</TooltipContent>
                                </Tooltip>
                            ) : (
                                !onSuccess && (
                                    <Tooltip>
                                        <TooltipTrigger asChild>
                                            <Button
                                                variant="ghost"
                                                size="icon"
                                                asChild
                                                className="size-11 text-muted-foreground hover:text-foreground sm:size-10"
                                            >
                                                <Link
                                                    href="/roles"
                                                    aria-label="Batal"
                                                >
                                                    <X
                                                        className="size-4"
                                                        aria-hidden="true"
                                                    />
                                                </Link>
                                            </Button>
                                        </TooltipTrigger>
                                        <TooltipContent>Batal</TooltipContent>
                                    </Tooltip>
                                )
                            ))}

                        {!locked && (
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
                        )}
                    </div>
                </div>
            )}
        </form>
    );
}
