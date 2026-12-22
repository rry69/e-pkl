import { Link, usePage } from '@inertiajs/react';
import { KeyRound, X } from 'lucide-react';
import { AnimatePresence, MotionConfig, motion } from 'motion/react';
import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { edit } from '@/routes/security';
import type { Auth } from '@/types/auth';

const dismissKey = (userId: number) => `password-reminder-dismissed:${userId}`;

export function PasswordChangeBanner() {
    const page = usePage<{ auth: Auth }>();
    const user = page.props.auth.user;
    const url = page.url;
    const userId = user?.id ?? null;
    const mustChange = Boolean(user?.must_change_password);
    const [dismissed, setDismissed] = useState(false);

    useEffect(() => {
        if (userId === null) {
            return;
        }

        try {
            if (!mustChange) {
                sessionStorage.removeItem(dismissKey(userId));
                setDismissed(false);
                return;
            }

            setDismissed(sessionStorage.getItem(dismissKey(userId)) === '1');
        } catch {
            setDismissed(false);
        }
    }, [userId, mustChange]);

    const dismiss = () => {
        if (user) {
            try {
                sessionStorage.setItem(dismissKey(user.id), '1');
            } catch {
                // Storage can be unavailable in private browsing.
            }
        }

        setDismissed(true);
    };

    const onSecurityPage = url.split('?')[0].startsWith('/settings/security');
    const visible = mustChange && !dismissed && !onSecurityPage;

    return (
        <MotionConfig reducedMotion="user">
            <AnimatePresence>
                {visible && (
                    <motion.div
                        key="password-reminder"
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: 'auto', opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        transition={{
                            duration: 0.35,
                            ease: [0.16, 1, 0.3, 1],
                        }}
                        className="overflow-hidden"
                    >
                        <div className="px-4 pt-4">
                            <div
                                role="status"
                                aria-labelledby="password-reminder-title"
                                className="flex flex-col gap-3 rounded-xl border border-primary/20 bg-primary/5 px-4 py-3 sm:flex-row sm:items-center sm:gap-4 dark:bg-primary/10"
                            >
                                <div className="flex min-w-0 flex-1 items-start gap-3">
                                    <KeyRound
                                        aria-hidden="true"
                                        className="mt-0.5 size-4 shrink-0 text-primary"
                                    />
                                    <div className="min-w-0">
                                        <p
                                            id="password-reminder-title"
                                            className="text-sm leading-5 font-medium text-foreground"
                                        >
                                            Ganti password awal
                                        </p>
                                        <p className="mt-0.5 text-sm leading-5 text-muted-foreground">
                                            Akun ini masih memakai password
                                            sementara dari admin. Ganti dengan
                                            password pribadi agar akun tetap
                                            aman.
                                        </p>
                                    </div>
                                </div>
                                <div className="flex shrink-0 items-center gap-1 self-end sm:self-auto">
                                    <Button asChild size="sm" className="h-8">
                                        <Link href={edit()}>
                                            Ganti password
                                        </Link>
                                    </Button>
                                    <Button
                                        type="button"
                                        variant="ghost"
                                        size="icon"
                                        className="size-8 text-muted-foreground hover:text-foreground"
                                        onClick={dismiss}
                                        aria-label="Tutup pengingat ganti password"
                                    >
                                        <X className="size-4" />
                                    </Button>
                                </div>
                            </div>
                        </div>
                    </motion.div>
                )}
            </AnimatePresence>
        </MotionConfig>
    );
}
