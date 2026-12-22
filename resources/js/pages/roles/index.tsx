import { useMemo, useState } from 'react';
import { Head, router } from '@inertiajs/react';
import {
    KeyRound,
    Lock,
    Pencil,
    Plus,
    RotateCcw,
    Search,
    Shield,
    ShieldAlert,
    Trash2,
    Users,
    X,
} from 'lucide-react';
import { MaskReveal } from '@/components/animata/text/mask-reveal';
import { RoleForm, type PermissionGroups } from '@/components/role-form';
import { HoldButton } from '@/components/kokonutui/hold-button';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import {
    Dialog,
    DialogClose,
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
import { usePermissions } from '@/hooks/use-permissions';

export type RoleRow = {
    id: number;
    name: string;
    label: string;
    users_count: number;
    permissions_count: number;
    permissions: string[];
    is_system?: boolean;
};

const SYSTEM_ROLE_NAMES = [
    'admin',
    'guru',
    'guru_pembimbing',
    'pembimbing_lapangan',
    'siswa',
    'peserta',
];

type Props = {
    roles: RoleRow[];
    permissionGroups: PermissionGroups;
    canManageSensitive: boolean;
    sensitivePermissions: string[];
};

export default function RolesIndex({
    roles,
    permissionGroups,
    canManageSensitive,
    sensitivePermissions,
}: Props) {
    const { can } = usePermissions();
    const canManage = can('roles.manage');
    const [createOpen, setCreateOpen] = useState(false);
    const [editingRole, setEditingRole] = useState<RoleRow | null>(null);
    const [search, setSearch] = useState('');

    const filteredRoles = useMemo(() => {
        if (!search.trim()) return roles;
        const q = search.toLowerCase().trim();
        return roles.filter(
            (r) =>
                r.label.toLowerCase().includes(q) ||
                r.name.toLowerCase().includes(q),
        );
    }, [roles, search]);

    const destroyRole = (role: RoleRow) => {
        router.delete(`/roles/${role.id}`);
    };

    const renderBadges = (isAdmin: boolean, isSystem: boolean) =>
        isAdmin ? (
            <Badge
                variant="outline"
                className="gap-1 border-muted-foreground/30 px-1.5 py-0 text-[11px] font-normal"
            >
                <Lock className="size-3" aria-hidden="true" />
                Terkunci
            </Badge>
        ) : isSystem ? (
            <Badge
                variant="outline"
                className="gap-1 border-amber-500/30 bg-amber-500/10 px-1.5 py-0 text-[11px] font-normal text-amber-700 dark:text-amber-400"
            >
                <ShieldAlert className="size-3" aria-hidden="true" />
                Peran Sistem
            </Badge>
        ) : null;

    const renderActions = (
        role: RoleRow,
        isAdmin: boolean,
        isSystem: boolean,
    ) => (
        <div className="flex shrink-0 items-center justify-end gap-0.5">
            <Tooltip>
                <TooltipTrigger asChild>
                    <Button
                        variant="ghost"
                        size="icon"
                        className="size-8 shrink-0"
                        onClick={() => setEditingRole(role)}
                        aria-label={`Ubah peran ${role.label}`}
                    >
                        <Pencil className="size-3.5" aria-hidden="true" />
                    </Button>
                </TooltipTrigger>
                <TooltipContent>Ubah peran</TooltipContent>
            </Tooltip>

            {!isSystem ? (
                <Tooltip>
                    <TooltipTrigger asChild>
                        <HoldButton
                            size="icon"
                            variant="red"
                            className="shrink-0 border-0"
                            completeLabel="Dihapus"
                            aria-label={`Hapus peran ${role.label} (tahan)`}
                            onHoldComplete={() => destroyRole(role)}
                        />
                    </TooltipTrigger>
                    <TooltipContent>Tahan untuk menghapus peran</TooltipContent>
                </Tooltip>
            ) : (
                <Tooltip>
                    <TooltipTrigger asChild>
                        <span tabIndex={0} className="inline-flex">
                            <Button
                                size="icon"
                                variant="ghost"
                                disabled
                                aria-label={
                                    isAdmin
                                        ? 'Peran admin tidak dapat dihapus'
                                        : 'Peran sistem dilindungi dan tidak dapat dihapus'
                                }
                                className="size-8 cursor-not-allowed text-muted-foreground/40 hover:bg-transparent"
                            >
                                <Trash2
                                    className="size-3.5"
                                    aria-hidden="true"
                                />
                            </Button>
                        </span>
                    </TooltipTrigger>
                    <TooltipContent>
                        {isAdmin
                            ? 'Peran admin tidak dapat dihapus'
                            : 'Peran sistem dilindungi dan tidak dapat dihapus'}
                    </TooltipContent>
                </Tooltip>
            )}
        </div>
    );

    return (
        <>
            <Head title="Peran & Hak Akses" />

            <div className="flex min-w-0 flex-1 flex-col gap-4 p-3 sm:p-4 md:p-5">
                <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
                    <div className="min-w-0 flex-1">
                        <h1 className="text-xl font-semibold tracking-tight sm:text-2xl">
                            <MaskReveal>Peran &amp; Hak Akses</MaskReveal>
                        </h1>
                        <p className="mt-1 max-w-[75ch] text-xs leading-relaxed text-muted-foreground sm:text-sm">
                            Atur peran pengguna dan distribusi hak akses dalam
                            sistem.
                        </p>
                    </div>

                    {canManage && (
                        <Tooltip>
                            <TooltipTrigger asChild>
                                <Button
                                    type="button"
                                    size="icon"
                                    className="size-8"
                                    aria-label="Tambah peran"
                                    onClick={() => setCreateOpen(true)}
                                >
                                    <Plus
                                        className="size-4"
                                        aria-hidden="true"
                                    />
                                </Button>
                            </TooltipTrigger>
                            <TooltipContent>Tambah peran</TooltipContent>
                        </Tooltip>
                    )}
                </div>

                <Card className="gap-0 overflow-hidden rounded-xl border border-border bg-card py-0 shadow-xs">
                    <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2 px-3.5 pt-3 pb-2.5 sm:px-4">
                        <p className="text-[11px] text-muted-foreground sm:text-xs">
                            <span className="font-medium text-foreground tabular-nums">
                                {filteredRoles.length}
                            </span>{' '}
                            peran
                        </p>
                        <div className="relative min-w-0 flex-1 basis-48 sm:w-56 sm:flex-none">
                            <Search
                                className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground"
                                aria-hidden="true"
                            />
                            <Input
                                value={search}
                                onChange={(event) =>
                                    setSearch(event.target.value)
                                }
                                aria-label="Cari peran"
                                placeholder="Cari peran..."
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
                    </div>

                    {filteredRoles.length === 0 ? (
                        <Empty className="gap-3 rounded-none border-0 px-4 py-10 md:py-12">
                            <EmptyHeader>
                                <EmptyMedia variant="icon">
                                    {roles.length === 0 ? (
                                        <Shield />
                                    ) : (
                                        <Search />
                                    )}
                                </EmptyMedia>
                                <EmptyTitle className="text-base">
                                    {roles.length === 0
                                        ? 'Belum ada peran'
                                        : 'Tidak ada hasil'}
                                </EmptyTitle>
                                <EmptyDescription className="text-xs leading-relaxed sm:text-sm">
                                    {roles.length === 0
                                        ? 'Buat peran pertama untuk mengatur hak akses pengguna.'
                                        : 'Tidak ada peran yang cocok dengan kata kunci pencarian.'}
                                </EmptyDescription>
                            </EmptyHeader>
                            {roles.length === 0 ? (
                                canManage && (
                                    <EmptyContent>
                                        <Tooltip>
                                            <TooltipTrigger asChild>
                                                <Button
                                                    size="icon"
                                                    className="size-8"
                                                    aria-label="Tambah peran"
                                                    onClick={() =>
                                                        setCreateOpen(true)
                                                    }
                                                >
                                                    <Plus
                                                        className="size-4"
                                                        aria-hidden="true"
                                                    />
                                                </Button>
                                            </TooltipTrigger>
                                            <TooltipContent>
                                                Tambah peran
                                            </TooltipContent>
                                        </Tooltip>
                                    </EmptyContent>
                                )
                            ) : (
                                <EmptyContent>
                                    <Tooltip>
                                        <TooltipTrigger asChild>
                                            <Button
                                                variant="ghost"
                                                size="icon"
                                                className="size-8"
                                                aria-label="Reset filter"
                                                onClick={() => setSearch('')}
                                            >
                                                <RotateCcw
                                                    className="size-3.5"
                                                    aria-hidden="true"
                                                />
                                            </Button>
                                        </TooltipTrigger>
                                        <TooltipContent>
                                            Reset filter
                                        </TooltipContent>
                                    </Tooltip>
                                </EmptyContent>
                            )}
                        </Empty>
                    ) : (
                        <>
                            <div className="hidden lg:block">
                                <Table className="table-fixed text-[13px]">
                                    <caption className="sr-only">
                                        Daftar peran dan hak akses
                                    </caption>
                                    <colgroup>
                                        {canManage ? (
                                            <>
                                                <col className="w-[30%]" />
                                                <col className="w-[19%]" />
                                                <col className="w-[15%]" />
                                                <col className="w-[18%]" />
                                                <col className="w-[18%]" />
                                            </>
                                        ) : (
                                            <>
                                                <col className="w-[34%]" />
                                                <col className="w-[24%]" />
                                                <col className="w-[19%]" />
                                                <col className="w-[23%]" />
                                            </>
                                        )}
                                    </colgroup>
                                    <TableHeader>
                                        <TableRow className="border-b-0! bg-muted/40 hover:bg-muted/40">
                                            <TableHead className="h-8 pr-2 pl-4 text-xs">
                                                Peran
                                            </TableHead>
                                            <TableHead className="h-8 px-2.5 text-xs">
                                                Kode Sistem
                                            </TableHead>
                                            <TableHead className="h-8 px-2.5 text-xs">
                                                Pengguna
                                            </TableHead>
                                            <TableHead className="h-8 px-2.5 text-xs">
                                                Hak Akses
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
                                        {filteredRoles.map((role) => {
                                            const isSystem =
                                                role.is_system ??
                                                SYSTEM_ROLE_NAMES.includes(
                                                    role.name,
                                                );
                                            const isAdmin =
                                                role.name === 'admin';

                                            return (
                                                <TableRow
                                                    key={role.id}
                                                    className="border-b-0 transition-colors hover:bg-muted/40"
                                                >
                                                    <TableCell className="py-2.5 pr-2 pl-4 whitespace-normal">
                                                        <div className="flex flex-wrap items-center gap-1.5">
                                                            <span className="font-semibold break-words text-foreground">
                                                                {role.label}
                                                            </span>
                                                            {renderBadges(
                                                                isAdmin,
                                                                isSystem,
                                                            )}
                                                        </div>
                                                    </TableCell>
                                                    <TableCell className="px-2.5 py-2.5 whitespace-normal">
                                                        <span
                                                            className="font-mono text-xs font-medium break-all text-foreground"
                                                            title={role.name}
                                                        >
                                                            {role.name}
                                                        </span>
                                                    </TableCell>
                                                    <TableCell className="px-2.5 py-2.5">
                                                        <span className="inline-flex items-center gap-1.5 rounded-md bg-muted px-2 py-0.5 text-xs font-medium text-foreground tabular-nums">
                                                            <Users
                                                                className="size-3 shrink-0 text-muted-foreground"
                                                                aria-hidden="true"
                                                            />
                                                            {role.users_count}
                                                        </span>
                                                    </TableCell>
                                                    <TableCell className="px-2.5 py-2.5">
                                                        <span className="inline-flex items-center gap-1.5 rounded-md bg-muted px-2 py-0.5 text-xs font-medium text-foreground tabular-nums">
                                                            <KeyRound
                                                                className="size-3 shrink-0 text-muted-foreground"
                                                                aria-hidden="true"
                                                            />
                                                            {
                                                                role.permissions_count
                                                            }{' '}
                                                            izin
                                                        </span>
                                                    </TableCell>
                                                    {canManage && (
                                                        <TableCell className="py-2.5 pr-4 pl-2.5 whitespace-normal">
                                                            {renderActions(
                                                                role,
                                                                isAdmin,
                                                                isSystem,
                                                            )}
                                                        </TableCell>
                                                    )}
                                                </TableRow>
                                            );
                                        })}
                                    </TableBody>
                                </Table>
                            </div>

                            <ul className="grid gap-2 px-3 pb-3 sm:grid-cols-2 lg:hidden">
                                {filteredRoles.map((role) => {
                                    const isSystem =
                                        role.is_system ??
                                        SYSTEM_ROLE_NAMES.includes(role.name);
                                    const isAdmin = role.name === 'admin';

                                    return (
                                        <li
                                            key={role.id}
                                            className="min-w-0 rounded-lg bg-muted p-3"
                                        >
                                            <div className="flex items-start justify-between gap-2">
                                                <div className="min-w-0 flex-1">
                                                    <div className="flex flex-wrap items-center gap-1.5">
                                                        <span className="text-[13px] leading-snug font-semibold break-words text-foreground">
                                                            {role.label}
                                                        </span>
                                                        {renderBadges(
                                                            isAdmin,
                                                            isSystem,
                                                        )}
                                                    </div>
                                                    <p className="mt-0.5 font-mono text-xs break-all text-muted-foreground">
                                                        {role.name}
                                                    </p>
                                                </div>
                                                {canManage &&
                                                    renderActions(
                                                        role,
                                                        isAdmin,
                                                        isSystem,
                                                    )}
                                            </div>
                                            <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                                                <span className="inline-flex items-center gap-1.5 font-medium text-foreground tabular-nums">
                                                    <Users
                                                        className="size-3 shrink-0 text-muted-foreground"
                                                        aria-hidden="true"
                                                    />
                                                    {role.users_count} pengguna
                                                </span>
                                                <span className="inline-flex items-center gap-1.5 font-medium text-foreground tabular-nums">
                                                    <KeyRound
                                                        className="size-3 shrink-0 text-muted-foreground"
                                                        aria-hidden="true"
                                                    />
                                                    {role.permissions_count}{' '}
                                                    izin
                                                </span>
                                            </div>
                                        </li>
                                    );
                                })}
                            </ul>
                        </>
                    )}
                </Card>
            </div>

            <Dialog open={createOpen} onOpenChange={setCreateOpen}>
                <DialogContent className="max-h-[calc(100dvh-2rem)] gap-0 overflow-x-hidden overflow-y-auto border-0 bg-card p-0 shadow-xl motion-reduce:animate-none! sm:max-w-xl [&>button]:hidden">
                    <DialogHeader className="gap-1.5 px-5 pt-5 pr-14 pb-4 text-left sm:px-6 sm:pt-6 sm:pr-16">
                        <DialogTitle className="text-base leading-tight font-semibold tracking-tight sm:text-lg">
                            Tambah peran
                        </DialogTitle>
                        <DialogDescription className="text-[13px] leading-relaxed">
                            Pilih hak akses yang melekat pada peran baru ini.
                        </DialogDescription>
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
                    </DialogHeader>
                    <div className="min-w-0 px-5 pb-5 sm:px-6 sm:pb-6">
                        <RoleForm
                            modal
                            permissionGroups={permissionGroups}
                            canManageSensitive={canManageSensitive}
                            sensitivePermissions={sensitivePermissions}
                            onSuccess={() => setCreateOpen(false)}
                            onCancel={() => setCreateOpen(false)}
                        />
                    </div>
                </DialogContent>
            </Dialog>

            <Dialog
                open={editingRole !== null}
                onOpenChange={(open) => !open && setEditingRole(null)}
            >
                <DialogContent className="max-h-[calc(100dvh-2rem)] gap-0 overflow-x-hidden overflow-y-auto border-0 bg-card p-0 shadow-xl motion-reduce:animate-none! sm:max-w-xl [&>button]:hidden">
                    <DialogHeader className="gap-1.5 px-5 pt-5 pr-14 pb-4 text-left sm:px-6 sm:pt-6 sm:pr-16">
                        <DialogTitle className="text-base leading-tight font-semibold tracking-tight sm:text-lg">
                            Ubah peran
                        </DialogTitle>
                        <DialogDescription className="text-[13px] leading-relaxed">
                            {editingRole?.name === 'admin'
                                ? 'Peran admin terkunci dan tidak dapat diubah.'
                                : `Perbarui nama dan hak akses peran ${editingRole?.label} (${editingRole?.users_count ?? 0} pengguna).`}
                        </DialogDescription>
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
                    </DialogHeader>
                    {editingRole && (
                        <div className="min-w-0 px-5 pb-5 sm:px-6 sm:pb-6">
                            <RoleForm
                                key={editingRole.id}
                                modal
                                role={editingRole}
                                permissionGroups={permissionGroups}
                                locked={editingRole.name === 'admin'}
                                canManageSensitive={canManageSensitive}
                                sensitivePermissions={sensitivePermissions}
                                onSuccess={() => setEditingRole(null)}
                                onCancel={() => setEditingRole(null)}
                            />
                        </div>
                    )}
                </DialogContent>
            </Dialog>
        </>
    );
}

RolesIndex.layout = {
    breadcrumbs: [
        {
            title: 'Peran & Hak Akses',
            href: '/roles',
        },
    ],
};
