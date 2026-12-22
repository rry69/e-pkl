import { Link } from '@inertiajs/react';
import AppLogoIcon from '@/components/app-logo-icon';
import { home } from '@/routes';
import type { AuthLayoutProps } from '@/types';

export default function AuthSimpleLayout({
    children,
    title,
    description,
}: AuthLayoutProps) {
    return (
        <div className="flex min-h-dvh flex-col items-center bg-background px-4 py-[clamp(1rem,4vh,2rem)] sm:px-6 lg:px-8">
            <div className="my-auto w-full max-w-md space-y-[clamp(1rem,3vh,1.5rem)]">
                {/* Branding Header */}
                <div className="flex flex-col items-center text-center">
                    <Link
                        href={home()}
                        className="group flex flex-col items-center gap-2.5 rounded-xl p-1 transition-opacity hover:opacity-90 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:outline-none"
                        aria-label="Kembali ke beranda e-PKL"
                    >
                        <div className="flex size-[clamp(2.5rem,11vw,2.75rem)] items-center justify-center rounded-xl bg-primary text-primary-foreground shadow-xs transition-transform group-hover:scale-105">
                            <AppLogoIcon className="size-6 fill-current" />
                        </div>
                        <div className="space-y-0.5">
                            <span className="text-lg font-bold tracking-tight text-foreground">
                                e-PKL SMK
                            </span>
                            <span className="block text-xs font-medium text-muted-foreground">
                                Sistem Informasi Praktik Kerja Lapangan
                            </span>
                        </div>
                    </Link>
                </div>

                {/* Main Card Container */}
                <div className="relative rounded-2xl border border-border bg-card p-[clamp(1.25rem,5vw,1.5rem)] shadow-xs sm:p-8">
                    {(title || description) && (
                        <div className="mb-[clamp(1.25rem,4vw,1.5rem)] space-y-1.5 text-center">
                            {title && (
                                <h1 className="text-[clamp(1.125rem,4.5vw,1.25rem)] leading-7 font-semibold tracking-tight text-card-foreground">
                                    {title}
                                </h1>
                            )}
                            {description && (
                                <p className="text-sm text-balance text-muted-foreground">
                                    {description}
                                </p>
                            )}
                        </div>
                    )}

                    {children}
                </div>

                {/* Footer Notice */}
                <p className="text-center text-xs text-muted-foreground">
                    &copy; {new Date().getFullYear()} e-PKL &bull; Seluruh hak
                    cipta dilindungi.
                </p>
            </div>
        </div>
    );
}
