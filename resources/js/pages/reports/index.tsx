import { FormEvent, useState } from 'react';
import { Head, router } from '@inertiajs/react';
import { motion, useReducedMotion } from 'motion/react';
import {
    Archive,
    Check,
    ChevronDown,
    ChevronsUpDown,
    Download,
    X,
} from 'lucide-react';
import { MaskReveal } from '@/components/animata/text/mask-reveal';
import { SmoothSwitch } from '@/components/kokonutui/smooth-switch';
import { StatusBadge } from '@/components/kokonutui/status-badge';
import { KpiStatCard } from '@/components/kpi-stat-strip';
import { UserAvatar } from '@/components/user-avatar';
import {
    AlertDialog,
    AlertDialogAction,
    AlertDialogCancel,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogFooter,
    AlertDialogHeader,
    AlertDialogTitle,
    AlertDialogTrigger,
} from '@/components/ui/alert-dialog';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
    Collapsible,
    CollapsibleContent,
    CollapsibleTrigger,
} from '@/components/ui/collapsible';
import {
    Command,
    CommandEmpty,
    CommandGroup,
    CommandInput,
    CommandItem,
    CommandList,
} from '@/components/ui/command';
import {
    Empty,
    EmptyContent,
    EmptyDescription,
    EmptyHeader,
    EmptyTitle,
} from '@/components/ui/empty';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
    Popover,
    PopoverContent,
    PopoverTrigger,
} from '@/components/ui/popover';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { Spinner } from '@/components/ui/spinner';
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from '@/components/ui/table';
import {
    Tooltip,
    TooltipContent,
    TooltipTrigger,
} from '@/components/ui/tooltip';

type Option = { id: number; name: string; archived_at?: string | null };
type StatusOption = { value: string; label: string };
type FilterOption = { value: string; label: string };

