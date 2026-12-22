import { Head } from '@inertiajs/react';
import { ArrowLeft, Moon, RotateCw, Sun } from 'lucide-react';
import AppLogoIcon from '@/components/app-logo-icon';
import { Button } from '@/components/ui/button';
import { useAppearance } from '@/hooks/use-appearance';
import { cn } from '@/lib/utils';
import { home, login } from '@/routes';

export type ErrorStatus = 403 | 404 | 419 | 429 | 500 | 503;

type ErrorTone = 'primary' | 'muted' | 'warning' | 'danger';

type ErrorContent = {
    title: string;
    description: string;
    steps: string[];
    tone: ErrorTone;
    recovery: 'home' | 'login' | 'retry';
};

const ERROR_CONTENT: Record<ErrorStatus, ErrorContent> = {
    403: {
        title: 'Akses ke halaman ini dibatasi',
        description:
            'Halaman ini hanya tersedia untuk peran atau izin tertentu. Akun Anda saat ini belum memiliki izin untuk membukanya.',
        steps: [
            'Pastikan Anda masuk dengan akun yang sesuai dengan peran Anda.',
            'Jika akses ini seharusnya tersedia, hubungi admin sekolah untuk memeriksa hak akses akun.',
        ],
        tone: 'primary',
        recovery: 'home',
    },
    404: {
        title: 'Halaman tidak ditemukan',
        description:
            'Alamat yang Anda buka tidak tersedia. Tautan mungkin salah ketik, sudah dipindahkan, atau halaman telah dihapus.',
        steps: [
            'Periksa kembali alamat halaman yang Anda tuju.',
            'Kembali ke beranda dan lanjutkan melalui menu utama.',
        ],
        tone: 'muted',
        recovery: 'home',
    },
    419: {
        title: 'Sesi Anda telah berakhir',
        description:
            'Halaman ini terbuka terlalu lama atau sesi Anda sudah berakhir, sehingga permintaan tidak dapat diproses.',
        steps: [
            'Muat ulang halaman, lalu kirim ulang formulir Anda.',
            'Jika masih gagal, masuk kembali untuk memperbarui sesi.',
        ],
        tone: 'warning',
        recovery: 'login',
    },
    429: {
        title: 'Terlalu banyak percobaan',
        description:
            'Batas percobaan dalam waktu singkat telah tercapai. Sistem membatasi sementara untuk menjaga keamanan layanan.',
        steps: [
            'Tunggu sekitar satu menit sebelum mencoba lagi.',
            'Hindari mengirim ulang formulir berulang kali.',
        ],
        tone: 'warning',
        recovery: 'retry',
    },
    500: {
        title: 'Terjadi kendala pada server',
        description:
            'Permintaan Anda belum dapat diproses karena kesalahan internal pada server. Coba beberapa saat lagi.',
        steps: [
            'Muat ulang halaman beberapa saat lagi.',
            'Jika kendala berlanjut, hubungi admin sekolah dan sebutkan kode 500.',
        ],
        tone: 'danger',
        recovery: 'retry',
    },
    503: {
        title: 'Layanan sedang tidak tersedia',
        description:
            'e-PKL SMK sedang dalam pemeliharaan atau pembaruan sistem. Layanan akan tersedia kembali secepatnya.',
        steps: [
            'Coba lagi beberapa menit lagi.',
            'Simpan pekerjaan Anda sebelum memuat ulang halaman.',
        ],
        tone: 'warning',
        recovery: 'retry',
    },
};

const TONE_CLASS: Record<ErrorTone, string> = {
    primary: 'text-primary',
    muted: 'text-muted-foreground',
    warning: 'text-perhatian',
    danger: 'text-destructive dark:text-destructive-foreground',
};

