import { useState } from 'react';
import { Head, Link, useForm } from '@inertiajs/react';
import {
    ArrowLeft,
    Download,
    FileSpreadsheet,
    UploadCloud,
    CheckCircle2,
    AlertTriangle,
    Info,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from '@/components/ui/table';
import InputError from '@/components/input-error';

type OptionItem = {
    id: number;
    name: string;
    is_active?: boolean;
};

type ImportFailure = {
    row: number;
    nisn: string | null;
    name: string | null;
    errors: string[];
};

type ImportResult = {
    total_processed: number;
    success_count: number;
    failed_count: number;
    failures: ImportFailure[];
};

type Props = {
    academicYears: OptionItem[];
    classrooms: OptionItem[];
    majors: OptionItem[];
    defaultAcademicYearId?: number;
    importResult?: ImportResult | null;
};

export default function StudentsImport({
    academicYears,
    classrooms,
    majors,
    defaultAcademicYearId,
    importResult,
}: Props) {
    const [selectedFile, setSelectedFile] = useState<File | null>(null);

    const form = useForm({
        academic_year_id: defaultAcademicYearId ? String(defaultAcademicYearId) : '',
        file: null as File | null,
    });

    const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0] || null;
        setSelectedFile(file);
        form.setData('file', file);
    };

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        form.post('/students/import', {
            forceFormData: true,
        });
    };

    return (
        <>
            <Head title="Import Peserta PKL" />

            <div className="flex flex-1 flex-col gap-6 p-4 md:p-6 max-w-5xl mx-auto w-full">
                <div className="flex flex-wrap items-center justify-between gap-4">
                    <div className="flex items-center gap-3">
                        <Button asChild variant="ghost" size="icon">
                            <Link href="/students">
                                <ArrowLeft className="size-4" />
                            </Link>
                        </Button>
                        <div>
                            <h1 className="text-2xl font-bold tracking-tight">Import Peserta dari Excel</h1>
                            <p className="text-sm text-muted-foreground">
                                Unggah berkas spreadsheet untuk mendaftarkan peserta dan akun secara massal.
                            </p>
                        </div>
                    </div>

                    <Button asChild variant="outline" className="gap-2">
                        <a href="/students/import/template" download>
                            <Download className="size-4" />
                            Download Template Excel
                        </a>
                    </Button>
                </div>

                {/* Import Result Notification if present */}
                {importResult && (
                    <div className="rounded-xl border bg-card p-6 shadow-xs space-y-4">
                        <h2 className="text-lg font-semibold">Hasil Import Terakhir</h2>
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                            <div className="rounded-lg border p-4 bg-muted/20">
                                <span className="text-xs text-muted-foreground">Total Baris Diproses</span>
                                <div className="text-2xl font-bold mt-1">{importResult.total_processed}</div>
                            </div>
                            <div className="rounded-lg border border-emerald-500/20 bg-emerald-500/10 p-4">
                                <div className="flex items-center gap-2 text-emerald-600 dark:text-emerald-400">
                                    <CheckCircle2 className="size-4" />
                                    <span className="text-xs font-semibold">Berhasil Diimpor</span>
                                </div>
                                <div className="text-2xl font-bold text-emerald-700 dark:text-emerald-300 mt-1">
                                    {importResult.success_count}
                                </div>
                            </div>
                            <div className="rounded-lg border border-rose-500/20 bg-rose-500/10 p-4">
                                <div className="flex items-center gap-2 text-rose-600 dark:text-rose-400">
                                    <AlertTriangle className="size-4" />
                                    <span className="text-xs font-semibold">Gagal / Ditolak</span>
                                </div>
                                <div className="text-2xl font-bold text-rose-700 dark:text-rose-300 mt-1">
                                    {importResult.failed_count}
                                </div>
                            </div>
                        </div>

                        {importResult.failures.length > 0 && (
                            <div className="space-y-2 pt-2">
                                <h3 className="text-sm font-semibold text-rose-600 dark:text-rose-400">
                                    Rincian Baris yang Gagal:
                                </h3>
                                <div className="rounded-lg border overflow-hidden">
                                    <Table>
                                        <TableHeader>
                                            <TableRow>
                                                <TableHead className="w-20">Baris</TableHead>
                                                <TableHead>NISN</TableHead>
                                                <TableHead>Nama Peserta</TableHead>
                                                <TableHead>Keterangan Kesalahan</TableHead>
                                            </TableRow>
                                        </TableHeader>
                                        <TableBody>
                                            {importResult.failures.map((fail, idx) => (
                                                <TableRow key={idx} className="bg-rose-500/5">
                                                    <TableCell className="font-mono text-sm font-medium">
                                                        #{fail.row}
                                                    </TableCell>
                                                    <TableCell className="font-mono text-sm">
                                                        {fail.nisn || '-'}
                                                    </TableCell>
                                                    <TableCell className="font-medium">
                                                        {fail.name || '-'}
                                                    </TableCell>
                                                    <TableCell>
                                                        <ul className="list-disc list-inside text-xs text-rose-600 dark:text-rose-400 space-y-0.5">
                                                            {fail.errors.map((err, eIdx) => (
                                                                <li key={eIdx}>{err}</li>
                                                            ))}
                                                        </ul>
                                                    </TableCell>
                                                </TableRow>
                                            ))}
                                        </TableBody>
                                    </Table>
                                </div>
                            </div>
                        )}
                    </div>
                )}

                <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                    {/* Form Upload */}
                    <div className="lg:col-span-2 rounded-xl border bg-card p-6 shadow-xs">
                        <form onSubmit={handleSubmit} className="space-y-6">
                            <div className="space-y-2">
                                <Label htmlFor="academic_year_id">Tahun Ajaran Sasaran *</Label>
                                <Select
                                    value={form.data.academic_year_id}
                                    onValueChange={(val) => form.setData('academic_year_id', val)}
                                >
                                    <SelectTrigger id="academic_year_id">
                                        <SelectValue placeholder="Pilih Tahun Ajaran" />
                                    </SelectTrigger>
                                    <SelectContent>
                                        {academicYears.map((ay) => (
                                            <SelectItem key={ay.id} value={String(ay.id)}>
                                                {ay.name} {ay.is_active ? '(Aktif)' : ''}
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                                <InputError message={form.errors.academic_year_id} />
                            </div>

                            <div className="space-y-2">
                                <Label htmlFor="file_upload">File Spreadsheet (.xlsx / .xls) *</Label>
                                <div className="flex flex-col items-center justify-center border-2 border-dashed rounded-xl p-8 hover:bg-muted/30 transition-colors">
                                    <FileSpreadsheet className="size-10 text-muted-foreground mb-2" />
                                    <p className="text-sm font-medium">
                                        {selectedFile ? selectedFile.name : 'Pilih atau letakkan file Excel di sini'}
                                    </p>
                                    <p className="text-xs text-muted-foreground mt-1">
                                        Format XLSX/XLS, ukuran maksimal 5 MB.
                                    </p>
                                    <input
                                        id="file_upload"
                                        type="file"
                                        accept=".xlsx,.xls"
                                        onChange={handleFileChange}
                                        className="mt-4 text-sm"
                                        required
                                    />
                                </div>
                                <InputError message={form.errors.file} />
                            </div>

                            <div className="flex items-center justify-end gap-3 pt-2">
                                <Button asChild variant="outline">
                                    <Link href="/students">Kembali</Link>
                                </Button>
                                <Button type="submit" disabled={form.processing || !selectedFile} className="gap-2">
                                    <UploadCloud className="size-4" />
                                    {form.processing ? 'Mengunggah & Memproses...' : 'Mulai Import'}
                                </Button>
                            </div>
                        </form>
                    </div>

                    {/* Format Guidelines Card */}
                    <div className="rounded-xl border bg-muted/20 p-6 space-y-4 text-sm">
                        <div className="flex items-center gap-2 font-semibold">
                            <Info className="size-4 text-primary" />
                            Format Kolom Excel
                        </div>
                        <p className="text-xs text-muted-foreground">
                            Pastikan baris pertama berisi judul kolom persis seperti berikut:
                        </p>
                        <div className="space-y-2 text-xs">
                            <div className="rounded border bg-background p-2">
                                <span className="font-mono font-semibold text-primary">nisn</span>
                                <span className="text-muted-foreground"> — Wajib, 10 angka unik</span>
                            </div>
                            <div className="rounded border bg-background p-2">
                                <span className="font-mono font-semibold text-primary">nis</span>
                                <span className="text-muted-foreground"> — Opsional, nomor induk sekolah</span>
                            </div>
                            <div className="rounded border bg-background p-2">
                                <span className="font-mono font-semibold text-primary">nama</span>
                                <span className="text-muted-foreground"> — Wajib, nama lengkap peserta</span>
                            </div>
                            <div className="rounded border bg-background p-2">
                                <span className="font-mono font-semibold text-primary">jenis_kelamin</span>
                                <span className="text-muted-foreground"> — Wajib, "L" atau "P"</span>
                            </div>
                            <div className="rounded border bg-background p-2">
                                <span className="font-mono font-semibold text-primary">kelas</span>
                                <span className="text-muted-foreground"> — Wajib, cocok dengan master kelas aktif</span>
                            </div>
                            <div className="rounded border bg-background p-2">
                                <span className="font-mono font-semibold text-primary">jurusan</span>
                                <span className="text-muted-foreground"> — Wajib, cocok dengan master jurusan aktif</span>
                            </div>
                            <div className="rounded border bg-background p-2">
                                <span className="font-mono font-semibold text-primary">no_hp</span>
                                <span className="text-muted-foreground"> — Opsional, nomor WhatsApp</span>
                            </div>
                        </div>

                        <div className="border-t pt-3">
                            <div className="text-xs text-muted-foreground">
                                <strong>Catatan:</strong> Akun peserta dibuat otomatis menggunakan NISN. Password acak awal disimpan secara aman di database dan dapat direset sewaktu-waktu oleh admin.
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </>
    );
}

StudentsImport.layout = {
    breadcrumbs: [
        {
            title: 'Peserta PKL',
            href: '/students',
        },
        {
            title: 'Import Excel',
            href: '/students/import',
        },
    ],
};
