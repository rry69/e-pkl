"use client";

import { useState } from "react";
import { motion, AnimatePresence } from "motion/react";
import {
    User,
    KeyRound,
    Copy,
    Check,
    Mail,
    Shield,
    Calendar,
    School,
    GraduationCap,
    Phone,
    IdCard,
    CheckCircle2,
    XCircle,
} from "lucide-react";
import {
    Dialog,
    DialogContent,
    DialogHeader,
    DialogTitle,
    DialogDescription,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { StatusBadge } from "@/components/kokonutui/status-badge";
import { cn } from "@/lib/utils";

export interface AccountDetailData {
    name: string;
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

    const initials = account.name
        .split(" ")
        .map((n) => n[0])
        .slice(0, 2)
        .join("")
        .toUpperCase();

    const isStudent = Boolean(account.nisn || account.classroom || account.major);

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="sm:max-w-md p-0 overflow-hidden border-border/80 shadow-2xl rounded-2xl">
                {/* Header dengan subtle gradient Kokonut UI */}
                <div className="relative px-6 pt-6 pb-5 bg-gradient-to-b from-muted/60 via-muted/20 to-transparent border-b">
                    <DialogHeader className="space-y-1">
                        <div className="flex items-center gap-3.5">
                            <div className="relative flex size-12 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-500 to-teal-600 text-white font-bold text-base shadow-md shadow-emerald-500/20 ring-2 ring-emerald-500/20">
                                {initials || <User className="size-6" />}
                            </div>
                            <div className="min-w-0 flex-1">
                                <DialogTitle className="text-lg font-bold tracking-tight truncate">
                                    {account.name}
                                </DialogTitle>
                                <DialogDescription className="text-xs text-muted-foreground flex items-center gap-2 mt-0.5">
                                    <span className="font-mono">@{account.username}</span>
                                    <span>•</span>
                                    <span>{account.role || (isStudent ? "Peserta Magang" : "Pengguna")}</span>
                                </DialogDescription>
                            </div>
                            <StatusBadge
                                status={account.is_active ? "active" : "inactive"}
                                label={account.is_active ? "Aktif" : "Nonaktif"}
                                showDot={false}
                            />
                        </div>
                    </DialogHeader>
                </div>

                <div className="p-6 space-y-5 max-h-[75vh] overflow-y-auto">
                    {account.place && (
                        <div className="text-sm text-muted-foreground">Tempat magang: {account.place}</div>
                    )}
                    {/* Kartu Kredensial Akun */}
                    <div className="rounded-xl border bg-muted/30 p-4 space-y-3">
                        <div className="flex items-center justify-between text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                            <span className="flex items-center gap-1.5">
                                <KeyRound className="size-3.5 text-primary" />
                                Kredensial Login
                            </span>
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

                        {/* Username Row */}
                        <div className="flex items-center justify-between gap-2 p-2.5 rounded-lg bg-background border shadow-2xs">
                            <div className="min-w-0">
                                <p className="text-[11px] text-muted-foreground">Username / Akun</p>
                                <p className="font-mono text-sm font-semibold truncate select-all">
                                    {account.username}
                                </p>
                            </div>
                            <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                onClick={() => copyToClipboard(account.username, "username")}
                                className="h-8 gap-1.5 text-xs text-muted-foreground hover:text-foreground shrink-0"
                            >
                                {copiedField === "username" ? (
                                    <>
                                        <Check className="size-3.5 text-emerald-500" />
                                        <span className="text-emerald-600 dark:text-emerald-400 font-medium">Tersalin</span>
                                    </>
                                ) : (
                                    <>
                                        <Copy className="size-3.5" />
                                        <span>Salin</span>
                                    </>
                                )}
                            </Button>
                        </div>

                        {/* Email Row jika ada */}
                        {account.email && (
                            <div className="flex items-center justify-between gap-2 p-2.5 rounded-lg bg-background border shadow-2xs">
                                <div className="min-w-0">
                                    <p className="text-[11px] text-muted-foreground">Email</p>
                                    <p className="text-xs font-medium truncate select-all">{account.email}</p>
                                </div>
                                <Button
                                    type="button"
                                    variant="ghost"
                                    size="sm"
                                    onClick={() => copyToClipboard(account.email!, "email")}
                                    className="h-8 gap-1.5 text-xs text-muted-foreground hover:text-foreground shrink-0"
                                >
                                    {copiedField === "email" ? (
                                        <>
                                            <Check className="size-3.5 text-emerald-500" />
                                            <span className="text-emerald-600 dark:text-emerald-400 font-medium">Tersalin</span>
                                        </>
                                    ) : (
                                        <>
                                            <Copy className="size-3.5" />
                                            <span>Salin</span>
                                        </>
                                    )}
                                </Button>
                            </div>
                        )}
                    </div>

                    {/* Jika Data Siswa, tampilkan profil akademik & identitas */}
                    {isStudent && (
                        <div className="rounded-xl border bg-muted/20 p-4 space-y-3">
                            <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider flex items-center gap-1.5">
                                <IdCard className="size-3.5 text-primary" />
                                Profil Peserta
                            </span>

                            <div className="grid grid-cols-2 gap-2.5 text-xs">
                                <div className="p-2.5 rounded-lg bg-background border">
                                    <span className="text-muted-foreground block text-[11px]">NISN</span>
                                    <span className="font-mono font-semibold">{account.nisn || "-"}</span>
                                </div>
                                <div className="p-2.5 rounded-lg bg-background border">
                                    <span className="text-muted-foreground block text-[11px]">NIS</span>
                                    <span className="font-mono font-semibold">{account.nis || "-"}</span>
                                </div>
                                <div className="p-2.5 rounded-lg bg-background border">
                                    <span className="text-muted-foreground block text-[11px]">Kelas</span>
                                    <span className="font-semibold">{account.classroom || "-"}</span>
                                </div>
                                <div className="p-2.5 rounded-lg bg-background border">
                                    <span className="text-muted-foreground block text-[11px]">Jurusan</span>
                                    <span className="font-semibold">{account.major || "-"}</span>
                                </div>
                                <div className="p-2.5 rounded-lg bg-background border col-span-2 flex items-center justify-between">
                                    <div>
                                        <span className="text-muted-foreground block text-[11px]">Tahun Ajaran</span>
                                        <span className="font-medium">{account.academic_year || "-"}</span>
                                    </div>
                                    {account.gender && (
                                        <div className="text-right">
                                            <span className="text-muted-foreground block text-[11px]">Jenis Kelamin</span>
                                            <span className="font-medium">
                                                {account.gender === "L" ? "Laki-laki" : "Perempuan"}
                                            </span>
                                        </div>
                                    )}
                                </div>
                                {account.phone && (
                                    <div className="p-2.5 rounded-lg bg-background border col-span-2 flex items-center justify-between">
                                        <div className="flex items-center gap-2">
                                            <Phone className="size-3.5 text-muted-foreground" />
                                            <span className="font-mono">{account.phone}</span>
                                        </div>
                                        <Button
                                            type="button"
                                            variant="ghost"
                                            size="sm"
                                            onClick={() => copyToClipboard(account.phone!, "phone")}
                                            className="h-7 text-xs text-muted-foreground hover:text-foreground"
                                        >
                                            {copiedField === "phone" ? "Tersalin" : "Salin"}
                                        </Button>
                                    </div>
                                )}
                            </div>
                        </div>
                    )}
                </div>

                {/* Footer Modal */}
                <div className="px-6 py-3.5 border-t bg-muted/10 flex items-center justify-end">
                    <Button
                        type="button"
                        variant="secondary"
                        size="sm"
                        onClick={() => onOpenChange(false)}
                        className="rounded-lg px-4"
                    >
                        Tutup
                    </Button>
                </div>
            </DialogContent>
        </Dialog>
    );
}