export default function ErrorPage({ status }: { status: ErrorStatus }) {
    const content = ERROR_CONTENT[status];
    const primaryHref = content.recovery === 'login' ? login.url() : home.url();

    return (
        <>
            <Head title={`${status} - ${content.title}`} />

            <div className="flex min-h-svh flex-col bg-background">
                <header className="mx-auto flex w-full max-w-4xl items-center justify-between gap-4 px-4 py-5 sm:px-6 lg:px-8">
                    <a
                        href={home.url()}
                        aria-label="Kembali ke beranda e-PKL SMK"
                        className="inline-flex items-center gap-2.5 rounded-lg focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none"
                    >
                        <span className="flex size-9 items-center justify-center rounded-lg bg-primary text-primary-foreground">
                            <AppLogoIcon className="size-5 fill-current" />
                        </span>
                        <span className="flex flex-col leading-tight">
                            <span className="text-sm font-semibold tracking-tight text-foreground">
                                e-PKL SMK
                            </span>
                            <span className="text-xs text-muted-foreground">
                                Sistem Informasi PKL
                            </span>
                        </span>
                    </a>
                    <ThemeToggle />
                </header>

                <main className="flex flex-1 items-center px-4 py-6 sm:px-6 sm:py-10 lg:px-8">
                    <div className="mx-auto grid w-full max-w-4xl overflow-hidden rounded-2xl border border-border bg-card shadow-xs lg:grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)]">
                        <div className="flex flex-col justify-between gap-8 border-b border-border bg-secondary/60 px-6 py-8 sm:px-8 lg:border-e lg:border-b-0 lg:px-10 lg:py-10">
                            <span
                                className={cn(
                                    'text-[clamp(3.75rem,10vw,6rem)] leading-none font-semibold tracking-tight tabular-nums',
                                    TONE_CLASS[content.tone],
                                )}
                            >
                                {status}
                            </span>
                            <p className="max-w-[26ch] text-sm leading-relaxed text-muted-foreground">
                                Sertakan kode {status} jika Anda menghubungi
                                admin sekolah.
                            </p>
                        </div>

                        <div className="flex flex-col justify-center gap-6 px-6 py-8 sm:px-8 lg:px-10 lg:py-12">
                            <div className="space-y-3">
                                <h1 className="text-2xl leading-tight font-semibold tracking-tight text-balance text-card-foreground sm:text-[1.75rem]">
                                    {content.title}
                                </h1>
                                <p className="max-w-prose text-[15px] leading-relaxed text-muted-foreground">
                                    {content.description}
                                </p>
                            </div>

                            <div className="space-y-2.5">
                                <p className="text-sm font-medium text-foreground">
                                    Yang bisa Anda lakukan
                                </p>
                                <ul className="space-y-2">
                                    {content.steps.map((step) => (
                                        <li
                                            key={step}
                                            className="flex gap-2.5 text-sm leading-relaxed text-muted-foreground"
                                        >
                                            <span
                                                aria-hidden="true"
                                                className="mt-[0.45rem] size-1.5 shrink-0 rounded-full bg-primary/70"
                                            />
                                            <span>{step}</span>
                                        </li>
                                    ))}
                                </ul>
                            </div>

                            <div className="flex flex-col gap-2.5 pt-1 sm:flex-row sm:items-center">
                                {content.recovery === 'retry' ? (
                                    <Button
                                        type="button"
                                        onClick={() => window.location.reload()}
                                        className="w-full sm:w-auto"
                                    >
                                        <RotateCw
                                            className="size-4"
                                            aria-hidden="true"
                                        />
                                        {status === 500
                                            ? 'Muat Ulang Halaman'
                                            : 'Coba Lagi'}
                                    </Button>
                                ) : (
                                    <Button
                                        asChild
                                        className="w-full sm:w-auto"
                                    >
                                        <a href={primaryHref}>
                                            {content.recovery === 'home' && (
                                                <ArrowLeft
                                                    className="size-4"
                                                    aria-hidden="true"
                                                />
                                            )}
                                            {content.recovery === 'login'
                                                ? 'Masuk Kembali'
                                                : 'Kembali ke Beranda'}
                                        </a>
                                    </Button>
                                )}

                                {content.recovery !== 'home' && (
                                    <Button
                                        asChild
                                        variant="outline"
                                        className="w-full sm:w-auto"
                                    >
                                        <a href={home.url()}>Ke Beranda</a>
                                    </Button>
                                )}
                            </div>
                        </div>
                    </div>
                </main>

                <footer className="mx-auto w-full max-w-4xl px-4 pb-6 text-center text-xs text-muted-foreground sm:px-6 lg:px-8">
                    &copy; {new Date().getFullYear()} e-PKL SMK &bull; Seluruh
                    hak cipta dilindungi.
                </footer>
            </div>
        </>
    );
}

function ThemeToggle() {
    const { resolvedAppearance, updateAppearance } = useAppearance();
    const isDark = resolvedAppearance === 'dark';

    return (
        <button
            type="button"
            onClick={() => updateAppearance(isDark ? 'light' : 'dark')}
            aria-label={isDark ? 'Gunakan mode terang' : 'Gunakan mode gelap'}
            title={isDark ? 'Mode terang' : 'Mode gelap'}
            className="inline-flex size-9 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none"
        >
            {isDark ? <Sun className="size-4" /> : <Moon className="size-4" />}
        </button>
    );
}
