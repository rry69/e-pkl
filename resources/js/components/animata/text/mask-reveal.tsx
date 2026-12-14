import { motion, useReducedMotion } from 'motion/react';
import type { ReactNode } from 'react';

import { cn } from '@/lib/utils';

export function MaskReveal({
    children,
    className,
}: {
    children: ReactNode;
    className?: string;
}) {
    const reduceMotion = useReducedMotion();

    if (reduceMotion) {
        return <span className={className}>{children}</span>;
    }

    return (
        <span
            className={cn(
                '-mb-[0.12em] inline-block overflow-hidden pb-[0.12em]',
                className,
            )}
        >
            <motion.span
                className="inline-block will-change-transform"
                initial={{ y: '110%' }}
                animate={{ y: 0 }}
                transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
            >
                {children}
            </motion.span>
        </span>
    );
}
