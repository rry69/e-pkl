import { FormEvent, useState } from 'react';
import { Head, router, useForm } from '@inertiajs/react';
import {
    Calendar,
    CheckCircle,
    Clock,
    MapPin,
    PageEdit,
    RefreshDouble,
    WarningCircle,
} from 'iconoir-react';
import { StatusBadge } from '@/components/kokonutui/status-badge';
import {
    FileUploader,
    type FileUploadSummary,
} from '@/components/file-uploader';
import { Button } from '@/components/ui/button';
import {
    Card,
    CardContent,
    CardDescription,
    CardHeader,
    CardTitle,
} from '@/components/ui/card';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import { DateWheelPicker } from '@/components/ui/date-wheel-picker';
import { Label } from '@/components/ui/label';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import {
    Empty,
    EmptyDescription,
    EmptyHeader,
    EmptyMedia,
    EmptyTitle,
} from '@/components/ui/empty';
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from '@/components/ui/table';
import InputError from '@/components/input-error';
import { Textarea } from '@/components/ui/textarea';

type Placement = {
    id: number;
    status: string;
    start_date: string;
    end_date: string;
    place: {
        name: string;
        radius_m: number;
        latitude: number;
        longitude: number;
    };
};

type Attendance = {
    id: number;
    date: string;
    check_in_at: string | null;
    check_in_status: string;
    check_in_status_label: string;
    check_in_distance: number | null;
    check_in_accuracy: number | null;
    check_out_at: string | null;
    check_out_distance: number | null;
    check_out_accuracy: number | null;
    source: string;
};

type LeaveToday = {
    id: number;
    type: string;
    reason: string;
};

type HistoryDay = {
    date: string;
    status: string;
    status_label: string;
    badge_variant: string;
    check_in_at: string | null;
    check_out_at: string | null;
    note: string | null;
};

type CorrectionItem = {
    id: number;
    date: string;
    reason: string;
    status: string;
    decision_note: string | null;
    attachment_path: string | null;
};

type LeaveItem = {
    id: number;
    type: string;
    start_date: string;
    end_date: string;
    reason: string;
    status: string;
    decision_note: string | null;
    attachment_path: string | null;
};

type Requests = {
    corrections: CorrectionItem[];
    leaves: LeaveItem[];
};

