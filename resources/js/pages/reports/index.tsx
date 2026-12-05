import { FormEvent, ReactNode } from 'react';
import { Head, Link, router } from '@inertiajs/react';
import { Archive, BarChart3, Download } from 'lucide-react';
import { StatusBadge } from '@/components/kokonutui/status-badge';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from '@/components/ui/table';

type Option = { id: number; name: string; archived_at?: string | null };
type StatusOption = { value: string; label: string };

type Row = {
    placement_id: number;
    student: {
        name: string;
        nisn: string | null;
        classroom: string | null;
        major: string | null;
    };
    place: string;
    teacher: string | null;
    supervisor: string | null;
    academic_year: string | null;
    archived: boolean;
    status: string;
    status_label: string;
    attendance: {
        hadir: number;
        terlambat: number;
        luar_radius: number;
        perlu_koreksi: number;
    };
    validated_journals: number;
    final: { raw: number; display: number } | null;
};

type Filters = Record<string, string | number | null>;

type Props = {
    rows: Row[];
    filters: Filters;
    options: {
        academicYears: Option[];
        classrooms: Option[];
        majors: Option[];
        places: Option[];
        teachers: Option[];
        supervisors: Option[];
        statuses: StatusOption[];
    };
    summary: {
        placements: number;
        hadir: number;
        terlambat: number;
        luar_radius: number;
        perlu_koreksi: number;
        validated_journals: number;
        finalized: number;
    };
};

const selectClass =
    'flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-xs outline-none focus-visible:ring-2 focus-visible:ring-ring';

const statusVariant = (status: string): 'warning' | 'active' | 'inactive' => {
    if (status === 'aktif' || status === 'selesai') {
        return 'active';
    }

    return status === 'diajukan' ? 'warning' : 'inactive';
};

const filterValue = (filters: Filters, key: string): string =>
    filters[key] === null || filters[key] === undefined ? '' : String(filters[key]);