type Row = {
    placement_id: number;
    student: {
        name: string;
        nisn: string | null;
        classroom: string | null;
        major: string | null;
        avatar: string | null;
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
    attention_reasons: string[];
};

type SavedFilter = {
    id: number;
    name: string;
    filters: Record<string, string | number | string[] | null>;
};

type Filters = Record<string, string | number | null>;

type FilterState = {
    academic_year_id: string;
    classroom_id: string;
    major_id: string;
    place_id: string;
    student_id: string;
    teacher_id: string;
    supervisor_id: string;
    status: string;
    start_date: string;
    end_date: string;
    attendance_status: string;
    journal_status: string;
};

const emptyFilters: FilterState = {
    academic_year_id: '',
    classroom_id: '',
    major_id: '',
    place_id: '',
    student_id: '',
    teacher_id: '',
    supervisor_id: '',
    status: '',
    start_date: '',
    end_date: '',
    attendance_status: '',
    journal_status: '',
};

type Props = {
    rows: Row[];
    last_updated_at: string | null;
    saved_filters: SavedFilter[];
    filters: Filters;
    permissions: {
        viewReport: boolean;
        download: boolean;
    };
    options: {
        academicYears: Option[];
        classrooms: Option[];
        majors: Option[];
        places: Option[];
        students: Option[];
        teachers: Option[];
        supervisors: Option[];
        statuses: StatusOption[];
        attendanceStatuses: StatusOption[];
        journalStatuses: StatusOption[];
    };
    summary: {
        placements: number;
        hadir: number;
        terlambat: number;
        luar_radius: number;
        perlu_koreksi: number;
        validated_journals: number;
        finalized: number;
        needs_attention: number;
    };
};

const statusVariant = (status: string): 'warning' | 'active' | 'inactive' => {
    if (status === 'aktif' || status === 'selesai') {
        return 'active';
    }

    return status === 'diajukan' ? 'warning' : 'inactive';
};

const filterValue = (filters: Filters, key: string): string =>
    filters[key] === null || filters[key] === undefined
        ? ''
        : String(filters[key]);

export default function ReportsIndex({
    rows,
    last_updated_at,
    saved_filters,
    filters,
    permissions,
    options,
    summary,
}: Props) {
    const [filterState, setFilterState] = useState<FilterState>(
        () =>
            Object.fromEntries(
                (Object.keys(emptyFilters) as (keyof FilterState)[]).map(
                    (key) => [key, filterValue(filters, key)],
                ),
            ) as FilterState,
    );
    const [types, setTypes] = useState<string[]>(['attendance', 'journal']);
    const [saveName, setSaveName] = useState('');
    const [saveError, setSaveError] = useState('');
    const [detailOpen, setDetailOpen] = useState(false);
    const [isFiltering, setIsFiltering] = useState(false);
    const filtering = {
        onStart: () => setIsFiltering(true),
        onFinish: () => setIsFiltering(false),
    };
    const reduceMotion = useReducedMotion();
    const detailFilled =
        filterState.start_date !== '' ||
        filterState.end_date !== '' ||
        filterState.attendance_status !== '' ||
        filterState.journal_status !== '';
    const finalizedPct =
        summary.placements > 0
            ? Math.round((summary.finalized / summary.placements) * 100)
            : 0;
    const needsAttentionPct =
        summary.placements > 0
            ? Math.round((summary.needs_attention / summary.placements) * 100)
            : 0;
    const withValidatedPct =
        summary.placements > 0
            ? Math.round(
                  (rows.filter((row) => row.validated_journals > 0).length /
                      summary.placements) *
                      100,
              )
            : 0;

    const setField = (key: keyof FilterState) => (value: string) =>
        setFilterState((current) => ({ ...current, [key]: value }));

    const toggleType = (type: string) => {
        setTypes((current) =>
            current.includes(type)
                ? current.filter((item) => item !== type)
                : [...current, type],
        );
    };

    const buildParams = (includeTypes: boolean) => {
        const params = new URLSearchParams();
        (Object.entries(filterState) as [keyof FilterState, string][]).forEach(
            ([key, value]) => {
                if (value !== '') {
                    params.set(key, value);
                }
            },
        );
        if (includeTypes) {
            types.forEach((type) => params.append('types[]', type));
        }

        return params;
    };

    const submit = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        const params = buildParams(false);
        router.get(
            `/reports${params.size > 0 ? `?${params.toString()}` : ''}`,
            undefined,
            filtering,
        );
    };

    const reset = () => {
        setFilterState(emptyFilters);
        setTypes(['attendance', 'journal']);
        setDetailOpen(false);
        router.get('/reports', undefined, filtering);
    };

    const hasAnyFilter = Object.values(filterState).some(
        (value) => value !== '',
    );
    const canSaveFilter = saveName.trim() !== '' && hasAnyFilter;

    const saveCurrentFilter = () => {
        setSaveError('');
        const filters: Record<string, string> = {};
        (Object.entries(filterState) as [keyof FilterState, string][]).forEach(
            ([key, value]) => {
                if (value !== '') {
                    filters[key] = value;
                }
            },
        );
        router.post(
            '/reports/saved-filters',
            { name: saveName.trim(), filters: { ...filters, types } },
            {
                preserveScroll: true,
                onSuccess: () => setSaveName(''),
                onError: (errors) =>
                    setSaveError(Object.values(errors).flat().join(' ')),
            },
        );
    };

    const applySavedFilter = (saved: SavedFilter) => {
        const next: FilterState = { ...emptyFilters };
        (Object.keys(emptyFilters) as (keyof FilterState)[]).forEach((key) => {
            const value = saved.filters[key];
            if (typeof value === 'string' || typeof value === 'number') {
                next[key] = String(value);
            }
        });
        setFilterState(next);
        const savedTypes = saved.filters.types;
        setTypes(
            Array.isArray(savedTypes) && savedTypes.length > 0
                ? savedTypes.filter(
                      (type) => type === 'attendance' || type === 'journal',
                  )
                : ['attendance', 'journal'],
        );
        setDetailOpen(
            next.start_date !== '' ||
                next.end_date !== '' ||
                next.attendance_status !== '' ||
                next.journal_status !== '',
        );
        const params = new URLSearchParams();
        (Object.entries(next) as [keyof FilterState, string][]).forEach(
            ([key, value]) => {
                if (value !== '') {
                    params.set(key, value);
                }
            },
        );
        router.get(
            `/reports${params.size > 0 ? `?${params.toString()}` : ''}`,
            undefined,
            { ...filtering, preserveScroll: true },
        );
    };

    const downloadParams = buildParams(true);
    const downloadHref = `/exports/download${downloadParams.size > 0 ? `?${downloadParams.toString()}` : ''}`;
    const downloadPdfHref = `/exports/download/pdf${downloadParams.size > 0 ? `?${downloadParams.toString()}` : ''}`;

    const description = permissions.viewReport
        ? permissions.download
            ? 'Rekap absensi, jurnal tervalidasi, dan nilai akhir per penempatan, plus unduhan Excel atau PDF dari filter yang sama. Data dibatasi sesuai wewenang Anda.'
            : 'Rekap absensi, jurnal tervalidasi, dan nilai akhir per penempatan. Data dibatasi sesuai wewenang Anda.'
        : 'Filter penempatan lalu unduh rekap Excel atau PDF absensi dan/atau jurnal. Data dibatasi sesuai wewenang Anda.';

    return (
        <>
            <Head title="Laporan & Ekspor" />

            <div className="flex min-w-0 flex-1 flex-col gap-6 p-4 md:p-6">
                <div className="max-w-[68ch]">
                    <h1 className="text-2xl font-bold tracking-tight">
                        <MaskReveal>Laporan &amp; Ekspor</MaskReveal>
                    </h1>
                    <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
                        {description}
                    </p>
                </div>

                {!permissions.viewReport && (
                    <p className="rounded-lg border bg-muted/40 px-3 py-2.5 text-sm text-muted-foreground">
                        Ringkasan per penempatan memerlukan izin laporan. Anda
                        dapat tetap memfilter lalu mengunduh Excel atau PDF.
                    </p>
                )}

                <form
                    onSubmit={submit}
                    className="grid gap-4 rounded-xl border border-border bg-card p-4 shadow-xs sm:p-5"
                >
                    <h2 className="text-base font-semibold">
                        Filter &amp; ekspor
                    </h2>

                    <div className="grid gap-3">
                        <h3 className="sr-only">Filter penempatan</h3>
                        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                            <FilterSelect
                                id="academic-year"
                                label="Tahun ajaran"
                                value={filterState.academic_year_id}
                                onChange={setField('academic_year_id')}
                                placeholder="Semua tahun ajaran"
                                options={options.academicYears.map((item) => ({
                                    value: String(item.id),
                                    label: item.archived_at
                                        ? `${item.name} (arsip)`
                                        : item.name,
                                }))}
                            />

                            <FilterSelect
                                id="classroom"
                                label="Kelas"
                                value={filterState.classroom_id}
                                onChange={setField('classroom_id')}
                                placeholder="Semua kelas"
                                options={options.classrooms.map((item) => ({
                                    value: String(item.id),
                                    label: item.name,
                                }))}
                            />

                            <FilterSelect
                                id="major"
                                label="Jurusan"
                                value={filterState.major_id}
                                onChange={setField('major_id')}
                                placeholder="Semua jurusan"
                                options={options.majors.map((item) => ({
                                    value: String(item.id),
                                    label: item.name,
                                }))}
                            />

                            <ComboboxFilter
                                id="place"
                                label="Tempat magang"
                                value={filterState.place_id}
                                onChange={setField('place_id')}
                                placeholder="Semua tempat"
                                options={options.places.map((item) => ({
                                    value: String(item.id),
                                    label: item.name,
                                }))}
                            />

                            <ComboboxFilter
                                id="student"
                                label="Peserta"
                                value={filterState.student_id}
                                onChange={setField('student_id')}
                                placeholder="Semua peserta"
                                options={options.students.map((item) => ({
                                    value: String(item.id),
                                    label: item.name,
                                }))}
                            />

                            <FilterSelect
                                id="teacher"
                                label="Guru pembimbing"
                                value={filterState.teacher_id}
                                onChange={setField('teacher_id')}
                                placeholder="Semua guru"
                                options={options.teachers.map((item) => ({
                                    value: String(item.id),
                                    label: item.name,
                                }))}
                            />

                            <FilterSelect
                                id="supervisor"
                                label="Pembimbing lapangan"
                                value={filterState.supervisor_id}
                                onChange={setField('supervisor_id')}
                                placeholder="Semua pembimbing"
                                options={options.supervisors.map((item) => ({
                                    value: String(item.id),
                                    label: item.name,
                                }))}
                            />

                            <FilterSelect
                                id="status"
                                label="Status penempatan"
                                value={filterState.status}
                                onChange={setField('status')}
                                placeholder="Semua status"
                                options={options.statuses.map((item) => ({
                                    value: item.value,
                                    label: item.label,
                                }))}
                            />
                        </div>
                    </div>

                    <div className="border-t pt-4">
                        <h3 className="text-sm font-semibold">
                            Filter tersimpan
                        </h3>
                        <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                            Simpan kombinasi filter yang sering dipakai. Hanya
                            Anda yang dapat melihat dan memakainya.
                        </p>
                        <div className="mt-3 flex flex-wrap items-end gap-2">
                            <div className="grid gap-2">
                                <Label htmlFor="saved-filter-name">
                                    Nama filter baru
                                </Label>
                                <Input
                                    id="saved-filter-name"
                                    type="text"
                                    maxLength={100}
                                    placeholder="mis. Kelas XII semester 1"
                                    value={saveName}
                                    onChange={(event) =>
                                        setSaveName(event.target.value)
                                    }
                                    onKeyDown={(event) => {
                                        if (
                                            event.key === 'Enter' &&
                                            canSaveFilter
                                        ) {
                                            event.preventDefault();
                                            saveCurrentFilter();
                                        }
                                    }}
                                />
                            </div>
                            <Button
                                type="button"
                                variant="outline"
                                disabled={!canSaveFilter}
                                onClick={saveCurrentFilter}
                            >
                                Simpan filter saat ini
                            </Button>
                            {saveError !== '' && (
                                <p
                                    role="alert"
                                    className="basis-full text-xs text-destructive"
                                >
                                    {saveError}
                                </p>
                            )}
                        </div>
                        {saved_filters.length === 0 ? (
                            <p className="mt-3 text-sm text-muted-foreground">
                                Belum ada filter tersimpan.
                            </p>
                        ) : (
                            <ul
                                aria-label="Daftar filter tersimpan"
                                className="mt-3 flex flex-wrap gap-2"
                            >
                                {saved_filters.map((saved, index) => (
                                    <motion.li
                                        key={saved.id}
                                        initial={
                                            reduceMotion
                                                ? false
                                                : { opacity: 0, y: 6 }
                                        }
                                        animate={{ opacity: 1, y: 0 }}
                                        transition={{
                                            duration: 0.25,
                                            delay: index * 0.04,
                                        }}
                                        className="flex items-center gap-1 rounded-md border border-border bg-muted/40 px-1 py-0.5 text-foreground transition-colors hover:bg-muted/70"
                                    >
                                        <button
                                            type="button"
                                            onClick={() =>
                                                applySavedFilter(saved)
                                            }
                                            className="cursor-pointer rounded-sm px-2 py-1 text-sm focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                                        >
                                            {saved.name}
                                        </button>
                                        <AlertDialog>
                                            <AlertDialogTrigger asChild>
                                                <button
                                                    type="button"
                                                    aria-label={`Hapus filter tersimpan ${saved.name}`}
                                                    className="cursor-pointer rounded-sm p-1 text-muted-foreground hover:text-destructive focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                                                >
                                                    <X className="size-4" />
                                                </button>
                                            </AlertDialogTrigger>
                                            <AlertDialogContent>
                                                <AlertDialogHeader>
                                                    <AlertDialogTitle>
                                                        Hapus filter tersimpan?
                                                    </AlertDialogTitle>
                                                    <AlertDialogDescription>
                                                        Filter {saved.name} akan
                                                        dihapus permanen.
                                                        Tindakan ini tidak dapat
                                                        dibatalkan.
                                                    </AlertDialogDescription>
                                                </AlertDialogHeader>
                                                <AlertDialogFooter>
                                                    <AlertDialogCancel>
                                                        Batal
                                                    </AlertDialogCancel>
                                                    <AlertDialogAction
                                                        className="bg-destructive text-white hover:bg-destructive/90"
                                                        onClick={() =>
                                                            router.delete(
                                                                `/reports/saved-filters/${saved.id}`,
                                                                {
                                                                    preserveScroll: true,
                                                                },
                                                            )
                                                        }
                                                    >
                                                        Hapus
                                                    </AlertDialogAction>
                                                </AlertDialogFooter>
                                            </AlertDialogContent>
                                        </AlertDialog>
                                    </motion.li>
                                ))}
                            </ul>
                        )}
                    </div>

                    {permissions.download && (
                        <div className="border-t pt-4">
                            <Collapsible
                                open={detailOpen}
                                onOpenChange={setDetailOpen}
                            >
                                <h3 className="text-sm font-semibold">
                                    <CollapsibleTrigger asChild>
                                        <button
                                            type="button"
                                            className="flex cursor-pointer items-center gap-1.5 rounded-sm focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                                        >
                                            Detail ekspor (opsional)
                                            {detailFilled && (
                                                <span className="rounded-full bg-muted px-1.5 py-0.5 text-xs font-medium text-muted-foreground">
                                                    terisi
                                                </span>
                                            )}
                                            <ChevronDown
                                                aria-hidden
                                                className={`size-4 transition-transform motion-reduce:transition-none ${detailOpen ? 'rotate-180' : ''}`}
                                            />
                                        </button>
                                    </CollapsibleTrigger>
                                </h3>
                                <CollapsibleContent className="overflow-hidden data-[state=closed]:animate-collapsible-up data-[state=open]:animate-collapsible-down motion-reduce:animate-none">
                                    <div className="mt-3">
                                        <p className="text-xs leading-relaxed text-muted-foreground">
                                            Tanggal dan status hanya berlaku
                                            untuk isi file ekspor, bukan
                                            ringkasan per penempatan. Jika tidak
                                            ada data, file tidak akan dibuat.
                                        </p>
                                        <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                                            <div className="grid gap-2">
                                                <Label htmlFor="start-date">
                                                    Tanggal mulai
                                                </Label>
                                                <Input
                                                    id="start-date"
                                                    type="date"
                                                    value={
                                                        filterState.start_date
                                                    }
                                                    onChange={(event) =>
                                                        setField('start_date')(
                                                            event.target.value,
                                                        )
                                                    }
                                                />
                                            </div>

                                            <div className="grid gap-2">
                                                <Label htmlFor="end-date">
                                                    Tanggal akhir
                                                </Label>
                                                <Input
                                                    id="end-date"
                                                    type="date"
                                                    value={filterState.end_date}
                                                    onChange={(event) =>
                                                        setField('end_date')(
                                                            event.target.value,
                                                        )
                                                    }
                                                />
                                            </div>

                                            <FilterSelect
                                                id="attendance-status"
                                                label="Status absensi"
                                                value={
                                                    filterState.attendance_status
                                                }
                                                onChange={setField(
                                                    'attendance_status',
                                                )}
                                                placeholder="Semua status absensi"
                                                options={options.attendanceStatuses.map(
                                                    (item) => ({
                                                        value: item.value,
                                                        label: item.label,
                                                    }),
                                                )}
                                            />

                                            <FilterSelect
                                                id="journal-status"
                                                label="Status jurnal"
                                                value={
                                                    filterState.journal_status
                                                }
                                                onChange={setField(
                                                    'journal_status',
                                                )}
                                                placeholder="Semua status jurnal"
                                                options={options.journalStatuses.map(
                                                    (item) => ({
                                                        value: item.value,
                                                        label: item.label,
                                                    }),
                                                )}
                                            />
                                        </div>
                                    </div>
                                </CollapsibleContent>
                            </Collapsible>
                        </div>
                    )}

                    <div className="flex flex-wrap items-center gap-2 border-t pt-4 max-sm:[&>*]:flex-1">
                        <Button
                            type="submit"
                            variant="outline"
                            disabled={isFiltering}
                        >
                            {isFiltering && <Spinner />}
                            Terapkan filter
                        </Button>
                        <Button type="button" variant="ghost" onClick={reset}>
                            Reset
                        </Button>
                        {permissions.download && (
                            <>
                                <div
                                    role="group"
                                    aria-labelledby="types-label"
                                    className="ml-auto flex flex-wrap items-center gap-x-3 gap-y-1 max-sm:ml-0"
                                >
                                    <span
                                        id="types-label"
                                        className="text-sm font-medium"
                                    >
                                        Jenis rekap
                                    </span>
                                    <span className="flex items-center gap-2 text-sm">
                                        <SmoothSwitch
                                            id="type-attendance"
                                            checked={types.includes(
                                                'attendance',
                                            )}
                                            onCheckedChange={() =>
                                                toggleType('attendance')
                                            }
                                        />
                                        <Label htmlFor="type-attendance">
                                            Absensi
                                        </Label>
                                    </span>
                                    <span className="flex items-center gap-2 text-sm">
                                        <SmoothSwitch
                                            id="type-journal"
                                            checked={types.includes('journal')}
                                            onCheckedChange={() =>
                                                toggleType('journal')
                                            }
                                        />
                                        <Label htmlFor="type-journal">
                                            Jurnal
                                        </Label>
                                    </span>
                                    {types.length === 0 && (
                                        <p
                                            role="alert"
                                            className="basis-full text-xs text-destructive"
                                        >
                                            Pilih minimal satu jenis rekap.
                                        </p>
                                    )}
                                </div>
                                <Button
                                    type="button"
                                    variant="default"
                                    className="gap-2"
                                    disabled={types.length === 0}
                                    onClick={() =>
                                        window.location.assign(downloadHref)
                                    }
                                >
                                    <Download className="size-4" /> Unduh Excel
                                </Button>
                                <Button
                                    type="button"
                                    variant="outline"
                                    className="gap-2"
                                    disabled={types.length === 0}
                                    onClick={() =>
                                        window.location.assign(downloadPdfHref)
                                    }
                                >
                                    <Download className="size-4" /> Unduh PDF
                                </Button>
                            </>
                        )}
                    </div>
                </form>

                {permissions.viewReport && (
                    <section
                        aria-label="Ringkasan hasil filter"
                        className="overflow-hidden rounded-xl border border-border bg-card shadow-xs"
                    >
                        <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 border-b px-4 py-3 sm:px-6">
                            <h2 className="text-base font-semibold">
                                Ringkasan hasil filter
                            </h2>
                            <p className="text-xs text-muted-foreground tabular-nums">
                                Diperbarui {formatLastUpdated(last_updated_at)}
                            </p>
                        </div>
                        <div className="grid lg:grid-cols-2">
                            <div className="pb-4">
                                <h3 className="px-4 pt-4 text-xs font-medium tracking-wide text-muted-foreground uppercase sm:px-6">
                                    Statistik &amp; capaian
                                </h3>
                                <div className="mt-3 grid grid-cols-2 gap-3 px-4 sm:px-6">
                                    <KpiStatCard
                                        label="Penempatan"
                                        tip={`Jumlah penempatan yang cocok dengan filter aktif (${summary.placements} penempatan). Grafik garis di bawah: nilai final setiap penempatan sesuai urutan tabel Ringkasan per penempatan; penempatan tanpa nilai final dihitung 0.`}
                                        value={summary.placements}
                                        unit="penempatan"
                                        variant="sparkline"
                                        bars={rows.map(
                                            (row) => row.final?.display ?? 0,
                                        )}
                                        footerNote="sesuai filter aktif"
                                        footerValue={`${finalizedPct}% nilai final`}
                                        footerTone={
                                            finalizedPct > 0 ? 'good' : 'muted'
                                        }
                                    />
                                    <KpiStatCard
                                        label="Hadir"
                                        tip={`Total kehadiran tercatat pada penempatan yang difilter (${summary.hadir} check-in). Grafik bar di kanan: total kehadiran pada setiap penempatan sesuai urutan tabel.`}
                                        value={summary.hadir}
                                        unit="kehadiran"
                                        variant="bars"
                                        bars={rows.map(
                                            (row) => row.attendance.hadir,
                                        )}
                                        footerNote="check-in tercatat"
                                    />
                                    <KpiStatCard
                                        label="Jurnal tervalidasi"
                                        tip={`Jurnal yang sudah divalidasi pembimbing (${summary.validated_journals} jurnal). Bar proporsi di bawah menunjukkan ${withValidatedPct}% penempatan memiliki minimal satu jurnal tervalidasi.`}
                                        value={summary.validated_journals}
                                        unit="jurnal"
                                        variant="share"
                                        percent={withValidatedPct}
                                        chartTone="good"
                                        footerNote="punya jurnal tervalidasi"
                                    />
                                    <KpiStatCard
                                        label="Nilai final"
                                        tip={`Penempatan yang kedua komponen nilainya sudah final (${summary.finalized} penempatan). Cincin di kanan menunjukkan ${finalizedPct}% dari seluruh penempatan pada filter ini.`}
                                        value={summary.finalized}
                                        unit="penempatan"
                                        variant="donut"
                                        percent={finalizedPct}
                                        chartTone="good"
                                        footerNote="kedua komponen final"
                                    />
                                </div>
                            </div>
                            <div className="border-t pb-4 lg:border-t-0 lg:border-l">
                                <h3 className="px-4 pt-4 text-xs font-medium tracking-wide text-muted-foreground uppercase sm:px-6">
                                    Perlu tindak lanjut
                                </h3>
                                <div className="mt-3 grid grid-cols-2 gap-3 px-4 sm:px-6">
                                    <KpiStatCard
                                        label="Perlu perhatian"
                                        tip={`Penempatan dengan setidaknya satu alasan perlu perhatian (${summary.needs_attention} penempatan). Bar proporsi di bawah menunjukkan ${needsAttentionPct}% dari seluruh penempatan pada filter ini.`}
                                        value={summary.needs_attention}
                                        unit="penempatan"
                                        variant="share"
                                        percent={needsAttentionPct}
                                        chartTone={
                                            summary.needs_attention > 0
                                                ? 'danger'
                                                : 'muted'
                                        }
                                        valueClass={
                                            summary.needs_attention > 0
                                                ? 'text-rose-700 dark:text-rose-400'
                                                : undefined
                                        }
                                        footerNote="perlu tindak lanjut"
                                        footerTone={
                                            summary.needs_attention > 0
                                                ? 'danger'
                                                : 'muted'
                                        }
                                    />
                                    <KpiStatCard
                                        label="Terlambat"
                                        tip={`Presensi masuk setelah jam yang ditentukan (${summary.terlambat} presensi). Grafik bar di kanan: presensi terlambat pada setiap penempatan sesuai urutan tabel.`}
                                        value={summary.terlambat}
                                        unit="presensi"
                                        variant="bars"
                                        bars={rows.map(
                                            (row) => row.attendance.terlambat,
                                        )}
                                        valueClass={
                                            summary.terlambat > 0
                                                ? 'text-amber-700 dark:text-amber-400'
                                                : undefined
                                        }
                                        footerNote="check-in lewat jam masuk"
                                        footerTone={
                                            summary.terlambat > 0
                                                ? 'warn'
                                                : 'muted'
                                        }
                                    />
                                    <KpiStatCard
                                        label="Luar radius"
                                        tip={`Presensi terdeteksi di luar radius lokasi PKL (${summary.luar_radius} presensi). Grafik garis di bawah: presensi luar radius pada setiap penempatan sesuai urutan tabel.`}
                                        value={summary.luar_radius}
                                        unit="presensi"
                                        variant="sparkline"
                                        bars={rows.map(
                                            (row) => row.attendance.luar_radius,
                                        )}
                                        valueClass={
                                            summary.luar_radius > 0
                                                ? 'text-orange-700 dark:text-orange-400'
                                                : undefined
                                        }
                                        footerNote="di luar radius PKL"
                                        footerTone={
                                            summary.luar_radius > 0
                                                ? 'warn'
                                                : 'muted'
                                        }
                                    />
                                    <KpiStatCard
                                        label="Perlu koreksi"
                                        tip={`Presensi yang menunggu koreksi (${summary.perlu_koreksi} presensi). Grafik bar di kanan: presensi perlu koreksi pada setiap penempatan sesuai urutan tabel.`}
                                        value={summary.perlu_koreksi}
                                        unit="presensi"
                                        variant="bars"
                                        bars={rows.map(
                                            (row) =>
                                                row.attendance.perlu_koreksi,
                                        )}
                                        valueClass={
                                            summary.perlu_koreksi > 0
                                                ? 'text-rose-700 dark:text-rose-400'
                                                : undefined
                                        }
                                        footerNote="menunggu koreksi"
                                        footerTone={
                                            summary.perlu_koreksi > 0
                                                ? 'danger'
                                                : 'muted'
                                        }
                                    />
                                </div>
                            </div>
                        </div>
                    </section>
                )}

                {permissions.viewReport && (
                    <section
                        aria-labelledby="reports-table-title"
                        className="min-w-0 overflow-hidden rounded-xl border border-border bg-card shadow-xs"
                    >
                        <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 border-b px-4 py-3 sm:px-6">
                            <h2
                                id="reports-table-title"
                                className="text-base font-semibold"
                            >
                                Ringkasan per penempatan
                            </h2>
                            <p className="text-sm text-muted-foreground tabular-nums">
                                {rows.length} penempatan
                            </p>
                        </div>
                        <div className="mx-4 my-4 overflow-x-auto rounded-lg border border-border sm:mx-6">
                            <Table className="min-w-[720px]">
                                <TableHeader className="bg-muted/40">
                                    <TableRow className="text-left text-xs text-muted-foreground hover:bg-transparent">
                                        <TableHead
                                            scope="col"
                                            className="h-auto px-3 py-2.5 font-semibold whitespace-normal"
                                        >
                                            Peserta
                                        </TableHead>
                                        <TableHead
                                            scope="col"
                                            className="h-auto px-3 py-2.5 font-semibold whitespace-normal"
                                        >
                                            Penempatan
                                        </TableHead>
                                        <TableHead
                                            scope="col"
                                            className="h-auto px-3 py-2.5 font-semibold whitespace-normal"
                                        >
                                            Pembimbing
                                        </TableHead>
                                        <TableHead
                                            scope="col"
                                            className="h-auto px-3 py-2.5 font-semibold whitespace-normal"
                                        >
                                            Status
                                        </TableHead>
                                        <TableHead
                                            scope="col"
                                            className="h-auto px-3 py-2.5 text-right font-semibold whitespace-normal"
                                        >
                                            Hadir
                                        </TableHead>
                                        <TableHead
                                            scope="col"
                                            className="h-auto px-3 py-2.5 text-right font-semibold whitespace-normal"
                                        >
                                            Terlambat
                                        </TableHead>
                                        <TableHead
                                            scope="col"
                                            className="h-auto px-3 py-2.5 text-right font-semibold whitespace-normal"
                                        >
                                            Jurnal
                                        </TableHead>
                                        <TableHead
                                            scope="col"
                                            className="h-auto px-3 py-2.5 text-right font-semibold whitespace-normal"
                                        >
                                            Nilai akhir
                                        </TableHead>
                                    </TableRow>
                                </TableHeader>
                                <TableBody>
                                    {rows.length === 0 ? (
                                        <TableRow>
                                            <TableCell
                                                colSpan={8}
                                                className="px-3 py-10 text-center whitespace-normal"
                                            >
                                                <Empty className="border-0 p-4 md:p-6">
                                                    <EmptyHeader>
                                                        <EmptyTitle className="text-sm">
                                                            Tidak ada data pada
                                                            filter ini.
                                                        </EmptyTitle>
                                                        <EmptyDescription>
                                                            Coba ubah filter,
                                                            atau reset untuk
                                                            menampilkan semua
                                                            penempatan.
                                                        </EmptyDescription>
                                                    </EmptyHeader>
                                                    <EmptyContent>
                                                        <Button
                                                            type="button"
                                                            variant="outline"
                                                            size="sm"
                                                            onClick={reset}
                                                        >
                                                            Reset filter
                                                        </Button>
                                                    </EmptyContent>
                                                </Empty>
                                            </TableCell>
                                        </TableRow>
                                    ) : (
                                        rows.map((row) => (
                                            <TableRow
                                                key={row.placement_id}
                                                className="transition-colors hover:bg-muted/40"
                                            >
                                                <TableCell className="px-3 py-3.5 align-top whitespace-normal">
                                                    <div className="flex items-start gap-3">
                                                        <UserAvatar
                                                            photoOnly
                                                            user={{
                                                                name: row
                                                                    .student
                                                                    .name,
                                                                avatar: row
                                                                    .student
                                                                    .avatar,
                                                            }}
                                                            className="size-9 shrink-0"
                                                        />
                                                        <div className="min-w-0">
                                                            <p className="text-[15px] leading-[1.35] font-semibold text-foreground">
                                                                {
                                                                    row.student
                                                                        .name
                                                                }
                                                            </p>
                                                            <p className="mt-0.5 text-[13px] text-muted-foreground">
                                                                {row.student
                                                                    .nisn ??
                                                                    '-'}{' '}
                                                                ·{' '}
                                                                {row.student
                                                                    .classroom ??
                                                                    '-'}{' '}
                                                                ·{' '}
                                                                {row.student
                                                                    .major ??
                                                                    '-'}
                                                            </p>
                                                            {row
                                                                .attention_reasons
                                                                .length > 0 && (
                                                                <div className="mt-2">
                                                                    <Tooltip>
                                                                        <TooltipTrigger
                                                                            asChild
                                                                        >
                                                                            <Badge
                                                                                variant="destructive"
                                                                                tabIndex={
                                                                                    0
                                                                                }
                                                                                className="cursor-help"
                                                                            >
                                                                                Perlu
                                                                                perhatian
                                                                            </Badge>
                                                                        </TooltipTrigger>
                                                                        <TooltipContent
                                                                            side="top"
                                                                            className="max-w-xs"
                                                                        >
                                                                            <p className="font-medium">
                                                                                Perlu
                                                                                perhatian
                                                                                karena:
                                                                            </p>
                                                                            <ul className="mt-1 list-disc space-y-0.5 ps-4">
                                                                                {row.attention_reasons.map(
                                                                                    (
                                                                                        reason,
                                                                                    ) => (
                                                                                        <li
                                                                                            key={
                                                                                                reason
                                                                                            }
                                                                                        >
                                                                                            {
                                                                                                reason
                                                                                            }
                                                                                        </li>
                                                                                    ),
                                                                                )}
                                                                            </ul>
                                                                        </TooltipContent>
                                                                    </Tooltip>
                                                                    <ul className="mt-1 space-y-0.5 text-xs text-destructive">
                                                                        {row.attention_reasons.map(
                                                                            (
                                                                                reason,
                                                                            ) => (
                                                                                <li
                                                                                    key={
                                                                                        reason
                                                                                    }
                                                                                >
                                                                                    {
                                                                                        reason
                                                                                    }
                                                                                </li>
                                                                            ),
                                                                        )}
                                                                    </ul>
                                                                </div>
                                                            )}
                                                        </div>
                                                    </div>
                                                </TableCell>
                                                <TableCell className="px-3 py-3.5 align-top whitespace-normal">
                                                    <p className="leading-[1.4] font-semibold text-foreground">
                                                        {row.place}
                                                    </p>
                                                    <p className="mt-0.5 flex items-center gap-1 text-[13px] text-muted-foreground">
                                                        {row.academic_year ??
                                                            '-'}
                                                        {row.archived && (
                                                            <Badge
                                                                variant="secondary"
                                                                className="gap-1 font-normal"
                                                            >
                                                                <Archive className="size-3" />{' '}
                                                                Arsip
                                                            </Badge>
                                                        )}
                                                    </p>
                                                </TableCell>
                                                <TableCell className="px-3 py-3.5 align-top whitespace-normal">
                                                    <p className="leading-[1.4] font-semibold text-foreground">
                                                        {row.teacher ?? '-'}
                                                    </p>
                                                    <p className="mt-0.5 text-[13px] text-muted-foreground">
                                                        {row.supervisor ?? '-'}
                                                    </p>
                                                </TableCell>
                                                <TableCell className="px-3 py-3.5 align-top whitespace-normal">
                                                    <StatusBadge
                                                        status={statusVariant(
                                                            row.status,
                                                        )}
                                                        label={row.status_label}
                                                        showDot={false}
                                                    />
                                                </TableCell>
                                                <TableCell className="px-3 py-3.5 text-right align-top whitespace-normal tabular-nums">
                                                    {row.attendance.hadir}
                                                </TableCell>
                                                <TableCell className="px-3 py-3.5 text-right align-top whitespace-normal tabular-nums">
                                                    {row.attendance.terlambat}
                                                </TableCell>
                                                <TableCell className="px-3 py-3.5 text-right align-top whitespace-normal tabular-nums">
                                                    {row.validated_journals}
                                                </TableCell>
                                                <TableCell className="px-3 py-3.5 text-right align-top font-semibold whitespace-normal tabular-nums">
                                                    {row.final
                                                        ? row.final.display
                                                        : '-'}
                                                </TableCell>
                                            </TableRow>
                                        ))
                                    )}
                                </TableBody>
                            </Table>
                        </div>
                    </section>
                )}
            </div>
        </>
    );
}

