'use client';

import { useState } from 'react';
import { Copy, Key, User, Xmark } from 'iconoir-react';
import {
    Dialog,
    DialogClose,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { StatusBadge } from '@/components/kokonutui/status-badge';
import { UserAvatar } from '@/components/user-avatar';

export interface AccountDetailData {
    name: string;
    avatar?: string | null;
    username: string;
    email?: string | null;
    role?: string | null;
    is_active: boolean;
    must_change_password?: boolean;
    place?: string | null;
    created_at?: string | null;
    // Khusus data siswa
    nisn?: string;
    nis?: string | null;
    gender?: 'L' | 'P';
    phone?: string | null;
    classroom?: string;
    major?: string;
    academic_year?: string;
    placements?: Array<{
        id: number;
        status: string;
        start_date?: string;
        end_date?: string;
        place?: { id: number; name: string };
        teacher?: { id: number; name: string } | null;
        supervisor?: { id: number; name: string } | null;
    }>;
}

interface AccountDetailDialogProps {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    account: AccountDetailData | null;
}

function CopyRow({
    label,
    value,
    mono = false,
    onCopy,
    copied,
}: {
    label: string;
    value: string;
    mono?: boolean;
    onCopy: () => void;
    copied: boolean;
}) {
    return (
        <div className="flex items-center justify-between gap-4 py-3">
            <div className="min-w-0">
                <p className="text-[11px] font-medium text-muted-foreground">
                    {label}
                </p>
                <p
                    className={`mt-0.5 truncate text-sm text-foreground select-all ${mono ? 'font-mono' : 'font-medium'}`}
                    title={value}
                >
                    {value}
                </p>
            </div>
            <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={onCopy}
                className="h-8 shrink-0 gap-1.5 px-2.5 text-xs text-muted-foreground hover:text-foreground"
            >
                <Copy className="size-3.5" aria-hidden="true" />
                {copied ? 'Tersalin' : 'Salin'}
                <span className="sr-only"> {value}</span>
            </Button>
        </div>
    );
}

export function AccountDetailDialog({
    open,
    onOpenChange,
    account,
}: AccountDetailDialogProps) {
    const [copiedField, setCopiedField] = useState<string | null>(null);

    if (!account) return null;

    const copyToClipboard = async (text: string, fieldName: string) => {
        try {
            await navigator.clipboard.writeText(text);
            setCopiedField(fieldName);
            setTimeout(() => setCopiedField(null), 2000);
        } catch {
            // Fallback jika clipboard API gagal
        }
    };

    const isStudent = Boolean(
        account.nisn || account.classroom || account.major,
    );

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="flex max-h-[calc(100dvh-2rem)] flex-col gap-0 overflow-hidden border border-border/60 bg-card p-0 shadow-sm motion-reduce:animate-none! sm:max-w-[480px] [&>button]:hidden">
                <DialogHeader className="shrink-0 gap-0 px-5 py-4 pr-14 text-left sm:px-6">
                    <div className="flex items-center gap-3">
                        <UserAvatar
                            photoOnly
                            user={{
                                name: account.name,
                                avatar: account.avatar,
                            }}
                            className="size-10 shrink-0"
                        />
                        <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-2">
                                <DialogTitle className="min-w-0 truncate text-base leading-tight font-semibold tracking-tight">
                                    {account.name}
                                </DialogTitle>
                                <StatusBadge
                                    status={
                                        account.is_active
                                            ? 'active'
                                            : 'inactive'
                                    }
                                    label={
                                        account.is_active ? 'Aktif' : 'Nonaktif'
                                    }
                                    showDot={false}
                                    className="shrink-0"
                                />
                            </div>
                            <DialogDescription className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-muted-foreground">
                                <span className="font-mono">
                                    @{account.username}
                                </span>
                                <span
                                    aria-hidden="true"
                                    className="text-border"
                                >
                                    •
                                </span>
                                <span>
                                    {account.role ||
                                        (isStudent
                                            ? 'Peserta PKL'
                                            : 'Pengguna')}
                                </span>
                            </DialogDescription>
                        </div>
                    </div>

                    <DialogClose asChild>
                        <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            aria-label="Tutup dialog"
                            className="absolute top-3 right-3 size-8 rounded-md text-muted-foreground hover:bg-accent hover:text-foreground sm:top-3.5 sm:right-4"
                        >
                            <Xmark className="size-4" aria-hidden="true" />
                        </Button>
                    </DialogClose>
                </DialogHeader>

                <div className="min-h-0 flex-1 overflow-y-auto px-5 pb-5 sm:px-6 sm:pb-6">
                    <div className="space-y-5">
                        {account.place && (
                            <section className="space-y-1">
                                <p className="text-[11px] font-medium tracking-wide text-muted-foreground uppercase">
                                    Tempat PKL
                                </p>
                                <p className="text-sm font-medium text-foreground">
                                    {account.place}
                                </p>
                            </section>
                        )}

                        <section className="space-y-2">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                                <div className="flex items-center gap-2">
                                    <Key
                                        className="size-3.5 text-muted-foreground"
                                        aria-hidden="true"
                                    />
                                    <h3 className="text-[11px] font-semibold tracking-wide text-muted-foreground uppercase">
                                        Kredensial Login
                                    </h3>
                                </div>
                                {account.must_change_password ? (
                                    <Badge
                                        variant="outline"
                                        className="rounded-full border-amber-500/25 bg-amber-500/10 px-2 py-0 text-[10px] font-medium text-amber-700 dark:text-amber-400"
                                    >
                                        Wajib ubah password
                                    </Badge>
                                ) : null}
                            </div>

                            <div className="divide-y divide-border/60 border-y border-border/60">
                                <CopyRow
                                    label="Username / Akun"
                                    value={account.username}
                                    mono
                                    onCopy={() =>
                                        copyToClipboard(
                                            account.username,
                                            'username',
                                        )
                                    }
                                    copied={copiedField === 'username'}
                                />
                                {account.email && (
                                    <CopyRow
                                        label="Email"
                                        value={account.email}
                                        onCopy={() =>
                                            copyToClipboard(
                                                account.email!,
                                                'email',
                                            )
                                        }
                                        copied={copiedField === 'email'}
                                    />
                                )}
                            </div>
                        </section>

                        {isStudent && (
                            <section className="space-y-2">
                                <div className="flex items-center gap-2">
                                    <User
                                        className="size-3.5 text-muted-foreground"
                                        aria-hidden="true"
                                    />
                                    <h3 className="text-[11px] font-semibold tracking-wide text-muted-foreground uppercase">
                                        Profil Peserta
                                    </h3>
                                </div>

                                <dl className="grid grid-cols-2 gap-x-4 gap-y-3 text-sm">
                                    <div className="min-w-0">
                                        <dt className="text-[11px] font-medium text-muted-foreground">
                                            NISN
                                        </dt>
                                        <dd className="mt-0.5 font-mono font-medium break-words text-foreground">
                                            {account.nisn || '-'}
                                        </dd>
                                    </div>
                                    <div className="min-w-0">
                                        <dt className="text-[11px] font-medium text-muted-foreground">
                                            NIS
                                        </dt>
                                        <dd className="mt-0.5 font-mono font-medium break-words text-foreground">
                                            {account.nis || '-'}
                                        </dd>
                                    </div>
                                    <div className="min-w-0">
                                        <dt className="text-[11px] font-medium text-muted-foreground">
                                            Kelas
                                        </dt>
                                        <dd className="mt-0.5 font-medium break-words text-foreground">
                                            {account.classroom || '-'}
                                        </dd>
                                    </div>
                                    <div className="min-w-0">
                                        <dt className="text-[11px] font-medium text-muted-foreground">
                                            Jurusan
                                        </dt>
                                        <dd className="mt-0.5 font-medium break-words text-foreground">
                                            {account.major || '-'}
                                        </dd>
                                    </div>
                                    <div className="min-w-0">
                                        <dt className="text-[11px] font-medium text-muted-foreground">
                                            Tahun Ajaran
                                        </dt>
                                        <dd className="mt-0.5 font-medium break-words text-foreground">
                                            {account.academic_year || '-'}
                                        </dd>
                                    </div>
                                    <div className="min-w-0">
                                        <dt className="text-[11px] font-medium text-muted-foreground">
                                            Jenis Kelamin
                                        </dt>
                                        <dd className="mt-0.5 font-medium break-words text-foreground">
                                            {account.gender
                                                ? account.gender === 'L'
                                                    ? 'Laki-laki'
                                                    : 'Perempuan'
                                                : '-'}
                                        </dd>
                                    </div>
                                    {account.phone && (
                                        <div className="col-span-2 flex items-center justify-between gap-4">
                                            <div className="min-w-0">
                                                <dt className="text-[11px] font-medium text-muted-foreground">
                                                    Nomor Telepon
                                                </dt>
                                                <dd className="mt-0.5 font-mono font-medium break-words text-foreground">
                                                    {account.phone}
                                                </dd>
                                            </div>
                                            <Button
                                                type="button"
                                                variant="ghost"
                                                size="sm"
                                                onClick={() =>
                                                    copyToClipboard(
                                                        account.phone!,
                                                        'phone',
                                                    )
                                                }
                                                className="h-8 shrink-0 gap-1.5 px-2.5 text-xs text-muted-foreground hover:text-foreground"
                                            >
                                                <Copy
                                                    className="size-3.5"
                                                    aria-hidden="true"
                                                />
                                                {copiedField === 'phone'
                                                    ? 'Tersalin'
                                                    : 'Salin'}
                                                <span className="sr-only">
                                                    {' '}
                                                    {account.phone}
                                                </span>
                                            </Button>
                                        </div>
                                    )}
                                </dl>
                            </section>
                        )}

                        {isStudent && (
                            <section className="space-y-2">
                                <h3 className="text-[11px] font-semibold tracking-wide text-muted-foreground uppercase">
                                    Riwayat Penempatan PKL
                                </h3>

                                {account.placements &&
                                account.placements.length > 0 ? (
                                    <ul className="divide-y divide-border/60 border-y border-border/60">
                                        {account.placements.map((plc) => (
                                            <li
                                                key={plc.id}
                                                className="space-y-1.5 py-3 text-sm"
                                            >
                                                <div className="flex items-start justify-between gap-3">
                                                    <span className="min-w-0 font-medium break-words text-foreground">
                                                        {plc.place?.name ??
                                                            'Tempat PKL'}
                                                    </span>
                                                    <StatusBadge
                                                        status={
                                                            plc.status ===
                                                            'aktif'
                                                                ? 'active'
                                                                : plc.status ===
                                                                    'diajukan'
                                                                  ? 'warning'
                                                                  : plc.status ===
                                                                      'selesai'
                                                                    ? 'inactive'
                                                                    : 'danger'
                                                        }
                                                        label={
                                                            plc.status ===
                                                            'aktif'
                                                                ? 'Aktif'
                                                                : plc.status ===
                                                                    'diajukan'
                                                                  ? 'Diajukan'
                                                                  : plc.status ===
                                                                      'selesai'
                                                                    ? 'Selesai'
                                                                    : 'Ditolak'
                                                        }
                                                        showDot={false}
                                                        className="shrink-0"
                                                    />
                                                </div>
                                                {plc.start_date &&
                                                    plc.end_date && (
                                                        <p className="text-xs text-muted-foreground">
                                                            Periode:{' '}
                                                            {plc.start_date} s/d{' '}
                                                            {plc.end_date}
                                                        </p>
                                                    )}
                                                {(plc.teacher?.name ||
                                                    plc.supervisor?.name) && (
                                                    <div className="flex flex-wrap gap-x-3 gap-y-0.5 text-xs text-muted-foreground">
                                                        {plc.teacher?.name && (
                                                            <span>
                                                                Guru:{' '}
                                                                {
                                                                    plc.teacher
                                                                        .name
                                                                }
                                                            </span>
                                                        )}
                                                        {plc.supervisor
                                                            ?.name && (
                                                            <span>
                                                                Pembimbing:{' '}
                                                                {
                                                                    plc
                                                                        .supervisor
                                                                        .name
                                                                }
                                                            </span>
                                                        )}
                                                    </div>
                                                )}
                                            </li>
                                        ))}
                                    </ul>
                                ) : (
                                    <p className="py-3 text-sm text-muted-foreground">
                                        Belum memiliki riwayat penempatan
                                        magang.
                                    </p>
                                )}
                            </section>
                        )}
                    </div>
                </div>
            </DialogContent>
        </Dialog>
    );
}
