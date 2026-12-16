import {
    Tooltip,
    TooltipContent,
    TooltipTrigger,
} from '@/components/ui/tooltip';
import { cn } from '@/lib/utils';

export type KpiStat = {
    label: string;
    value: number | string;
    note?: string;
    valueClass?: string;
    tip?: string;
};

const numberFormatter = new Intl.NumberFormat('id-ID');

const formatValue = (value: number | string): string =>
    typeof value === 'number' ? numberFormatter.format(value) : value;

export function KpiStatCell({ label, value, note, valueClass, tip }: KpiStat) {
    return (
        <div className="min-w-0 bg-card px-5 py-5">
            <dt className="text-xs font-medium text-muted-foreground">
                {tip ? (
                    <Tooltip>
                        <TooltipTrigger asChild>
                            <span tabIndex={0} className="cursor-help">
                                {label}
                            </span>
                        </TooltipTrigger>
                        <TooltipContent side="top" className="max-w-xs">
                            {tip}
                        </TooltipContent>
                    </Tooltip>
                ) : (
                    label
                )}
            </dt>
            <dd className="mt-3">
                <span
                    className={cn(
                        'text-3xl leading-none font-semibold tracking-tight tabular-nums',
                        valueClass,
                    )}
                >
                    {formatValue(value)}
                </span>
                {note && (
                    <span className="mt-2 block text-xs leading-relaxed text-muted-foreground">
                        {note}
                    </span>
                )}
            </dd>
        </div>
    );
}
