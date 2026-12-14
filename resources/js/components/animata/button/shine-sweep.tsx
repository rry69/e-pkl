import { cn } from '@/lib/utils';

export function ShineSweep({ className }: { className?: string }) {
    return (
        <span
            aria-hidden="true"
            className={cn(
                'pointer-events-none absolute inset-y-0 left-0 w-1/3 -translate-x-[300%] -skew-x-12 bg-white/20 transition-transform duration-700 group-hover:translate-x-[400%] motion-reduce:hidden',
                className,
            )}
        />
    );
}
