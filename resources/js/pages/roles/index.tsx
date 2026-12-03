import { Head, Link, router } from '@inertiajs/react';
import { Pencil } from 'lucide-react';
import { HoldButton } from '@/components/kokonutui/hold-button';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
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
};

type Props = {
    roles: RoleRow[];
};

export default function RolesIndex({ roles }: Props) {
    const { can } = usePermissions();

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
                        <Button asChild>
                            <Link href="/roles/create">Tambah peran</Link>
                        </Button>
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
                                                    asChild
                                                    title="Ubah"
                                                >
                                                    <Link
                                                        href={`/roles/${role.id}/edit`}
                                                    >
                                                        <Pencil />
                                                    </Link>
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
