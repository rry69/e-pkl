import { FormEvent, useState } from 'react';
import { Head, router } from '@inertiajs/react';
import { motion, useReducedMotion } from 'motion/react';
import {
    Archive,
    Check,
    ControlSlider,
    DataTransferBoth,
    Download,
    Filter,
    FloppyDisk,
    NavArrowDown,
    Page,
    Table2Columns,
    Trash,
    Undo,
    Xmark,
} from 'iconoir-react';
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
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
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
import { DateWheelPicker } from '@/components/ui/date-wheel-picker';
import {
    Tooltip,
    TooltipContent,
    TooltipTrigger,
} from '@/components/ui/tooltip';
import { useIsMobile } from '@/hooks/use-mobile';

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
    const [filterPanel, setFilterPanel] = useState<boolean | null>(null);
    const isMobile = useIsMobile();
    const filterOpen = filterPanel ?? !isMobile;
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

    const activeFilterCount = Object.values(filterState).filter(
        (value) => value !== '',
    ).length;
    const hasAnyFilter = activeFilterCount > 0;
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

            <div className="flex min-w-0 flex-1 flex-col gap-4 p-3 sm:p-4 md:p-5">
                <div className="max-w-[68ch]">
                    <h1 className="text-lg font-semibold tracking-tight sm:text-xl">
                        <MaskReveal>Laporan &amp; Ekspor</MaskReveal>
                    </h1>
                    <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground sm:text-[13px]">
                        {description}
                    </p>
                </div>

                {!permissions.viewReport && (
                    <p className="rounded-lg bg-muted/40 px-3 py-2 text-xs text-muted-foreground">
                        Ringkasan per penempatan memerlukan izin laporan. Anda
                        dapat tetap memfilter lalu mengunduh Excel atau PDF.
                    </p>
                )}

                <form
                    onSubmit={submit}
                    className="grid min-w-0 gap-3 rounded-xl bg-card p-3 sm:p-4"
                >
                    <Collapsible
                        open={filterOpen}
                        onOpenChange={setFilterPanel}
                        className="grid gap-3"
                    >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                            <h2 className="text-sm font-semibold sm:text-base">
                                Filter &amp; ekspor
                            </h2>
                            <Tooltip>
                                <TooltipTrigger asChild>
                                    <CollapsibleTrigger asChild>
                                        <Button
                                            type="button"
                                            variant="ghost"
                                            size="icon"
                                            className="relative size-9 text-muted-foreground hover:text-foreground"
                                            aria-label={
                                                filterOpen
                                                    ? 'Sembunyikan filter'
                                                    : 'Tampilkan filter'
                                            }
                                        >
                                            <Filter
                                                aria-hidden
                                                className="size-4"
                                            />
                                            {activeFilterCount > 0 && (
                                                <span
                                                    aria-hidden
                                                    className="absolute top-1.5 right-1.5 size-1.5 rounded-full bg-foreground"
                                                />
                                            )}
                                        </Button>
                                    </CollapsibleTrigger>
                                </TooltipTrigger>
                                <TooltipContent side="left">
                                    Filter
                                    {activeFilterCount > 0
                                        ? ` (${activeFilterCount} aktif)`
                                        : ''}
                                </TooltipContent>
                            </Tooltip>
                        </div>
                        <CollapsibleContent className="grid gap-3 overflow-hidden data-[state=closed]:animate-collapsible-up data-[state=open]:animate-collapsible-down motion-reduce:animate-none">
                            <div className="grid gap-2">
                                <h3 className="sr-only">Filter penempatan</h3>
                                <div className="grid grid-cols-2 gap-2 sm:gap-3 lg:grid-cols-4">
                                    <FilterSelect
                                        id="academic-year"
                                        label="Tahun ajaran"
                                        value={filterState.academic_year_id}
                                        onChange={setField('academic_year_id')}
                                        placeholder="Semua tahun ajaran"
                                        options={options.academicYears.map(
                                            (item) => ({
                                                value: String(item.id),
                                                label: item.archived_at
                                                    ? `${item.name} (arsip)`
                                                    : item.name,
                                            }),
                                        )}
                                    />

                                    <FilterSelect
                                        id="classroom"
                                        label="Kelas"
                                        value={filterState.classroom_id}
                                        onChange={setField('classroom_id')}
                                        placeholder="Semua kelas"
                                        options={options.classrooms.map(
                                            (item) => ({
                                                value: String(item.id),
                                                label: item.name,
                                            }),
                                        )}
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
                                        options={options.students.map(
                                            (item) => ({
                                                value: String(item.id),
                                                label: item.name,
                                            }),
                                        )}
                                    />

                                    <FilterSelect
                                        id="teacher"
                                        label="Guru pembimbing"
                                        value={filterState.teacher_id}
                                        onChange={setField('teacher_id')}
                                        placeholder="Semua guru"
                                        options={options.teachers.map(
                                            (item) => ({
                                                value: String(item.id),
                                                label: item.name,
                                            }),
                                        )}
                                    />

                                    <FilterSelect
                                        id="supervisor"
                                        label="Pembimbing lapangan"
                                        value={filterState.supervisor_id}
                                        onChange={setField('supervisor_id')}
                                        placeholder="Semua pembimbing"
                                        options={options.supervisors.map(
                                            (item) => ({
                                                value: String(item.id),
                                                label: item.name,
                                            }),
                                        )}
                                    />

                                    <FilterSelect
                                        id="status"
                                        label="Status penempatan"
                                        value={filterState.status}
                                        onChange={setField('status')}
                                        placeholder="Semua status"
                                        options={options.statuses.map(
                                            (item) => ({
                                                value: item.value,
                                                label: item.label,
                                            }),
                                        )}
                                    />
                                </div>
                            </div>

                            <div className="border-t pt-3">
                                <h3 className="text-[13px] font-semibold">
                                    Filter tersimpan
                                </h3>
                                <p className="mt-0.5 text-[11px] leading-relaxed text-muted-foreground">
                                    Simpan kombinasi filter yang sering dipakai.
                                    Hanya Anda yang dapat melihat dan
                                    memakainya.
                                </p>
                                <div className="mt-2 flex flex-wrap items-end gap-2">
                                    <div className="grid min-w-0 flex-1 gap-1">
                                        <Label
                                            htmlFor="saved-filter-name"
                                            className="text-[11px] font-medium text-muted-foreground"
                                        >
                                            Nama filter baru
                                        </Label>
                                        <Input
                                            id="saved-filter-name"
                                            className="h-9 text-[13px]"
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
                                    <Tooltip>
                                        <TooltipTrigger asChild>
                                            <Button
                                                type="button"
                                                variant="outline"
                                                size="icon"
                                                disabled={!canSaveFilter}
                                                onClick={saveCurrentFilter}
                                                aria-label="Simpan filter saat ini"
                                                className="size-9"
                                            >
                                                <FloppyDisk
                                                    aria-hidden
                                                    className="size-4"
                                                />
                                            </Button>
                                        </TooltipTrigger>
                                        <TooltipContent side="top">
                                            Simpan filter saat ini
                                        </TooltipContent>
                                    </Tooltip>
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
                                                className="flex max-w-full items-center gap-0.5 rounded-md bg-muted/50 px-1 py-0.5 text-foreground transition-colors hover:bg-muted"
                                            >
                                                <button
                                                    type="button"
                                                    onClick={() =>
                                                        applySavedFilter(saved)
                                                    }
                                                    className="min-w-0 cursor-pointer rounded-sm px-1.5 py-1 text-left text-xs break-words focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                                                >
                                                    {saved.name}
                                                </button>
                                                <AlertDialog>
                                                    <AlertDialogTrigger asChild>
                                                        <button
                                                            type="button"
                                                            aria-label={`Hapus filter tersimpan ${saved.name}`}
                                                            className="flex size-7 cursor-pointer items-center justify-center rounded-sm text-muted-foreground hover:text-destructive focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                                                        >
                                                            <Xmark className="size-4" />
                                                        </button>
                                                    </AlertDialogTrigger>
                                                    <AlertDialogContent className="gap-0 rounded-xl border-0 p-0 shadow-xl">
                                                        <AlertDialogHeader className="px-4 pt-4 pb-3">
                                                            <AlertDialogTitle className="text-base">
                                                                Hapus filter
                                                                tersimpan?
                                                            </AlertDialogTitle>
                                                            <AlertDialogDescription className="text-xs leading-relaxed">
                                                                Filter{' '}
                                                                <span className="font-medium text-foreground">
                                                                    {saved.name}
                                                                </span>{' '}
                                                                akan dihapus
                                                                permanen.
                                                                Tindakan ini
                                                                tidak dapat
                                                                dibatalkan.
                                                            </AlertDialogDescription>
                                                        </AlertDialogHeader>
                                                        <AlertDialogFooter className="flex-row justify-end gap-2 bg-muted/40 px-4 py-2.5">
                                                            <AlertDialogCancel
                                                                aria-label="Batal"
                                                                className="size-9 p-0"
                                                            >
                                                                <Xmark
                                                                    aria-hidden
                                                                    className="size-4"
                                                                />
                                                            </AlertDialogCancel>
                                                            <AlertDialogAction
                                                                aria-label="Hapus filter"
                                                                className="size-9 bg-destructive p-0 text-white hover:bg-destructive/90"
                                                                onClick={() =>
                                                                    router.delete(
                                                                        `/reports/saved-filters/${saved.id}`,
                                                                        {
                                                                            preserveScroll: true,
                                                                        },
                                                                    )
                                                                }
                                                            >
                                                                <Trash
                                                                    aria-hidden
                                                                    className="size-4"
                                                                />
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
                                <div className="border-t pt-3">
                                    <Collapsible
                                        open={detailOpen}
                                        onOpenChange={setDetailOpen}
                                    >
                                        <h3 className="flex items-center gap-2 text-[13px] font-semibold">
                                            <span>Detail ekspor</span>
                                            <span className="text-[11px] font-normal text-muted-foreground">
                                                opsional
                                            </span>
                                            <Tooltip>
                                                <TooltipTrigger asChild>
                                                    <CollapsibleTrigger asChild>
                                                        <button
                                                            type="button"
                                                            aria-label="Detail ekspor"
                                                            className="relative flex size-8 cursor-pointer items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                                                        >
                                                            <ControlSlider
                                                                aria-hidden
                                                                className="size-4"
                                                            />
                                                            {detailFilled && (
                                                                <span
                                                                    aria-hidden
                                                                    className="absolute top-1 right-1 size-1.5 rounded-full bg-foreground"
                                                                />
                                                            )}
                                                        </button>
                                                    </CollapsibleTrigger>
                                                </TooltipTrigger>
                                                <TooltipContent side="left">
                                                    Detail ekspor
                                                </TooltipContent>
                                            </Tooltip>
                                        </h3>
                                        <CollapsibleContent className="overflow-hidden data-[state=closed]:animate-collapsible-up data-[state=open]:animate-collapsible-down motion-reduce:animate-none">
                                            <div className="mt-2">
                                                <p className="text-[11px] leading-relaxed text-muted-foreground">
                                                    Tanggal dan status hanya
                                                    berlaku untuk isi file
                                                    ekspor, bukan ringkasan per
                                                    penempatan. Jika tidak ada
                                                    data, file tidak akan
                                                    dibuat.
                                                </p>
                                                <div className="mt-2 grid grid-cols-2 gap-2 sm:gap-3 lg:grid-cols-4">
                                                    <div className="col-span-2 grid min-w-0 gap-1 sm:col-span-1">
                                                        <Label
                                                            htmlFor="start-date"
                                                            className="text-[11px] font-medium text-muted-foreground"
                                                        >
                                                            Tanggal mulai
                                                        </Label>
                                                        <DateWheelPicker
                                                            id="start-date"
                                                            value={
                                                                filterState.start_date
                                                            }
                                                            onChange={setField(
                                                                'start_date',
                                                            )}
                                                            min="2000-01-01"
                                                            max={
                                                                filterState.end_date ||
                                                                undefined
                                                            }
                                                        />
                                                    </div>

                                                    <div className="col-span-2 grid min-w-0 gap-1 sm:col-span-1">
                                                        <Label
                                                            htmlFor="end-date"
                                                            className="text-[11px] font-medium text-muted-foreground"
                                                        >
                                                            Tanggal akhir
                                                        </Label>
                                                        <DateWheelPicker
                                                            id="end-date"
                                                            value={
                                                                filterState.end_date
                                                            }
                                                            onChange={setField(
                                                                'end_date',
                                                            )}
                                                            min={
                                                                filterState.start_date ||
                                                                '2000-01-01'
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
                        </CollapsibleContent>
                    </Collapsible>

                    <div className="flex flex-wrap items-center gap-2 border-t pt-3">
                        <Tooltip>
                            <TooltipTrigger asChild>
                                <Button
                                    type="submit"
                                    variant="outline"
                                    size="icon"
                                    disabled={isFiltering}
                                    aria-label="Terapkan filter"
                                    className="size-9"
                                >
                                    {isFiltering ? (
                                        <Spinner />
                                    ) : (
                                        <Filter
                                            aria-hidden
                                            className="size-4"
                                        />
                                    )}
                                </Button>
                            </TooltipTrigger>
                            <TooltipContent side="top">
                                Terapkan filter
                            </TooltipContent>
                        </Tooltip>
                        <Tooltip>
                            <TooltipTrigger asChild>
                                <Button
                                    type="button"
                                    variant="ghost"
                                    size="icon"
                                    onClick={reset}
                                    aria-label="Reset filter"
                                    className="size-9"
                                >
                                    <Undo aria-hidden className="size-4" />
                                </Button>
                            </TooltipTrigger>
                            <TooltipContent side="top">
                                Reset filter
                            </TooltipContent>
                        </Tooltip>
                        {permissions.download && (
                            <>
                                <Popover>
                                    <PopoverTrigger asChild>
                                        <Button
                                            type="button"
                                            variant="outline"
                                            className="h-9 gap-1.5 px-2.5 text-xs sm:ml-auto"
                                        >
                                            <ControlSlider
                                                aria-hidden
                                                className="size-4"
                                            />
                                            Jenis rekap
                                            <NavArrowDown
                                                aria-hidden
                                                className="size-3.5 text-muted-foreground"
                                            />
                                        </Button>
                                    </PopoverTrigger>
                                    <PopoverContent
                                        align="end"
                                        className="w-60 p-3"
                                    >
                                        <div
                                            role="group"
                                            aria-labelledby="types-label"
                                            className="flex flex-col gap-2"
                                        >
                                            <span
                                                id="types-label"
                                                className="text-[11px] font-medium text-muted-foreground"
                                            >
                                                Jenis rekap
                                            </span>
                                            <span className="flex items-center gap-2">
                                                <SmoothSwitch
                                                    id="type-attendance"
                                                    checked={types.includes(
                                                        'attendance',
                                                    )}
                                                    onCheckedChange={() =>
                                                        toggleType('attendance')
                                                    }
                                                />
                                                <Label
                                                    htmlFor="type-attendance"
                                                    className="text-xs font-normal"
                                                >
                                                    Absensi
                                                </Label>
                                            </span>
                                            <span className="flex items-center gap-2">
                                                <SmoothSwitch
                                                    id="type-journal"
                                                    checked={types.includes(
                                                        'journal',
                                                    )}
                                                    onCheckedChange={() =>
                                                        toggleType('journal')
                                                    }
                                                />
                                                <Label
                                                    htmlFor="type-journal"
                                                    className="text-xs font-normal"
                                                >
                                                    Jurnal
                                                </Label>
                                            </span>
                                            {types.length === 0 && (
                                                <p
                                                    role="alert"
                                                    className="text-xs text-destructive"
                                                >
                                                    Pilih minimal satu jenis
                                                    rekap.
                                                </p>
                                            )}
                                        </div>
                                    </PopoverContent>
                                </Popover>
                                <DropdownMenu>
                                    <DropdownMenuTrigger asChild>
                                        <Button
                                            type="button"
                                            variant="default"
                                            size="icon"
                                            disabled={types.length === 0}
                                            aria-label="Unduh"
                                            title="Unduh"
                                            className="size-9"
                                        >
                                            <Download
                                                aria-hidden
                                                className="size-4"
                                            />
                                        </Button>
                                    </DropdownMenuTrigger>
                                    <DropdownMenuContent align="end">
                                        <DropdownMenuItem
                                            onSelect={() =>
                                                window.location.assign(
                                                    downloadHref,
                                                )
                                            }
                                        >
                                            <Table2Columns aria-hidden />
                                            Excel
                                        </DropdownMenuItem>
                                        <DropdownMenuItem
                                            onSelect={() =>
                                                window.location.assign(
                                                    downloadPdfHref,
                                                )
                                            }
                                        >
                                            <Page aria-hidden />
                                            PDF
                                        </DropdownMenuItem>
                                    </DropdownMenuContent>
                                </DropdownMenu>
                            </>
                        )}
                    </div>
                </form>

                {permissions.viewReport && (
                    <section
                        aria-label="Ringkasan hasil filter"
                        className="min-w-0 rounded-xl bg-card"
                    >
                        <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5 px-3 py-2.5 sm:px-4">
                            <h2 className="text-sm font-semibold">
                                Ringkasan hasil filter
                            </h2>
                            <p className="text-[11px] text-muted-foreground tabular-nums">
                                Diperbarui {formatLastUpdated(last_updated_at)}
                            </p>
                        </div>
                        <div className="grid lg:grid-cols-2">
                            <div className="pb-3">
                                <h3 className="px-3 pt-3 text-[11px] font-medium tracking-wide text-muted-foreground uppercase sm:px-4">
                                    Statistik &amp; capaian
                                </h3>
                                <div className="mt-2 grid grid-cols-2 gap-2 px-3 sm:px-4">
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
                            <div className="pb-3">
                                <h3 className="px-3 pt-3 text-[11px] font-medium tracking-wide text-muted-foreground uppercase sm:px-4">
                                    Perlu tindak lanjut
                                </h3>
                                <div className="mt-2 grid grid-cols-2 gap-2 px-3 sm:px-4">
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
                    <>
                        <section
                            aria-labelledby="reports-table-title"
                            className="min-w-0 overflow-hidden rounded-xl border border-border bg-card shadow-xs"
                        >
                            <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5 px-4 py-3">
                                <h2
                                    id="reports-table-title"
                                    className="text-sm font-semibold"
                                >
                                    Ringkasan per penempatan
                                </h2>
                                <p className="text-xs text-muted-foreground tabular-nums">
                                    {rows.length} penempatan
                                </p>
                            </div>
                            {rows.length === 0 ? (
                                <div className="border-t border-border/50 px-4 py-2">
                                    <Empty className="p-3 md:p-4">
                                        <EmptyHeader>
                                            <EmptyTitle className="text-sm">
                                                Tidak ada data pada filter ini.
                                            </EmptyTitle>
                                            <EmptyDescription>
                                                Coba ubah filter, atau reset
                                                untuk menampilkan semua
                                                penempatan.
                                            </EmptyDescription>
                                        </EmptyHeader>
                                        <EmptyContent>
                                            <Tooltip>
                                                <TooltipTrigger asChild>
                                                    <Button
                                                        type="button"
                                                        variant="outline"
                                                        size="icon"
                                                        onClick={reset}
                                                        aria-label="Reset filter"
                                                        className="size-9"
                                                    >
                                                        <Undo
                                                            aria-hidden
                                                            className="size-4"
                                                        />
                                                    </Button>
                                                </TooltipTrigger>
                                                <TooltipContent side="top">
                                                    Reset filter
                                                </TooltipContent>
                                            </Tooltip>
                                        </EmptyContent>
                                    </Empty>
                                </div>
                            ) : (
                                <div className="hidden overflow-hidden lg:block">
                                    <Table className="w-full table-fixed">
                                        <colgroup>
                                            <col style={{ width: '22%' }} />
                                            <col style={{ width: '16%' }} />
                                            <col style={{ width: '15%' }} />
                                            <col style={{ width: '10%' }} />
                                            <col style={{ width: '8%' }} />
                                            <col style={{ width: '9%' }} />
                                            <col style={{ width: '8%' }} />
                                            <col style={{ width: '12%' }} />
                                        </colgroup>
                                        <TableHeader>
                                            <TableRow className="border-b-0! bg-muted/40 text-left text-[11px] text-muted-foreground hover:bg-muted/40">
                                                <TableHead
                                                    scope="col"
                                                    className="h-auto py-2 pr-2 pl-4 font-semibold whitespace-normal"
                                                >
                                                    Peserta
                                                </TableHead>
                                                <TableHead
                                                    scope="col"
                                                    className="h-auto px-2 py-2 font-semibold whitespace-normal"
                                                >
                                                    Penempatan
                                                </TableHead>
                                                <TableHead
                                                    scope="col"
                                                    className="h-auto px-2 py-2 font-semibold whitespace-normal"
                                                >
                                                    Pembimbing
                                                </TableHead>
                                                <TableHead
                                                    scope="col"
                                                    className="h-auto px-2 py-2 font-semibold whitespace-normal"
                                                >
                                                    Status
                                                </TableHead>
                                                <TableHead
                                                    scope="col"
                                                    className="h-auto px-2 py-2 text-right font-semibold whitespace-normal"
                                                >
                                                    Hadir
                                                </TableHead>
                                                <TableHead
                                                    scope="col"
                                                    className="h-auto px-2 py-2 text-right font-semibold whitespace-normal"
                                                >
                                                    Terlambat
                                                </TableHead>
                                                <TableHead
                                                    scope="col"
                                                    className="h-auto px-2 py-2 text-right font-semibold whitespace-normal"
                                                >
                                                    Jurnal
                                                </TableHead>
                                                <TableHead
                                                    scope="col"
                                                    className="h-auto py-2 pr-4 pl-2 text-right font-semibold whitespace-normal"
                                                >
                                                    Nilai akhir
                                                </TableHead>
                                            </TableRow>
                                        </TableHeader>
                                        <TableBody>
                                            {rows.map((row) => (
                                                <TableRow
                                                    key={row.placement_id}
                                                    className="border-b-0 transition-colors hover:bg-muted/40"
                                                >
                                                    <TableCell className="py-2 pr-2 pl-4 align-top whitespace-normal">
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
                                                                className="size-7 shrink-0"
                                                            />
                                                            <div className="min-w-0">
                                                                <p className="text-[13px] leading-[1.35] font-semibold text-foreground">
                                                                    {
                                                                        row
                                                                            .student
                                                                            .name
                                                                    }
                                                                </p>
                                                                <p className="mt-0.5 text-[11px] text-muted-foreground">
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
                                                                    .length >
                                                                    0 && (
                                                                    <div className="mt-1">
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
                                                                        <ul className="mt-0.5 space-y-0.5 text-[11px] text-destructive">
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
                                                    <TableCell className="px-2 py-2 align-top whitespace-normal">
                                                        <p className="leading-[1.4] font-semibold text-foreground">
                                                            {row.place}
                                                        </p>
                                                        <p className="mt-0.5 flex items-center gap-1 text-[13px] text-muted-foreground">
                                                            {row.academic_year ??
                                                                '-'}
                                                            {row.archived && (
                                                                <Badge
                                                                    variant="secondary"
                                                                    className="gap-1 text-[11px] font-normal"
                                                                >
                                                                    <Archive className="size-3" />{' '}
                                                                    Arsip
                                                                </Badge>
                                                            )}
                                                        </p>
                                                    </TableCell>
                                                    <TableCell className="px-2 py-2 align-top whitespace-normal">
                                                        <p className="leading-[1.4] font-semibold text-foreground">
                                                            {row.teacher ?? '-'}
                                                        </p>
                                                        <p className="mt-0.5 text-[11px] text-muted-foreground">
                                                            {row.supervisor ??
                                                                '-'}
                                                        </p>
                                                    </TableCell>
                                                    <TableCell className="px-2 py-2 align-top whitespace-normal">
                                                        <StatusBadge
                                                            status={statusVariant(
                                                                row.status,
                                                            )}
                                                            label={
                                                                row.status_label
                                                            }
                                                            showDot={false}
                                                        />
                                                    </TableCell>
                                                    <TableCell className="px-2 py-2 text-right align-top whitespace-normal tabular-nums">
                                                        <span>
                                                            {
                                                                row.attendance
                                                                    .hadir
                                                            }
                                                        </span>
                                                    </TableCell>
                                                    <TableCell className="px-2 py-2 text-right align-top whitespace-normal tabular-nums">
                                                        <span>
                                                            {
                                                                row.attendance
                                                                    .terlambat
                                                            }
                                                        </span>
                                                    </TableCell>
                                                    <TableCell className="px-2 py-2 text-right align-top whitespace-normal tabular-nums">
                                                        <span>
                                                            {
                                                                row.validated_journals
                                                            }
                                                        </span>
                                                    </TableCell>
                                                    <TableCell className="py-2 pr-4 pl-2 text-right align-top font-semibold whitespace-normal tabular-nums">
                                                        <span>
                                                            {row.final
                                                                ? row.final
                                                                      .display
                                                                : '-'}
                                                        </span>
                                                    </TableCell>
                                                </TableRow>
                                            ))}
                                        </TableBody>
                                    </Table>
                                </div>
                            )}
                        </section>

                        {rows.length > 0 && (
                            <ul className="grid gap-3 md:grid-cols-2 lg:hidden">
                                {rows.map((row) => (
                                    <li
                                        key={row.placement_id}
                                        className="rounded-xl border border-border/60 bg-card p-3.5 sm:p-4"
                                    >
                                        <div className="flex items-start gap-3">
                                            <UserAvatar
                                                photoOnly
                                                user={{
                                                    name: row.student.name,
                                                    avatar: row.student.avatar,
                                                }}
                                                className="size-8 shrink-0"
                                            />
                                            <div className="min-w-0 flex-1">
                                                <div className="flex items-start justify-between gap-2">
                                                    <div className="min-w-0">
                                                        <p className="text-sm leading-snug font-semibold break-words text-foreground">
                                                            {row.student.name}
                                                        </p>
                                                        <p className="mt-0.5 text-[11px] break-words text-muted-foreground">
                                                            {row.student.nisn ??
                                                                '-'}{' '}
                                                            ·{' '}
                                                            {row.student
                                                                .classroom ??
                                                                '-'}{' '}
                                                            ·{' '}
                                                            {row.student
                                                                .major ?? '-'}
                                                        </p>
                                                    </div>
                                                    <StatusBadge
                                                        status={statusVariant(
                                                            row.status,
                                                        )}
                                                        label={row.status_label}
                                                        showDot={false}
                                                        className="shrink-0"
                                                    />
                                                </div>
                                                {row.attention_reasons.length >
                                                    0 && (
                                                    <div className="mt-1.5">
                                                        <Badge variant="destructive">
                                                            Perlu perhatian
                                                        </Badge>
                                                        <ul className="mt-0.5 space-y-0.5 text-[11px] text-destructive">
                                                            {row.attention_reasons.map(
                                                                (reason) => (
                                                                    <li
                                                                        key={
                                                                            reason
                                                                        }
                                                                    >
                                                                        {reason}
                                                                    </li>
                                                                ),
                                                            )}
                                                        </ul>
                                                    </div>
                                                )}
                                            </div>
                                        </div>
                                        <div className="mt-3 grid gap-2">
                                            <div className="min-w-0 rounded-lg bg-muted/30 p-2.5">
                                                <p className="text-[10px] font-medium tracking-wide text-muted-foreground uppercase">
                                                    Penempatan
                                                </p>
                                                <p className="mt-0.5 text-sm leading-snug font-semibold break-words text-foreground">
                                                    {row.place}
                                                </p>
                                                <p className="mt-0.5 flex flex-wrap items-center gap-1 text-[11px] text-muted-foreground">
                                                    {row.academic_year ?? '-'}
                                                    {row.archived && (
                                                        <Badge
                                                            variant="secondary"
                                                            className="gap-1 text-[11px] font-normal"
                                                        >
                                                            <Archive className="size-3" />{' '}
                                                            Arsip
                                                        </Badge>
                                                    )}
                                                </p>
                                            </div>
                                            <div className="min-w-0 rounded-lg bg-muted/30 p-2.5">
                                                <p className="text-[10px] font-medium tracking-wide text-muted-foreground uppercase">
                                                    Pembimbing
                                                </p>
                                                <p className="mt-0.5 text-xs break-words">
                                                    <span className="text-muted-foreground">
                                                        Guru:{' '}
                                                    </span>
                                                    <span className="font-medium text-foreground">
                                                        {row.teacher ?? '-'}
                                                    </span>
                                                </p>
                                                <p className="mt-0.5 text-xs break-words">
                                                    <span className="text-muted-foreground">
                                                        Pembimbing:{' '}
                                                    </span>
                                                    <span className="font-medium text-foreground">
                                                        {row.supervisor ?? '-'}
                                                    </span>
                                                </p>
                                            </div>
                                        </div>
                                        <dl className="mt-2 grid grid-cols-2 gap-2">
                                            <div className="min-w-0 rounded-lg bg-muted/30 p-2.5">
                                                <dt className="text-[10px] font-medium tracking-wide text-muted-foreground uppercase">
                                                    Hadir
                                                </dt>
                                                <dd className="mt-0.5 text-sm font-semibold tabular-nums">
                                                    {row.attendance.hadir}
                                                </dd>
                                            </div>
                                            <div className="min-w-0 rounded-lg bg-muted/30 p-2.5">
                                                <dt className="text-[10px] font-medium tracking-wide text-muted-foreground uppercase">
                                                    Terlambat
                                                </dt>
                                                <dd className="mt-0.5 text-sm font-semibold tabular-nums">
                                                    {row.attendance.terlambat}
                                                </dd>
                                            </div>
                                            <div className="min-w-0 rounded-lg bg-muted/30 p-2.5">
                                                <dt className="text-[10px] font-medium tracking-wide text-muted-foreground uppercase">
                                                    Jurnal
                                                </dt>
                                                <dd className="mt-0.5 text-sm font-semibold tabular-nums">
                                                    {row.validated_journals}
                                                </dd>
                                            </div>
                                            <div className="min-w-0 rounded-lg bg-muted/30 p-2.5">
                                                <dt className="text-[10px] font-medium tracking-wide text-muted-foreground uppercase">
                                                    Nilai akhir
                                                </dt>
                                                <dd className="mt-0.5 text-sm font-semibold tabular-nums">
                                                    {row.final
                                                        ? row.final.display
                                                        : '-'}
                                                </dd>
                                            </div>
                                        </dl>
                                    </li>
                                ))}
                            </ul>
                        )}
                    </>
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
        <div className="grid min-w-0 gap-1">
            <Label
                htmlFor={id}
                className="text-[11px] font-medium text-muted-foreground"
            >
                {label}
            </Label>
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
        <div className="grid min-w-0 gap-1">
            <Label
                htmlFor={id}
                className="text-[11px] font-medium text-muted-foreground"
            >
                {label}
            </Label>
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
                        <DataTransferBoth className="size-4 shrink-0 opacity-50" />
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
