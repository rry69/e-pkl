import { useEffect, useState, type ReactNode } from 'react';
import { Link } from '@inertiajs/react';
import { ArrowRight, Xmark } from 'iconoir-react';
import MonitoringFullDetail from '@/components/dashboard/monitoring-full-detail';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogClose,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import {
    Tooltip,
    TooltipContent,
    TooltipTrigger,
} from '@/components/ui/tooltip';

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
            <DialogContent className="flex max-h-[calc(100dvh-2rem)] flex-col gap-0 overflow-hidden border-0 bg-card p-0 shadow-xl duration-300 [--tw-ease:cubic-bezier(0.16,1,0.3,1)] motion-reduce:animate-none sm:max-w-2xl lg:max-w-[min(72vw,90rem)] [&>button]:hidden">
                <div className="relative border-b px-4 py-3 sm:px-5">
                    <DialogHeader className="flex-row items-center gap-2.5 pr-10">
                        <span
                            aria-hidden="true"
                            className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-muted text-xs font-semibold text-foreground"
                        >
                            {initials || '?'}
                        </span>
                        <div className="min-w-0">
                            <DialogTitle className="truncate text-sm sm:text-base">
                                {shown.title}
                            </DialogTitle>
                            <DialogDescription className="mt-0.5 truncate text-xs">
                                {shown.description}
                            </DialogDescription>
                        </div>
                    </DialogHeader>
                    <DialogClose asChild>
                        <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            aria-label="Tutup dialog"
                            className="absolute top-2 right-2 size-11 rounded-lg text-muted-foreground hover:bg-accent hover:text-foreground sm:top-2.5 sm:right-2.5 sm:size-9"
                        >
                            <Xmark className="size-4" aria-hidden="true" />
                        </Button>
                    </DialogClose>
                </div>

                <div className="min-h-0 flex-1 overflow-y-auto px-4 py-3 sm:px-5">
                    {shown.children}
                    <MonitoringFullDetail
                        detailUrl={shown.detailUrl}
                        active={open}
                        onCanDecideChange={setCanDecide}
                    />
                </div>

                {canDecide && (
                    <div className="flex animate-in justify-end border-t px-4 py-2.5 duration-200 fade-in-0 slide-in-from-bottom-1 motion-reduce:animate-none sm:px-5">
                        <Tooltip>
                            <TooltipTrigger asChild>
                                <Button asChild size="icon" className="size-9">
                                    <Link
                                        href="/attendance/review"
                                        aria-label="Buka Review Pengajuan"
                                    >
                                        <ArrowRight
                                            aria-hidden="true"
                                            className="size-4"
                                        />
                                    </Link>
                                </Button>
                            </TooltipTrigger>
                            <TooltipContent side="left">
                                Buka Review Pengajuan
                            </TooltipContent>
                        </Tooltip>
                    </div>
                )}
            </DialogContent>
        </Dialog>
    );
}
