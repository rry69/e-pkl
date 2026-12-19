"use client";

import { useState } from "react";
import {
    Dialog,
    DialogContent,
    DialogHeader,
    DialogTitle,
    DialogDescription,
    DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { StatusBadge } from "@/components/kokonutui/status-badge";
import { UserAvatar } from "@/components/user-avatar";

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
    gender?: "L" | "P";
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

    const isStudent = Boolean(account.nisn || account.classroom || account.major);

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="max-w-md p-0 overflow-hidden">
                <DialogHeader className="p-5 pb-4 pr-12 border-b">
                    <div className="flex items-center gap-3">
                        <UserAvatar
                            photoOnly
                            user={{ name: account.name, avatar: account.avatar }}
                            className="size-11 shrink-0"
                        />
                        <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-2">
                                <DialogTitle className="text-base font-semibold tracking-tight truncate">
                                    {account.name}
                                </DialogTitle>
                                <StatusBadge
                                    status={account.is_active ? "active" : "inactive"}
                                    label={account.is_active ? "Aktif" : "Nonaktif"}
                                    showDot={false}
                                    className="shrink-0"
                                />
                            </div>
                            <DialogDescription className="text-xs text-muted-foreground flex items-center gap-2 mt-1">
                                <span className="font-mono">@{account.username}</span>
                                <span>•</span>
                                <span>{account.role || (isStudent ? "Peserta PKL" : "Pengguna")}</span>
                            </DialogDescription>
                        </div>
                    </div>
                </DialogHeader>

                <div className="p-5 space-y-4 max-h-[70vh] overflow-y-auto">
                    {account.place && (
                        <div className="text-xs text-muted-foreground">Tempat PKL: {account.place}</div>
                    )}

                    {/* Kredensial Login */}
                    <div className="rounded-lg border border-border bg-muted/30 p-3.5 space-y-3">
                        <div className="flex items-center justify-between text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                            <span>Kredensial Login</span>
                            {account.must_change_password ? (
                                <span className="text-[11px] font-normal text-amber-600 dark:text-amber-400 bg-amber-500/10 px-2 py-0.5 rounded-full border border-amber-500/20">
                                    Wajib Ubah Password
                                </span>
                            ) : (
                                <span className="text-[11px] font-normal text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded-full border border-emerald-500/20">
                                    Password Diatur
                                </span>
                            )}
                        </div>

                        <div className="space-y-2">
                            <div className="flex items-center justify-between gap-2 p-2.5 rounded-md bg-background border border-border">
                                <div className="min-w-0">
                                    <p className="text-[11px] text-muted-foreground">Username / Akun</p>
                                    <p className="font-mono text-sm font-semibold truncate select-all text-foreground">
                                        {account.username}
                                    </p>
                                </div>
                                <Button
                                    type="button"
                                    variant="outline"
                                    size="sm"
                                    onClick={() => copyToClipboard(account.username, "username")}
                                    className="h-7 px-2.5 text-xs shrink-0"
                                >
                                    {copiedField === "username" ? "Tersalin" : "Salin"}
                                </Button>
                            </div>

                            {account.email && (
                                <div className="flex items-center justify-between gap-2 p-2.5 rounded-md bg-background border border-border">
                                    <div className="min-w-0">
                                        <p className="text-[11px] text-muted-foreground">Email</p>
                                        <p className="text-xs font-medium truncate select-all text-foreground">
                                            {account.email}
                                        </p>
                                    </div>
                                    <Button
                                        type="button"
                                        variant="outline"
                                        size="sm"
                                        onClick={() => copyToClipboard(account.email!, "email")}
                                        className="h-7 px-2.5 text-xs shrink-0"
                                    >
                                        {copiedField === "email" ? "Tersalin" : "Salin"}
                                    </Button>
                                </div>
                            )}
                        </div>
                    </div>

                    {/* Profil Peserta */}
                    {isStudent && (
                        <div className="rounded-lg border border-border bg-muted/30 p-3.5 space-y-3">
                            <div className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                                Profil Peserta
                            </div>

                            <div className="grid grid-cols-2 gap-3 text-xs">
                                <div>
                                    <span className="block text-[11px] font-medium text-muted-foreground">NISN</span>
                                    <span className="font-mono font-medium text-foreground">{account.nisn || "-"}</span>
                                </div>
                                <div>
                                    <span className="block text-[11px] font-medium text-muted-foreground">NIS</span>
                                    <span className="font-mono font-medium text-foreground">{account.nis || "-"}</span>
                                </div>
                                <div>
                                    <span className="block text-[11px] font-medium text-muted-foreground">Kelas</span>
                                    <span className="font-medium text-foreground">{account.classroom || "-"}</span>
                                </div>
                                <div>
                                    <span className="block text-[11px] font-medium text-muted-foreground">Jurusan</span>
                                    <span className="font-medium text-foreground">{account.major || "-"}</span>
                                </div>
                                <div>
                                    <span className="block text-[11px] font-medium text-muted-foreground">Tahun Ajaran</span>
                                    <span className="font-medium text-foreground">{account.academic_year || "-"}</span>
                                </div>
                                <div>
                                    <span className="block text-[11px] font-medium text-muted-foreground">Jenis Kelamin</span>
                                    <span className="font-medium text-foreground">
                                        {account.gender ? (account.gender === "L" ? "Laki-laki" : "Perempuan") : "-"}
                                    </span>
                                </div>
                                {account.phone && (
                                    <div className="col-span-2 pt-2 border-t flex items-center justify-between">
                                        <div>
                                            <span className="block text-[11px] font-medium text-muted-foreground">Nomor Telepon</span>
                                            <span className="font-mono font-medium text-foreground">{account.phone}</span>
                                        </div>
                                        <Button
                                            type="button"
                                            variant="outline"
                                            size="sm"
                                            onClick={() => copyToClipboard(account.phone!, "phone")}
                                            className="h-7 px-2.5 text-xs shrink-0"
                                        >
                                            {copiedField === "phone" ? "Tersalin" : "Salin"}
                                        </Button>
                                    </div>
                                )}
                            </div>
                        </div>
                    )}

                    {/* Riwayat Penempatan PKL */}
                    {isStudent && (
                        <div className="rounded-lg border border-border bg-muted/30 p-3.5 space-y-3">
                            <div className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                                Riwayat Penempatan PKL
                            </div>

                            {account.placements && account.placements.length > 0 ? (
                                <div className="space-y-2">
                                    {account.placements.map((plc) => (
                                        <div key={plc.id} className="rounded-md border border-border bg-background p-2.5 text-xs space-y-1">
                                            <div className="flex items-center justify-between gap-2">
                                                <span className="font-semibold text-foreground truncate">{plc.place?.name ?? 'Tempat PKL'}</span>
                                                <StatusBadge
                                                    status={plc.status === 'aktif' ? 'active' : plc.status === 'diajukan' ? 'warning' : plc.status === 'selesai' ? 'inactive' : 'danger'}
                                                    label={plc.status === 'aktif' ? 'Aktif' : plc.status === 'diajukan' ? 'Diajukan' : plc.status === 'selesai' ? 'Selesai' : 'Ditolak'}
                                                    showDot={false}
                                                />
                                            </div>
                                            {plc.start_date && plc.end_date && (
                                                <div className="text-[11px] text-muted-foreground">
                                                    Periode: {plc.start_date} s/d {plc.end_date}
                                                </div>
                                            )}
                                            {(plc.teacher?.name || plc.supervisor?.name) && (
                                                <div className="text-[11px] text-muted-foreground flex flex-wrap gap-x-3">
                                                    {plc.teacher?.name && <span>Guru: {plc.teacher.name}</span>}
                                                    {plc.supervisor?.name && <span>Pembimbing: {plc.supervisor.name}</span>}
                                                </div>
                                            )}
                                        </div>
                                    ))}
                                </div>
                            ) : (
                                <div className="rounded-md border border-dashed border-border p-3 text-center text-xs text-muted-foreground">
                                    Belum memiliki riwayat penempatan magang
                                </div>
                            )}
                        </div>
                    )}
                </div>

                <DialogFooter className="p-4 border-t bg-muted/20">
                    <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => onOpenChange(false)}
                    >
                        Tutup
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}
