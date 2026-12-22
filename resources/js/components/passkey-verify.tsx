import type { UrlMethodPair } from '@inertiajs/core';
import { router } from '@inertiajs/react';
import { usePasskeyVerify } from '@laravel/passkeys/react';
import { KeyRound } from 'lucide-react';
import InputError from '@/components/input-error';
import { Button } from '@/components/ui/button';
import { Separator } from '@/components/ui/separator';
import { Spinner } from '@/components/ui/spinner';
import { cn } from '@/lib/utils';

type Props = {
    routes?: {
        options: UrlMethodPair;
        submit: UrlMethodPair;
    };
    label?: string;
    loadingLabel?: string;
    separator?: string;
    separatorBg?: string;
};

export default function PasskeyVerify({
    routes,
    label,
    loadingLabel,
    separator,
    separatorBg = 'bg-card',
}: Props = {}) {
    const { verify, isLoading, error, isSupported } = usePasskeyVerify({
        ...(routes && {
            routes: {
                options: routes.options.url,
                submit: routes.submit.url,
            },
        }),
        onSuccess: (response) => {
            router.visit(response.redirect ?? '/dashboard');
        },
    });

    if (!isSupported) {
        return null;
    }

    return (
        <div className="mb-5">
            <div className="grid gap-2">
                <Button
                    type="button"
                    variant="outline"
                    className="h-11 w-full text-sm font-medium shadow-xs sm:h-10"
                    onClick={verify}
                    disabled={isLoading}
                >
                    {isLoading ? (
                        <Spinner className="size-4" />
                    ) : (
                        <KeyRound className="size-4 text-muted-foreground" />
                    )}
                    {isLoading
                        ? (loadingLabel ?? 'Memverifikasi passkey...')
                        : (label ?? 'Masuk dengan passkey')}
                </Button>
                {error && (
                    <InputError message={error} className="text-center" />
                )}
            </div>

            <div className="relative my-5">
                <div className="absolute inset-0 flex items-center">
                    <Separator className="w-full" />
                </div>
                <div className="relative flex justify-center text-xs">
                    <span
                        className={cn(
                            'px-2.5 text-xs text-muted-foreground',
                            separatorBg,
                        )}
                    >
                        {separator ?? 'Atau masuk dengan nama pengguna'}
                    </span>
                </div>
            </div>
        </div>
    );
}