const formatLastUpdated = (value: string | null): string =>
    value === null
        ? 'Belum ada data'
        : `${new Intl.DateTimeFormat('id-ID', {
              day: 'numeric',
              month: 'long',
              year: 'numeric',
              hour: '2-digit',
              minute: '2-digit',
              hour12: false,
              timeZone: 'Asia/Jakarta',
          }).format(new Date(value))} WIB`;

const ALL_FILTER_VALUE = '__all';

function FilterSelect({
    id,
    label,
    value,
    onChange,
    placeholder,
    options,
}: {
    id: string;
    label: string;
    value: string;
    onChange: (value: string) => void;
    placeholder: string;
    options: FilterOption[];
}) {
    return (
        <div className="grid gap-2">
            <Label htmlFor={id}>{label}</Label>
            <Select
                value={value === '' ? ALL_FILTER_VALUE : value}
                onValueChange={(next) =>
                    onChange(next === ALL_FILTER_VALUE ? '' : next)
                }
            >
                <SelectTrigger id={id} className="w-full">
                    <SelectValue />
                </SelectTrigger>
                <SelectContent>
                    <SelectItem value={ALL_FILTER_VALUE}>
                        {placeholder}
                    </SelectItem>
                    {options.map((option) => (
                        <SelectItem key={option.value} value={option.value}>
                            {option.label}
                        </SelectItem>
                    ))}
                </SelectContent>
            </Select>
        </div>
    );
}

