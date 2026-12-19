'use client';

import { useRef, useState } from 'react';
import { useForm } from '@inertiajs/react';
import {
    AlertTriangle,
    CheckCircle2,
    ClipboardPaste,
    Download,
    FileCheck,
    FileSpreadsheet,
    Info,
    Trash2,
    UploadCloud,
    X,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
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
import { StatusBadge } from '@/components/kokonutui/status-badge';

interface OptionItem {
    id: number;
    name: string;
    is_active?: boolean;
}

export type ImportFailure = {
    row: number;
    nisn: string | null;
    name: string | null;
    errors: string[];
};

export type ImportResult = {
    total_processed: number;
    success_count: number;
    failed_count: number;
    failures: ImportFailure[];
};

type ManualRow = {
    nisn: string;
    nis: string;
    nama: string;
    jenis_kelamin: string;
    kelas: string;
    jurusan: string;
    no_hp: string;
};

const emptyRow = (): ManualRow => ({
    nisn: '',
    nis: '',
    nama: '',
    jenis_kelamin: '',
    kelas: '',
    jurusan: '',
    no_hp: '',
});

const manualColumns: {
    key: keyof ManualRow;
    label: string;
    className: string;
    numeric?: boolean;
    placeholder?: string;
    list?: string;
}[] = [
    {
        key: 'nisn',
        label: 'NISN *',
        className: 'min-w-[130px] font-mono',
        numeric: true,
    },
    { key: 'nis', label: 'NIS', className: 'min-w-[100px] font-mono' },
    { key: 'nama', label: 'Nama *', className: 'min-w-[190px]' },
    {
        key: 'jenis_kelamin',
        label: 'L/P *',
        className: 'min-w-[70px]',
        placeholder: 'L / P',
    },
    {
        key: 'kelas',
        label: 'Kelas *',
        className: 'min-w-[150px]',
        placeholder: 'XII RPL 1',
        list: 'import-classroom-options',
    },
    {
        key: 'jurusan',
        label: 'Jurusan *',
        className: 'min-w-[200px]',
        placeholder: 'Rekayasa Perangkat Lunak',
        list: 'import-major-options',
    },
    {
        key: 'no_hp',
        label: 'No. HP',
        className: 'min-w-[130px]',
        placeholder: '08xxxxxxxxxx',
    },
];

const initialRowCount = 5;

interface ImportStudentsDialogProps {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    academicYears: OptionItem[];
    classrooms: OptionItem[];
    majors: OptionItem[];
    defaultAcademicYearId?: number;
    importResult?: ImportResult | null;
}

export function ImportStudentsDialog({
    open,
    onOpenChange,
    academicYears,
    classrooms,
    majors,
    defaultAcademicYearId,
    importResult,
}: ImportStudentsDialogProps) {
    const [mode, setMode] = useState<'file' | 'manual'>('file');
    const [isDragging, setIsDragging] = useState(false);
    const [pasteHint, setPasteHint] = useState('');
    const fileInputRef = useRef<HTMLInputElement>(null);
    const cellRefs = useRef<Record<string, HTMLInputElement | null>>({});
    const lastCell = useRef({ row: 0, col: 0 });

    const form = useForm<{
        academic_year_id: string;
        file: File | null;
        rows: ManualRow[];
    }>({
        academic_year_id: defaultAcademicYearId
            ? String(defaultAcademicYearId)
            : '',
        file: null,
        rows: Array.from({ length: initialRowCount }, emptyRow),
    });

    const selectedFile = form.data.file;

    const setFile = (file: File | null) => {
        form.setData('file', file);
        if (!file && fileInputRef.current) {
            fileInputRef.current.value = '';
        }
    };

    const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
        e.preventDefault();
        setIsDragging(false);
        const file = e.dataTransfer.files?.[0];
        if (file) setFile(file);
    };

    const formatFileSize = (bytes: number): string => {
        if (bytes < 1024) return `${bytes} B`;
        if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
        return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
    };

    const updateRow = (index: number, key: keyof ManualRow, value: string) => {
        form.setData(
            'rows',
            form.data.rows.map((row, i) =>
                i === index ? { ...row, [key]: value } : row,
            ),
        );
    };

    const addRows = (count: number) =>
        form.setData('rows', [
            ...form.data.rows,
            ...Array.from({ length: count }, emptyRow),
        ]);

    const removeRow = (index: number) => {
        if (form.data.rows.length === 1) {
            form.setData('rows', [emptyRow()]);
            return;
        }
        form.setData(
            'rows',
            form.data.rows.filter((_, i) => i !== index),
        );
    };

    // Excel/Sheets put rows on the clipboard as TSV: columns by tab, lines by newline.
    const pasteCells = (startRow: number, startCol: number, text: string) => {
        const matrix = text
            .replace(/\r\n?/g, '\n')
            .replace(/\n+$/, '')
            .split('\n')
            .map((line) => line.split('\t'));
        if (!matrix.length) return;

        const rows = [...form.data.rows];
        while (rows.length < startRow + matrix.length) rows.push(emptyRow());

        matrix.forEach((cells, r) => {
            cells.forEach((cell, c) => {
                const column = manualColumns[startCol + c];
                if (!column) return;
                rows[startRow + r] = {
                    ...rows[startRow + r],
                    [column.key]: cell.trim(),
                };
            });
        });

        form.setData('rows', rows);
        setPasteHint(`Ditempel ${matrix.length} baris ke sheet.`);
    };

    const handlePaste = (
        e: React.ClipboardEvent<HTMLInputElement>,
        row: number,
        col: number,
    ) => {
        const text = e.clipboardData.getData('text/plain');
        if (!text.includes('\t') && !text.includes('\n')) return; // single value: default paste
        e.preventDefault();
        pasteCells(row, col, text);
    };

    const pasteFromClipboard = async () => {
        try {
            // Needs clipboard permission in some browsers; Ctrl+V always works.
            pasteCells(
                lastCell.current.row,
                lastCell.current.col,
                await navigator.clipboard.readText(),
            );
        } catch {
            setPasteHint(
                'Clipboard diblokir browser. Klik sel lalu tekan Ctrl+V.',
            );
        }
    };

    const focusCell = (row: number, col: number) => {
        if (row < 0 || col < 0 || col >= manualColumns.length) return;
        if (row >= form.data.rows.length) return;
        cellRefs.current[`${row}-${col}`]?.focus();
    };

    const handleCellKeyDown = (
        e: React.KeyboardEvent<HTMLInputElement>,
        row: number,
        col: number,
    ) => {
        if (e.key === 'Enter') {
            e.preventDefault();
            focusCell(e.shiftKey ? row - 1 : row + 1, col);
        } else if (e.key === 'ArrowDown') {
            e.preventDefault();
            focusCell(row + 1, col);
        } else if (e.key === 'ArrowUp') {
            e.preventDefault();
            focusCell(row - 1, col);
        }
    };

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();

        if (mode === 'file') {
            form.post('/students/import', {
                forceFormData: true,
                onSuccess: () => setFile(null),
            });
            return;
        }

        form.post('/students/import/manual');
    };

    const filledRows = form.data.rows.filter((row) =>
        manualColumns.some((column) => row[column.key].trim() !== ''),
    ).length;

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-5xl">
                <DialogHeader>
                    <DialogTitle>Import Peserta</DialogTitle>
                    <DialogDescription>
                        Unggah berkas Excel atau ketik langsung baris peserta
                        pada sheet manual.
                    </DialogDescription>
                </DialogHeader>

                <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex gap-1 rounded-lg border border-border bg-muted/30 p-1">
                        <Button
                            type="button"
                            size="sm"
                            variant={mode === 'file' ? 'default' : 'ghost'}
                            onClick={() => setMode('file')}
                        >
                            Unggah Excel
                        </Button>
                        <Button
                            type="button"
                            size="sm"
                            variant={mode === 'manual' ? 'default' : 'ghost'}
                            onClick={() => setMode('manual')}
                        >
                            Input Manual
                        </Button>
                    </div>

                    <Button
                        asChild
                        variant="outline"
                        size="sm"
                        className="gap-2"
                    >
                        <a href="/students/import/template" download>
                            <Download className="size-4" />
                            Template Excel
                        </a>
                    </Button>
                </div>

                <form onSubmit={handleSubmit} className="min-w-0 space-y-5">
                    <div className="space-y-2">
                        <Label htmlFor="import_academic_year_id">
                            Tahun Ajaran Sasaran *
                        </Label>
                        <Select
                            value={form.data.academic_year_id}
                            onValueChange={(val) =>
                                form.setData('academic_year_id', val)
                            }
                        >
                            <SelectTrigger
                                id="import_academic_year_id"
                                className="sm:max-w-sm"
                            >
                                <SelectValue placeholder="Pilih Tahun Ajaran" />
                            </SelectTrigger>
                            <SelectContent>
                                {academicYears.map((ay) => (
                                    <SelectItem
                                        key={ay.id}
                                        value={String(ay.id)}
                                    >
                                        {ay.name}{' '}
                                        {ay.is_active ? '(Aktif)' : ''}
                                    </SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                        <InputError message={form.errors.academic_year_id} />
                    </div>

                    {mode === 'file' ? (
                        <div className="space-y-2">
                            <Label htmlFor="import_file">
                                File Spreadsheet (.xlsx / .xls) *
                            </Label>
                            <div
                                onDragOver={(e) => {
                                    e.preventDefault();
                                    setIsDragging(true);
                                }}
                                onDragLeave={() => setIsDragging(false)}
                                onDrop={handleDrop}
                                onClick={() => fileInputRef.current?.click()}
                                className={`relative flex flex-col items-center justify-center rounded-xl border-2 border-dashed p-8 text-center transition-all duration-200 ${
                                    isDragging
                                        ? 'border-primary bg-primary/5'
                                        : selectedFile
                                          ? 'border-emerald-500/40 bg-emerald-500/5 hover:bg-emerald-500/10'
                                          : 'border-muted-foreground/25 hover:border-primary/50 hover:bg-muted/30'
                                }`}
                            >
                                <input
                                    ref={fileInputRef}
                                    id="import_file"
                                    type="file"
                                    accept=".xlsx,.xls"
                                    onChange={(e) =>
                                        setFile(e.target.files?.[0] ?? null)
                                    }
                                    className="sr-only"
                                />

                                {selectedFile ? (
                                    <div className="flex w-full max-w-md flex-col items-center gap-2.5">
                                        <div className="flex size-14 items-center justify-center rounded-2xl border border-emerald-500/20 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
                                            <FileCheck className="size-7" />
                                        </div>
                                        <p className="w-full truncate px-4 text-sm font-semibold">
                                            {selectedFile.name}
                                        </p>
                                        <p className="text-xs text-muted-foreground">
                                            Ukuran:{' '}
                                            {formatFileSize(selectedFile.size)}
                                        </p>
                                        <div className="flex items-center gap-2 pt-1">
                                            <StatusBadge
                                                status="active"
                                                label="Berkas Siap"
                                                showDot={false}
                                            />
                                            <Button
                                                type="button"
                                                variant="ghost"
                                                size="sm"
                                                onClick={(e) => {
                                                    e.stopPropagation();
                                                    setFile(null);
                                                }}
                                                className="h-7 gap-1 rounded-full px-2.5 text-xs text-rose-600 hover:bg-rose-500/10 hover:text-rose-700"
                                            >
                                                <X className="size-3.5" />
                                                Batalkan
                                            </Button>
                                        </div>
                                    </div>
                                ) : (
                                    <div className="flex flex-col items-center space-y-3">
                                        <div className="flex size-14 items-center justify-center rounded-2xl border border-border bg-muted/60 text-muted-foreground">
                                            <FileSpreadsheet className="size-7 text-primary" />
                                        </div>
                                        <div className="space-y-1">
                                            <p className="text-sm font-semibold">
                                                Pilih atau seret berkas Excel ke
                                                sini
                                            </p>
                                            <p className="text-xs text-muted-foreground">
                                                Format XLSX atau XLS (maksimal 5
                                                MB)
                                            </p>
                                        </div>
                                        <Button
                                            type="button"
                                            variant="outline"
                                            size="sm"
                                            className="gap-2 text-xs"
                                        >
                                            <UploadCloud className="size-3.5" />
                                            Pilih Berkas Excel
                                        </Button>
                                    </div>
                                )}
                            </div>
                            <InputError message={form.errors.file} />
                        </div>
                    ) : (
                        <div className="space-y-3">
                            <div className="flex flex-wrap items-center gap-2">
                                <Button
                                    type="button"
                                    variant="outline"
                                    size="sm"
                                    className="gap-1.5"
                                    onClick={pasteFromClipboard}
                                >
                                    <ClipboardPaste className="size-3.5" />
                                    Paste Clipboard
                                </Button>
                                <Button
                                    type="button"
                                    variant="outline"
                                    size="sm"
                                    onClick={() => addRows(1)}
                                >
                                    +1 Baris
                                </Button>
                                <Button
                                    type="button"
                                    variant="outline"
                                    size="sm"
                                    onClick={() => addRows(5)}
                                >
                                    +5 Baris
                                </Button>
                                <p className="text-xs text-muted-foreground sm:ml-auto">
                                    Ketik seperti Excel (Enter / panah) atau
                                    Ctrl+V di sel mana saja.
                                </p>
                            </div>

                            <div className="max-h-[45vh] overflow-auto rounded-lg border border-border">
                                <Table>
                                    <TableHeader className="sticky top-0 z-10 bg-muted/80 backdrop-blur">
                                        <TableRow>
                                            <TableHead className="w-10 text-center">
                                                #
                                            </TableHead>
                                            {manualColumns.map((column) => (
                                                <TableHead
                                                    key={column.key}
                                                    className={column.className}
                                                >
                                                    {column.label}
                                                </TableHead>
                                            ))}
                                            <TableHead className="w-10" />
                                        </TableRow>
                                    </TableHeader>
                                    <TableBody>
                                        {form.data.rows.map((row, rowIndex) => (
                                            <TableRow
                                                key={rowIndex}
                                                className="divide-x"
                                            >
                                                <TableCell className="bg-muted/20 p-0 text-center font-mono text-xs text-muted-foreground">
                                                    {rowIndex + 1}
                                                </TableCell>
                                                {manualColumns.map(
                                                    (column, colIndex) => (
                                                        <TableCell
                                                            key={column.key}
                                                            className="p-0"
                                                        >
                                                            <Input
                                                                ref={(el) => {
                                                                    cellRefs.current[
                                                                        `${rowIndex}-${colIndex}`
                                                                    ] = el;
                                                                }}
                                                                value={
                                                                    row[
                                                                        column
                                                                            .key
                                                                    ]
                                                                }
                                                                onChange={(e) =>
                                                                    updateRow(
                                                                        rowIndex,
                                                                        column.key,
                                                                        e.target
                                                                            .value,
                                                                    )
                                                                }
                                                                onFocus={() => {
                                                                    lastCell.current =
                                                                        {
                                                                            row: rowIndex,
                                                                            col: colIndex,
                                                                        };
                                                                }}
                                                                onPaste={(e) =>
                                                                    handlePaste(
                                                                        e,
                                                                        rowIndex,
                                                                        colIndex,
                                                                    )
                                                                }
                                                                onKeyDown={(
                                                                    e,
                                                                ) =>
                                                                    handleCellKeyDown(
                                                                        e,
                                                                        rowIndex,
                                                                        colIndex,
                                                                    )
                                                                }
                                                                inputMode={
                                                                    column.numeric
                                                                        ? 'numeric'
                                                                        : undefined
                                                                }
                                                                placeholder={
                                                                    column.placeholder
                                                                }
                                                                list={
                                                                    column.list
                                                                }
                                                                className="h-9 rounded-none border-0 bg-transparent px-2 text-xs shadow-none focus-visible:bg-background focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-inset"
                                                            />
                                                        </TableCell>
                                                    ),
                                                )}
                                                <TableCell className="p-0 text-center">
                                                    <Button
                                                        type="button"
                                                        variant="ghost"
                                                        size="icon"
                                                        title="Hapus baris"
                                                        onClick={() =>
                                                            removeRow(rowIndex)
                                                        }
                                                        className="size-8 rounded-none text-rose-600 hover:bg-rose-500/10 hover:text-rose-700"
                                                    >
                                                        <Trash2 className="size-3.5" />
                                                    </Button>
                                                </TableCell>
                                            </TableRow>
                                        ))}
                                    </TableBody>
                                </Table>
                            </div>

                            <datalist id="import-classroom-options">
                                {classrooms.map((c) => (
                                    <option key={c.id} value={c.name} />
                                ))}
                            </datalist>
                            <datalist id="import-major-options">
                                {majors.map((m) => (
                                    <option key={m.id} value={m.name} />
                                ))}
                            </datalist>

                            <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-muted/20 px-3 py-2 text-xs text-muted-foreground">
                                <span>
                                    Terisi:{' '}
                                    <span className="font-semibold text-foreground">
                                        {filledRows}
                                    </span>{' '}
                                    baris
                                </span>
                                <span>Baris kosong diabaikan otomatis.</span>
                            </div>
                            {pasteHint && (
                                <p className="text-xs text-primary">
                                    {pasteHint}
                                </p>
                            )}

                            <InputError message={form.errors.rows} />
                        </div>
                    )}

                    <div className="flex flex-wrap items-center justify-end gap-3 border-t pt-4">
                        <Button
                            type="button"
                            variant="outline"
                            onClick={() => onOpenChange(false)}
                        >
                            Tutup
                        </Button>
                        <Button
                            type="submit"
                            disabled={
                                form.processing ||
                                (mode === 'file'
                                    ? !selectedFile
                                    : filledRows === 0)
                            }
                            className="gap-2"
                        >
                            {mode === 'file' ? (
                                <UploadCloud className="size-4" />
                            ) : (
                                <FileSpreadsheet className="size-4" />
                            )}
                            {form.processing
                                ? 'Memproses...'
                                : mode === 'file'
                                  ? 'Mulai Import'
                                  : 'Simpan Peserta'}
                        </Button>
                    </div>
                </form>

                <div className="rounded-lg border border-border bg-muted/20 p-3 text-xs text-muted-foreground">
                    <div className="flex items-start gap-2">
                        <Info className="mt-0.5 size-3.5 shrink-0 text-primary" />
                        <span>
                            Kolom Excel:{' '}
                            <span className="font-mono">
                                nisn, nis, nama, jenis_kelamin, kelas, jurusan,
                                no_hp
                            </span>
                            . Akun peserta dibuat otomatis memakai NISN.
                        </span>
                    </div>
                </div>

                {importResult && <ImportResultSummary result={importResult} />}
            </DialogContent>
        </Dialog>
    );
}

function ImportResultSummary({ result }: { result: ImportResult }) {
    return (
        <div className="space-y-4 rounded-lg border border-border bg-card p-4 shadow-xs">
            <h3 className="text-sm font-semibold">Hasil Import Terakhir</h3>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div className="rounded-lg border border-border bg-muted/20 p-3">
                    <span className="text-xs text-muted-foreground">
                        Total Baris
                    </span>
                    <div className="mt-1 text-xl font-bold">
                        {result.total_processed}
                    </div>
                </div>
                <div className="rounded-lg border border-emerald-500/20 bg-emerald-500/10 p-3">
                    <div className="flex items-center gap-1.5 text-emerald-600 dark:text-emerald-400">
                        <CheckCircle2 className="size-4" />
                        <span className="text-xs font-semibold">Berhasil</span>
                    </div>
                    <div className="mt-1 text-xl font-bold text-emerald-700 dark:text-emerald-300">
                        {result.success_count}
                    </div>
                </div>
                <div className="rounded-lg border border-rose-500/20 bg-rose-500/10 p-3">
                    <div className="flex items-center gap-1.5 text-rose-600 dark:text-rose-400">
                        <AlertTriangle className="size-4" />
                        <span className="text-xs font-semibold">Gagal</span>
                    </div>
                    <div className="mt-1 text-xl font-bold text-rose-700 dark:text-rose-300">
                        {result.failed_count}
                    </div>
                </div>
            </div>

            {result.failures.length > 0 && (
                <div className="overflow-hidden rounded-lg border border-border">
                    <Table>
                        <TableHeader>
                            <TableRow>
                                <TableHead className="w-16">Baris</TableHead>
                                <TableHead>NISN</TableHead>
                                <TableHead>Nama</TableHead>
                                <TableHead>Keterangan</TableHead>
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {result.failures.map((fail, idx) => (
                                <TableRow key={idx} className="bg-rose-500/5">
                                    <TableCell className="font-mono text-xs font-medium">
                                        #{fail.row}
                                    </TableCell>
                                    <TableCell className="font-mono text-xs">
                                        {fail.nisn || '-'}
                                    </TableCell>
                                    <TableCell className="text-xs font-medium">
                                        {fail.name || '-'}
                                    </TableCell>
                                    <TableCell>
                                        <ul className="list-inside list-disc space-y-0.5 text-xs text-rose-600 dark:text-rose-400">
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
            )}
        </div>
    );
}
