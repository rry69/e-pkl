import { useMemo, useState } from 'react';
import { Head, router, usePage } from '@inertiajs/react';
import {
    Building2,
    ChevronDown,
    Eye,
    Filter,
    KeyRound,
    Pencil,
    Plus,
    RotateCcw,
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
import {
    AccountDetailDialog,
    type AccountDetailData,
} from '@/components/kokonutui/account-detail-dialog';
import { CreateUserDialog } from '@/components/kokonutui/create-user-dialog';
import { SmoothSwitch } from '@/components/kokonutui/smooth-switch';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import {
    Collapsible,
    CollapsibleContent,
    CollapsibleTrigger,
} from '@/components/ui/collapsible';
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
import { useIsCompact } from '@/hooks/use-mobile';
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
    const canManage = can('users.manage');
    const auth = usePage<{ auth: Auth }>().props.auth;
    const [selectedAccount, setSelectedAccount] =
        useState<AccountDetailData | null>(null);
    const [accountDialogOpen, setAccountDialogOpen] = useState(false);
    const [createDialogOpen, setCreateDialogOpen] = useState(false);
    const [editingUser, setEditingUser] = useState<UserRow | null>(null);

    // Filters state
    const [search, setSearch] = useState('');
    const [statusFilter, setStatusFilter] = useState<
        'all' | 'active' | 'inactive'
    >('all');
    const [roleFilter, setRoleFilter] = useState<string>('all');
    const isCompact = useIsCompact();
    const [filterPanel, setFilterPanel] = useState<boolean | null>(null);
    const filterOpen = filterPanel ?? !isCompact;

    const activeAdminCount = useMemo(
        () =>
            users.filter((u) => u.is_active && u.role?.name === 'admin').length,
        [users],
    );

    const availableRoles = useMemo(() => {
        if (roles && roles.length > 0) return roles;
        const map = new Map<string, string>();
        users.forEach((u) => {
            if (u.role) map.set(u.role.name, u.role.label);
        });
        return Array.from(map.entries()).map(([name, label]) => ({
            name,
            label,
        }));
    }, [roles, users]);

    const filteredUsers = useMemo(() => {
        return users.filter((user) => {
            if (statusFilter === 'active' && !user.is_active) return false;
            if (statusFilter === 'inactive' && user.is_active) return false;
            if (roleFilter !== 'all' && user.role?.name !== roleFilter)
                return false;

            if (search.trim()) {
                const q = search.toLowerCase().trim();
                const matchName = user.name.toLowerCase().includes(q);
                const matchUsername = user.username.toLowerCase().includes(q);
                const matchEmail = user.email
                    ? user.email.toLowerCase().includes(q)
                    : false;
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

    const activeCount = useMemo(
        () => users.filter((user) => user.is_active).length,
        [users],
    );
    const inactiveCount = users.length - activeCount;
    const mustChangePasswordCount = useMemo(
        () => users.filter((user) => user.must_change_password).length,
        [users],
    );
    const shareOfTotal = (value: number) =>
        users.length > 0 ? Math.round((value / users.length) * 100) : 0;
    const activeFilterCount = [statusFilter, roleFilter].filter(
        (value) => value !== 'all',
    ).length;

    const summaryItems: {
        key: string;
        filterKey?: 'active' | 'inactive';
        label: string;
        value: number;
        note: string;
        dot: string;
        tip: string;
    }[] = [
        {
            key: 'total',
            label: 'Total Pengguna',
            value: users.length,
            note: activeCount + ' aktif · ' + inactiveCount + ' nonaktif',
            dot: 'bg-sky-500',
            tip: 'Jumlah seluruh akun pengguna yang terdaftar.',
        },
        {
            key: 'active',
            filterKey: 'active',
            label: 'Akun Aktif',
            value: activeCount,
            note: shareOfTotal(activeCount) + '% dari total',
            dot: 'bg-emerald-500',
            tip: 'Akun yang dapat login dan menggunakan sistem. Klik untuk memfilter status.',
        },
        {
            key: 'inactive',
            filterKey: 'inactive',
            label: 'Akun Nonaktif',
            value: inactiveCount,
            note: shareOfTotal(inactiveCount) + '% dari total',
            dot: 'bg-slate-400',
            tip: 'Akun yang dinonaktifkan dan tidak dapat login. Klik untuk memfilter status.',
        },
        {
            key: 'must_change',
            label: 'Perlu Ganti Password',
            value: mustChangePasswordCount,
            note: shareOfTotal(mustChangePasswordCount) + '% dari total',
            dot: 'bg-amber-500',
            tip: 'Akun yang belum mengganti password awal atau sementara.',
        },
    ];

    const handleToggleStatus = (user: UserRow) => {
        const isSelf = user.id === auth.user?.id;
        if (isSelf) return;

        const isLastAdmin =
            user.is_active &&
            user.role?.name === 'admin' &&
            activeAdminCount <= 1;
        if (isLastAdmin) return;

        if (user.is_active) {
            if (
                !confirm(
                    `Nonaktifkan akun "${user.name}"? Sesi aktif pengguna ini akan dicabut.`,
                )
            ) {
                return;
            }
        }

        router.patch(
            `/users/${user.id}/toggle-status`,
            {},
            {
                preserveScroll: true,
            },
        );
    };

    const handleResetPassword = (user: UserRow) => {
        router.post(`/users/${user.id}/reset-password`);
    };

    const destroyUser = (user: UserRow) => {
        router.delete(`/users/${user.id}`);
    };

    const renderToggle = (user: UserRow) => {
        const isSelf = user.id === auth.user?.id;
        const isLastActiveAdmin =
            user.is_active &&
            user.role?.name === 'admin' &&
            activeAdminCount <= 1;
        const toggleDisabled = isSelf || isLastActiveAdmin;
        const toggleTooltipText = isSelf
            ? 'Tidak dapat mengubah status akun sendiri'
            : isLastActiveAdmin
              ? 'Tidak dapat menonaktifkan admin aktif terakhir'
              : user.is_active
                ? 'Klik untuk menonaktifkan akun'
                : 'Klik untuk mengaktifkan akun';

        return (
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
                <TooltipContent>{toggleTooltipText}</TooltipContent>
            </Tooltip>
        );
    };

    const renderPasswordBadge = (user: UserRow) =>
        user.must_change_password ? (
            <Tooltip>
                <TooltipTrigger asChild>
                    <Badge
                        variant="outline"
                        className="cursor-default rounded-full border-amber-500/25 bg-amber-500/10 px-1.5 py-0 text-[10px] font-medium text-amber-600 hover:bg-amber-500/15 dark:text-amber-400"
                    >
                        <KeyRound className="mr-1 size-3" />
                        Ganti password
                    </Badge>
                </TooltipTrigger>
                <TooltipContent>
                    Pengguna belum mengganti password awal atau sementara
                </TooltipContent>
            </Tooltip>
        ) : null;

    const renderActions = (user: UserRow) => (
        <>
            <Tooltip>
                <TooltipTrigger asChild>
                    <Button
                        variant="ghost"
                        size="icon"
                        aria-label={'Lihat detail akun ' + user.name}
                        className="size-8 text-sky-600 hover:bg-sky-500/10 hover:text-sky-700"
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
                        aria-label={'Reset password ' + user.name}
                        onClick={() => handleResetPassword(user)}
                        className="size-8 text-amber-600 hover:bg-amber-500/10 hover:text-amber-700"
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
                        aria-label={'Ubah ' + user.name}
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
        </>
    );

    return (
        <>
            <Head title="Pengguna" />

            <div className="flex min-w-0 flex-1 flex-col gap-4 p-3 sm:p-4 md:p-5">
                <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
                    <div className="min-w-0 flex-1">
                        <h1 className="text-xl font-semibold tracking-tight sm:text-2xl">
                            <MaskReveal>Pengguna</MaskReveal>
                        </h1>
                        <p className="mt-1 max-w-[75ch] text-xs leading-relaxed text-muted-foreground sm:text-sm">
                            Akun staf sekolah, guru pembimbing, dan pembimbing
                            lapangan.
                        </p>
                    </div>

                    {canManage && (
                        <Tooltip>
                            <TooltipTrigger asChild>
                                <Button
                                    type="button"
                                    size="icon"
                                    className="size-8"
                                    aria-label="Tambah Pengguna"
                                    onClick={() => setCreateDialogOpen(true)}
                                >
                                    <Plus className="size-4" />
                                </Button>
                            </TooltipTrigger>
                            <TooltipContent>Tambah Pengguna</TooltipContent>
                        </Tooltip>
                    )}
                </div>

                <GeneratedPasswordBanner />

                <Card className="gap-0 overflow-hidden rounded-xl border border-border bg-card py-0 shadow-xs">
                    <div className="bg-muted px-3.5 py-3.5 sm:px-4">
                        <ul
                            aria-label="Ringkasan pengguna"
                            className="grid grid-cols-2 gap-x-3 gap-y-3 min-[480px]:grid-cols-4 sm:gap-x-4"
                        >
                            {summaryItems.map((item) => {
                                const filterKey = item.filterKey;
                                const content = (
                                    <>
                                        <span className="flex min-w-0 items-center gap-1.5 text-[11px] font-medium text-muted-foreground">
                                            <span
                                                className={cn(
                                                    'size-1.5 shrink-0 rounded-full',
                                                    item.dot,
                                                )}
                                                aria-hidden="true"
                                            />
                                            <span className="min-w-0">
                                                {item.label}
                                            </span>
                                        </span>
                                        <span className="mt-1 flex min-w-0 flex-wrap items-baseline gap-x-1.5">
                                            <span className="text-xl leading-none font-semibold tracking-tight text-foreground tabular-nums sm:text-2xl">
                                                {item.value}
                                            </span>
                                            <span className="text-[11px] text-muted-foreground">
                                                akun
                                            </span>
                                        </span>
                                        <span className="mt-1 block text-[11px] leading-snug text-muted-foreground tabular-nums">
                                            {item.note}
                                        </span>
                                    </>
                                );

                                return (
                                    <li key={item.key} className="min-w-0">
                                        <Tooltip>
                                            <TooltipTrigger asChild>
                                                {filterKey ? (
                                                    <button
                                                        type="button"
                                                        aria-pressed={
                                                            statusFilter ===
                                                            filterKey
                                                        }
                                                        onClick={() =>
                                                            setStatusFilter(
                                                                statusFilter ===
                                                                    filterKey
                                                                    ? 'all'
                                                                    : filterKey,
                                                            )
                                                        }
                                                        className={cn(
                                                            '-mx-1.5 -my-1 flex h-[calc(100%+0.5rem)] w-[calc(100%+0.75rem)] flex-col rounded-lg px-1.5 py-1 text-left transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring/50',
                                                            statusFilter ===
                                                                filterKey
                                                                ? 'bg-background shadow-xs ring-1 ring-border'
                                                                : 'hover:bg-background/50',
                                                        )}
                                                    >
                                                        {content}
                                                    </button>
                                                ) : (
                                                    <div
                                                        tabIndex={0}
                                                        className="-mx-1.5 -my-1 flex h-[calc(100%+0.5rem)] w-[calc(100%+0.75rem)] cursor-help flex-col rounded-lg px-1.5 py-1 focus-visible:ring-2 focus-visible:ring-ring/50 focus-visible:outline-none"
                                                    >
                                                        {content}
                                                    </div>
                                                )}
                                            </TooltipTrigger>
                                            <TooltipContent
                                                side="top"
                                                className="max-w-xs"
                                            >
                                                {item.tip}
                                            </TooltipContent>
                                        </Tooltip>
                                    </li>
                                );
                            })}
                        </ul>
                    </div>

                    <Collapsible
                        open={filterOpen}
                        onOpenChange={setFilterPanel}
                    >
                        <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2 px-3.5 pt-3 pb-2.5 sm:px-4">
                            <p className="text-[11px] text-muted-foreground sm:text-xs">
                                <span className="font-medium text-foreground tabular-nums">
                                    {filteredUsers.length}
                                </span>{' '}
                                pengguna
                            </p>
                            <div className="flex min-w-0 flex-1 basis-56 items-center gap-2 sm:flex-none sm:basis-auto">
                                <div className="relative min-w-0 flex-1 sm:w-56 sm:flex-none">
                                    <Search
                                        className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground"
                                        aria-hidden="true"
                                    />
                                    <Input
                                        value={search}
                                        onChange={(e) =>
                                            setSearch(e.target.value)
                                        }
                                        aria-label="Cari pengguna"
                                        placeholder="Cari pengguna..."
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

                                <CollapsibleTrigger asChild>
                                    <Button
                                        type="button"
                                        variant="ghost"
                                        size="sm"
                                        className="h-8 shrink-0 gap-1 px-2 text-xs text-muted-foreground hover:text-foreground"
                                    >
                                        <Filter
                                            className="size-3.5"
                                            aria-hidden="true"
                                        />
                                        Filter
                                        {activeFilterCount > 0 && (
                                            <Badge
                                                variant="secondary"
                                                className="h-4 min-w-4 justify-center px-1 text-[10px] tabular-nums"
                                            >
                                                {activeFilterCount}
                                            </Badge>
                                        )}
                                        <ChevronDown
                                            aria-hidden="true"
                                            className={cn(
                                                'size-3.5 transition-transform motion-reduce:transition-none',
                                                filterOpen && 'rotate-180',
                                            )}
                                        />
                                    </Button>
                                </CollapsibleTrigger>
                            </div>
                        </div>

                        <CollapsibleContent className="overflow-hidden data-[state=closed]:animate-collapsible-up data-[state=open]:animate-collapsible-down motion-reduce:animate-none">
                            <div className="grid grid-cols-2 gap-2.5 px-3.5 pb-3 sm:max-w-md sm:gap-3 sm:px-4">
                                <div className="min-w-0 space-y-1">
                                    <label
                                        htmlFor="users-filter-role"
                                        className="text-[11px] font-medium text-muted-foreground"
                                    >
                                        Peran
                                    </label>
                                    <Select
                                        value={roleFilter}
                                        onValueChange={setRoleFilter}
                                    >
                                        <SelectTrigger
                                            id="users-filter-role"
                                            className="w-full gap-1 px-2 text-xs min-[380px]:gap-2 min-[380px]:px-3 min-[380px]:text-sm"
                                        >
                                            <SelectValue placeholder="Semua Peran" />
                                        </SelectTrigger>
                                        <SelectContent>
                                            <SelectItem value="all">
                                                Semua Peran
                                            </SelectItem>
                                            {availableRoles.map((role) => (
                                                <SelectItem
                                                    key={role.name}
                                                    value={role.name}
                                                >
                                                    {role.label}
                                                </SelectItem>
                                            ))}
                                        </SelectContent>
                                    </Select>
                                </div>

                                <div className="min-w-0 space-y-1">
                                    <label
                                        htmlFor="users-filter-status"
                                        className="text-[11px] font-medium text-muted-foreground"
                                    >
                                        Status
                                    </label>
                                    <Select
                                        value={statusFilter}
                                        onValueChange={(val) =>
                                            setStatusFilter(
                                                val as
                                                    | 'all'
                                                    | 'active'
                                                    | 'inactive',
                                            )
                                        }
                                    >
                                        <SelectTrigger
                                            id="users-filter-status"
                                            className="w-full gap-1 px-2 text-xs min-[380px]:gap-2 min-[380px]:px-3 min-[380px]:text-sm"
                                        >
                                            <SelectValue placeholder="Semua Status" />
                                        </SelectTrigger>
                                        <SelectContent>
                                            <SelectItem value="all">
                                                Semua Status
                                            </SelectItem>
                                            <SelectItem value="active">
                                                Aktif
                                            </SelectItem>
                                            <SelectItem value="inactive">
                                                Nonaktif
                                            </SelectItem>
                                        </SelectContent>
                                    </Select>
                                </div>

                                {activeFilterCount > 0 && (
                                    <div className="col-span-2 flex justify-end">
                                        <Button
                                            type="button"
                                            variant="ghost"
                                            size="sm"
                                            onClick={resetFilters}
                                            className="h-7 gap-1 px-2 text-xs text-muted-foreground hover:text-foreground"
                                        >
                                            <RotateCcw
                                                className="size-3.5"
                                                aria-hidden="true"
                                            />
                                            Atur ulang filter
                                        </Button>
                                    </div>
                                )}
                            </div>
                        </CollapsibleContent>
                    </Collapsible>

                    {filteredUsers.length === 0 ? (
                        <Empty className="gap-3 rounded-none border-0 px-4 py-10 md:py-12">
                            <EmptyHeader>
                                <EmptyMedia variant="icon">
                                    {users.length === 0 ? (
                                        <Users />
                                    ) : (
                                        <Search />
                                    )}
                                </EmptyMedia>
                                <EmptyTitle className="text-base">
                                    {users.length === 0
                                        ? 'Belum ada pengguna'
                                        : 'Tidak ada hasil'}
                                </EmptyTitle>
                                <EmptyDescription className="text-xs leading-relaxed sm:text-sm">
                                    {users.length === 0
                                        ? 'Tambahkan akun staf, guru pembimbing, atau admin pertama.'
                                        : 'Tidak ada pengguna yang cocok dengan pencarian atau filter.'}
                                </EmptyDescription>
                            </EmptyHeader>
                            {users.length === 0 ? (
                                canManage && (
                                    <EmptyContent>
                                        <Tooltip>
                                            <TooltipTrigger asChild>
                                                <Button
                                                    size="icon"
                                                    className="size-8"
                                                    aria-label="Tambah Pengguna"
                                                    onClick={() =>
                                                        setCreateDialogOpen(
                                                            true,
                                                        )
                                                    }
                                                >
                                                    <Plus className="size-4" />
                                                </Button>
                                            </TooltipTrigger>
                                            <TooltipContent>
                                                Tambah Pengguna
                                            </TooltipContent>
                                        </Tooltip>
                                    </EmptyContent>
                                )
                            ) : (
                                <EmptyContent>
                                    <Button
                                        variant="ghost"
                                        size="sm"
                                        onClick={resetFilters}
                                    >
                                        <RotateCcw
                                            className="size-3.5"
                                            aria-hidden="true"
                                        />
                                        Reset filter
                                    </Button>
                                </EmptyContent>
                            )}
                        </Empty>
                    ) : (
                        <>
                            <div className="hidden lg:block">
                                <Table className="table-fixed text-[13px]">
                                    <caption className="sr-only">
                                        Daftar pengguna
                                    </caption>
                                    <colgroup>
                                        {canManage ? (
                                            <>
                                                <col className="w-[19%]" />
                                                <col className="w-[11%]" />
                                                <col className="w-[21%]" />
                                                <col className="w-[22%]" />
                                                <col className="w-[27%]" />
                                            </>
                                        ) : (
                                            <>
                                                <col className="w-[26%]" />
                                                <col className="w-[16%]" />
                                                <col className="w-[28%]" />
                                                <col className="w-[30%]" />
                                            </>
                                        )}
                                    </colgroup>
                                    <TableHeader>
                                        <TableRow className="border-b-0! bg-muted/40 hover:bg-muted/40">
                                            <TableHead className="h-8 pr-2 pl-4 text-xs">
                                                Pengguna
                                            </TableHead>
                                            <TableHead className="h-8 px-2.5 text-xs">
                                                Username
                                            </TableHead>
                                            <TableHead className="h-8 px-2.5 text-xs">
                                                Peran &amp; Penempatan
                                            </TableHead>
                                            <TableHead className="h-8 px-2.5 text-xs">
                                                Status Akun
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
                                        {filteredUsers.map((user) => (
                                            <TableRow
                                                key={user.id}
                                                className="border-b-0 transition-colors hover:bg-muted/40"
                                            >
                                                <TableCell className="py-2.5 pr-2 pl-4">
                                                    <div className="flex items-center gap-2.5">
                                                        <UserAvatar
                                                            user={{
                                                                name: user.name,
                                                            }}
                                                            photoOnly
                                                            className="size-8 shrink-0"
                                                        />
                                                        <div className="min-w-0">
                                                            <div
                                                                className="font-medium break-words"
                                                                title={
                                                                    user.name
                                                                }
                                                            >
                                                                {user.name}
                                                            </div>
                                                            <div
                                                                className="truncate text-xs text-muted-foreground"
                                                                title={
                                                                    user.email ||
                                                                    '-'
                                                                }
                                                            >
                                                                {user.email ||
                                                                    '-'}
                                                            </div>
                                                        </div>
                                                    </div>
                                                </TableCell>
                                                <TableCell className="px-2.5 py-2.5">
                                                    <span
                                                        className="block font-mono text-xs font-medium break-words"
                                                        title={user.username}
                                                    >
                                                        {user.username}
                                                    </span>
                                                </TableCell>
                                                <TableCell className="px-2.5 py-2.5 whitespace-normal">
                                                    <div className="flex items-center gap-1.5 text-sm font-medium">
                                                        <Shield className="size-3.5 shrink-0 text-muted-foreground" />
                                                        <span className="break-words">
                                                            {user.role?.label ??
                                                                '-'}
                                                        </span>
                                                    </div>
                                                    {user.place && (
                                                        <div className="mt-0.5 flex items-center gap-1.5 text-xs text-muted-foreground">
                                                            <Building2 className="size-3.5 shrink-0" />
                                                            <span
                                                                className="break-words"
                                                                title={
                                                                    user.place
                                                                        .name
                                                                }
                                                            >
                                                                {
                                                                    user.place
                                                                        .name
                                                                }
                                                            </span>
                                                        </div>
                                                    )}
                                                </TableCell>
                                                <TableCell className="px-2.5 py-2.5 whitespace-normal">
                                                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                                                        {canManage &&
                                                            renderToggle(user)}
                                                        <StatusBadge
                                                            status={
                                                                user.is_active
                                                                    ? 'active'
                                                                    : 'inactive'
                                                            }
                                                            label={
                                                                user.is_active
                                                                    ? 'Aktif'
                                                                    : 'Nonaktif'
                                                            }
                                                            showDot={false}
                                                        />
                                                        {renderPasswordBadge(
                                                            user,
                                                        )}
                                                    </div>
                                                </TableCell>
                                                {canManage && (
                                                    <TableCell className="py-2.5 pr-4 pl-2.5 text-right whitespace-normal">
                                                        <div className="flex flex-wrap items-center justify-end gap-1">
                                                            {renderActions(
                                                                user,
                                                            )}
                                                        </div>
                                                    </TableCell>
                                                )}
                                            </TableRow>
                                        ))}
                                    </TableBody>
                                </Table>
                            </div>

                            <ul className="grid gap-2 px-3 pb-3 sm:grid-cols-2 lg:hidden">
                                {filteredUsers.map((user) => (
                                    <li
                                        key={user.id}
                                        className="min-w-0 rounded-lg bg-muted p-3"
                                    >
                                        <div className="flex items-start gap-2.5">
                                            <UserAvatar
                                                user={{
                                                    name: user.name,
                                                }}
                                                photoOnly
                                                className="size-9 shrink-0"
                                            />
                                            <div className="min-w-0 flex-1">
                                                <div className="flex flex-wrap items-start justify-between gap-x-2 gap-y-1">
                                                    <div className="min-w-0">
                                                        <p className="text-sm leading-snug font-medium break-words">
                                                            {user.name}
                                                        </p>
                                                        <p
                                                            className="mt-0.5 truncate text-xs text-muted-foreground"
                                                            title={
                                                                user.email ||
                                                                '-'
                                                            }
                                                        >
                                                            {user.email || '-'}
                                                        </p>
                                                    </div>
                                                    <StatusBadge
                                                        status={
                                                            user.is_active
                                                                ? 'active'
                                                                : 'inactive'
                                                        }
                                                        label={
                                                            user.is_active
                                                                ? 'Aktif'
                                                                : 'Nonaktif'
                                                        }
                                                        showDot={false}
                                                        className="shrink-0"
                                                    />
                                                </div>
                                                <dl className="mt-2 grid grid-cols-2 gap-x-3 gap-y-2 text-xs">
                                                    <div className="min-w-0">
                                                        <dt className="text-[11px] font-medium text-muted-foreground">
                                                            Username
                                                        </dt>
                                                        <dd
                                                            className="mt-0.5 font-mono font-medium break-words"
                                                            title={
                                                                user.username
                                                            }
                                                        >
                                                            {user.username}
                                                        </dd>
                                                    </div>
                                                    <div className="min-w-0">
                                                        <dt className="text-[11px] font-medium text-muted-foreground">
                                                            Peran
                                                        </dt>
                                                        <dd className="mt-0.5 flex items-center gap-1 font-medium">
                                                            <Shield className="size-3 shrink-0 text-muted-foreground" />
                                                            <span className="break-words">
                                                                {user.role
                                                                    ?.label ??
                                                                    '-'}
                                                            </span>
                                                        </dd>
                                                    </div>
                                                    {user.place && (
                                                        <div className="col-span-2 min-w-0">
                                                            <dt className="text-[11px] font-medium text-muted-foreground">
                                                                Tempat
                                                            </dt>
                                                            <dd className="mt-0.5 flex items-start gap-1.5">
                                                                <Building2 className="mt-0.5 size-3 shrink-0 text-muted-foreground" />
                                                                <span
                                                                    className="break-words"
                                                                    title={
                                                                        user
                                                                            .place
                                                                            .name
                                                                    }
                                                                >
                                                                    {
                                                                        user
                                                                            .place
                                                                            .name
                                                                    }
                                                                </span>
                                                            </dd>
                                                        </div>
                                                    )}
                                                </dl>
                                                {user.must_change_password && (
                                                    <div className="mt-2">
                                                        {renderPasswordBadge(
                                                            user,
                                                        )}
                                                    </div>
                                                )}
                                            </div>
                                        </div>
                                        {canManage && (
                                            <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2">
                                                {renderToggle(user)}
                                                <div className="ml-auto flex flex-wrap items-center justify-end gap-1">
                                                    {renderActions(user)}
                                                </div>
                                            </div>
                                        )}
                                    </li>
                                ))}
                            </ul>
                        </>
                    )}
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
                    <DialogContent className="max-h-[calc(100dvh-2rem)] gap-0 overflow-y-auto border-0 bg-card p-0 shadow-xl motion-reduce:animate-none! sm:max-w-md [&>button]:hidden">
                        <DialogHeader className="gap-1.5 px-5 pt-5 pr-14 pb-4 text-left sm:px-6 sm:pt-6 sm:pr-16">
                            <DialogTitle className="text-base leading-tight font-semibold tracking-tight sm:text-lg">
                                Ubah pengguna
                            </DialogTitle>
                            <DialogDescription className="text-[13px] leading-relaxed">
                                Perbarui data akun {editingUser?.username}.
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
                        {editingUser && (
                            <div className="px-5 pb-5 sm:px-6 sm:pb-6">
                                <UserForm
                                    key={editingUser.id}
                                    user={editingUser}
                                    roles={roles}
                                    places={places}
                                    isSelf={editingUser.id === auth.user?.id}
                                    modal
                                    onSuccess={() => setEditingUser(null)}
                                    onCancel={() => setEditingUser(null)}
                                />
                            </div>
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
