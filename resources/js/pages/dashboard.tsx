import { Head, Link } from '@inertiajs/react';
import { ShieldCheck, Users } from 'lucide-react';
import {
    Card,
    CardDescription,
    CardHeader,
    CardTitle,
} from '@/components/ui/card';
import { usePermissions } from '@/hooks/use-permissions';
import { dashboard } from '@/routes';

type Scope = 'all' | 'assigned' | 'own' | null;

type Props = {
    scope: Scope;
};

export default function Dashboard({ scope }: Props) {
    const { can } = usePermissions();

    return (
        <>
            <Head title="Dashboard" />

            <div className="flex flex-1 flex-col gap-6 p-4">
                <div>
                    <h1 className="text-2xl font-semibold tracking-tight">
                        Dashboard
                    </h1>
                    <p className="text-sm text-muted-foreground">
                        Selamat datang di e-PKL.
                    </p>
                </div>

                {scope === 'all' && (
                    <div className="grid gap-4 md:grid-cols-2">
                        {can('users.view') && (
                            <Link href="/users">
                                <Card className="h-full transition-colors hover:bg-muted/50">
                                    <CardHeader>
                                        <Users className="size-6 text-muted-foreground" />
                                        <CardTitle>Pengguna</CardTitle>
                                        <CardDescription>
                                            Kelola akun admin, guru pembimbing,
                                            dan pembimbing lapangan.
                                        </CardDescription>
                                    </CardHeader>
                                </Card>
                            </Link>
                        )}

                        {can('roles.view') && (
                            <Link href="/roles">
                                <Card className="h-full transition-colors hover:bg-muted/50">
                                    <CardHeader>
                                        <ShieldCheck className="size-6 text-muted-foreground" />
                                        <CardTitle>Peran & Hak Akses</CardTitle>
                                        <CardDescription>
                                            Atur peran dan permission yang dapat
                                            diakses.
                                        </CardDescription>
                                    </CardHeader>
                                </Card>
                            </Link>
                        )}
                    </div>
                )}

                {scope === 'assigned' && (
                    <Card>
                        <CardHeader>
                            <CardTitle>Monitoring binaan</CardTitle>
                            <CardDescription>
                                Ringkasan peserta binaan akan tampil di sini
                                setelah modul penempatan tersedia.
                            </CardDescription>
                        </CardHeader>
                    </Card>
                )}

                {scope === 'own' && (
                    <Card>
                        <CardHeader>
                            <CardTitle>Ringkasan peserta</CardTitle>
                            <CardDescription>
                                Absensi, jurnal, dan progres PKL Anda akan
                                tampil di sini setelah modul PKL tersedia.
                            </CardDescription>
                        </CardHeader>
                    </Card>
                )}

                {scope === null && (
                    <Card>
                        <CardHeader>
                            <CardTitle>Belum ada akses dashboard</CardTitle>
                            <CardDescription>
                                Akun Anda belum diberi akses dashboard. Hubungi
                                admin sekolah.
                            </CardDescription>
                        </CardHeader>
                    </Card>
                )}
            </div>
        </>
    );
}

Dashboard.layout = {
    breadcrumbs: [
        {
            title: 'Dashboard',
            href: dashboard(),
        },
    ],
};
