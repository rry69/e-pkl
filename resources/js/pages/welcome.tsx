import { Head, Link, usePage } from '@inertiajs/react';
import AppLogoIcon from '@/components/app-logo-icon';
import { dashboard, login } from '@/routes';

export default function Welcome() {
    const { auth } = usePage().props;

    return (
        <>
            <Head title="Selamat datang" />

            <div className="flex min-h-screen flex-col items-center justify-center gap-6 bg-background p-6 text-center">
                <div className="flex flex-col items-center gap-4">
                    <AppLogoIcon className="size-16" />
                    <div className="max-w-md space-y-3">
                        <h1 className="text-3xl font-semibold tracking-tight">
                            e-PKL
                        </h1>
                        <p className="text-muted-foreground">
                            Sistem manajemen Praktik Kerja Lapangan SMK. Kelola
                            peserta, pembimbing, penempatan, absensi, dan jurnal
                            dalam satu tempat.
                        </p>
                    </div>
                </div>

                <div className="flex items-center gap-3">
                    {auth.user ? (
                        <Link
                            href={dashboard()}
                            className="inline-flex h-9 items-center rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground hover:bg-primary/90"
                        >
                            Buka Dashboard
                        </Link>
                    ) : (
                        <Link
                            href={login()}
                            className="inline-flex h-9 items-center rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground hover:bg-primary/90"
                        >
                            Masuk
                        </Link>
                    )}
                </div>
            </div>
        </>
    );
}
