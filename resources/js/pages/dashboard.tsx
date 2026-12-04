import { Head, Link } from '@inertiajs/react';
import {
    Activity,
    BookOpen,
    CalendarCheck,
    CheckCircle2,
    ChevronRight,
    Clock,
    LayoutGrid,
    MapPin,
    ShieldCheck,
    Users,
} from 'lucide-react';
import AppLayout from '@/layouts/app-layout';
import { StatusBadge } from '@/components/kokonutui/status-badge';
import { Button } from '@/components/ui/button';
import {
    Card,
    CardContent,
    CardDescription,
    CardHeader,
    CardTitle,
} from '@/components/ui/card';
import { usePermissions } from '@/hooks/use-permissions';
import { dashboard } from '@/routes';

type Scope = 'all' | 'assigned' | 'own' | null;

type Summary = {
    hadir: number;
    terlambat: number;
    izin: number;
    sakit: number;
    present: number;
    total: number;
};

type Props = {
    scope: Scope;
    date?: string;
    all?: {
        summary: Summary;
    };
    assigned?: {
        summary: Summary;
        students: Array<{ id: number; student_name: string; place_name: string }>;
    };
    own?: {
        placement: { id: number; status: string };
        status: string;
        status_label: string;
        badge_variant: string;
        journal_count: number;
        isReadOnly: boolean;
    } | null;
};

const badgeMap = (variant: string): 'active' | 'inactive' | 'warning' => {
    if (variant === 'success') return 'active';
    if (variant === 'danger') return 'inactive';
    return 'warning';
};

const formatDate = (val?: string): string => {
    if (!val) return '';
    return `${val.slice(8, 10)}/${val.slice(5, 7)}/${val.slice(0, 4)}`;
};

