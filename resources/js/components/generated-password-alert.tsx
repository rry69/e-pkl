import { usePage } from '@inertiajs/react';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';

export function GeneratedPasswordAlert() {
    const generated = usePage().flash?.generated_password;

    if (!generated) {
        return null;
    }

    return (
        <Alert>
            <AlertTitle>Password sementara</AlertTitle>
            <AlertDescription>
                <p>
                    Sampaikan kredensial ini ke pengguna. Password hanya
                    ditampilkan sekali.
                </p>
                <p className="mt-2 font-mono text-sm">
                    {generated.username} / {generated.password}
                </p>
            </AlertDescription>
        </Alert>
    );
}