function ComboboxFilter({
    id,
    label,
    value,
    onChange,
    placeholder,
    options,
}: {
    id: string;
    label: string;
    value: string;
    onChange: (value: string) => void;
    placeholder: string;
    options: FilterOption[];
}) {
    const [open, setOpen] = useState(false);
    const selected = options.find((option) => option.value === value);

    return (
        <div className="grid gap-2">
            <Label htmlFor={id}>{label}</Label>
            <Popover open={open} onOpenChange={setOpen}>
                <PopoverTrigger asChild>
                    <Button
                        id={id}
                        type="button"
                        variant="outline"
                        role="combobox"
                        aria-expanded={open}
                        className="w-full justify-between font-normal"
                    >
                        <span className="truncate">
                            {selected?.label ?? placeholder}
                        </span>
                        <ChevronsUpDown className="size-4 shrink-0 opacity-50" />
                    </Button>
                </PopoverTrigger>
                <PopoverContent
                    align="start"
                    className="w-(--radix-popover-trigger-width) p-0"
                >
                    <Command>
                        <CommandInput
                            placeholder={`Cari ${label.toLowerCase()}...`}
                        />
                        <CommandList>
                            <CommandEmpty>Tidak ditemukan.</CommandEmpty>
                            <CommandGroup>
                                <CommandItem
                                    value={placeholder}
                                    onSelect={() => {
                                        onChange('');
                                        setOpen(false);
                                    }}
                                >
                                    <Check
                                        className={
                                            value === ''
                                                ? 'size-4'
                                                : 'size-4 opacity-0'
                                        }
                                    />
                                    {placeholder}
                                </CommandItem>
                                {options.map((option) => (
                                    <CommandItem
                                        key={option.value}
                                        value={`${option.label} ${option.value}`}
                                        onSelect={() => {
                                            onChange(
                                                option.value === value
                                                    ? ''
                                                    : option.value,
                                            );
                                            setOpen(false);
                                        }}
                                    >
                                        <Check
                                            className={
                                                option.value === value
                                                    ? 'size-4'
                                                    : 'size-4 opacity-0'
                                            }
                                        />
                                        <span className="truncate">
                                            {option.label}
                                        </span>
                                    </CommandItem>
                                ))}
                            </CommandGroup>
                        </CommandList>
                    </Command>
                </PopoverContent>
            </Popover>
        </div>
    );
}
