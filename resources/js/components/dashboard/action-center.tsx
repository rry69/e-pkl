import { Link } from '@inertiajs/react';
import {
    AlertTriangle,
    CheckCircle2,
    ChevronRight,
    ClipboardList,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
    Card,
    CardContent,
    CardDescription,
    CardHeader,
    CardTitle,
} from '@/components/ui/card';

export type ActionItem = {
    key: string;
    label: string;
    count: number;
    url: string;
    priority: 'tinggi' | 'sedang' | 'rendah';
};

const priorityStyle: Record<ActionItem['priority'], string> = {
    tinggi: 'bg-rose-100 text-rose-700 dark:bg-rose-950/40 dark:text-rose-400',
    sedang: 'bg-amber-100 text-amber-700 dark:bg-amber-950/40 dark:text-amber-400',
    rendah: 'bg-muted text-muted-foreground',
};

export default function ActionCenter({
    items,
    own = false,
}: {
    items: ActionItem[];
    own?: boolean;
}) {
    return (
        <Card id="action-center">
            <CardHeader className="pb-3">
                <CardTitle className="flex items-center gap-2 text-base">
                    <ClipboardList className="size-4 text-primary" />
                    {own ? 'Kewajiban Saya' : 'Pusat Tindakan'}
                    {items.length > 0 && (
                        <Badge variant="secondary" className="tabular-nums">
                            {items.reduce((sum, item) => sum + item.count, 0)}
                        </Badge>
                    )}
                </CardTitle>
                <CardDescription>
                    {own
                        ? 'Hal yang masih perlu Anda selesaikan sendiri.'
                        : 'Pekerjaan yang menunggu tindak lanjut Anda, diurutkan berdasarkan prioritas.'}
                </CardDescription>
            </CardHeader>
            <CardContent>
                {items.length === 0 ? (
                    <div className="flex items-center gap-3 rounded-lg border border-dashed px-4 py-5 text-sm text-muted-foreground">
                        <CheckCircle2 className="size-5 shrink-0 text-emerald-600 dark:text-emerald-400" />
                        <div>
                            <p className="font-medium text-foreground">
                                Tidak ada pekerjaan tertunda
                            </p>
                            <p className="text-xs">
                                {own
                                    ? 'Semua kewajiban tercatat Anda sudah terpenuhi saat ini.'
                                    : 'Semua jurnal, pengajuan, dan penilaian dalam lingkup Anda sudah tertangani.'}
                            </p>
                        </div>
                    </div>
                ) : (
                    <ul className="divide-y">
                        {items.map((item) => (
                            <li
                                key={item.key}
                                className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"
                            >
                                <div className="flex min-w-0 items-center gap-3">
                                    <span
                                        className={`inline-flex shrink-0 items-center rounded-full px-2 py-0.5 text-xs font-medium tabular-nums ${priorityStyle[item.priority]}`}
                                    >
                                        {item.count}
                                    </span>
                                    <span className="text-sm leading-snug font-medium">
                                        {item.label}
                                    </span>
                                    {item.priority === 'tinggi' && (
                                        <AlertTriangle
                                            className="size-3.5 shrink-0 text-rose-600 dark:text-rose-400"
                                            aria-label="Prioritas tinggi"
                                        />
                                    )}
                                </div>
                                <Button
                                    asChild
                                    size="sm"
                                    variant="ghost"
                                    className="h-7 shrink-0 gap-1 text-xs"
                                >
                                    <Link href={item.url}>
                                        Tangani{' '}
                                        <ChevronRight className="size-3.5" />
                                    </Link>
                                </Button>
                            </li>
                        ))}
                    </ul>
                )}
            </CardContent>
        </Card>
    );
}