export default function Dashboard({ scope, date, all, assigned, own }: Props) {
    const { can } = usePermissions();

    return (
        <AppLayout breadcrumbs={[{ title: 'Dashboard', href: dashboard() }]}>
            <Head title="Dashboard" />

            <div className="flex flex-1 flex-col gap-6 p-6">
                <div>
                    <h1 className="text-2xl font-bold tracking-tight">Dashboard e-PKL</h1>
                    <p className="text-sm text-muted-foreground">
                        Ringkasan aktivitas PKL, kehadiran harian, dan informasi program.
                    </p>
                </div>

                {/* Scope: OWN (Peserta) */}
                {scope === 'own' && (
                    <div className="grid gap-6 md:grid-cols-2">
                        <Card>
                            <CardHeader className="pb-3">
                                <CardTitle className="text-base flex items-center gap-2">
                                    <CalendarCheck className="h-4 w-4 text-primary" />
                                    Kehadiran Hari Ini ({formatDate(date)})
                                </CardTitle>
                                <CardDescription>Status absensi harian berbasis GPS</CardDescription>
                            </CardHeader>
                            <CardContent className="space-y-4">
                                {own ? (
                                    <>
                                        <div className="flex items-center justify-between">
                                            <span className="text-sm text-muted-foreground">Status kehadiran:</span>
                                            <StatusBadge
                                                status={badgeMap(own.badge_variant)}
                                                label={own.status_label}
                                            />
                                        </div>
                                        <Button asChild size="sm" className="w-full gap-2">
                                            <Link href="/attendance">
                                                Buka Menu Absensi <ChevronRight className="h-4 w-4" />
                                            </Link>
                                        </Button>
                                    </>
                                ) : (
                                    <p className="text-sm text-muted-foreground">
                                        Anda belum memiliki penempatan PKL aktif.
                                    </p>
                                )}
                            </CardContent>
                        </Card>

                        <Card>
                            <CardHeader className="pb-3">
                                <CardTitle className="text-base flex items-center gap-2">
                                    <BookOpen className="h-4 w-4 text-primary" />
                                    Jurnal Kegiatan Hari Ini
                                </CardTitle>
                                <CardDescription>Laporan kegiatan PKL yang dikerjakan</CardDescription>
                            </CardHeader>
                            <CardContent className="space-y-4">
                                {own ? (
                                    <>
                                        <div className="flex items-center justify-between">
                                            <span className="text-sm text-muted-foreground">Jurnal terisi:</span>
                                            <span className="text-sm font-semibold">{own.journal_count} entri kegiatan</span>
                                        </div>
                                        <Button asChild variant="outline" size="sm" className="w-full gap-2">
                                            <Link href="/journals">
                                                Tulis Jurnal Harian <ChevronRight className="h-4 w-4" />
                                            </Link>
                                        </Button>
                                    </>
                                ) : (
                                    <p className="text-sm text-muted-foreground">
                                        Menu jurnal akan aktif setelah penempatan terdaftar.
                                    </p>
                                )}
                            </CardContent>
                        </Card>
                    </div>
                )}

                {/* Scope: ASSIGNED (Guru / Pembimbing Lapangan) */}
                {scope === 'assigned' && assigned && (
                    <div className="space-y-6">
                        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
                            <Card className="p-3">
                                <p className="text-xs text-muted-foreground">Total Siswa Binaan</p>
                                <p className="text-2xl font-bold">{assigned.summary.total}</p>
                            </Card>
                            <Card className="p-3 bg-green-50/50 dark:bg-green-950/20 border-green-200/50">
                                <p className="text-xs text-green-700 dark:text-green-400 font-medium">Hadir Tepat</p>
                                <p className="text-2xl font-bold text-green-800 dark:text-green-300">{assigned.summary.hadir}</p>
                            </Card>
                            <Card className="p-3 bg-amber-50/50 dark:bg-amber-950/20 border-amber-200/50">
                                <p className="text-xs text-amber-700 dark:text-amber-400 font-medium">Terlambat</p>
                                <p className="text-2xl font-bold text-amber-800 dark:text-amber-300">{assigned.summary.terlambat}</p>
                            </Card>
                            <Card className="p-3 bg-blue-50/50 dark:bg-blue-950/20 border-blue-200/50">
                                <p className="text-xs text-blue-700 dark:text-blue-400 font-medium">Izin</p>
                                <p className="text-2xl font-bold text-blue-800 dark:text-blue-300">{assigned.summary.izin}</p>
                            </Card>
                            <Card className="p-3 bg-blue-50/50 dark:bg-blue-950/20 border-blue-200/50">
                                <p className="text-xs text-blue-700 dark:text-blue-400 font-medium">Sakit</p>
                                <p className="text-2xl font-bold text-blue-800 dark:text-blue-300">{assigned.summary.sakit}</p>
                            </Card>
                            <Card className="p-3">
                                <p className="text-xs text-muted-foreground font-medium">Total Terhitung Hadir</p>
                                <p className="text-2xl font-bold">{assigned.summary.present}</p>
                            </Card>
                        </div>

                        <div className="grid gap-6 md:grid-cols-2">
                            <Card>
                                <CardHeader>
                                    <CardTitle className="text-base">Siswa Binaan Terbaru</CardTitle>
                                    <CardDescription>Daftar penempatan aktif siswa bimbingan Anda</CardDescription>
                                </CardHeader>
                                <CardContent>
                                    {assigned.students.length === 0 ? (
                                        <p className="text-xs text-muted-foreground">Belum ada siswa binaan aktif.</p>
                                    ) : (
                                        <div className="space-y-3">
                                            {assigned.students.map((st) => (
                                                <div key={st.id} className="flex items-center justify-between text-sm border-b pb-2 last:border-0">
                                                    <div>
                                                        <div className="font-medium">{st.student_name}</div>
                                                        <div className="text-xs text-muted-foreground">{st.place_name}</div>
                                                    </div>
                                                    <Button asChild size="sm" variant="ghost" className="h-7 text-xs">
                                                        <Link href={`/monitoring/${st.id}`}>Rekap</Link>
                                                    </Button>
                                                </div>
                                            ))}
                                        </div>
                                    )}
                                </CardContent>
                            </Card>

                            <Card>
                                <CardHeader>
                                    <CardTitle className="text-base">Tautan Aksi Cepat</CardTitle>
                                    <CardDescription>Menu pengawasan dan review kegiatan</CardDescription>
                                </CardHeader>
                                <CardContent className="space-y-3">
                                    <Button asChild variant="outline" className="w-full justify-start gap-2">
                                        <Link href="/monitoring">
                                            <Activity className="h-4 w-4" /> Monitoring Harian Siswa
                                        </Link>
                                    </Button>
                                    <Button asChild variant="outline" className="w-full justify-start gap-2">
                                        <Link href="/attendance/review">
                                            <CalendarCheck className="h-4 w-4" /> Review Pengajuan Koreksi & Izin
                                        </Link>
                                    </Button>
                                    <Button asChild variant="outline" className="w-full justify-start gap-2">
                                        <Link href="/journals/review">
                                            <BookOpen className="h-4 w-4" /> Review & Validasi Jurnal Kegiatan
                                        </Link>
                                    </Button>
                                </CardContent>
                            </Card>
                        </div>
                    </div>
                )}

                {/* Scope: ALL (Admin) */}
                {scope === 'all' && (
                    <div className="space-y-6">
                        {all && (
                            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
                                <Card className="p-3">
                                    <p className="text-xs text-muted-foreground">Total Seluruh Siswa</p>
                                    <p className="text-2xl font-bold">{all.summary.total}</p>
                                </Card>
                                <Card className="p-3 bg-green-50/50 dark:bg-green-950/20 border-green-200/50">
                                    <p className="text-xs text-green-700 dark:text-green-400 font-medium">Hadir Tepat</p>
                                    <p className="text-2xl font-bold text-green-800 dark:text-green-300">{all.summary.hadir}</p>
                                </Card>
                                <Card className="p-3 bg-amber-50/50 dark:bg-amber-950/20 border-amber-200/50">
                                    <p className="text-xs text-amber-700 dark:text-amber-400 font-medium">Terlambat</p>
                                    <p className="text-2xl font-bold text-amber-800 dark:text-amber-300">{all.summary.terlambat}</p>
                                </Card>
                                <Card className="p-3 bg-blue-50/50 dark:bg-blue-950/20 border-blue-200/50">
                                    <p className="text-xs text-blue-700 dark:text-blue-400 font-medium">Izin</p>
                                    <p className="text-2xl font-bold text-blue-800 dark:text-blue-300">{all.summary.izin}</p>
                                </Card>
                                <Card className="p-3 bg-blue-50/50 dark:bg-blue-950/20 border-blue-200/50">
                                    <p className="text-xs text-blue-700 dark:text-blue-400 font-medium">Sakit</p>
                                    <p className="text-2xl font-bold text-blue-800 dark:text-blue-300">{all.summary.sakit}</p>
                                </Card>
                                <Card className="p-3">
                                    <p className="text-xs text-muted-foreground font-medium">Total Terhitung Hadir</p>
                                    <p className="text-2xl font-bold">{all.summary.present}</p>
                                </Card>
                            </div>
                        )}

                        <div className="grid gap-4 md:grid-cols-3">
                            <Link href="/monitoring">
                                <Card className="h-full transition-colors hover:bg-muted/50">
                                    <CardHeader>
                                        <Activity className="size-6 text-primary" />
                                        <CardTitle>Monitoring Presensi PKL</CardTitle>
                                        <CardDescription>Pantau kehadiran GPS harian seluruh peserta magang.</CardDescription>
                                    </CardHeader>
                                </Card>
                            </Link>
                            {can('users.view') && (
                                <Link href="/users">
                                    <Card className="h-full transition-colors hover:bg-muted/50">
                                        <CardHeader>
                                            <Users className="size-6 text-muted-foreground" />
                                            <CardTitle>Pengguna</CardTitle>
                                            <CardDescription>Kelola akun admin, guru pembimbing, dan pembimbing lapangan.</CardDescription>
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
                                            <CardDescription>Atur peran dan permission pengguna.</CardDescription>
                                        </CardHeader>
                                    </Card>
                                </Link>
                            )}
                        </div>
                    </div>
                )}

                {scope === null && (
                    <Card>
                        <CardHeader>
                            <CardTitle>Belum ada akses dashboard</CardTitle>
                            <CardDescription>
                                Akun Anda belum diberi akses dashboard. Hubungi admin sekolah.
                            </CardDescription>
                        </CardHeader>
                    </Card>
                )}
            </div>
        </AppLayout>
    );
}
