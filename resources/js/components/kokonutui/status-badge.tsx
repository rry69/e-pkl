'use client';

import { motion } from 'motion/react';
import { CheckCircle, WarningCircle, XmarkCircle } from 'iconoir-react';
import { cn } from '@/lib/utils';

interface StatusBadgeProps {
    status: 'active' | 'inactive' | 'warning' | 'danger';
    label?: string;
    className?: string;
    showDot?: boolean;
}

export function StatusBadge({
    status,
    label,
    className,
    showDot = false,
}: StatusBadgeProps) {
    const config = {
        active: {
            bg: 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-500/20',
            dot: 'bg-emerald-500',
            icon: CheckCircle,
            text: label || 'Aktif',
            pulse: true,
        },
        inactive: {
            bg: 'bg-zinc-500/10 text-zinc-600 dark:text-zinc-400 border-zinc-500/20',
            dot: 'bg-zinc-400',
            icon: XmarkCircle,
            text: label || 'Tidak Aktif',
            pulse: false,
        },
        warning: {
            bg: 'bg-amber-500/10 text-amber-700 dark:text-amber-400 border-amber-500/20',
            dot: 'bg-amber-500',
            icon: WarningCircle,
            text: label || 'Terkunci',
            pulse: false,
        },
        danger: {
            bg: 'bg-rose-500/10 text-rose-700 dark:text-rose-400 border-rose-500/20',
            dot: 'bg-rose-500',
            icon: XmarkCircle,
            text: label || 'Bermasalah',
            pulse: false,
        },
    }[status];

    const Icon = config.icon;

    return (
        <span
            className={cn(
                'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium transition-colors',
                config.bg,
                className,
            )}
        >
            {showDot && (
                <span className="relative flex h-2 w-2">
                    {config.pulse && (
                        <motion.span
                            animate={{
                                scale: [1, 1.8, 1],
                                opacity: [0.7, 0, 0.7],
                            }}
                            transition={{
                                duration: 2,
                                repeat: Infinity,
                                ease: 'easeInOut',
                            }}
                            className={cn(
                                'absolute inline-flex h-full w-full rounded-full opacity-75',
                                config.dot,
                            )}
                        />
                    )}
                    <span
                        className={cn(
                            'relative inline-flex h-2 w-2 rounded-full',
                            config.dot,
                        )}
                    />
                </span>
            )}
            <Icon className="size-3" />
            <span>{config.text}</span>
        </span>
    );
}
