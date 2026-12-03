import { useState } from 'react';
import { Head, Link, router, usePage } from '@inertiajs/react';
import { Eye, Pencil, Plus, RotateCcw } from 'lucide-react';
import { GeneratedPasswordBanner } from '@/components/kokonutui/generated-password-banner';
import { HoldButton } from '@/components/kokonutui/hold-button';
import { AccountDetailDialog, type AccountDetailData } from '@/components/kokonutui/account-detail-dialog';
import { CreateUserDialog } from '@/components/kokonutui/create-user-dialog';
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
import type { Auth } from '@/types/auth';

export type UserRow = {
    id: number;
    name: string;
    username: string;
    email: string | null;
    is_active: boolean;
    must_change_password: boolean;
    role: { name: string; label: string } | null;
};

type Props = {
    users: UserRow[];
    roles?: { name: string; label: string }[];
};

export default function UsersIndex({ users, roles = [] }: Props) {
    const { can } = usePermissions();
    const auth = usePage<{ auth: Auth }>().props.auth;
    const [selectedAccount, setSelectedAccount] = useState<AccountDetailData | null>(null);
    const [accountDialogOpen, setAccountDialogOpen] = useState(false);
    const [createDialogOpen, setCreateDialogOpen] = useState(false);

    const resetPassword = (user: UserRow) => {
        if (confirm(`Reset password untuk ${user.username}?`)) {
            router.post(`/users/${user.id}/reset-password`);
        }
    };

    const destroyUser = (user: UserRow) => {
        router.delete(`/users/${user.id}`);
    };

    return (
        <>
            <Head title="Pengguna" />

            <div className="flex flex-1 flex-col gap-6 p-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                        <h1 className="text-2xl font-semibold tracking-tight">
                            Pengguna
                        </h1>
                        <p className="text-sm text-muted-foreground">
                            Akun staf sekolah dan pembimbing lapangan.
                        </p>
                    </div>

                    {can('users.manage') && (
                        <Button onClick={() => setCreateDialogOpen(true)} className="gap-2 shadow-xs">
                            <Plus className="size-4" />
                            Tambah pengguna
                        </Button>
                    )}
                </div>

                <GeneratedPasswordBanner />

                <div className="rounded-xl border">
                    <Table>
                        <TableHeader>
                            <TableRow>
                                <TableHead>Nama</TableHead>
                                <TableHead>Nama pengguna</TableHead>
                                <TableHead>Peran</TableHead>
                                <TableHead>Status</TableHead>
                                {can('users.manage') && (
                                    <TableHead className="text-right">
                                        Aksi
                                    </TableHead>
                                )}
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {users.length === 0 && (
                                <TableRow>
                                    <TableCell
                                        colSpan={5}
                                        className="py-8 text-center text-muted-foreground"
                                    >
                                        Belum ada pengguna.
                                    </TableCell>
                                </TableRow>
                            )}

                            {users.map((user) => (
                                <TableRow key={user.id}>
                                    <TableCell>
                                        <div className="font-medium">
                                            {user.name}
                                        </div>
                                        {user.email && (
                                            <div className="text-xs text-muted-foreground">
                                                {user.email}
                                            </div>
                                        )}
                                    </TableCell>
                                    <TableCell className="font-mono text-sm">
                                        {user.username}
                                    </TableCell>
                                    <TableCell>
                                        {user.role?.label ?? '-'}
                                    </TableCell>
                                    <TableCell>
                                        <div className="flex flex-wrap gap-1">
                                            <Badge
                                                variant={
                                                    user.is_active
                                                        ? 'secondary'
                                                        : 'destructive'
                                                }
                                            >
                                                {user.is_active
                                                    ? 'Aktif'
                                                    : 'Nonaktif'}
                                            </Badge>
                                            {user.must_change_password && (
                                                <Badge variant="outline">
                                                    Wajib ganti password
                                                </Badge>
                                            )}
                                        </div>
                                    </TableCell>
                                    {can('users.manage') && (
                                        <TableCell className="text-right">
                                            <div className="flex items-center justify-end gap-1.5">
                                                <Button
                                                    variant="ghost"
                                                    size="icon"
                                                    title="Lihat Akun"
                                                    className="size-8 text-sky-600 hover:text-sky-700 hover:bg-sky-500/10"
                                                    onClick={() => {
                                                        setSelectedAccount({
                                                            name: user.name,
                                                            username: user.username,
                                                            email: user.email,
                                                            role: user.role?.label ?? 'Pengguna',
                                                            is_active: user.is_active,
                                                            must_change_password: user.must_change_password,
                                                        });
                                                        setAccountDialogOpen(true);
                                                    }}
                                                >
                                                    <Eye className="size-4" />
                                                </Button>
                                                <Button
                                                    variant="ghost"
                                                    size="icon"
                                                    asChild
                                                    title="Ubah"
                                                >
                                                    <Link
                                                        href={`/users/${user.id}/edit`}
                                                    >
                                                        <Pencil />
                                                    </Link>
                                                </Button>
                                                <Button
                                                    variant="ghost"
                                                    size="icon"
                                                    title="Reset password"
                                                    onClick={() =>
                                                        resetPassword(user)
                                                    }
                                                >
                                                    <RotateCcw />
                                                </Button>
                                                {user.id !== auth.user?.id && (
                                                    <HoldButton
                                                        size="sm"
                                                        variant="red"
                                                        holdingLabel="Tahan..."
                                                        completeLabel="Dihapus"
                                                        onHoldComplete={() =>
                                                            destroyUser(user)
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

                <AccountDetailDialog
                    open={accountDialogOpen}
                    onOpenChange={setAccountDialogOpen}
                    account={selectedAccount}
                />

                <CreateUserDialog
                    open={createDialogOpen}
                    onOpenChange={setCreateDialogOpen}
                    roles={roles}
                />
            </div>
        </>
    );
}

UsersIndex.layout = {
    breadcrumbs: [
        {
            title: 'Pengguna',
            href: '/users',
        },
    ],
};
