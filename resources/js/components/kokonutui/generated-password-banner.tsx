'use client';

/**
 * @description: Compact feedback banner for generated or reset password credentials.
 */

import { router, usePage } from '@inertiajs/react';
import { AlertCircle, Check, Copy, KeyRound, X } from 'lucide-react';
import { AnimatePresence, MotionConfig, motion } from 'motion/react';
import { useEffect, useState } from 'react';
import type { Flash } from '@/types/ui';

interface GeneratedCredentials {
    username: string;
    password: string;
}

export function GeneratedPasswordBanner() {
    const page = usePage<{ flash?: Flash }>();
    const initial =
        page.props?.flash?.generated_password ??
        (page as unknown as { flash?: Flash }).flash?.generated_password ??
        null;

    const [credentials, setCredentials] = useState<GeneratedCredentials | null>(
        initial,
    );
    const [copied, setCopied] = useState(false);
    const [visible, setVisible] = useState(true);

    // Sync with initial page data or update if page props change
    useEffect(() => {
        const next =
            page.props?.flash?.generated_password ??
            (page as unknown as { flash?: Flash }).flash?.generated_password ??
            null;
        if (next) {
            setCredentials(next);
            setVisible(true);
        }
    }, [page.props?.flash, (page as unknown as { flash?: Flash }).flash]);

    // Listen to Inertia flash event for SPA updates
    useEffect(() => {
        return router.on('flash', (event) => {
            const flash = (event as CustomEvent).detail?.flash as
                | Flash
                | undefined;
            if (flash?.generated_password) {
                setCredentials(flash.generated_password);
                setVisible(true);
            }
        });
    }, []);

    if (!credentials || !visible) {
        return null;
    }

    const copyToClipboard = async () => {
        try {
            const text = `Username: ${credentials.username}\nPassword: ${credentials.password}`;
            await navigator.clipboard.writeText(text);
            setCopied(true);
            setTimeout(() => setCopied(false), 2000);
        } catch {
            // Fallback
        }
    };

    return (
        <MotionConfig reducedMotion="user">
            <AnimatePresence>
                <motion.div
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -6 }}
                    initial={{ opacity: 0, y: -8 }}
                    transition={{ duration: 0.2, ease: [0.23, 1, 0.32, 1] }}
                    className="rounded-xl bg-emerald-500/10 px-3.5 py-3 text-emerald-950 sm:px-4 dark:bg-emerald-400/10 dark:text-emerald-50"
                >
                    <div className="flex items-start gap-2.5">
                        <KeyRound
                            className="mt-0.5 size-4 shrink-0 text-emerald-700 dark:text-emerald-300"
                            aria-hidden="true"
                        />
                        <div className="min-w-0 flex-1 space-y-1">
                            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                                <h3 className="text-[13px] leading-snug font-semibold">
                                    Password Sementara Dibuat
                                </h3>
                                <span className="inline-flex items-center gap-1 text-[11px] leading-snug font-medium text-amber-800 dark:text-amber-300">
                                    <AlertCircle
                                        className="size-3 shrink-0"
                                        aria-hidden="true"
                                    />
                                    Wajib Ganti Password
                                </span>
                            </div>
                            <p className="text-xs leading-relaxed text-emerald-900/85 dark:text-emerald-100/80">
                                Sampaikan kredensial ini kepada pengguna.
                                Password hanya ditampilkan saat ini.
                            </p>

                            <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-2">
                                <div className="flex min-w-0 flex-wrap items-baseline gap-x-4 gap-y-1 font-mono text-xs">
                                    <span className="min-w-0">
                                        <span className="font-sans text-[11px] text-emerald-800 dark:text-emerald-200">
                                            User:{' '}
                                        </span>
                                        <span className="font-semibold break-all text-emerald-950 dark:text-emerald-50">
                                            {credentials.username}
                                        </span>
                                    </span>
                                    <span className="min-w-0">
                                        <span className="font-sans text-[11px] text-emerald-800 dark:text-emerald-200">
                                            Pass:{' '}
                                        </span>
                                        <span className="font-semibold break-all text-emerald-950 dark:text-emerald-50">
                                            {credentials.password}
                                        </span>
                                    </span>
                                </div>
                                <button
                                    type="button"
                                    onClick={copyToClipboard}
                                    className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-md bg-emerald-700 px-3 font-sans text-xs font-medium text-white transition-colors hover:bg-emerald-800 focus-visible:ring-2 focus-visible:ring-emerald-700 focus-visible:ring-offset-2 focus-visible:ring-offset-background focus-visible:outline-none active:bg-emerald-900 motion-reduce:transition-none sm:h-8 dark:bg-emerald-400 dark:text-emerald-950 dark:hover:bg-emerald-300 dark:focus-visible:ring-emerald-300"
                                >
                                    {copied ? (
                                        <>
                                            <Check
                                                className="size-3.5"
                                                aria-hidden="true"
                                            />
                                            Tersalin!
                                        </>
                                    ) : (
                                        <>
                                            <Copy
                                                className="size-3.5"
                                                aria-hidden="true"
                                            />
                                            Salin Kredensial
                                        </>
                                    )}
                                    <span
                                        className="sr-only"
                                        aria-live="polite"
                                    >
                                        {copied
                                            ? 'Kredensial tersalin ke clipboard.'
                                            : ''}
                                    </span>
                                </button>
                            </div>
                        </div>
                        <button
                            type="button"
                            aria-label="Tutup notifikasi"
                            onClick={() => setVisible(false)}
                            className="-mt-1 -mr-1 inline-flex size-10 shrink-0 items-center justify-center rounded-md text-emerald-800 transition-colors hover:bg-emerald-700/10 focus-visible:ring-2 focus-visible:ring-emerald-700 focus-visible:outline-none motion-reduce:transition-none sm:size-9 dark:text-emerald-200 dark:hover:bg-emerald-300/10 dark:focus-visible:ring-emerald-300"
                        >
                            <X className="size-4" aria-hidden="true" />
                        </button>
                    </div>
                </motion.div>
            </AnimatePresence>
        </MotionConfig>
    );
}
