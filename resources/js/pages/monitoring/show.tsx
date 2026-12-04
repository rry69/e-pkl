import { Head, Link } from '@inertiajs/react';
import { ArrowLeft, Calendar, CheckCircle2, Clock, MapPin, User, Users } from 'lucide-react';
import AppLayout from '@/layouts/app-layout';
import { StatusBadge } from '@/components/kokonutui/status-badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';

type Student = {
    id: number;
    name: string;
    nis: string;
    classroom?: { name: string };
    major?: { name: string };
};

type Place = {
    id: number;
    name: string;
    address: string;
    radius_m: number;
};

type UserBrief = {
    id: number;
    name: string;
};

type Placement = {
    id: number;
    status: string;
    start_date: string;
    end_date: string;
    student: Student;
    place: Place;
    teacher: UserBrief | null;
    supervisor: UserBrief | null;
};

type DayItem = {
    date: string;
    status: string;
    status_label: string;
    badge_variant: string;
    check_in_at: string | null;
    check_out_at: string | null;
    note: string | null;
};

type Props = {
    date: string;
    placement: Placement;
    days: DayItem[];
    summary: {
        hadir: number;
        terlambat: number;
        izin: number;
        sakit: number;
        alpha: number;
    };
    canDecide: boolean;
};

const badgeMap = (variant: string): 'active' | 'inactive' | 'warning' => {
    if (variant === 'success') return 'active';
    if (variant === 'danger') return 'inactive';
    return 'warning';
};

const formatDate = (val: string): string => {
    if (!val) return '-';
    return `${val.slice(8, 10)}/${val.slice(5, 7)}/${val.slice(0, 4)}`;
};

