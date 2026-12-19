import { motion } from 'motion/react';
import type { LucideIcon } from 'lucide-react';
import { cn } from '@/lib/utils';

export interface SegmentedToggleItem<T extends string = string> {
    id: T;
    label: string;
    icon?: LucideIcon;
}

export function DashboardSegmentedToggle<T extends string = string>({
    items,
    value,
    onChange,
    layoutId,
    ariaLabel = 'Pilihan tampilan',
    className,
}: {
    items: Array<SegmentedToggleItem<T>>;
    value: T;
    onChange: (value: T) => void;
    layoutId: string;
    ariaLabel?: string;
    className?: string;
}) {
    return (
        <div
            role="group"
            aria-label={ariaLabel}
            className={cn(
                'inline-flex flex-wrap items-center gap-0.5 rounded-lg border border-border bg-muted/40 p-0.5',
                className,
            )}
        >
            {items.map((option) => {
                const active = value === option.id;
                const Icon = option.icon;

                return (
                    <button
                        key={option.id}
                        type="button"
                        aria-pressed={active}
                        onClick={() => onChange(option.id)}
                        className="relative flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring/50"
                    >
                        {active && (
                            <motion.div
                                layoutId={layoutId}
                                className="absolute inset-0 rounded-md bg-background shadow-sm"
                                transition={{
                                    type: 'spring',
                                    stiffness: 450,
                                    damping: 32,
                                }}
                            />
                        )}
                        {Icon && (
                            <Icon
                                aria-hidden="true"
                                className={cn(
                                    'relative z-10 size-3.5 transition-colors duration-150',
                                    active
                                        ? 'text-foreground'
                                        : 'text-muted-foreground',
                                )}
                            />
                        )}
                        <span
                            className={cn(
                                'relative z-10 transition-colors duration-150',
                                active
                                    ? 'text-foreground font-medium'
                                    : 'text-muted-foreground hover:text-foreground',
                            )}
                        >
                            {option.label}
                        </span>
                    </button>
                );
            })}
        </div>
    );
}