type Props = {
    placement: Placement | null;
    today: string;
    attendance: Attendance | null;
    leaveToday: LeaveToday | null;
    history: HistoryDay[];
    requests: Requests;
    workdays: number[];
    window: {
        start: string;
        end: string;
        work_start?: string;
        open_minutes_before?: number;
    };
    config: {
        max_accuracy_m: number;
        late_grace_minutes: number;
        max_leave_days: number;
        max_leave_backdate_days: number;
        attachment_max_kb: number;
    };
    canCorrect: boolean;
    isReadOnly: boolean;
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

const shiftISODate = (value: string, days: number): string => {
    const [year, month, day] = value.split('-').map(Number);
    return new Date(Date.UTC(year, month - 1, day + days))
        .toISOString()
        .slice(0, 10);
};

const emptyUploadSummary = (): FileUploadSummary => ({
    ids: [],
    uploading: false,
    hasError: false,
});

export default function AttendanceIndex({
    placement,
    today,
    attendance,
    leaveToday,
    history,
    requests,
    window,
    config,
    canCorrect,
    isReadOnly,
}: Props) {
    const [gpsLoading, setGpsLoading] = useState(false);
    const [gpsError, setGpsError] = useState<string | null>(null);
    const [openCorrection, setOpenCorrection] = useState(false);
    const [openLeave, setOpenLeave] = useState(false);
    const [correctionUpload, setCorrectionUpload] =
        useState<FileUploadSummary>(emptyUploadSummary);
    const [leaveUpload, setLeaveUpload] =
        useState<FileUploadSummary>(emptyUploadSummary);

    const correctionForm = useForm<{
        date: string;
        reason: string;
        attachment_uploads: number[];
    }>({
        date: today,
        reason: '',
        attachment_uploads: [],
    });

    const leaveForm = useForm<{
        type: 'izin' | 'sakit';
        start_date: string;
        end_date: string;
        reason: string;
        attachment_uploads: number[];
    }>({
        type: 'izin',
        start_date: today,
        end_date: today,
        reason: '',
        attachment_uploads: [],
    });

    const handleGpsCheckIn = () => {
        if (!navigator.geolocation) {
            setGpsError('Browser tidak mendukung GPS/Geolokasi.');
            return;
        }

        setGpsLoading(true);
        setGpsError(null);

        navigator.geolocation.getCurrentPosition(
            (pos) => {
                setGpsLoading(false);
                router.post(
                    '/attendance/check-in',
                    {
                        latitude: pos.coords.latitude,
                        longitude: pos.coords.longitude,
                        accuracy: Math.round(pos.coords.accuracy),
                    },
                    {
                        preserveScroll: true,
                        onError: (errs) => {
                            if (errs.attendance) setGpsError(errs.attendance);
                        },
                    },
                );
            },
            (err) => {
                setGpsLoading(false);
                setGpsError(
                    `Gagal membaca GPS: ${err.message}. Pastikan izin lokasi aktif.`,
                );
            },
            {
                enableHighAccuracy: true,
                timeout: 15000,
                maximumAge: 0,
            },
        );
    };

    const handleGpsCheckOut = () => {
        if (!navigator.geolocation) {
            setGpsError('Browser tidak mendukung GPS/Geolokasi.');
            return;
        }

        setGpsLoading(true);
        setGpsError(null);

        navigator.geolocation.getCurrentPosition(
            (pos) => {
                setGpsLoading(false);
                router.post(
                    '/attendance/check-out',
                    {
                        latitude: pos.coords.latitude,
                        longitude: pos.coords.longitude,
                        accuracy: Math.round(pos.coords.accuracy),
                    },
                    {
                        preserveScroll: true,
                        onError: (errs) => {
                            if (errs.attendance) setGpsError(errs.attendance);
                        },
                    },
                );
            },
            (err) => {
                setGpsLoading(false);
                setGpsError(`Gagal membaca GPS: ${err.message}.`);
            },
            {
                enableHighAccuracy: true,
                timeout: 15000,
                maximumAge: 0,
            },
        );
    };

    const closeCorrection = () => {
        setOpenCorrection(false);
        correctionForm.reset();
        correctionForm.clearErrors();
        setCorrectionUpload(emptyUploadSummary());
    };

    const closeLeave = () => {
        setOpenLeave(false);
        leaveForm.reset();
        leaveForm.clearErrors();
        setLeaveUpload(emptyUploadSummary());
    };

    const submitCorrection = (e: FormEvent) => {
        e.preventDefault();
        if (
            correctionForm.processing ||
            correctionUpload.uploading ||
            correctionUpload.hasError
        ) {
            return;
        }
        correctionForm.transform((data) => ({
            ...data,
            attachment_uploads: correctionUpload.ids,
        }));
        correctionForm.post('/attendance/corrections', {
            preserveScroll: true,
            onSuccess: closeCorrection,
        });
    };

    const submitLeave = (e: FormEvent) => {
        e.preventDefault();
        if (
            leaveForm.processing ||
            leaveUpload.uploading ||
            leaveUpload.hasError
        ) {
            return;
        }
        leaveForm.transform((data) => ({
            ...data,
            attachment_uploads: leaveUpload.ids,
        }));
        leaveForm.post('/leaves', {
            preserveScroll: true,
            onSuccess: closeLeave,
        });
    };

    const handleLeaveStart = (date: string) => {
        leaveForm.setData((previous) => ({
            ...previous,
            start_date: date,
            end_date: previous.end_date < date ? date : previous.end_date,
        }));
    };

    if (!placement) {
        return (
            <>
                <Head title="Absensi Magang" />
                <div className="w-full p-4 sm:p-6">
                    <Card>
                        <CardHeader>
                            <CardTitle>Absensi Peserta PKL</CardTitle>
                            <CardDescription>
                                Belum ada data penempatan aktif atau selesai
                                yang terhubung dengan akun Anda.
                            </CardDescription>
                        </CardHeader>
                        <CardContent>
                            <p className="text-sm text-muted-foreground">
                                Silakan hubungi koordinator PKL atau ajukan
                                penempatan tempat magang terlebih dahulu.
                            </p>
                        </CardContent>
                    </Card>
                </div>
            </>
        );
    }

    const maxAttachmentKb = config.attachment_max_kb || 5120;
    const maxAttachmentMb = Math.max(1, Math.round(maxAttachmentKb / 1024));
    const maxAttachmentBytes = maxAttachmentKb * 1024;
    const backdatedLimit = shiftISODate(
        today,
        -(config.max_leave_backdate_days || 7),
    );
    const minLeaveStart =
        placement.start_date > backdatedLimit
            ? placement.start_date
            : backdatedLimit;
    const maxCorrectionDate =
        today < placement.end_date ? today : placement.end_date;
    const leaveRangeMax = shiftISODate(
        leaveForm.data.start_date || today,
        (config.max_leave_days || 30) - 1,
    );
    const leaveEndMax =
        leaveRangeMax < placement.end_date ? leaveRangeMax : placement.end_date;
    const isValidAttachment = (file: File): boolean => {
        const validType =
            ['application/pdf', 'image/jpeg', 'image/png'].includes(
                file.type,
            ) || /\.(pdf|jpe?g|png)$/i.test(file.name);
        return validType && file.size <= maxAttachmentBytes;
    };
    const correctionErrors = correctionForm.errors as Record<
        string,
        string | undefined
    >;
    const correctionAttachmentError =
        correctionErrors.attachment_uploads ??
        correctionErrors['attachment_uploads.0'] ??
        correctionErrors.attachment;
    const leaveErrors = leaveForm.errors as Record<string, string | undefined>;
    const leaveAttachmentError =
        leaveErrors.attachment_uploads ??
        leaveErrors['attachment_uploads.0'] ??
        leaveErrors.attachment;

    return (
        <>
            <Head title="Absensi Magang" />
            <div className="w-full flex-1 space-y-6 p-4 sm:p-6">
                {/* Header Info Tempat & Jendela */}
                <div className="grid gap-4 md:grid-cols-3">
                    <Card className="md:col-span-2">
                        <CardHeader className="pb-3">
                            <div className="flex items-center justify-between">
                                <div>
                                    <CardTitle className="flex items-center gap-2 text-xl font-bold">
                                        <MapPin className="h-5 w-5 text-primary" />
                                        {placement.place.name}
                                    </CardTitle>
                                    <CardDescription>
                                        Radius kehadiran:{' '}
                                        {placement.place.radius_m} meter |
                                        Periode:{' '}
                                        {formatDate(placement.start_date)} -{' '}
                                        {formatDate(placement.end_date)}
                                    </CardDescription>
                                </div>
                                <StatusBadge
                                    status={isReadOnly ? 'inactive' : 'active'}
                                    label={isReadOnly ? 'Selesai' : 'Aktif'}
                                />
                            </div>
                        </CardHeader>
                        <CardContent className="space-y-4">
                            <div className="flex flex-wrap items-center gap-4 text-sm text-muted-foreground">
                                <span className="flex items-center gap-1.5">
                                    <Clock className="h-4 w-4" />
                                    Jendela Check-in:{' '}
                                    <strong>
                                        {window.start} - {window.end} WIB
                                    </strong>
                                </span>
                                <span className="flex items-center gap-1.5">
                                    <Calendar className="h-4 w-4" />
                                    Hari ini:{' '}
                                    <strong>{formatDate(today)}</strong>
                                </span>
                            </div>

                            {gpsError && (
                                <div className="flex items-center gap-2 rounded-md border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive">
                                    <WarningCircle className="h-4 w-4 shrink-0" />
                                    <span>{gpsError}</span>
                                </div>
                            )}

                            {/* Tombol Aksi Check-in / Check-out */}
                            {!isReadOnly && (
                                <div className="pt-2">
                                    {leaveToday ? (
                                        <div className="rounded-lg border border-primary/20 bg-primary/5 p-4 text-sm">
                                            <p className="font-semibold text-primary">
                                                Anda sedang dalam masa{' '}
                                                {leaveToday.type.toUpperCase()}
                                            </p>
                                            <p className="text-muted-foreground">
                                                {leaveToday.reason}
                                            </p>
                                            <p className="mt-1 text-xs text-muted-foreground">
                                                Check-in dinonaktifkan selama
                                                izin/sakit yang telah disetujui.
                                            </p>
                                        </div>
                                    ) : !attendance ? (
                                        <div className="space-y-3">
                                            <Button
                                                size="lg"
                                                className="w-full gap-2 font-semibold md:w-auto"
                                                onClick={handleGpsCheckIn}
                                                disabled={gpsLoading}
                                            >
                                                <MapPin className="h-4 w-4" />
                                                {gpsLoading
                                                    ? 'Membaca GPS...'
                                                    : 'Check-in Sekarang (GPS)'}
                                            </Button>
                                            <p className="text-xs text-muted-foreground">
                                                Pastikan Anda berada dalam
                                                radius{' '}
                                                {placement.place.radius_m}m dan
                                                GPS berakurasi tinggi aktif (≤{' '}
                                                {config.max_accuracy_m}m).
                                            </p>
                                        </div>
                                    ) : (
                                        <div className="space-y-3">
                                            <div className="flex flex-wrap items-center gap-3">
                                                <span className="text-sm font-medium">
                                                    Status Check-in:
                                                </span>
                                                <span className="inline-flex items-center rounded-md bg-secondary px-2.5 py-0.5 text-xs font-semibold text-secondary-foreground">
                                                    {
                                                        attendance.check_in_status_label
                                                    }{' '}
                                                    (
                                                    {attendance.check_in_at?.slice(
                                                        0,
                                                        5,
                                                    )}{' '}
                                                    WIB)
                                                </span>
                                                {attendance.check_in_distance !==
                                                    null && (
                                                    <span className="text-xs text-muted-foreground">
                                                        Jarak:{' '}
                                                        {
                                                            attendance.check_in_distance
                                                        }
                                                        m (Akurasi:{' '}
                                                        {
                                                            attendance.check_in_accuracy
                                                        }
                                                        m)
                                                    </span>
                                                )}
                                            </div>

                                            {!attendance.check_out_at ? (
                                                <div>
                                                    <Button
                                                        variant="outline"
                                                        size="default"
                                                        className="gap-2"
                                                        onClick={
                                                            handleGpsCheckOut
                                                        }
                                                        disabled={gpsLoading}
                                                    >
                                                        <Clock className="h-4 w-4" />
                                                        {gpsLoading
                                                            ? 'Membaca GPS...'
                                                            : 'Check-out Sekarang'}
                                                    </Button>
                                                    <p className="mt-1 text-xs text-muted-foreground">
                                                        Boleh dilakukan kapan
                                                        saja sebelum pukul 23:59
                                                        WIB.
                                                    </p>
                                                </div>
                                            ) : (
                                                <div className="flex items-center gap-1.5 text-sm text-muted-foreground">
                                                    <CheckCircle className="h-4 w-4 text-green-600" />
                                                    Check-out tercatat pada
                                                    pukul{' '}
                                                    <strong>
                                                        {attendance.check_out_at.slice(
                                                            0,
                                                            5,
                                                        )}{' '}
                                                        WIB
                                                    </strong>
                                                </div>
                                            )}
                                        </div>
                                    )}
                                </div>
                            )}
                        </CardContent>
                    </Card>

                    {/* Tombol Ajukan Izin & Koreksi */}
                    <Card>
                        <CardHeader>
                            <CardTitle className="text-base font-semibold">
                                Pengajuan Peserta
                            </CardTitle>
                            <CardDescription>
                                Izin berhalangan atau koreksi absensi
                            </CardDescription>
                        </CardHeader>
                        <CardContent className="space-y-3">
                            <Button
                                variant="outline"
                                className="w-full justify-start gap-2"
                                onClick={() => setOpenLeave(true)}
                                disabled={isReadOnly}
                            >
                                <Calendar className="h-4 w-4" />
                                Ajukan Izin / Sakit
                            </Button>
                            <Button
                                variant="outline"
                                className="w-full justify-start gap-2"
                                onClick={() => setOpenCorrection(true)}
                                disabled={!canCorrect}
                            >
                                <PageEdit className="h-4 w-4" />
                                Ajukan Koreksi Absensi
                            </Button>
                            <p className="text-xs text-muted-foreground">
                                Izin dapat diajukan hingga maksimal H-7 dan
                                rentang 30 hari. Koreksi hanya untuk hari tanpa
                                absensi, luar radius, atau perlu koreksi.
                            </p>
                        </CardContent>
                    </Card>
                </div>

                {/* Histori 30 Hari Terakhir */}
                <Card className="gap-0 overflow-hidden rounded-xl border border-border bg-card py-0 shadow-xs">
                    <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3">
                        <div>
                            <h2 className="text-sm font-semibold">
                                Riwayat 30 Hari Terakhir
                            </h2>
                            <p className="text-xs text-muted-foreground">
                                Menampilkan status kehadiran harian Anda
                            </p>
                        </div>
                        <p className="text-xs text-muted-foreground">
                            <span className="font-medium text-foreground tabular-nums">
                                {history.length}
                            </span>{' '}
                            hari
                        </p>
                    </div>

                    {history.length === 0 ? (
                        <div className="px-4 pb-4">
                            <Empty className="gap-3 p-6 md:p-6">
                                <EmptyHeader>
                                    <EmptyMedia variant="icon">
                                        <Calendar />
                                    </EmptyMedia>
                                    <EmptyTitle className="text-sm">
                                        Belum ada riwayat kehadiran
                                    </EmptyTitle>
                                    <EmptyDescription className="text-xs whitespace-normal">
                                        Riwayat kehadiran harian akan muncul di
                                        sini setelah masa PKL berjalan.
                                    </EmptyDescription>
                                </EmptyHeader>
                            </Empty>
                        </div>
                    ) : (
                        <>
                            <div className="hidden lg:block">
                                <Table>
                                    <TableHeader>
                                        <TableRow className="border-b-0! bg-muted/40 hover:bg-muted/40">
                                            <TableHead className="pl-4">
                                                Tanggal
                                            </TableHead>
                                            <TableHead>Status</TableHead>
                                            <TableHead>Masuk</TableHead>
                                            <TableHead>Pulang</TableHead>
                                            <TableHead className="pr-4">
                                                Catatan
                                            </TableHead>
                                        </TableRow>
                                    </TableHeader>
                                    <TableBody>
                                        {history.map((day) => (
                                            <TableRow
                                                key={day.date}
                                                className="border-b-0 transition-colors hover:bg-muted/40"
                                            >
                                                <TableCell className="py-3 pl-4">
                                                    <span className="block font-medium tabular-nums">
                                                        {formatDate(day.date)}
                                                    </span>
                                                </TableCell>
                                                <TableCell className="py-3">
                                                    <div className="min-w-0">
                                                        <StatusBadge
                                                            status={badgeMap(
                                                                day.badge_variant,
                                                            )}
                                                            label={
                                                                day.status_label
                                                            }
                                                        />
                                                    </div>
                                                </TableCell>
                                                <TableCell className="py-3">
                                                    <div className="min-w-0 tabular-nums">
                                                        {day.check_in_at || '-'}
                                                    </div>
                                                </TableCell>
                                                <TableCell className="py-3">
                                                    <div className="min-w-0 tabular-nums">
                                                        {day.check_out_at ||
                                                            '-'}
                                                    </div>
                                                </TableCell>
                                                <TableCell className="py-3 pr-4 whitespace-normal">
                                                    <div className="min-w-0 text-xs text-muted-foreground">
                                                        {day.note || '-'}
                                                    </div>
                                                </TableCell>
                                            </TableRow>
                                        ))}
                                    </TableBody>
                                </Table>
                            </div>

                            <ul className="grid gap-3 md:grid-cols-2 lg:hidden">
                                {history.map((day) => (
                                    <li
                                        key={day.date}
                                        className="rounded-xl border border-border/60 bg-card p-3.5 sm:p-4"
                                    >
                                        <div className="flex items-start justify-between gap-2">
                                            <p className="text-sm font-semibold tabular-nums">
                                                {formatDate(day.date)}
                                            </p>
                                            <StatusBadge
                                                status={badgeMap(
                                                    day.badge_variant,
                                                )}
                                                label={day.status_label}
                                                showDot={false}
                                                className="shrink-0"
                                            />
                                        </div>
                                        <dl className="mt-3 grid grid-cols-2 gap-2">
                                            <div className="min-w-0 rounded-lg bg-muted/30 p-2.5">
                                                <dt className="text-[10px] font-medium tracking-wide text-muted-foreground uppercase">
                                                    Masuk
                                                </dt>
                                                <dd className="mt-0.5 text-sm font-semibold tabular-nums">
                                                    {day.check_in_at || '-'}
                                                </dd>
                                            </div>
                                            <div className="min-w-0 rounded-lg bg-muted/30 p-2.5">
                                                <dt className="text-[10px] font-medium tracking-wide text-muted-foreground uppercase">
                                                    Pulang
                                                </dt>
                                                <dd className="mt-0.5 text-sm font-semibold tabular-nums">
                                                    {day.check_out_at || '-'}
                                                </dd>
                                            </div>
                                            <div className="col-span-2 min-w-0 rounded-lg bg-muted/30 p-2.5">
                                                <dt className="text-[10px] font-medium tracking-wide text-muted-foreground uppercase">
                                                    Catatan
                                                </dt>
                                                <dd className="mt-0.5 text-xs leading-snug break-words text-muted-foreground">
                                                    {day.note || '-'}
                                                </dd>
                                            </div>
                                        </dl>
                                    </li>
                                ))}
                            </ul>
                        </>
                    )}
                </Card>

                {/* Daftar Pengajuan Berjalan */}
                <div className="grid gap-4 md:grid-cols-2">
                    {/* Koreksi */}
                    <Card>
                        <CardHeader>
                            <CardTitle className="text-base">
                                Pengajuan Koreksi Absensi
                            </CardTitle>
                        </CardHeader>
                        <CardContent>
                            {requests.corrections.length === 0 ? (
                                <p className="text-xs text-muted-foreground">
                                    Belum ada pengajuan koreksi.
                                </p>
                            ) : (
                                <div className="space-y-3">
                                    {requests.corrections.map((item) => (
                                        <div
                                            key={item.id}
                                            className="space-y-1 rounded-lg border p-3 text-xs"
                                        >
                                            <div className="flex items-center justify-between font-medium">
                                                <span>
                                                    Tanggal:{' '}
                                                    {formatDate(item.date)}
                                                </span>
                                                <span className="capitalize">
                                                    {item.status}
                                                </span>
                                            </div>
                                            <p className="text-muted-foreground">
                                                Alasan: {item.reason}
                                            </p>
                                            {item.decision_note && (
                                                <p className="text-primary">
                                                    Catatan guru:{' '}
                                                    {item.decision_note}
                                                </p>
                                            )}
                                        </div>
                                    ))}
                                </div>
                            )}
                        </CardContent>
                    </Card>

                    {/* Izin */}
                    <Card>
                        <CardHeader>
                            <CardTitle className="text-base">
                                Pengajuan Izin / Sakit
                            </CardTitle>
                        </CardHeader>
                        <CardContent>
                            {requests.leaves.length === 0 ? (
                                <p className="text-xs text-muted-foreground">
                                    Belum ada pengajuan izin.
                                </p>
                            ) : (
                                <div className="space-y-3">
                                    {requests.leaves.map((item) => (
                                        <div
                                            key={item.id}
                                            className="space-y-1 rounded-lg border p-3 text-xs"
                                        >
                                            <div className="flex items-center justify-between font-medium">
                                                <span className="uppercase">
                                                    {item.type}:{' '}
                                                    {formatDate(
                                                        item.start_date,
                                                    )}{' '}
                                                    -{' '}
                                                    {formatDate(item.end_date)}
                                                </span>
                                                <span className="capitalize">
                                                    {item.status}
                                                </span>
                                            </div>
                                            <p className="text-muted-foreground">
                                                Alasan: {item.reason}
                                            </p>
                                            {item.decision_note && (
                                                <p className="text-primary">
                                                    Catatan guru:{' '}
                                                    {item.decision_note}
                                                </p>
                                            )}
                                        </div>
                                    ))}
                                </div>
                            )}
                        </CardContent>
                    </Card>
                </div>
            </div>

            {/* Modal Koreksi */}
            <Dialog
                open={openCorrection}
                onOpenChange={(val: boolean) =>
                    val ? setOpenCorrection(true) : closeCorrection()
                }
            >
                <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto">
                    <DialogHeader>
                        <DialogTitle>Ajukan Koreksi Absensi</DialogTitle>
                        <DialogDescription>
                            Ajukan koreksi kehadiran untuk hari tanpa absensi,
                            di luar radius, atau kendala akurasi GPS.
                        </DialogDescription>
                    </DialogHeader>
                    <form onSubmit={submitCorrection} className="grid gap-4">
                        <div className="grid gap-2">
                            <Label htmlFor="c_date">Tanggal</Label>
                            <DateWheelPicker
                                id="c_date"
                                value={correctionForm.data.date}
                                onChange={(date) =>
                                    correctionForm.setData('date', date)
                                }
                                min={placement.start_date}
                                max={maxCorrectionDate}
                            />
                            <InputError message={correctionForm.errors.date} />
                        </div>
                        <div className="grid gap-2">
                            <Label htmlFor="c_reason">Alasan Koreksi</Label>
                            <Textarea
                                id="c_reason"
                                rows={3}
                                placeholder="Jelaskan alasan atau kendala teknis..."
                                value={correctionForm.data.reason}
                                onChange={(e) =>
                                    correctionForm.setData(
                                        'reason',
                                        e.target.value,
                                    )
                                }
                            />
                            <InputError
                                message={correctionForm.errors.reason}
                            />
                        </div>
                        <div className="grid gap-2">
                            <Label htmlFor="correction-attachment-trigger">
                                Lampiran Bukti (opsional)
                            </Label>
                            <FileUploader
                                id="correction-attachment"
                                endpoint="/attendance/attachments"
                                fieldName="attachment"
                                accept=".pdf,.jpg,.jpeg,.png"
                                maxFiles={1}
                                validateFile={isValidAttachment}
                                invalidMessage={`Format harus PDF/JPG/JPEG/PNG dan ukuran maksimal ${maxAttachmentMb} MB.`}
                                onChange={setCorrectionUpload}
                                disabled={correctionForm.processing}
                                itemLabel="lampiran"
                                fieldLabel="Lampiran bukti (opsional)"
                                pickLabel="Pilih lampiran"
                                addLabel="Tambah lampiran"
                                fullLabel="Batas 1 lampiran tercapai"
                                listLabel="Daftar lampiran koreksi"
                            />
                            <p
                                id="correction-attachment-hint"
                                className="text-xs text-muted-foreground"
                            >
                                Maksimal 1 lampiran, format PDF/JPG/JPEG/PNG,
                                ukuran maksimal {maxAttachmentMb} MB. Lampiran
                                diunggah otomatis dan dapat diunggah ulang jika
                                gagal.
                            </p>
                            <InputError message={correctionAttachmentError} />
                        </div>
                        <DialogFooter>
                            <Button
                                type="submit"
                                title={
                                    correctionUpload.uploading
                                        ? 'Menunggu lampiran selesai diunggah'
                                        : correctionUpload.hasError
                                          ? 'Perbaiki atau hapus lampiran yang gagal'
                                          : 'Kirim pengajuan'
                                }
                                disabled={
                                    correctionForm.processing ||
                                    correctionUpload.uploading ||
                                    correctionUpload.hasError
                                }
                            >
                                {correctionForm.processing ||
                                correctionUpload.uploading ? (
                                    <>
                                        <RefreshDouble
                                            className="size-4 animate-spin motion-reduce:animate-none"
                                            aria-hidden="true"
                                        />
                                        {correctionUpload.uploading
                                            ? 'Mengunggah...'
                                            : 'Mengirim...'}
                                    </>
                                ) : (
                                    'Kirim Pengajuan'
                                )}
                            </Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>

            {/* Modal Izin / Sakit */}
            <Dialog
                open={openLeave}
                onOpenChange={(val: boolean) =>
                    val ? setOpenLeave(true) : closeLeave()
                }
            >
                <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto">
                    <DialogHeader>
                        <DialogTitle>Ajukan Izin atau Sakit</DialogTitle>
                        <DialogDescription>
                            Formulir permohonan izin atau sakit selama masa
                            pelaksanaan PKL.
                        </DialogDescription>
                    </DialogHeader>
                    <form onSubmit={submitLeave} className="grid gap-4">
                        <div className="grid gap-2">
                            <Label htmlFor="l_type">Jenis Pengajuan</Label>
                            <Select
                                value={leaveForm.data.type}
                                onValueChange={(val: 'izin' | 'sakit') =>
                                    leaveForm.setData('type', val)
                                }
                            >
                                <SelectTrigger id="l_type">
                                    <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="izin">Izin</SelectItem>
                                    <SelectItem value="sakit">Sakit</SelectItem>
                                </SelectContent>
                            </Select>
                            <InputError message={leaveForm.errors.type} />
                        </div>
                        <div className="grid grid-cols-2 gap-3">
                            <div className="grid gap-2">
                                <Label htmlFor="l_start">Tanggal Mulai</Label>
                                <DateWheelPicker
                                    id="l_start"
                                    value={leaveForm.data.start_date}
                                    onChange={handleLeaveStart}
                                    min={minLeaveStart}
                                    max={placement.end_date}
                                />
                                <InputError
                                    message={leaveForm.errors.start_date}
                                />
                            </div>
                            <div className="grid gap-2">
                                <Label htmlFor="l_end">Tanggal Selesai</Label>
                                <DateWheelPicker
                                    id="l_end"
                                    value={leaveForm.data.end_date}
                                    onChange={(date) =>
                                        leaveForm.setData('end_date', date)
                                    }
                                    min={
                                        leaveForm.data.start_date ||
                                        minLeaveStart
                                    }
                                    max={leaveEndMax}
                                />
                                <InputError
                                    message={leaveForm.errors.end_date}
                                />
                            </div>
                        </div>
                        <div className="grid gap-2">
                            <Label htmlFor="l_reason">Alasan</Label>
                            <Textarea
                                id="l_reason"
                                rows={3}
                                placeholder="Tuliskan alasan permohonan izin/sakit..."
                                value={leaveForm.data.reason}
                                onChange={(e) =>
                                    leaveForm.setData('reason', e.target.value)
                                }
                            />
                            <InputError message={leaveForm.errors.reason} />
                        </div>
                        <div className="grid gap-2">
                            <Label htmlFor="leave-attachment-trigger">
                                Lampiran Surat Dokter / Izin (opsional)
                            </Label>
                            <FileUploader
                                id="leave-attachment"
                                endpoint="/attendance/attachments"
                                fieldName="attachment"
                                accept=".pdf,.jpg,.jpeg,.png"
                                maxFiles={1}
                                validateFile={isValidAttachment}
                                invalidMessage={`Format harus PDF/JPG/JPEG/PNG dan ukuran maksimal ${maxAttachmentMb} MB.`}
                                onChange={setLeaveUpload}
                                disabled={leaveForm.processing}
                                itemLabel="lampiran"
                                fieldLabel="Lampiran surat dokter / izin (opsional)"
                                pickLabel="Pilih lampiran"
                                addLabel="Tambah lampiran"
                                fullLabel="Batas 1 lampiran tercapai"
                                listLabel="Daftar lampiran izin atau sakit"
                            />
                            <p
                                id="leave-attachment-hint"
                                className="text-xs text-muted-foreground"
                            >
                                Maksimal 1 lampiran, format PDF/JPG/JPEG/PNG,
                                ukuran maksimal {maxAttachmentMb} MB. Lampiran
                                diunggah otomatis dan dapat diunggah ulang jika
                                gagal.
                            </p>
                            <InputError message={leaveAttachmentError} />
                        </div>
                        <DialogFooter>
                            <Button
                                type="submit"
                                title={
                                    leaveUpload.uploading
                                        ? 'Menunggu lampiran selesai diunggah'
                                        : leaveUpload.hasError
                                          ? 'Perbaiki atau hapus lampiran yang gagal'
                                          : 'Kirim permohonan'
                                }
                                disabled={
                                    leaveForm.processing ||
                                    leaveUpload.uploading ||
                                    leaveUpload.hasError
                                }
                            >
                                {leaveForm.processing ||
                                leaveUpload.uploading ? (
                                    <>
                                        <RefreshDouble
                                            className="size-4 animate-spin motion-reduce:animate-none"
                                            aria-hidden="true"
                                        />
                                        {leaveUpload.uploading
                                            ? 'Mengunggah...'
                                            : 'Mengirim...'}
                                    </>
                                ) : (
                                    'Kirim Permohonan'
                                )}
                            </Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>
        </>
    );
}