export default function ReportsIndex({ rows, filters, options, summary }: Props) {
    const submit = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        const form = new FormData(event.currentTarget);
        const params = new URLSearchParams();

        form.forEach((value, key) => {
            if (typeof value === 'string' && value !== '') {
                params.set(key, value);
            }
        });

        router.get(`/reports${params.size > 0 ? `?${params.toString()}` : ''}`);
    };

    const reset = () => router.get('/reports');
    const exportHref = filters.academic_year_id
        ? `/exports?academic_year_id=${filters.academic_year_id}`
        : '/exports';

    return (
        <>
            <Head title="Laporan & Arsip" />

            <div className="flex flex-1 flex-col gap-6 p-4 md:p-6">
                <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                        <h1 className="flex items-center gap-2 text-2xl font-bold tracking-tight">
                            <BarChart3 className="size-6" /> Laporan & Arsip
                        </h1>
                        <p className="mt-1 text-sm text-muted-foreground">
                            Rekap absensi, jurnal tervalidasi, dan nilai akhir per penempatan.
                            Data dibatasi sesuai wewenang Anda.
                        </p>
                    </div>
                    <Button asChild variant="outline">
                        <Link href={exportHref}>
                            <Download className="mr-2 size-4" /> Ekspor Excel
                        </Link>
                    </Button>
                </div>

                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                    <SummaryCard label="Penempatan" value={summary.placements} />
                    <SummaryCard label="Hadir" value={summary.hadir} />
                    <SummaryCard label="Terlambat" value={summary.terlambat} />
                    <SummaryCard label="Jurnal tervalidasi" value={summary.validated_journals} />
                    <SummaryCard label="Nilai final" value={summary.finalized} />
                    <SummaryCard label="Luar radius" value={summary.luar_radius} />
                    <SummaryCard label="Perlu koreksi" value={summary.perlu_koreksi} />
                </div>

                <form
                    key={JSON.stringify(filters)}
                    onSubmit={submit}
                    className="grid gap-3 rounded-xl border bg-card p-4 shadow-xs"
                >
                    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                        <SelectFilter
                            id="academic-year"
                            label="Tahun ajaran"
                            name="academic_year_id"
                            value={filterValue(filters, 'academic_year_id')}
                            placeholder="Semua tahun ajaran"
                        >
                            {options.academicYears.map((item) => (
                                <option key={item.id} value={item.id}>
                                    {item.name}{item.archived_at ? ' (arsip)' : ''}
                                </option>
                            ))}
                        </SelectFilter>

                        <SelectFilter
                            id="classroom"
                            label="Kelas"
                            name="classroom_id"
                            value={filterValue(filters, 'classroom_id')}
                            placeholder="Semua kelas"
                        >
                            {options.classrooms.map((item) => (
                                <option key={item.id} value={item.id}>{item.name}</option>
                            ))}
                        </SelectFilter>

                        <SelectFilter
                            id="major"
                            label="Jurusan"
                            name="major_id"
                            value={filterValue(filters, 'major_id')}
                            placeholder="Semua jurusan"
                        >
                            {options.majors.map((item) => (
                                <option key={item.id} value={item.id}>{item.name}</option>
                            ))}
                        </SelectFilter>

                        <SelectFilter
                            id="place"
                            label="Tempat magang"
                            name="place_id"
                            value={filterValue(filters, 'place_id')}
                            placeholder="Semua tempat"
                        >
                            {options.places.map((item) => (
                                <option key={item.id} value={item.id}>{item.name}</option>
                            ))}
                        </SelectFilter>

                        <SelectFilter
                            id="teacher"
                            label="Guru pembimbing"
                            name="teacher_id"
                            value={filterValue(filters, 'teacher_id')}
                            placeholder="Semua guru"
                        >
                            {options.teachers.map((item) => (
                                <option key={item.id} value={item.id}>{item.name}</option>
                            ))}
                        </SelectFilter>

                        <SelectFilter
                            id="supervisor"
                            label="Pembimbing lapangan"
                            name="supervisor_id"
                            value={filterValue(filters, 'supervisor_id')}
                            placeholder="Semua pembimbing"
                        >
                            {options.supervisors.map((item) => (
                                <option key={item.id} value={item.id}>{item.name}</option>
                            ))}
                        </SelectFilter>

                        <SelectFilter
                            id="status"
                            label="Status penempatan"
                            name="status"
                            value={filterValue(filters, 'status')}
                            placeholder="Semua status"
                        >
                            {options.statuses.map((item) => (
                                <option key={item.value} value={item.value}>{item.label}</option>
                            ))}
                        </SelectFilter>
                    </div>

                    <div className="flex flex-wrap gap-2">
                        <Button type="submit">Terapkan filter</Button>
                        <Button type="button" variant="outline" onClick={reset}>Reset</Button>
                    </div>
                </form>

                <div className="overflow-x-auto rounded-xl border bg-card shadow-xs">
                    <Table className="min-w-[900px]">
                        <TableHeader>
                            <TableRow>
                                <TableHead>Peserta</TableHead>
                                <TableHead>Penempatan</TableHead>
                                <TableHead>Pembimbing</TableHead>
                                <TableHead>Status</TableHead>
                                <TableHead className="text-right">Hadir</TableHead>
                                <TableHead className="text-right">Terlambat</TableHead>
                                <TableHead className="text-right">Jurnal</TableHead>
                                <TableHead className="text-right">Nilai akhir</TableHead>
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {rows.length === 0 ? (
                                <TableRow>
                                    <TableCell colSpan={8} className="h-32 text-center text-muted-foreground">
                                        Tidak ada data pada filter ini.
                                    </TableCell>
                                </TableRow>
                            ) : (
                                rows.map((row) => (
                                    <TableRow key={row.placement_id} className="hover:bg-muted/50">
                                        <TableCell>
                                            <p className="font-medium">{row.student.name}</p>
                                            <p className="text-xs text-muted-foreground">
                                                {row.student.nisn ?? '-'} · {row.student.classroom ?? '-'} · {row.student.major ?? '-'}
                                            </p>
                                        </TableCell>
                                        <TableCell>
                                            <p className="text-sm">{row.place}</p>
                                            <p className="flex items-center gap-1 text-xs text-muted-foreground">
                                                {row.academic_year ?? '-'}
                                                {row.archived && (
                                                    <span className="inline-flex items-center gap-1 rounded bg-amber-500/10 px-1.5 py-0.5 text-amber-600 dark:text-amber-400">
                                                        <Archive className="size-3" /> Arsip
                                                    </span>
                                                )}
                                            </p>
                                        </TableCell>
                                        <TableCell>
                                            <p className="text-sm">{row.teacher ?? '-'}</p>
                                            <p className="text-xs text-muted-foreground">{row.supervisor ?? '-'}</p>
                                        </TableCell>
                                        <TableCell>
                                            <StatusBadge
                                                status={statusVariant(row.status)}
                                                label={row.status_label}
                                                showDot={false}
                                            />
                                        </TableCell>
                                        <TableCell className="text-right">{row.attendance.hadir}</TableCell>
                                        <TableCell className="text-right">{row.attendance.terlambat}</TableCell>
                                        <TableCell className="text-right">{row.validated_journals}</TableCell>
                                        <TableCell className="text-right font-semibold">
                                            {row.final ? row.final.display : '-'}
                                        </TableCell>
                                    </TableRow>
                                ))
                            )}
                        </TableBody>
                    </Table>
                </div>
            </div>
        </>
    );
}

function SummaryCard({ label, value }: { label: string; value: number }) {
    return (
        <div className="rounded-xl border bg-card p-4 shadow-xs">
            <p className="text-xs text-muted-foreground">{label}</p>
            <p className="mt-1 text-2xl font-bold">{value}</p>
        </div>
    );
}

function SelectFilter({
    id,
    label,
    name,
    value,
    placeholder,
    children,
}: {
    id: string;
    label: string;
    name: string;
    value: string;
    placeholder: string;
    children: ReactNode;
}) {
    return (
        <div className="grid gap-2">
            <Label htmlFor={id}>{label}</Label>
            <select id={id} name={name} className={selectClass} defaultValue={value}>
                <option value="">{placeholder}</option>
                {children}
            </select>
        </div>
    );
}
