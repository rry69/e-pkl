import { Head, Link } from '@inertiajs/react';
import { Activity, BookOpen, CalendarCheck, ChevronRight, ClipboardCheck, ShieldCheck, Users } from 'lucide-react';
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
        journal_progress: {
            target: number;
            validated_count: number;
            percentage: number;
            remaining: number;
        };
        assessment: { raw: number; display: number } | null;
        isReadOnly: boolean;
    } | null;
};

const summaryItems = [
    { key: 'total', label: 'Penempatan aktif' },
    { key: 'hadir', label: 'Hadir tepat', color: 'text-emerald-600 dark:text-emerald-400' },
    { key: 'terlambat', label: 'Terlambat', color: 'text-amber-600 dark:text-amber-400' },
    { key: 'izin', label: 'Izin', color: 'text-sky-700 dark:text-sky-400' },
    { key: 'sakit', label: 'Sakit', color: 'text-rose-700 dark:text-rose-400' },
    { key: 'present', label: 'Dihitung hadir' },
] as const;

function AttendanceSummary({ summary }: { summary: Summary }) {
    return (
        <dl className="grid grid-cols-2 gap-x-5 gap-y-4 border-y py-4 sm:grid-cols-3 lg:grid-cols-6">
                {summaryItems.map((item) => (
                    <div key={item.key} className="space-y-1">
                        <dt className="text-xs text-muted-foreground">{item.label}</dt>
                    <dd className={`text-2xl font-semibold tabular-nums ${'color' in item ? item.color : ''}`}>
                            {summary[item.key]}
                        </dd>
                </div>
            ))}
        </dl>
    );
}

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
        <>
            <Head title="Dashboard" />

            <div className="flex flex-1 flex-col gap-6 p-4 sm:p-6">
                <div>
                    <h1 className="text-2xl font-semibold tracking-tight">Dashboard</h1>
                    <p className="mt-1 text-sm text-muted-foreground">Ringkasan aktivitas dan kehadiran PKL.</p>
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
                                        {own.journal_progress.target > 0 && (
                                            <div className="flex items-center justify-between">
                                                <span className="text-sm text-muted-foreground">Jurnal tervalidasi:</span>
                                                <span className="text-sm font-semibold">
                                                    {own.journal_progress.validated_count}/{own.journal_progress.target} ({own.journal_progress.percentage}%)
                                                </span>
                                            </div>
                                        )}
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

                        <Card>
                            <CardHeader className="pb-3">
                                <CardTitle className="text-base flex items-center gap-2">
                                    <ClipboardCheck className="h-4 w-4 text-primary" />
                                    Nilai Akhir PKL
                                </CardTitle>
                                <CardDescription>Hasil penilaian berbobot komponen lapangan dan sekolah</CardDescription>
                            </CardHeader>
                            <CardContent className="space-y-4">
                                {own?.assessment ? (
                                    <div className="flex items-center justify-between">
                                        <span className="text-sm text-muted-foreground">Nilai akhir:</span>
                                        <span className="text-xl font-bold">{own.assessment.display}</span>
                                    </div>
                                ) : (
                                    <p className="text-sm text-muted-foreground">
                                        Nilai akhir tampil setelah kedua komponen penilaian difinalkan.
                                    </p>
                                )}
                            </CardContent>
                        </Card>
                    </div>
                )}

                {/* Scope: ASSIGNED (Guru / Pembimbing Lapangan) */}
                {scope === 'assigned' && assigned && (
                    <div className="space-y-6">
                        <AttendanceSummary summary={assigned.summary} />

                        <div className="grid gap-6 md:grid-cols-2">
                            <Card className="border-0 border-t rounded-none shadow-none">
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
                                                <div key={st.id} className="flex items-center justify-between gap-3 border-b pb-2 text-sm last:border-0">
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

                            <Card className="border-0 border-t rounded-none shadow-none">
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
                            <AttendanceSummary summary={all.summary} />
                        )}

                        <div className="grid gap-4 md:grid-cols-3">
                            <Link href="/monitoring">
                                <Card className="h-full rounded-md shadow-none transition-colors hover:bg-muted/50">
                                    <CardHeader>
                                        <Activity className="size-6 text-primary" />
                                        <CardTitle>Monitoring Presensi PKL</CardTitle>
                                        <CardDescription>Pantau kehadiran GPS harian seluruh peserta magang.</CardDescription>
                                    </CardHeader>
                                </Card>
                            </Link>
                            {can('users.view') && (
                                <Link href="/users">
                                    <Card className="h-full rounded-md shadow-none transition-colors hover:bg-muted/50">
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
                                    <Card className="h-full rounded-md shadow-none transition-colors hover:bg-muted/50">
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
        </>
    );
}
