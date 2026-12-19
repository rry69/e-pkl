"use client";

import { useForm } from "@inertiajs/react";
import {
    Dialog,
    DialogContent,
    DialogHeader,
    DialogTitle,
    DialogDescription,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select";
import PasswordInput from "@/components/password-input";
import InputError from "@/components/input-error";
import { SmoothSwitch } from "@/components/kokonutui/smooth-switch";

interface RoleOption {
    name: string;
    label: string;
}

interface PlaceOption { id: number; name: string; is_active: boolean }

interface CreateUserDialogProps {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    roles: RoleOption[];
    places: PlaceOption[];
}

export function CreateUserDialog({
    open,
    onOpenChange,
    roles,
    places,
}: CreateUserDialogProps) {
    const form = useForm({
        name: "",
        username: "",
        email: "",
        role: roles[0]?.name ?? "",
        is_active: true,
        password_mode: "generate" as "generate" | "manual",
        password: "",
            password_confirmation: "",
            place_id: "",
    });

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        form.post("/users", {
            onSuccess: () => {
                form.reset();
                onOpenChange(false);
            },
        });
    };

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="sm:max-w-lg p-0 overflow-hidden border-border/80 shadow-2xl rounded-2xl">
                {/* Header Clean */}
                <div className="px-6 pt-6 pb-4 border-b">
                    <DialogHeader className="space-y-1">
                        <DialogTitle className="text-lg font-semibold tracking-tight">
                            Tambah Pengguna Baru
                        </DialogTitle>
                        <DialogDescription className="text-xs text-muted-foreground">
                            Buat akun staf atau pembimbing untuk akses sistem.
                        </DialogDescription>
                    </DialogHeader>
                </div>

                {/* Form Body */}
                <form onSubmit={handleSubmit}>
                    <div className="p-6 space-y-4 max-h-[70vh] overflow-y-auto">
                        <div className="space-y-2">
                            <Label htmlFor="create-user-name">Nama lengkap *</Label>
                            <Input
                                id="create-user-name"
                                placeholder="Contoh: Budi Santoso, M.Kom"
                                value={form.data.name}
                                onChange={(e) => form.setData("name", e.target.value)}
                                required
                            />
                            <InputError message={form.errors.name} />
                        </div>

                        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                            <div className="space-y-2">
                                <Label htmlFor="create-user-username">Username *</Label>
                                <Input
                                    id="create-user-username"
                                    placeholder="Contoh: budi.santoso"
                                    value={form.data.username}
                                    onChange={(e) => form.setData("username", e.target.value)}
                                    required
                                />
                                <InputError message={form.errors.username} />
                            </div>

                            <div className="space-y-2">
                                <Label htmlFor="create-user-role">Peran akun *</Label>
                                <Select
                                    value={form.data.role}
                                    onValueChange={(val) => form.setData("role", val)}
                                >
                                    <SelectTrigger id="create-user-role">
                                        <SelectValue placeholder="Pilih peran" />
                                    </SelectTrigger>
                                    <SelectContent>
                                        {roles.map((r) => (
                                            <SelectItem key={r.name} value={r.name}>
                                                {r.label}
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                                <InputError message={form.errors.role} />
                            </div>
                        </div>

                        {form.data.role === "pembimbing_lapangan" && (
                            <div className="space-y-2">
                                <Label htmlFor="create-user-place">Tempat magang</Label>
                                <Select value={form.data.place_id} onValueChange={(val) => form.setData("place_id", val)}>
                                    <SelectTrigger id="create-user-place"><SelectValue placeholder="Pilih tempat magang" /></SelectTrigger>
                                    <SelectContent>{places.filter((place) => place.is_active).map((place) => <SelectItem key={place.id} value={String(place.id)}>{place.name}</SelectItem>)}</SelectContent>
                                </Select>
                                <InputError message={form.errors.place_id} />
                            </div>
                        )}

                        <div className="space-y-2">
                            <Label htmlFor="create-user-email">Email (Opsional)</Label>
                            <Input
                                id="create-user-email"
                                type="email"
                                placeholder="budi@sekolah.sch.id"
                                value={form.data.email}
                                onChange={(e) => form.setData("email", e.target.value)}
                            />
                            <InputError message={form.errors.email} />
                        </div>

                        <div className="rounded-lg border border-border bg-muted/20 divide-y divide-border">
                            <div className="flex items-center justify-between gap-4 p-4">
                                <div className="space-y-0.5">
                                    <Label className="text-sm font-medium">
                                        Generate Password Otomatis
                                    </Label>
                                    <p className="text-xs text-muted-foreground">
                                        Buat password acak sementara (12 karakter). Pengguna wajib menggantinya saat masuk.
                                    </p>
                                </div>
                                <SmoothSwitch
                                    checked={form.data.password_mode === "generate"}
                                    onCheckedChange={(checked) =>
                                        form.setData("password_mode", checked ? "generate" : "manual")
                                    }
                                />
                            </div>

                            <div className="flex items-center justify-between gap-4 p-4">
                                <div className="space-y-0.5">
                                    <Label htmlFor="create-user-active" className="text-sm font-medium cursor-pointer">
                                        Status Akun Aktif
                                    </Label>
                                    <p className="text-xs text-muted-foreground">
                                        Pengguna dapat langsung masuk ke aplikasi jika aktif.
                                    </p>
                                </div>
                                <SmoothSwitch
                                    id="create-user-active"
                                    checked={form.data.is_active}
                                    onCheckedChange={(checked) => form.setData("is_active", checked)}
                                />
                            </div>

                            {form.data.password_mode === "manual" && (
                                <div className="p-4 space-y-3 animate-in fade-in-50 duration-150">
                                    <div className="space-y-2">
                                        <Label htmlFor="create-user-pwd">Password Baru *</Label>
                                        <PasswordInput
                                            id="create-user-pwd"
                                            value={form.data.password}
                                            onChange={(e) => form.setData("password", e.target.value)}
                                            required
                                        />
                                        <InputError message={form.errors.password} />
                                    </div>
                                    <div className="space-y-2">
                                        <Label htmlFor="create-user-pwd-confirm">Konfirmasi Password *</Label>
                                        <PasswordInput
                                            id="create-user-pwd-confirm"
                                            value={form.data.password_confirmation}
                                            onChange={(e) => form.setData("password_confirmation", e.target.value)}
                                            required
                                        />
                                    </div>
                                </div>
                            )}
                        </div>
                    </div>

                    {/* Footer Modal */}
                    <div className="px-6 py-3.5 border-t bg-muted/10 flex items-center justify-end gap-2.5">
                        <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={() => onOpenChange(false)}
                            className="rounded-lg text-xs"
                        >
                            Batal
                        </Button>
                        <Button
                            type="submit"
                            size="sm"
                            disabled={form.processing}
                            className="rounded-lg text-xs shadow-xs"
                        >
                            {form.processing ? "Menyimpan..." : "Simpan Pengguna"}
                        </Button>
                    </div>
                </form>
            </DialogContent>
        </Dialog>
    );
}
