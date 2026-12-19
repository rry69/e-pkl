import { useMemo, useState } from 'react';
import { Head, router, usePage } from '@inertiajs/react';
import {
    Building2,
    Eye,
    KeyRound,
    Pencil,
    Plus,
    Search,
    Shield,
    Users,
    X,
} from 'lucide-react';
import { MaskReveal } from '@/components/animata/text/mask-reveal';
import { UserForm } from '@/components/user-form';
import { UserAvatar } from '@/components/user-avatar';
import { GeneratedPasswordBanner } from '@/components/kokonutui/generated-password-banner';
import { HoldButton } from '@/components/kokonutui/hold-button';
import { StatusBadge } from '@/components/kokonutui/status-badge';
import { AccountDetailDialog, type AccountDetailData } from '@/components/kokonutui/account-detail-dialog';
import { CreateUserDialog } from '@/components/kokonutui/create-user-dialog';
import { SmoothSwitch } from '@/components/kokonutui/smooth-switch';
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
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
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
import { cn } from '@/lib/utils';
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

    // Filters state
    const [search, setSearch] = useState('');
    const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'inactive'>('all');
    const [roleFilter, setRoleFilter] = useState<string>('all');

    const activeAdminCount = useMemo(
        () => users.filter((u) => u.is_active && u.role?.name === 'admin').length,
        [users]
    );

    const availableRoles = useMemo(() => {
        if (roles && roles.length > 0) return roles;
        const map = new Map<string, string>();
        users.forEach((u) => {
            if (u.role) map.set(u.role.name, u.role.label);
        });
        return Array.from(map.entries()).map(([name, label]) => ({ name, label }));
    }, [roles, users]);

    const filteredUsers = useMemo(() => {
        return users.filter((user) => {
            if (statusFilter === 'active' && !user.is_active) return false;
            if (statusFilter === 'inactive' && user.is_active) return false;
            if (roleFilter !== 'all' && user.role?.name !== roleFilter) return false;

            if (search.trim()) {
                const q = search.toLowerCase().trim();
                const matchName = user.name.toLowerCase().includes(q);
                const matchUsername = user.username.toLowerCase().includes(q);
                const matchEmail = user.email ? user.email.toLowerCase().includes(q) : false;
                if (!matchName && !matchUsername && !matchEmail) return false;
            }

            return true;
        });
    }, [users, search, statusFilter, roleFilter]);

    const resetFilters = () => {
        setSearch('');
        setStatusFilter('all');
        setRoleFilter('all');
    };

    const handleToggleStatus = (user: UserRow) => {
        const isSelf = user.id === auth.user?.id;
        if (isSelf) return;

        const isLastAdmin = user.is_active && user.role?.name === 'admin' && activeAdminCount <= 1;
        if (isLastAdmin) return;

        if (user.is_active) {
            if (!confirm(`Nonaktifkan akun "${user.name}"? Sesi aktif pengguna ini akan dicabut.`)) {
                return;
            }
        }

        router.patch(`/users/${user.id}/toggle-status`, {}, {
            preserveScroll: true,
        });
    };

    const handleResetPassword = (user: UserRow) => {
        router.post(`/users/${user.id}/reset-password`);
    };

    const destroyUser = (user: UserRow) => {
        router.delete(`/users/${user.id}`);
    };

    return (
        <>
            <Head title="Pengguna" />

            <div className="flex min-w-0 flex-1 flex-col gap-4 p-4 md:p-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="max-w-[68ch]">
                        <h1 className="text-xl font-semibold tracking-tight">
                            <MaskReveal>Pengguna</MaskReveal>
                        </h1>
                        <p className="mt-0.5 text-sm text-muted-foreground">
                            Akun staf sekolah, guru pembimbing, dan pembimbing lapangan.
                        </p>
                    </div>

                    {can('users.manage') && (
                        <Button
                            type="button"
                            size="sm"
                            onClick={() => setCreateDialogOpen(true)}
                        >
                            <Plus className="size-4" />
                            Tambah Pengguna
                        </Button>
                    )}
                </div>

                <GeneratedPasswordBanner />

                <Card className="gap-0 overflow-hidden rounded-xl border border-border bg-card py-0 shadow-xs">
                    {/* Integrated Header Toolbar */}
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-4 py-2">
                        <p className="text-xs text-muted-foreground">
                            <span className="font-medium text-foreground tabular-nums">
                                {filteredUsers.length}
                            </span>{' '}
                            pengguna
                        </p>

                        <div className="flex flex-wrap items-center gap-2">
                            <div className="relative w-full sm:w-56">
                                <Search className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground" />
                                <Input
                                    value={search}
                                    onChange={(e) => setSearch(e.target.value)}
                                    aria-label="Cari pengguna"
                                    placeholder="Cari pengguna..."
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

                            <Select value={roleFilter} onValueChange={setRoleFilter}>
                                <SelectTrigger className="h-8 w-full sm:w-40">
                                    <SelectValue placeholder="Semua Peran" />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="all">Semua Peran</SelectItem>
                                    {availableRoles.map((role) => (
                                        <SelectItem key={role.name} value={role.name}>
                                            {role.label}
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>

                            <Select
                                value={statusFilter}
                                onValueChange={(val) => setStatusFilter(val as 'all' | 'active' | 'inactive')}
                            >
                                <SelectTrigger className="h-8 w-full sm:w-36">
                                    <SelectValue placeholder="Semua Status" />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="all">Semua Status</SelectItem>
                                    <SelectItem value="active">Aktif</SelectItem>
                                    <SelectItem value="inactive">Nonaktif</SelectItem>
                                </SelectContent>
                            </Select>
                        </div>
                    </div>

                    <Table>
                        <TableHeader>
                            <TableRow className="border-b border-border bg-muted/40 hover:bg-muted/40">
                                <TableHead className="pl-4">Pengguna</TableHead>
                                <TableHead>Username</TableHead>
                                <TableHead>Peran & Penempatan</TableHead>
                                <TableHead>Status Akun</TableHead>
                                {can('users.manage') && (
                                    <TableHead className="pr-4 text-right">
                                        <span className="sr-only">Aksi</span>
                                    </TableHead>
                                )}
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {filteredUsers.length === 0 ? (
                                <TableRow>
                                    <TableCell
                                        colSpan={can('users.manage') ? 5 : 4}
                                        className="px-4 py-2"
                                    >
                                        {users.length === 0 ? (
                                            <Empty className="gap-3 p-6 md:p-6">
                                                <EmptyHeader>
                                                    <EmptyMedia variant="icon">
                                                        <Users />
                                                    </EmptyMedia>
                                                    <EmptyTitle className="text-sm">
                                                        Belum ada pengguna
                                                    </EmptyTitle>
                                                    <EmptyDescription className="text-xs whitespace-normal">
                                                        Tambahkan akun staf, guru pembimbing, atau admin pertama.
                                                    </EmptyDescription>
                                                </EmptyHeader>
                                                {can('users.manage') && (
                                                    <EmptyContent>
                                                        <Button
                                                            size="sm"
                                                            onClick={() => setCreateDialogOpen(true)}
                                                        >
                                                            <Plus className="size-4" />
                                                            Tambah Pengguna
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
                                                        Tidak ada pengguna yang cocok dengan pencarian atau filter.
                                                    </EmptyDescription>
                                                </EmptyHeader>
                                                <EmptyContent>
                                                    <Button
                                                        size="sm"
                                                        variant="outline"
                                                        onClick={resetFilters}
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
                                filteredUsers.map((user) => {
                                    const isSelf = user.id === auth.user?.id;
                                    const isLastActiveAdmin =
                                        user.is_active && user.role?.name === 'admin' && activeAdminCount <= 1;
                                    const toggleDisabled = isSelf || isLastActiveAdmin;

                                    const toggleTooltipText = isSelf
                                        ? 'Tidak dapat mengubah status akun sendiri'
                                        : isLastActiveAdmin
                                        ? 'Tidak dapat menonaktifkan admin aktif terakhir'
                                        : user.is_active
                                        ? 'Klik untuk menonaktifkan akun'
                                        : 'Klik untuk mengaktifkan akun';

                                    return (
                                        <TableRow key={user.id} className="transition-colors hover:bg-muted/30">
                                            <TableCell className="pl-4">
                                                <div className="flex items-center gap-3">
                                                    <UserAvatar
                                                        user={{ name: user.name }}
                                                        photoOnly
                                                        className="size-9 shrink-0"
                                                    />
                                                    <div className="min-w-0">
                                                        <div className="font-semibold text-foreground">
                                                            {user.name}
                                                        </div>
                                                        <div className="text-xs text-muted-foreground truncate">
                                                            {user.email || '-'}
                                                        </div>
                                                    </div>
                                                </div>
                                            </TableCell>
                                            <TableCell>
                                                <div className="font-mono text-sm font-medium">
                                                    {user.username}
                                                </div>
                                            </TableCell>
                                            <TableCell>
                                                <div className="flex items-center gap-1.5 text-sm font-medium">
                                                    <Shield className="size-3.5 text-muted-foreground" />
                                                    <span>{user.role?.label ?? '-'}</span>
                                                </div>
                                                {user.place && (
                                                    <div className="flex items-center gap-1.5 text-xs text-muted-foreground mt-0.5">
                                                        <Building2 className="size-3.5" />
                                                        <span className="truncate max-w-[160px]" title={user.place.name}>
                                                            {user.place.name}
                                                        </span>
                                                    </div>
                                                )}
                                            </TableCell>
                                            <TableCell>
                                                <div className="flex items-center gap-2.5">
                                                    {can('users.manage') && (
                                                        <Tooltip>
                                                            <TooltipTrigger asChild>
                                                                <span tabIndex={0} className="inline-flex">
                                                                    <SmoothSwitch
                                                                        checked={user.is_active}
                                                                        disabled={toggleDisabled}
                                                                        onCheckedChange={() => handleToggleStatus(user)}
                                                                        aria-label={toggleTooltipText}
                                                                    />
                                                                </span>
                                                            </TooltipTrigger>
                                                            <TooltipContent>
                                                                {toggleTooltipText}
                                                            </TooltipContent>
                                                        </Tooltip>
                                                    )}
                                                    <StatusBadge
                                                        status={user.is_active ? 'active' : 'inactive'}
                                                        label={user.is_active ? 'Aktif' : 'Nonaktif'}
                                                        showDot={false}
                                                    />

                                                    {user.must_change_password && (
                                                        <Tooltip>
                                                            <TooltipTrigger asChild>
                                                                <Badge
                                                                    variant="outline"
                                                                    className="cursor-default rounded-full border-amber-500/25 bg-amber-500/10 text-amber-600 font-medium hover:bg-amber-500/15 dark:text-amber-400 text-[10px] px-1.5 py-0"
                                                                >
                                                                    <KeyRound className="size-3 mr-1" />
                                                                    Ganti password
                                                                </Badge>
                                                            </TooltipTrigger>
                                                            <TooltipContent>
                                                                Pengguna belum mengganti password awal atau sementara
                                                            </TooltipContent>
                                                        </Tooltip>
                                                    )}
                                                </div>
                                            </TableCell>
                                            {can('users.manage') && (
                                                <TableCell className="pr-4 text-right">
                                                    <div className="flex items-center justify-end gap-1.5">
                                                        <Tooltip>
                                                            <TooltipTrigger asChild>
                                                                <Button
                                                                    variant="ghost"
                                                                    size="icon"
                                                                    aria-label={`Lihat detail akun ${user.name}`}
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
                                                                    <Eye className="size-3.5" />
                                                                </Button>
                                                            </TooltipTrigger>
                                                            <TooltipContent>Lihat detail akun</TooltipContent>
                                                        </Tooltip>

                                                        <Tooltip>
                                                            <TooltipTrigger asChild>
                                                                <Button
                                                                    variant="ghost"
                                                                    size="icon"
                                                                    aria-label={`Reset password ${user.name}`}
                                                                    onClick={() => handleResetPassword(user)}
                                                                    className="size-8 text-amber-600 hover:text-amber-700 hover:bg-amber-500/10"
                                                                >
                                                                    <KeyRound className="size-3.5" />
                                                                </Button>
                                                            </TooltipTrigger>
                                                            <TooltipContent>Reset password</TooltipContent>
                                                        </Tooltip>

                                                        <Tooltip>
                                                            <TooltipTrigger asChild>
                                                                <Button
                                                                    variant="ghost"
                                                                    size="icon"
                                                                    aria-label={`Ubah ${user.name}`}
                                                                    className="size-8"
                                                                    onClick={() => setEditingUser(user)}
                                                                >
                                                                    <Pencil className="size-3.5" />
                                                                </Button>
                                                            </TooltipTrigger>
                                                            <TooltipContent>Ubah data</TooltipContent>
                                                        </Tooltip>

                                                        {user.id !== auth.user?.id && (
                                                            <HoldButton
                                                                size="sm"
                                                                variant="red"
                                                                holdingLabel="..."
                                                                completeLabel="Dihapus"
                                                                onHoldComplete={() => destroyUser(user)}
                                                            >
                                                                Hapus
                                                            </HoldButton>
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