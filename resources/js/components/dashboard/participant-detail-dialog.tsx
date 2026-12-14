import { useEffect, useState, type ReactNode } from 'react';
import { Link } from '@inertiajs/react';
import MonitoringFullDetail from '@/components/dashboard/monitoring-full-detail';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';

// Ringkasan dashboard di atas, seluruh halaman detail (rekap 30 hari)
// dimuat di dalam modal yang sama — tidak ada navigasi ke halaman penuh.
export default function ParticipantDetailDialog({
    open,
    onOpenChange,
    title,
    description,
    detailUrl,
    children,
}: {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    title: string;
    description: string;
    detailUrl: string;
    children: ReactNode;
}) {
    const [canDecide, setCanDecide] = useState(false);

    // Snapshot isi terakhir saat terbuka. Call site mengosongkan selected
    // begitu modal ditutup; tanpa snapshot, judul/ringkasan berubah ke
    // fallback di tengah animasi keluar.
    const [lastOpen, setLastOpen] = useState({
        title,
        description,
        detailUrl,
        children,
    });
    useEffect(() => {
        if (open) {
            setLastOpen({ title, description, detailUrl, children });
        }
    }, [open, title, description, detailUrl, children]);
    const shown = open ? { title, description, detailUrl, children } : lastOpen;

    // canDecide hanya direset saat modal dibuka untuk peserta berikutnya;
    // meresetnya saat menutup membuat footer hilang mendadak di tengah
    // animasi keluar.
    const handleOpenChange = (nextOpen: boolean) => {
        if (nextOpen) {
            setCanDecide(false);
        }
        onOpenChange(nextOpen);
    };

    const initials = shown.title
        .trim()
        .split(/\s+/)
        .filter(Boolean)
        .slice(0, 2)
        .map((word) => word[0]?.toUpperCase() ?? '')
        .join('');

    return (
        <Dialog open={open} onOpenChange={handleOpenChange}>
            <DialogContent className="flex max-h-[90vh] flex-col gap-0 overflow-hidden p-0 duration-300 [--tw-ease:cubic-bezier(0.16,1,0.3,1)] motion-reduce:animate-none sm:max-w-2xl lg:max-w-[min(72vw,90rem)]">
                <div className="border-b px-5 py-4 pr-12 sm:px-6">
                    <DialogHeader className="flex-row items-center gap-3">
                        <span
                            aria-hidden="true"
                            className="flex size-11 shrink-0 items-center justify-center rounded-full bg-muted text-sm font-semibold text-foreground"
                        >
                            {initials || '?'}
                        </span>
                        <div className="min-w-0">
                            <DialogTitle>{shown.title}</DialogTitle>
                            <DialogDescription className="mt-1">
                                {shown.description}
                            </DialogDescription>
                        </div>
                    </DialogHeader>
                </div>

                <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4 sm:px-6">
                    {shown.children}
                    <MonitoringFullDetail
                        detailUrl={shown.detailUrl}
                        active={open}
                        onCanDecideChange={setCanDecide}
                    />
                </div>

                {canDecide && (
                    <div className="flex animate-in justify-end border-t px-5 py-3 duration-200 fade-in-0 slide-in-from-bottom-1 motion-reduce:animate-none sm:px-6">
                        <Button asChild>
                            <Link href="/attendance/review">
                                Buka Review Pengajuan
                            </Link>
                        </Button>
                    </div>
                )}
            </DialogContent>
        </Dialog>
    );
}
