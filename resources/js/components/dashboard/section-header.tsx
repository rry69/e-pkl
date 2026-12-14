import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

// Shared header for every dashboard tab: title + description on the left,
// optional meta (pill, counter) on the right.
export default function SectionHeader({
    title,
    description,
    meta,
    className,
}: {
    title: ReactNode;
    description?: ReactNode;
    meta?: ReactNode;
    className?: string;
}) {
    return (
        <div
            className={cn(
                'flex flex-wrap items-start justify-between gap-x-4 gap-y-2',
                className,
            )}
        >
            <div className="min-w-0">
                <h2 className="text-xl leading-tight font-semibold tracking-tight text-foreground">
                    {title}
                </h2>
                {description ? (
                    <p className="mt-1.5 max-w-[68ch] text-sm leading-relaxed text-muted-foreground">
                        {description}
                    </p>
                ) : null}
            </div>
            {meta}
        </div>
    );
}
