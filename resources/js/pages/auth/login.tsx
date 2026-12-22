import { Form, Head, setLayoutProps } from '@inertiajs/react';
import { AlertCircle, CheckCircle2, Lock, Moon, Sun, User } from 'lucide-react';
import { useState } from 'react';
import InputError from '@/components/input-error';
import PasswordInput from '@/components/password-input';
import PasskeyVerify from '@/components/passkey-verify';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Spinner } from '@/components/ui/spinner';
import { useAppearance } from '@/hooks/use-appearance';
import { store } from '@/routes/login';

type Props = {
    status?: string;
};

const NETWORK_ERROR_MESSAGE =
    'Tidak dapat terhubung ke server. Periksa koneksi internet Anda, lalu coba lagi.';

function httpErrorMessage(status: number): string {
    if (status === 419) {
        return 'Sesi Anda telah berakhir. Muat ulang halaman ini, lalu coba masuk kembali.';
    }

    if (status === 503) {
        return 'Server sedang dalam pemeliharaan. Silakan coba beberapa saat lagi.';
    }

    return 'Terjadi kendala pada server. Silakan coba beberapa saat lagi.';
}

export default function Login({ status }: Props) {
    const [formError, setFormError] = useState<string | null>(null);

    setLayoutProps({
        title: 'Masuk ke Akun',
        description:
            'Masukkan nama pengguna dan kata sandi Anda untuk melanjutkan',
    });

    return (
        <>
            <Head title="Masuk" />

            <ThemeToggle />

            {status && (
                <div
                    role="status"
                    className="mb-5 flex items-start gap-2.5 rounded-lg border border-emerald-500/20 bg-emerald-500/10 p-3 text-sm text-emerald-700 dark:border-emerald-500/30 dark:text-emerald-300"
                >
                    <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                    <span>{status}</span>
                </div>
            )}

            {formError && (
                <div
                    role="alert"
                    className="mb-5 flex items-start gap-2.5 rounded-lg border border-destructive/25 bg-destructive/10 p-3 text-sm text-destructive"
                >
                    <AlertCircle className="mt-0.5 size-4 shrink-0" />
                    <span>{formError}</span>
                </div>
            )}

            <PasskeyVerify
                label="Masuk dengan Passkey"
                loadingLabel="Memverifikasi passkey..."
                separator="Atau masuk dengan nama pengguna"
            />

            <Form
                {...store.form()}
                resetOnSuccess={['password']}
                className="flex flex-col gap-[clamp(1rem,4vw,1.25rem)]"
                onStart={() => setFormError(null)}
                onNetworkError={() => setFormError(NETWORK_ERROR_MESSAGE)}
                onHttpException={(response) =>
                    setFormError(httpErrorMessage(response.status))
                }
            >
                {({ processing, errors }) => (
                    <>
                        <div className="grid gap-4">
                            <div className="grid gap-2">
                                <Label
                                    htmlFor="username"
                                    className="text-sm font-medium"
                                >
                                    Nama pengguna
                                </Label>
                                <div className="relative">
                                    <Input
                                        id="username"
                                        type="text"
                                        name="username"
                                        required
                                        autoFocus
                                        autoComplete="username"
                                        placeholder="NISN, NIP, atau nama pengguna"
                                        className="h-11 pl-9.5 sm:h-10"
                                        aria-invalid={
                                            errors.username ? 'true' : undefined
                                        }
                                        aria-describedby={
                                            errors.username
                                                ? 'username-error'
                                                : undefined
                                        }
                                    />
                                    <User className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
                                </div>
                                <InputError
                                    id="username-error"
                                    message={errors.username}
                                />
                            </div>

                            <div className="grid gap-2">
                                <Label
                                    htmlFor="password"
                                    className="text-sm font-medium"
                                >
                                    Kata sandi
                                </Label>
                                <PasswordInput
                                    id="password"
                                    name="password"
                                    required
                                    autoComplete="current-password"
                                    placeholder="Masukkan kata sandi"
                                    className="h-11 sm:h-10"
                                    startIcon={Lock}
                                    aria-invalid={
                                        errors.password ? 'true' : undefined
                                    }
                                    aria-describedby={
                                        errors.password
                                            ? 'password-error'
                                            : undefined
                                    }
                                />
                                <InputError
                                    id="password-error"
                                    message={errors.password}
                                />
                            </div>

                            <div className="flex min-h-11 items-center space-x-2.5 pt-0.5 sm:min-h-0">
                                <Checkbox
                                    id="remember"
                                    name="remember"
                                    value="1"
                                />
                                <Label
                                    htmlFor="remember"
                                    className="cursor-pointer text-xs font-normal text-muted-foreground select-none hover:text-foreground"
                                >
                                    Ingat saya di perangkat ini
                                </Label>
                            </div>

                            <Button
                                type="submit"
                                size="lg"
                                className="mt-1 h-11 w-full font-medium shadow-xs sm:h-10"
                                disabled={processing}
                                data-test="login-button"
                            >
                                {processing ? (
                                    <>
                                        <Spinner className="size-4" />
                                        <span>Memproses...</span>
                                    </>
                                ) : (
                                    <span>Masuk ke Akun</span>
                                )}
                            </Button>
                        </div>

                        <div className="rounded-lg border border-border/70 bg-muted/30 p-3 text-center text-xs text-muted-foreground">
                            <span>Lupa kata sandi? Hubungi </span>
                            <span className="font-medium text-foreground">
                                admin sekolah
                            </span>
                            <span> atau guru pembimbing Anda.</span>
                        </div>
                    </>
                )}
            </Form>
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
            className="absolute top-4 right-4 inline-flex size-9 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:ring-[3px] focus-visible:ring-ring focus-visible:outline-none"
        >
            {isDark ? <Sun className="size-4" /> : <Moon className="size-4" />}
        </button>
    );
}
