import { FormEvent, useState } from 'react';
import { Head, Link, router } from '@inertiajs/react';
import { AlertCircle, Calendar, CheckCircle2, ChevronRight, Clock, Filter, MapPin, Search, Users } from 'lucide-react';
import AppLayout from '@/layouts/app-layout';
import { StatusBadge } from '@/components/kokonutui/status-badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';

type MonitoringRow = {
    placement_id: number;
    student_id: number;
    student_name: string;
    student_nis: string;
    classroom_name: string;
    major_name: string;
    place_name: string;
    teacher_name: string;
    supervisor_name: string;
    placement_status: string;
    date: string;
    status: string;
    status_label: string;
    badge_variant: string;
    counts_as_present: boolean;
    counts_as_alpha: boolean;
    check_in_at: string | null;
    check_out_at: string | null;
    journals_count: number;
    has_pending_correction: boolean;
    has_pending_leave: boolean;
};

type Paginated<T> = {
    data: T[];
    current_page: number;
    last_page: number;
    total: number;
    links: { url: string | null; label: string; active: boolean }[];
};

type Option = {
    id: number;
    name: string;
};

type StatusOption = {
    value: string;
    label: string;
};

type Props = {
    date: string;
    rows: Paginated<MonitoringRow>;
    summary: {
        total: number;
        hadir: number;
        terlambat: number;
        izin: number;
        sakit: number;
        alpha: number;
        present: number;
        belum_checkin: number;
        libur: number;
    };
    options: {
        classrooms: Option[];
        places: Option[];
        statuses: StatusOption[];
    };
    filters: {
        date: string;
        classroom_id: string | null;
        place_id: string | null;
        status: string | null;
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

export default function MonitoringIndex({
    date,
    rows,
    summary,
    options,
    filters,
    canDecide,
}: Props) {
    const [selectedDate, setSelectedDate] = useState(filters.date || date);
    const [classroomId, setClassroomId] = useState(filters.classroom_id || 'all');
    const [placeId, setPlaceId] = useState(filters.place_id || 'all');
    const [status, setStatus] = useState(filters.status || 'all');

    const handleFilter = (e: FormEvent) => {
        e.preventDefault();
        router.get('/monitoring', {
            date: selectedDate,
            classroom_id: classroomId === 'all' ? '' : classroomId,
            place_id: placeId === 'all' ? '' : placeId,
            status: status === 'all' ? '' : status,
        }, { preserveState: true });
    };

    return (
        <AppLayout breadcrumbs={[{ title: 'Monitoring Harian', href: '/monitoring' }]}>
            <Head title="Monitoring Harian PKL" />
            <div className="mx-auto max-w-7xl space-y-6 p-6">
                <div>
                    <h1 className="text-2xl font-bold tracking-tight">Monitoring Harian Siswa PKL</h1>
                    <p className="text-sm text-muted-foreground">
                        Pantau status kehadiran GPS, kepatuhan radius, dan jurnal harian seluruh siswa binaan per tanggal.
                    </p>
                </div>

                {/* Filter Bar */}
                <Card>
                    <CardContent className="pt-6">
                        <form onSubmit={handleFilter} className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5 items-end">
                            <div className="space-y-1.5">
                                <label className="text-xs font-medium text-muted-foreground">Tanggal</label>
                                <Input
                                    type="date"
                                    value={selectedDate}
                                    onChange={(e) => setSelectedDate(e.target.value)}
                                />
                            </div>
                            <div className="space-y-1.5">
                                <label className="text-xs font-medium text-muted-foreground">Kelas</label>
                                <Select value={classroomId} onValueChange={setClassroomId}>
                                    <SelectTrigger>
                                        <SelectValue placeholder="Semua Kelas" />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="all">Semua Kelas</SelectItem>
                                        {options.classrooms.map((c) => (
                                            <SelectItem key={c.id} value={String(c.id)}>{c.name}</SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                            </div>
                            <div className="space-y-1.5">
                                <label className="text-xs font-medium text-muted-foreground">Tempat Magang</label>
                                <Select value={placeId} onValueChange={setPlaceId}>
                                    <SelectTrigger>
                                        <SelectValue placeholder="Semua Tempat" />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="all">Semua Tempat</SelectItem>
                                        {options.places.map((p) => (
                                            <SelectItem key={p.id} value={String(p.id)}>{p.name}</SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                            </div>
                            <div className="space-y-1.5">
                                <label className="text-xs font-medium text-muted-foreground">Status Kehadiran</label>
                                <Select value={status} onValueChange={setStatus}>
                                    <SelectTrigger>
                                        <SelectValue placeholder="Semua Status" />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="all">Semua Status</SelectItem>
                                        {options.statuses.map((s) => (
                                            <SelectItem key={s.value} value={s.value}>{s.label}</SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                            </div>
                            <div>
                                <Button type="submit" className="w-full gap-2">
                                    <Filter className="h-4 w-4" /> Terapkan Filter
                                </Button>
                            </div>
                        </form>
                    </CardContent>
                </Card>

                {/* Summary Cards */}
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
                    <Card className="p-3">
                        <p className="text-xs text-muted-foreground">Total Siswa</p>
                        <p className="text-2xl font-bold">{summary.total}</p>
                    </Card>
                    <Card className="p-3 bg-green-50/50 dark:bg-green-950/20 border-green-200/50">
                        <p className="text-xs text-green-700 dark:text-green-400 font-medium">Hadir Tepat</p>
                        <p className="text-2xl font-bold text-green-800 dark:text-green-300">{summary.hadir}</p>
                    </Card>
                    <Card className="p-3 bg-amber-50/50 dark:bg-amber-950/20 border-amber-200/50">
                        <p className="text-xs text-amber-700 dark:text-amber-400 font-medium">Terlambat</p>
                        <p className="text-2xl font-bold text-amber-800 dark:text-amber-300">{summary.terlambat}</p>
                    </Card>
                    <Card className="p-3 bg-blue-50/50 dark:bg-blue-950/20 border-blue-200/50">
                        <p className="text-xs text-blue-700 dark:text-blue-400 font-medium">Izin / Sakit</p>
                        <p className="text-2xl font-bold text-blue-800 dark:text-blue-300">{summary.izin + summary.sakit}</p>
                    </Card>
                    <Card className="p-3 bg-red-50/50 dark:bg-red-950/20 border-red-200/50">
                        <p className="text-xs text-red-700 dark:text-red-400 font-medium">Alpha</p>
                        <p className="text-2xl font-bold text-red-800 dark:text-red-300">{summary.alpha}</p>
                    </Card>
                    <Card className="p-3">
                        <p className="text-xs text-muted-foreground font-medium">Belum Absen</p>
                        <p className="text-2xl font-bold">{summary.belum_checkin}</p>
                    </Card>
                </div>

                {/* Table Data */}
                <Card>
                    <CardHeader>
                        <CardTitle className="text-lg">Data Monitoring Tanggal: {formatDate(date)}</CardTitle>
                        <CardDescription>Menampilkan {rows.data.length} dari {rows.total} penempatan siswa</CardDescription>
                    </CardHeader>
                    <CardContent>
                        {rows.data.length === 0 ? (
                            <div className="py-12 text-center text-sm text-muted-foreground">
                                Tidak ada siswa penempatan aktif atau selesai yang cocok dengan kriteria filter pada tanggal ini.
                            </div>
                        ) : (
                            <div className="overflow-x-auto">
                                <table className="w-full min-w-[920px] text-sm">
                                    <thead>
                                        <tr className="border-b text-left text-xs text-muted-foreground">
                                            <th className="py-2.5 px-3">Siswa</th>
                                            <th className="py-2.5 px-3">Kelas & Jurusan</th>
                                            <th className="py-2.5 px-3">Tempat PKL</th>
                                            <th className="py-2.5 px-3">Status Hari Ini</th>
                                            <th className="py-2.5 px-3">Masuk</th>
                                            <th className="py-2.5 px-3">Pulang</th>
                                            <th className="py-2.5 px-3">Jurnal</th>
                                            <th className="py-2.5 px-3 text-right">Aksi</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {rows.data.map((r) => (
                                            <tr key={r.placement_id} className="border-b last:border-0 hover:bg-muted/50">
                                                <td className="py-3 px-3">
                                                    <div className="font-medium">{r.student_name}</div>
                                                    <div className="text-xs text-muted-foreground">NIS: {r.student_nis}</div>
                                                </td>
                                                <td className="py-3 px-3">
                                                    <div>{r.classroom_name}</div>
                                                    <div className="text-xs text-muted-foreground">{r.major_name}</div>
                                                </td>
                                                <td className="py-3 px-3 font-medium">{r.place_name}</td>
                                                <td className="py-3 px-3">
                                                    <div className="flex items-center gap-1.5 flex-wrap">
                                                        <StatusBadge
                                                            status={badgeMap(r.badge_variant)}
                                                            label={r.status_label}
                                                        />
                                                        {r.has_pending_correction && (
                                                            <span className="inline-flex items-center rounded bg-amber-100 dark:bg-amber-950/60 px-1.5 py-0.5 text-[10px] font-medium text-amber-800 dark:text-amber-300">
                                                                Ada Koreksi
                                                            </span>
                                                        )}
                                                        {r.has_pending_leave && (
                                                            <span className="inline-flex items-center rounded bg-blue-100 dark:bg-blue-950/60 px-1.5 py-0.5 text-[10px] font-medium text-blue-800 dark:text-blue-300">
                                                                Ada Izin
                                                            </span>
                                                        )}
                                                    </div>
                                                </td>
                                                <td className="py-3 px-3">{r.check_in_at || '-'}</td>
                                                <td className="py-3 px-3">{r.check_out_at || '-'}</td>
                                                <td className="py-3 px-3">
                                                    <span className="inline-flex items-center rounded-full bg-secondary px-2 py-0.5 text-xs font-semibold">
                                                        {r.journals_count} kegiatan
                                                    </span>
                                                </td>
                                                <td className="py-3 px-3 text-right">
                                                    <Button asChild size="sm" variant="ghost" className="h-8 gap-1">
                                                        <Link href={`/monitoring/${r.placement_id}?date=${date}`}>
                                                            Rekap 30 Hari <ChevronRight className="h-3.5 w-3.5" />
                                                        </Link>
                                                    </Button>
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        )}
                    </CardContent>
                </Card>
            </div>
        </AppLayout>
    );
}
