'use client';

import { motion } from 'motion/react';
import { cn } from '@/lib/utils';

interface SmoothSwitchProps {
    checked: boolean;
    onCheckedChange: (checked: boolean) => void;
    disabled?: boolean;
    className?: string;
    id?: string;
}

export function SmoothSwitch({
    checked,
    onCheckedChange,
    disabled = false,
    className,
    id,
}: SmoothSwitchProps) {
    return (
        <button
            type="button"
            role="switch"
            id={id}
            aria-checked={checked}
            disabled={disabled}
            onClick={() => onCheckedChange(!checked)}
            className={cn(
                'relative inline-flex h-4 w-7 shrink-0 cursor-pointer items-center rounded-full p-0.5 transition-colors duration-200 ease-in-out focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background focus-visible:outline-hidden disabled:cursor-not-allowed disabled:opacity-50',
                checked ? 'bg-primary' : 'bg-input hover:bg-input/80',
                className,
            )}
        >
            <motion.span
                layout
                transition={{ type: 'spring', stiffness: 600, damping: 35 }}
                className={cn(
                    'pointer-events-none block size-3 rounded-full bg-primary-foreground shadow-xs ring-0 transition-transform',
                    checked ? 'translate-x-3' : 'translate-x-0',
                )}
            />
        </button>
    );
}
