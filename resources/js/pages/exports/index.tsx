import { FormEvent, useState } from 'react';
import { Head } from '@inertiajs/react';
import { Download, FileSpreadsheet } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

type Option = { id: number; name: string };
type StatusOption = { value: string; label: string };

type Props = {
    options: {
        academicYears: Option[];
        classrooms: Option[];
        majors: Option[];
        places: Option[];
        students: Option[];
        attendanceStatuses: StatusOption[];
        journalStatuses: StatusOption[];
    };
};

const selectClass =
    'flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-xs outline-none focus-visible:ring-2 focus-visible:ring-ring';

export default function ExportsIndex({ options }: Props) {
    const [types, setTypes] = useState<string[]>(['attendance', 'journal']);

    const toggleType = (type: string) => {
        setTypes((current) =>
            current.includes(type)
                ? current.filter((item) => item !== type)
                : [...current, type],
        );
    };

    const submit = (event: FormEvent<HTMLFormElement>) => {
        if (types.length === 0) {
            event.preventDefault();
        }
    };

    return (
        <>
            <Head title="Ekspor Rekap" />

            <div className="flex flex-1 flex-col gap-6 p-4 md:p-6">
                <div>
                    <h1 className="flex items-center gap-2 text-2xl font-bold tracking-tight">
                        <FileSpreadsheet className="size-6" /> Ekspor Rekap
                    </h1>
                    <p className="mt-1 text-sm text-muted-foreground">
                        Unduh rekap absensi dan jurnal dalam satu file Excel.
                        Data dibatasi sesuai penempatan yang dapat Anda akses.
                    </p>
                </div>

                <form
                    action="/exports/download"
                    method="get"
                    onSubmit={submit}
                    className="grid gap-4 rounded-xl border bg-card p-4 shadow-xs"
                >
                    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                        <div className="grid gap-2">
                            <Label htmlFor="academic-year">Tahun ajaran</Label>
                            <select id="academic-year" name="academic_year_id" className={selectClass} defaultValue="">
                                <option value="">Semua tahun ajaran</option>
                                {options.academicYears.map((item) => (
                                    <option key={item.id} value={item.id}>{item.name}</option>
                                ))}
                            </select>
                        </div>

                        <div className="grid gap-2">
                            <Label htmlFor="start-date">Tanggal mulai</Label>
                            <Input id="start-date" name="start_date" type="date" />
                        </div>

                        <div className="grid gap-2">
                            <Label htmlFor="end-date">Tanggal akhir</Label>
                            <Input id="end-date" name="end_date" type="date" />
                        </div>

                        <div className="grid gap-2">
                            <Label htmlFor="classroom">Kelas</Label>
                            <select id="classroom" name="classroom_id" className={selectClass} defaultValue="">
                                <option value="">Semua kelas</option>
                                {options.classrooms.map((item) => (
                                    <option key={item.id} value={item.id}>{item.name}</option>
                                ))}
                            </select>
                        </div>

                        <div className="grid gap-2">
                            <Label htmlFor="major">Jurusan</Label>
                            <select id="major" name="major_id" className={selectClass} defaultValue="">
                                <option value="">Semua jurusan</option>
                                {options.majors.map((item) => (
                                    <option key={item.id} value={item.id}>{item.name}</option>
                                ))}
                            </select>
                        </div>

                        <div className="grid gap-2">
                            <Label htmlFor="place">Tempat magang</Label>
                            <select id="place" name="place_id" className={selectClass} defaultValue="">
                                <option value="">Semua tempat</option>
                                {options.places.map((item) => (
                                    <option key={item.id} value={item.id}>{item.name}</option>
                                ))}
                            </select>
                        </div>

                        <div className="grid gap-2">
                            <Label htmlFor="student">Peserta</Label>
                            <select id="student" name="student_id" className={selectClass} defaultValue="">
                                <option value="">Semua peserta</option>
                                {options.students.map((item) => (
                                    <option key={item.id} value={item.id}>{item.name}</option>
                                ))}
                            </select>
                        </div>

                        <div className="grid gap-2">
                            <Label htmlFor="attendance-status">Status absensi</Label>
                            <select id="attendance-status" name="attendance_status" className={selectClass} defaultValue="">
                                <option value="">Semua status absensi</option>
                                {options.attendanceStatuses.map((item) => (
                                    <option key={item.value} value={item.value}>{item.label}</option>
                                ))}
                            </select>
                        </div>

                        <div className="grid gap-2">
                            <Label htmlFor="journal-status">Status jurnal</Label>
                            <select id="journal-status" name="journal_status" className={selectClass} defaultValue="">
                                <option value="">Semua status jurnal</option>
                                {options.journalStatuses.map((item) => (
                                    <option key={item.value} value={item.value}>{item.label}</option>
                                ))}
                            </select>
                        </div>
                    </div>

                    <fieldset className="grid gap-2">
                        <legend className="text-sm font-medium">Jenis rekap</legend>
                        <div className="flex flex-wrap gap-4">
                            <label className="flex items-center gap-2 text-sm">
                                <input
                                    type="checkbox"
                                    name="types[]"
                                    value="attendance"
                                    checked={types.includes('attendance')}
                                    onChange={() => toggleType('attendance')}
                                />
                                Absensi
                            </label>
                            <label className="flex items-center gap-2 text-sm">
                                <input
                                    type="checkbox"
                                    name="types[]"
                                    value="journal"
                                    checked={types.includes('journal')}
                                    onChange={() => toggleType('journal')}
                                />
                                Jurnal
                            </label>
                        </div>
                        {types.length === 0 && (
                            <p className="text-xs text-destructive">
                                Pilih minimal satu jenis rekap.
                            </p>
                        )}
                    </fieldset>

                    <p className="text-xs text-muted-foreground">
                        Kosongkan filter untuk mengambil semua data dalam wewenang
                        Anda. Jika tidak ada data, file tidak akan dibuat.
                    </p>

                    <div>
                        <Button type="submit" className="w-full gap-2 sm:w-auto" disabled={types.length === 0}>
                            <Download className="size-4" /> Unduh Excel
                        </Button>
                    </div>
                </form>
            </div>
        </>
    );
}

ExportsIndex.layout = {
    breadcrumbs: [
        {
            title: 'Ekspor Rekap',
            href: '/exports',
        },
    ],
};
