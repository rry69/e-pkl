'use client';

import { AlertCircle, Check, X } from 'lucide-react';
import { useState } from 'react';
import {
    Dialog,
    DialogClose,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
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
            <DialogContent className="max-h-[calc(100dvh-2rem)] gap-0 overflow-y-auto border-0 bg-card p-0 shadow-xl motion-reduce:animate-none! sm:max-w-md [&>button]:hidden">
                <DialogHeader className="gap-1.5 px-5 pt-5 pr-14 pb-4 text-left sm:px-6 sm:pt-6 sm:pr-16">
                    <div className="flex items-center gap-3">
                        <UserAvatar
                            photoOnly
                            user={{
                                name: account.name,
                                avatar: account.avatar,
                            }}
                            className="size-11 shrink-0"
                        />
                        <div className="min-w-0 flex-1 space-y-1">
                            <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                                <DialogTitle className="min-w-0 truncate text-base leading-tight font-semibold tracking-tight sm:text-lg">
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
                            <DialogDescription className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-muted-foreground">
                                <span className="font-mono">
                                    @{account.username}
                                </span>
                                <span aria-hidden="true">•</span>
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
                            className="absolute top-2 right-2 size-11 rounded-lg text-muted-foreground hover:bg-accent hover:text-foreground sm:top-3 sm:right-3 sm:size-9"
                        >
                            <X className="size-4" aria-hidden="true" />
                        </Button>
                    </DialogClose>
                </DialogHeader>

                <div className="space-y-4 px-5 pb-5 sm:px-6 sm:pb-6">
                    {account.place && (
                        <p className="text-[13px] leading-relaxed text-muted-foreground">
                            Tempat PKL:{' '}
                            <span className="font-medium text-foreground">
                                {account.place}
                            </span>
                        </p>
                    )}

                    {/* Kredensial Login */}
                    <section className="space-y-2">
                        <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
                            <h3 className="text-[11px] font-semibold tracking-wide text-muted-foreground uppercase">
                                Kredensial Login
                            </h3>
                            {account.must_change_password ? (
                                <span className="inline-flex items-center gap-1 text-[11px] font-medium text-amber-700 dark:text-amber-300">
                                    <AlertCircle
                                        className="size-3 shrink-0"
                                        aria-hidden="true"
                                    />
                                    Wajib Ubah Password
                                </span>
                            ) : (
                                <span className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-700 dark:text-emerald-300">
                                    <Check
                                        className="size-3 shrink-0"
                                        aria-hidden="true"
                                    />
                                    Password Diatur
                                </span>
                            )}
                        </div>

                        <div className="space-y-2">
                            <div className="flex items-center justify-between gap-3 rounded-lg bg-muted/60 px-3 py-2.5">
                                <div className="min-w-0">
                                    <p className="text-[11px] text-muted-foreground">
                                        Username / Akun
                                    </p>
                                    <p className="truncate font-mono text-[13px] font-semibold text-foreground select-all">
                                        {account.username}
                                    </p>
                                </div>
                                <Button
                                    type="button"
                                    variant="outline"
                                    size="sm"
                                    onClick={() =>
                                        copyToClipboard(
                                            account.username,
                                            'username',
                                        )
                                    }
                                    className="h-10 shrink-0 px-3 text-xs sm:h-8"
                                >
                                    {copiedField === 'username'
                                        ? 'Tersalin'
                                        : 'Salin'}
                                    <span className="sr-only">
                                        {' '}
                                        {account.username}
                                    </span>
                                </Button>
                            </div>

                            {account.email && (
                                <div className="flex items-center justify-between gap-3 rounded-lg bg-muted/60 px-3 py-2.5">
                                    <div className="min-w-0">
                                        <p className="text-[11px] text-muted-foreground">
                                            Email
                                        </p>
                                        <p className="truncate text-xs font-medium text-foreground select-all">
                                            {account.email}
                                        </p>
                                    </div>
                                    <Button
                                        type="button"
                                        variant="outline"
                                        size="sm"
                                        onClick={() =>
                                            copyToClipboard(
                                                account.email!,
                                                'email',
                                            )
                                        }
                                        className="h-10 shrink-0 px-3 text-xs sm:h-8"
                                    >
                                        {copiedField === 'email'
                                            ? 'Tersalin'
                                            : 'Salin'}
                                        <span className="sr-only">
                                            {' '}
                                            {account.email}
                                        </span>
                                    </Button>
                                </div>
                            )}
                        </div>
                    </section>

                    {/* Profil Peserta */}
                    {isStudent && (
                        <section className="space-y-2">
                            <h3 className="text-[11px] font-semibold tracking-wide text-muted-foreground uppercase">
                                Profil Peserta
                            </h3>

                            <dl className="grid grid-cols-2 gap-x-3 gap-y-3 text-[13px]">
                                <div className="min-w-0">
                                    <dt className="text-[11px] font-medium text-muted-foreground">
                                        NISN
                                    </dt>
                                    <dd className="font-mono font-medium break-words text-foreground">
                                        {account.nisn || '-'}
                                    </dd>
                                </div>
                                <div className="min-w-0">
                                    <dt className="text-[11px] font-medium text-muted-foreground">
                                        NIS
                                    </dt>
                                    <dd className="font-mono font-medium break-words text-foreground">
                                        {account.nis || '-'}
                                    </dd>
                                </div>
                                <div className="min-w-0">
                                    <dt className="text-[11px] font-medium text-muted-foreground">
                                        Kelas
                                    </dt>
                                    <dd className="font-medium break-words text-foreground">
                                        {account.classroom || '-'}
                                    </dd>
                                </div>
                                <div className="min-w-0">
                                    <dt className="text-[11px] font-medium text-muted-foreground">
                                        Jurusan
                                    </dt>
                                    <dd className="font-medium break-words text-foreground">
                                        {account.major || '-'}
                                    </dd>
                                </div>
                                <div className="min-w-0">
                                    <dt className="text-[11px] font-medium text-muted-foreground">
                                        Tahun Ajaran
                                    </dt>
                                    <dd className="font-medium break-words text-foreground">
                                        {account.academic_year || '-'}
                                    </dd>
                                </div>
                                <div className="min-w-0">
                                    <dt className="text-[11px] font-medium text-muted-foreground">
                                        Jenis Kelamin
                                    </dt>
                                    <dd className="font-medium break-words text-foreground">
                                        {account.gender
                                            ? account.gender === 'L'
                                                ? 'Laki-laki'
                                                : 'Perempuan'
                                            : '-'}
                                    </dd>
                                </div>
                                {account.phone && (
                                    <div className="col-span-2 flex items-center justify-between gap-3">
                                        <div className="min-w-0">
                                            <dt className="text-[11px] font-medium text-muted-foreground">
                                                Nomor Telepon
                                            </dt>
                                            <dd className="font-mono font-medium break-words text-foreground">
                                                {account.phone}
                                            </dd>
                                        </div>
                                        <Button
                                            type="button"
                                            variant="outline"
                                            size="sm"
                                            onClick={() =>
                                                copyToClipboard(
                                                    account.phone!,
                                                    'phone',
                                                )
                                            }
                                            className="h-10 shrink-0 px-3 text-xs sm:h-8"
                                        >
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

                    {/* Riwayat Penempatan PKL */}
                    {isStudent && (
                        <section className="space-y-2">
                            <h3 className="text-[11px] font-semibold tracking-wide text-muted-foreground uppercase">
                                Riwayat Penempatan PKL
                            </h3>

                            {account.placements &&
                            account.placements.length > 0 ? (
                                <ul className="space-y-2">
                                    {account.placements.map((plc) => (
                                        <li
                                            key={plc.id}
                                            className="space-y-1 rounded-lg bg-muted/60 px-3 py-2.5 text-xs"
                                        >
                                            <div className="flex items-center justify-between gap-2">
                                                <span className="min-w-0 truncate text-[13px] font-semibold text-foreground">
                                                    {plc.place?.name ??
                                                        'Tempat PKL'}
                                                </span>
                                                <StatusBadge
                                                    status={
                                                        plc.status === 'aktif'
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
                                                        plc.status === 'aktif'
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
                                            {plc.start_date && plc.end_date && (
                                                <div className="text-[11px] text-muted-foreground">
                                                    Periode: {plc.start_date}{' '}
                                                    s/d {plc.end_date}
                                                </div>
                                            )}
                                            {(plc.teacher?.name ||
                                                plc.supervisor?.name) && (
                                                <div className="flex flex-wrap gap-x-3 gap-y-0.5 text-[11px] text-muted-foreground">
                                                    {plc.teacher?.name && (
                                                        <span>
                                                            Guru:{' '}
                                                            {plc.teacher.name}
                                                        </span>
                                                    )}
                                                    {plc.supervisor?.name && (
                                                        <span>
                                                            Pembimbing:{' '}
                                                            {
                                                                plc.supervisor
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
                                <p className="rounded-lg bg-muted/50 px-3 py-3 text-center text-xs text-muted-foreground">
                                    Belum memiliki riwayat penempatan magang
                                </p>
                            )}
                        </section>
                    )}
                </div>
            </DialogContent>
        </Dialog>
    );
}
