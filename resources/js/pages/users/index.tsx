import { useState } from 'react';
import { Head, router, usePage } from '@inertiajs/react';
import { Eye, Pencil, Plus, KeyRound } from 'lucide-react';
import { UserForm } from '@/components/user-form';
import { GeneratedPasswordBanner } from '@/components/kokonutui/generated-password-banner';
import { HoldButton } from '@/components/kokonutui/hold-button';
import { AccountDetailDialog, type AccountDetailData } from '@/components/kokonutui/account-detail-dialog';
import { CreateUserDialog } from '@/components/kokonutui/create-user-dialog';
import { StatusBadge } from '@/components/kokonutui/status-badge';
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
import type { Auth } from '@/types/auth';

export type UserRow = {
    id: number;
    name: string;
    username: string;
    email: string | null;
    is_active: boolean;
    must_change_password: boolean;
    role: { name: string; label: string } | null;
    place: { id: number; name: string } | null;
};

export type PlaceOption = { id: number; name: string; is_active: boolean };

type Props = {
    users: UserRow[];
    roles?: { name: string; label: string }[];
    places?: PlaceOption[];
};

export default function UsersIndex({ users, roles = [], places = [] }: Props) {
    const { can } = usePermissions();
    const auth = usePage<{ auth: Auth }>().props.auth;
    const [selectedAccount, setSelectedAccount] = useState<AccountDetailData | null>(null);
    const [accountDialogOpen, setAccountDialogOpen] = useState(false);
    const [createDialogOpen, setCreateDialogOpen] = useState(false);
    const [editingUser, setEditingUser] = useState<UserRow | null>(null);

    const handleResetPassword = (user: UserRow) => {
        router.post(`/users/${user.id}/reset-password`);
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
                        <Tooltip>
                            <TooltipTrigger asChild>
                                <Button
                                    onClick={() => setCreateDialogOpen(true)}
                                    size="icon"
                                    aria-label="Tambah pengguna"
                                    className="shadow-xs"
                                >
                                    <Plus className="size-4" />
                                </Button>
                            </TooltipTrigger>
                            <TooltipContent>Tambah pengguna</TooltipContent>
                        </Tooltip>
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
                                        <div className="flex flex-wrap items-center gap-1.5">
                                            <StatusBadge
                                                status={user.is_active ? 'active' : 'inactive'}
                                                label={user.is_active ? 'Aktif' : 'Nonaktif'}
                                                showDot={false}
                                            />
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
                                                            place: user.place?.name,
                                                        });
                                                        setAccountDialogOpen(true);
                                                    }}
                                                >
                                                    <Eye className="size-4" />
                                                </Button>
                                                <Button
                                                    variant="ghost"
                                                    size="icon"
                                                    onClick={() =>
                                                        handleResetPassword(user)
                                                    }
                                                    title="Reset Password Akun"
                                                    className="size-8 text-amber-600 hover:text-amber-700 hover:bg-amber-500/10"
                                                >
                                                    <KeyRound className="size-4" />
                                                </Button>
                                                <Button
                                                    variant="ghost"
                                                    size="icon"
                                                    title="Ubah"
                                                    onClick={() => setEditingUser(user)}
                                                >
                                                    <Pencil />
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
                    places={places}
                />

                <Dialog
                    open={editingUser !== null}
                    onOpenChange={(open) => !open && setEditingUser(null)}
                >
                    <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-xl">
                        <DialogHeader>
                            <DialogTitle>Ubah pengguna</DialogTitle>
                            <DialogDescription>
                                Perbarui data akun {editingUser?.username}.
                            </DialogDescription>
                        </DialogHeader>
                        {editingUser && (
                            <UserForm
                                key={editingUser.id}
                                user={editingUser}
                                roles={roles}
                                places={places}
                                isSelf={editingUser.id === auth.user?.id}
                                onSuccess={() => setEditingUser(null)}
                                onCancel={() => setEditingUser(null)}
                            />
                        )}
                    </DialogContent>
                </Dialog>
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