export default function MonitoringShow({
    date,
    placement,
    days,
    summary,
    canDecide,
}: Props) {
    return (
        <AppLayout breadcrumbs={[
            { title: 'Monitoring Harian', href: `/monitoring?date=${date}` },
            { title: `Rekap: ${placement.student.name}`, href: '#' },
        ]}>
            <Head title={`Rekap Kehadiran - ${placement.student.name}`} />
            <div className="mx-auto max-w-6xl space-y-6 p-6">
                <div className="flex items-center justify-between">
                    <div>
                        <Button asChild variant="ghost" size="sm" className="mb-2 -ml-2 gap-1 text-muted-foreground">
                            <Link href={`/monitoring?date=${date}`}>
                                <ArrowLeft className="h-4 w-4" /> Kembali ke Monitoring
                            </Link>
                        </Button>
                        <h1 className="text-2xl font-bold tracking-tight">Rekap Kehadiran 30 Hari</h1>
                        <p className="text-sm text-muted-foreground">
                            Siswa: <strong className="text-foreground">{placement.student.name}</strong> (NIS: {placement.student.nis})
                        </p>
                    </div>

                    {canDecide && (
                        <Button asChild variant="outline" size="sm">
                            <Link href="/attendance/review">Buka Review Pengajuan</Link>
                        </Button>
                    )}
                </div>

                {/* Metadata Penempatan & Ringkasan */}
                <div className="grid gap-4 md:grid-cols-3">
                    <Card className="md:col-span-2">
                        <CardHeader className="pb-3">
                            <CardTitle className="text-base flex items-center gap-2">
                                <MapPin className="h-4 w-4 text-primary" />
                                Informasi Penempatan PKL
                            </CardTitle>
                        </CardHeader>
                        <CardContent className="grid sm:grid-cols-2 gap-3 text-sm">
                            <div>
                                <span className="text-xs text-muted-foreground block">Tempat Magang:</span>
                                <span className="font-medium">{placement.place.name}</span>
                            </div>
                            <div>
                                <span className="text-xs text-muted-foreground block">Kelas & Jurusan:</span>
                                <span>{placement.student.classroom?.name} - {placement.student.major?.name}</span>
                            </div>
                            <div>
                                <span className="text-xs text-muted-foreground block">Guru Pembimbing:</span>
                                <span>{placement.teacher?.name || '-'}</span>
                            </div>
                            <div>
                                <span className="text-xs text-muted-foreground block">Pembimbing Lapangan (DUDI):</span>
                                <span>{placement.supervisor?.name || '-'}</span>
                            </div>
                            <div>
                                <span className="text-xs text-muted-foreground block">Periode Penempatan:</span>
                                <span>{formatDate(placement.start_date)} s/d {formatDate(placement.end_date)}</span>
                            </div>
                            <div>
                                <span className="text-xs text-muted-foreground block">Status Penempatan:</span>
                                <span className="capitalize font-medium">{placement.status}</span>
                            </div>
                        </CardContent>
                    </Card>

                    {/* Ringkasan Angka */}
                    <Card>
                        <CardHeader className="pb-3">
                            <CardTitle className="text-base">Ringkasan 30 Hari</CardTitle>
                            <CardDescription>Akumulasi kehadiran sampai {formatDate(date)}</CardDescription>
                        </CardHeader>
                        <CardContent className="space-y-2 text-sm">
                            <div className="flex items-center justify-between py-1 border-b">
                                <span className="text-muted-foreground">Hadir Tepat Waktu</span>
                                <span className="font-semibold text-green-600">{summary.hadir} hari</span>
                            </div>
                            <div className="flex items-center justify-between py-1 border-b">
                                <span className="text-muted-foreground">Terlambat (Dihitung Hadir)</span>
                                <span className="font-semibold text-amber-600">{summary.terlambat} hari</span>
                            </div>
                            <div className="flex items-center justify-between py-1 border-b">
                                <span className="text-muted-foreground">Izin</span>
                                <span className="font-semibold text-blue-600">{summary.izin} hari</span>
                            </div>
                            <div className="flex items-center justify-between py-1 border-b">
                                <span className="text-muted-foreground">Sakit</span>
                                <span className="font-semibold text-blue-600">{summary.sakit} hari</span>
                            </div>
                            <div className="flex items-center justify-between py-1">
                                <span className="text-muted-foreground">Alpha (Termasuk Luar Radius)</span>
                                <span className="font-semibold text-destructive">{summary.alpha} hari</span>
                            </div>
                        </CardContent>
                    </Card>
                </div>

                {/* Tabel Detail 30 Hari */}
                <Card>
                    <CardHeader>
                        <CardTitle className="text-lg">Tabel Histori Kehadiran Harian</CardTitle>
                        <CardDescription>Rincian status hari kerja dalam 30 hari jendela pengamatan</CardDescription>
                    </CardHeader>
                    <CardContent>
                        <div className="overflow-x-auto">
                            <table className="w-full min-w-[650px] text-sm">
                                <thead>
                                    <tr className="border-b text-left text-xs text-muted-foreground">
                                        <th className="py-2.5 px-3">Tanggal</th>
                                        <th className="py-2.5 px-3">Status</th>
                                        <th className="py-2.5 px-3">Jam Masuk</th>
                                        <th className="py-2.5 px-3">Jam Pulang</th>
                                        <th className="py-2.5 px-3">Catatan / Keterangan</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {days.map((d) => (
                                        <tr key={d.date} className="border-b last:border-0 hover:bg-muted/50">
                                            <td className="py-2.5 px-3 font-medium">{formatDate(d.date)}</td>
                                            <td className="py-2.5 px-3">
                                                <StatusBadge
                                                    status={badgeMap(d.badge_variant)}
                                                    label={d.status_label}
                                                />
                                            </td>
                                            <td className="py-2.5 px-3">{d.check_in_at || '-'}</td>
                                            <td className="py-2.5 px-3">{d.check_out_at || '-'}</td>
                                            <td className="py-2.5 px-3 text-xs text-muted-foreground">{d.note || '-'}</td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    </CardContent>
                </Card>
            </div>
        </AppLayout>
    );
}
