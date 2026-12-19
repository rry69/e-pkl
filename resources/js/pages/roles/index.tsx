import { useMemo, useState } from 'react';
import { Head, router } from '@inertiajs/react';
import {
    KeyRound,
    Lock,
    Pencil,
    Plus,
    Search,
    Shield,
    ShieldAlert,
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
    const [createOpen, setCreateOpen] = useState(false);
    const [editingRole, setEditingRole] = useState<RoleRow | null>(null);
    const [search, setSearch] = useState('');

    const filteredRoles = useMemo(() => {
        if (!search.trim()) return roles;
        const q = search.toLowerCase().trim();
        return roles.filter(
            (r) =>
                r.label.toLowerCase().includes(q) ||
                r.name.toLowerCase().includes(q)
        );
    }, [roles, search]);

    const destroyRole = (role: RoleRow) => {
        router.delete(`/roles/${role.id}`);
    };

    return (
        <>
            <Head title="Peran & Hak Akses" />

            <div className="flex min-w-0 flex-1 flex-col gap-4 p-4 md:p-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="max-w-[68ch]">
                        <h1 className="text-xl font-semibold tracking-tight">
                            <MaskReveal>Peran & Hak Akses</MaskReveal>
                        </h1>
                        <p className="mt-0.5 text-sm text-muted-foreground">
                            Atur peran pengguna dan distribusi hak akses dalam sistem.
                        </p>
                    </div>

                    {can('roles.manage') && (
                        <Button
                            type="button"
                            size="sm"
                            onClick={() => setCreateOpen(true)}
                        >
                            <Plus className="size-4" />
                            Tambah Peran
                        </Button>
                    )}
                </div>

                <Card className="gap-0 overflow-hidden rounded-xl border border-border bg-card py-0 shadow-xs">
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-4 py-2">
                        <p className="text-xs text-muted-foreground">
                            <span className="font-medium text-foreground tabular-nums">
                                {filteredRoles.length}
                            </span>{' '}
                            peran
                        </p>

                        <div className="flex items-center gap-2">
                            <div className="relative w-full sm:w-56">
                                <Search className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground" />
                                <Input
                                    value={search}
                                    onChange={(e) => setSearch(e.target.value)}
                                    aria-label="Cari peran"
                                    placeholder="Cari peran..."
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
                        </div>
                    </div>

                    <Table>
                        <TableHeader>
                            <TableRow className="border-b border-border bg-muted/40 hover:bg-muted/40">
                                <TableHead className="pl-4">Peran</TableHead>
                                <TableHead>Kode Sistem</TableHead>
                                <TableHead>Pengguna</TableHead>
                                <TableHead>Hak Akses</TableHead>
                                {can('roles.manage') && (
                                    <TableHead className="pr-4 text-right">
                                        <span className="sr-only">Aksi</span>
                                    </TableHead>
                                )}
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {filteredRoles.length === 0 ? (
                                <TableRow>
                                    <TableCell
                                        colSpan={can('roles.manage') ? 5 : 4}
                                        className="px-4 py-2"
                                    >
                                        {roles.length === 0 ? (
                                            <Empty className="gap-3 p-6 md:p-6">
                                                <EmptyHeader>
                                                    <EmptyMedia variant="icon">
                                                        <Shield />
                                                    </EmptyMedia>
                                                    <EmptyTitle className="text-sm">
                                                        Belum ada peran
                                                    </EmptyTitle>
                                                    <EmptyDescription className="text-xs whitespace-normal">
                                                        Buat peran pertama untuk mengatur hak akses pengguna.
                                                    </EmptyDescription>
                                                </EmptyHeader>
                                                {can('roles.manage') && (
                                                    <EmptyContent>
                                                        <Button
                                                            size="sm"
                                                            onClick={() => setCreateOpen(true)}
                                                        >
                                                            <Plus className="size-4" />
                                                            Tambah Peran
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
                                                        Tidak ada peran yang cocok dengan kata kunci pencarian.
                                                    </EmptyDescription>
                                                </EmptyHeader>
                                                <EmptyContent>
                                                    <Button
                                                        size="sm"
                                                        variant="outline"
                                                        onClick={() => setSearch('')}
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
                                filteredRoles.map((role) => {
                                    const isSystem =
                                        role.is_system ?? SYSTEM_ROLE_NAMES.includes(role.name);
                                    const isAdmin = role.name === 'admin';

                                    return (
                                        <TableRow key={role.id} className="transition-colors hover:bg-muted/30">
                                            <TableCell className="pl-4">
                                                <div className="flex items-center gap-2">
                                                    <span className="font-semibold text-foreground">
                                                        {role.label}
                                                    </span>
                                                    {isAdmin ? (
                                                        <Badge
                                                            variant="outline"
                                                            className="gap-1 border-muted-foreground/30 text-[11px] font-normal"
                                                        >
                                                            <Lock className="size-3" />
                                                            Terkunci
                                                        </Badge>
                                                    ) : isSystem ? (
                                                        <Badge
                                                            variant="outline"
                                                            className="gap-1 border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-400 text-[11px] font-normal"
                                                        >
                                                            <ShieldAlert className="size-3" />
                                                            Peran Sistem
                                                        </Badge>
                                                    ) : null}
                                                </div>
                                            </TableCell>
                                            <TableCell>
                                                <span className="font-mono text-sm font-medium">
                                                    {role.name}
                                                </span>
                                            </TableCell>
                                            <TableCell>
                                                <div className="inline-flex items-center gap-1.5 rounded-md bg-muted/40 px-2 py-0.5 text-xs font-medium tabular-nums text-foreground">
                                                    <Users className="size-3 text-muted-foreground" />
                                                    <span>{role.users_count}</span>
                                                </div>
                                            </TableCell>
                                            <TableCell>
                                                <div className="inline-flex items-center gap-1.5 rounded-md bg-muted/40 px-2 py-0.5 text-xs font-medium tabular-nums text-foreground">
                                                    <KeyRound className="size-3 text-muted-foreground" />
                                                    <span>{role.permissions_count} izin</span>
                                                </div>
                                            </TableCell>
                                            {can('roles.manage') && (
                                                <TableCell className="pr-4 text-right">
                                                    <div className="flex items-center justify-end gap-1.5">
                                                        <Tooltip>
                                                            <TooltipTrigger asChild>
                                                                <Button
                                                                    variant="ghost"
                                                                    size="icon"
                                                                    className="size-8"
                                                                    onClick={() => setEditingRole(role)}
                                                                    aria-label={`Ubah peran ${role.label}`}
                                                                >
                                                                    <Pencil className="size-3.5" />
                                                                </Button>
                                                            </TooltipTrigger>
                                                            <TooltipContent>Ubah peran</TooltipContent>
                                                        </Tooltip>

                                                        {!isSystem ? (
                                                            <HoldButton
                                                                size="sm"
                                                                variant="red"
                                                                holdingLabel="..."
                                                                completeLabel="Dihapus"
                                                                onHoldComplete={() => destroyRole(role)}
                                                            >
                                                                Hapus
                                                            </HoldButton>
                                                        ) : (
                                                            <Tooltip>
                                                                <TooltipTrigger asChild>
                                                                    <span tabIndex={0} className="inline-flex">
                                                                        <Button
                                                                            size="sm"
                                                                            variant="ghost"
                                                                            disabled
                                                                            className="cursor-not-allowed text-muted-foreground/40 hover:bg-transparent"
                                                                        >
                                                                            Hapus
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
                                                </TableCell>
                                            )}
                                        </TableRow>
                                    );
                                })
                            )}
                        </TableBody>
                    </Table>
                </Card>
            </div>

            <Dialog open={createOpen} onOpenChange={setCreateOpen}>
                <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
                    <DialogHeader>
                        <DialogTitle>Tambah peran</DialogTitle>
                        <DialogDescription>
                            Pilih hak akses yang melekat pada peran baru ini.
                        </DialogDescription>
                    </DialogHeader>
                    <RoleForm
                        permissionGroups={permissionGroups}
                        canManageSensitive={canManageSensitive}
                        sensitivePermissions={sensitivePermissions}
                        onSuccess={() => setCreateOpen(false)}
                        onCancel={() => setCreateOpen(false)}
                    />
                </DialogContent>
            </Dialog>

            <Dialog
                open={editingRole !== null}
                onOpenChange={(open) => !open && setEditingRole(null)}
            >
                <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
                    <DialogHeader>
                        <DialogTitle>Ubah peran</DialogTitle>
                        <DialogDescription>
                            {editingRole?.name === 'admin'
                                ? 'Peran admin terkunci dan tidak dapat diubah.'
                                : `Perbarui nama dan hak akses peran ${editingRole?.label} (${editingRole?.users_count ?? 0} pengguna).`}
                        </DialogDescription>
                    </DialogHeader>
                    {editingRole && (
                        <RoleForm
                            key={editingRole.id}
                            role={editingRole}
                            permissionGroups={permissionGroups}
                            locked={editingRole.name === 'admin'}
                            canManageSensitive={canManageSensitive}
                            sensitivePermissions={sensitivePermissions}
                            onSuccess={() => setEditingRole(null)}
                            onCancel={() => setEditingRole(null)}
                        />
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