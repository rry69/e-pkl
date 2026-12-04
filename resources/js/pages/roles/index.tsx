import { useState } from 'react';
import { Head, router } from '@inertiajs/react';
import { Pencil, Plus } from 'lucide-react';
import { RoleForm, type PermissionGroups } from '@/components/role-form';
import { HoldButton } from '@/components/kokonutui/hold-button';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
    Tooltip,
    TooltipContent,
    TooltipTrigger,
} from '@/components/ui/tooltip';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from '@/components/ui/table';
import { usePermissions } from '@/hooks/use-permissions';

export type RoleRow = {
    id: number;
    name: string;
    label: string;
    users_count: number;
    permissions_count: number;
    permissions: string[];
};

type Props = {
    roles: RoleRow[];
    permissionGroups: PermissionGroups;
};

export default function RolesIndex({ roles, permissionGroups }: Props) {
    const { can } = usePermissions();
    const [createOpen, setCreateOpen] = useState(false);
    const [editingRole, setEditingRole] = useState<RoleRow | null>(null);

    const destroy = (role: RoleRow) => {
        if (confirm(`Hapus peran ${role.label}?`)) {
            router.delete(`/roles/${role.id}`);
        }
    };

    return (
        <>
            <Head title="Peran & Hak Akses" />

            <div className="flex flex-1 flex-col gap-6 p-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                        <h1 className="text-2xl font-semibold tracking-tight">
                            Peran & Hak Akses
                        </h1>
                        <p className="text-sm text-muted-foreground">
                            Atur peran dan izin yang dapat diakses.
                        </p>
                    </div>

                    {can('roles.manage') && (
                        <Tooltip>
                            <TooltipTrigger asChild>
                                <Button
                                    onClick={() => setCreateOpen(true)}
                                    size="icon"
                                    aria-label="Tambah peran"
                                >
                                    <Plus className="size-4" />
                                </Button>
                            </TooltipTrigger>
                            <TooltipContent>Tambah peran</TooltipContent>
                        </Tooltip>
                    )}
                </div>

                <div className="rounded-xl border">
                    <Table>
                        <TableHeader>
                            <TableRow>
                                <TableHead>Peran</TableHead>
                                <TableHead>Kode</TableHead>
                                <TableHead>Pengguna</TableHead>
                                <TableHead>Hak akses</TableHead>
                                {can('roles.manage') && (
                                    <TableHead className="text-right">
                                        Aksi
                                    </TableHead>
                                )}
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {roles.map((role) => (
                                <TableRow key={role.id}>
                                    <TableCell>
                                        <div className="flex items-center gap-2 font-medium">
                                            {role.label}
                                            {role.name === 'admin' && (
                                                <Badge variant="outline">
                                                    Terkunci
                                                </Badge>
                                            )}
                                        </div>
                                    </TableCell>
                                    <TableCell className="font-mono text-sm">
                                        {role.name}
                                    </TableCell>
                                    <TableCell>{role.users_count}</TableCell>
                                    <TableCell>
                                        {role.permissions_count}
                                    </TableCell>
                                    {can('roles.manage') && (
                                        <TableCell className="text-right">
                                            <div className="flex items-center justify-end gap-1.5">
                                                <Button
                                                    variant="ghost"
                                                    size="icon"
                                                    title="Ubah"
                                                    onClick={() => setEditingRole(role)}
                                                >
                                                    <Pencil />
                                                </Button>
                                                {role.name !== 'admin' && (
                                                    <HoldButton
                                                        size="sm"
                                                        variant="red"
                                                        holdingLabel="Tahan..."
                                                        completeLabel="Dihapus"
                                                        onHoldComplete={() =>
                                                            destroy(role)
                                                        }
                                                    >
                                                        Hapus
                                                    </HoldButton>
                                                )}
                                            </div>
                                        </TableCell>
                                    )}
                                </TableRow>
                            ))}
                        </TableBody>
                    </Table>
                </div>
            </div>

            <Dialog open={createOpen} onOpenChange={setCreateOpen}>
                <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
                    <DialogHeader>
                        <DialogTitle>Tambah peran</DialogTitle>
                        <DialogDescription>
                            Pilih hak akses yang melekat pada peran ini.
                        </DialogDescription>
                    </DialogHeader>
                    <RoleForm
                        permissionGroups={permissionGroups}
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
                            Perbarui nama dan hak akses peran {editingRole?.label}.
                        </DialogDescription>
                    </DialogHeader>
                    {editingRole && (
                        <RoleForm
                            key={editingRole.id}
                            role={editingRole}
                            permissionGroups={permissionGroups}
                            locked={editingRole.name === 'admin'}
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
