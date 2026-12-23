'use client';

import { useRef, useState } from 'react';
import { useForm } from '@inertiajs/react';
import {
    AlertTriangle,
    CheckCircle2,
    ClipboardPaste,
    FileCheck,
    FileSpreadsheet,
    Info,
    Trash2,
    UploadCloud,
    X,
} from 'lucide-react';
import { Download, RefreshDouble, Xmark } from 'iconoir-react';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogClose,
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
import { cn } from '@/lib/utils';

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
            <DialogContent className="flex max-h-[calc(100dvh-2rem)] flex-col gap-0 overflow-hidden rounded-xl border border-border/60 bg-card p-0 shadow-sm motion-reduce:animate-none! sm:max-w-4xl [&>button]:hidden">
                <DialogHeader className="shrink-0 gap-1 px-5 py-4 pr-14 text-left sm:px-6">
                    <DialogTitle className="text-base leading-tight font-semibold tracking-tight">
                        Import Peserta
                    </DialogTitle>
                    <DialogDescription className="text-xs leading-relaxed text-muted-foreground">
                        Unggah file Excel atau isi data peserta secara manual.
                    </DialogDescription>
                </DialogHeader>

                <DialogClose asChild>
                    <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        aria-label="Tutup dialog"
                        className="absolute top-3 right-3 size-8 rounded-md text-muted-foreground hover:bg-accent hover:text-foreground sm:top-3.5 sm:right-4"
                    >
                        <Xmark className="size-4" aria-hidden="true" />
                    </Button>
                </DialogClose>

                <form
                    onSubmit={handleSubmit}
                    className="flex min-h-0 flex-1 flex-col"
                >
                    <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-5 pb-5 sm:px-6 sm:pb-6">
                        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                            <div className="inline-flex w-full rounded-lg border border-border/60 bg-muted/20 p-0.5 sm:w-auto">
                                <button
                                    type="button"
                                    onClick={() => setMode('file')}
                                    className={cn(
                                        'inline-flex h-8 flex-1 items-center justify-center rounded-md px-3 text-xs font-medium transition-colors sm:flex-none',
                                        mode === 'file'
                                            ? 'bg-background text-foreground shadow-sm'
                                            : 'text-muted-foreground hover:text-foreground',
                                    )}
                                >
                                    Unggah Excel
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setMode('manual')}
                                    className={cn(
                                        'inline-flex h-8 flex-1 items-center justify-center rounded-md px-3 text-xs font-medium transition-colors sm:flex-none',
                                        mode === 'manual'
                                            ? 'bg-background text-foreground shadow-sm'
                                            : 'text-muted-foreground hover:text-foreground',
                                    )}
                                >
                                    Input Manual
                                </button>
                            </div>

                            <Button
                                asChild
                                variant="outline"
                                size="sm"
                                className="h-9 gap-2 self-start border-border/70 bg-transparent text-xs sm:self-auto"
                            >
                                <a href="/students/import/template" download>
                                    <Download
                                        className="size-3.5"
                                        aria-hidden="true"
                                    />
                                    Template Excel
                                </a>
                            </Button>
                        </div>

                        <div className="space-y-1.5">
                            <Label
                                htmlFor="import_academic_year_id"
                                className="text-[13px] font-medium"
                            >
                                Tahun Ajaran Sasaran{' '}
                                <span className="text-destructive">*</span>
                            </Label>
                            <Select
                                value={form.data.academic_year_id}
                                onValueChange={(val) =>
                                    form.setData('academic_year_id', val)
                                }
                            >
                                <SelectTrigger
                                    id="import_academic_year_id"
                                    className="h-10 w-full border-foreground/50 bg-background text-sm shadow-none focus-visible:border-ring focus-visible:ring-ring/40 sm:max-w-xs dark:border-foreground/40"
                                >
                                    <SelectValue placeholder="Pilih tahun ajaran" />
                                </SelectTrigger>
                                <SelectContent className="max-w-[calc(100vw-2rem)]">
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
                            <InputError
                                message={form.errors.academic_year_id}
                            />
                        </div>

                        {mode === 'file' ? (
                            <div className="space-y-3">
                                <div className="space-y-1.5">
                                    <Label
                                        htmlFor="import_file"
                                        className="text-[13px] font-medium"
                                    >
                                        File Excel{' '}
                                        <span className="text-destructive">
                                            *
                                        </span>
                                    </Label>
                                    <div
                                        onDragOver={(e) => {
                                            e.preventDefault();
                                            setIsDragging(true);
                                        }}
                                        onDragLeave={() => setIsDragging(false)}
                                        onDrop={handleDrop}
                                        onClick={() =>
                                            fileInputRef.current?.click()
                                        }
                                        className={cn(
                                            'relative flex min-h-[168px] cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed px-5 py-6 text-center transition-colors',
                                            isDragging
                                                ? 'border-primary/60 bg-primary/5'
                                                : selectedFile
                                                  ? 'border-emerald-500/40 bg-emerald-500/[0.04]'
                                                  : 'border-border hover:border-primary/40 hover:bg-muted/20',
                                        )}
                                    >
                                        <input
                                            ref={fileInputRef}
                                            id="import_file"
                                            type="file"
                                            accept=".xlsx,.xls"
                                            onChange={(e) =>
                                                setFile(
                                                    e.target.files?.[0] ?? null,
                                                )
                                            }
                                            className="sr-only"
                                        />

                                        {selectedFile ? (
                                            <div className="flex w-full max-w-sm flex-col items-center gap-2.5">
                                                <div className="flex size-11 items-center justify-center rounded-lg border border-emerald-500/20 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
                                                    <FileCheck
                                                        className="size-5"
                                                        aria-hidden="true"
                                                    />
                                                </div>
                                                <div className="min-w-0 space-y-0.5">
                                                    <p className="truncate text-sm font-medium text-foreground">
                                                        {selectedFile.name}
                                                    </p>
                                                    <p className="text-xs text-muted-foreground">
                                                        {formatFileSize(
                                                            selectedFile.size,
                                                        )}{' '}
                                                        · Berkas siap diimpor
                                                    </p>
                                                </div>
                                                <div className="flex items-center gap-2 pt-1">
                                                    <StatusBadge
                                                        status="active"
                                                        label="Berkas siap"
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
                                                        className="h-7 gap-1.5 px-2 text-xs text-muted-foreground hover:text-foreground"
                                                    >
                                                        <X
                                                            className="size-3.5"
                                                            aria-hidden="true"
                                                        />
                                                        Ganti
                                                    </Button>
                                                </div>
                                            </div>
                                        ) : (
                                            <div className="flex flex-col items-center gap-3">
                                                <div className="flex size-11 items-center justify-center rounded-lg border border-border/70 bg-background text-muted-foreground">
                                                    <FileSpreadsheet
                                                        className="size-5"
                                                        aria-hidden="true"
                                                    />
                                                </div>
                                                <div className="space-y-1">
                                                    <p className="text-sm font-medium text-foreground">
                                                        Seret file Excel ke sini
                                                    </p>
                                                    <p className="text-xs text-muted-foreground">
                                                        atau pilih berkas dari
                                                        perangkat Anda
                                                        (.xlsx/.xls, maks. 5 MB)
                                                    </p>
                                                </div>
                                                <Button
                                                    type="button"
                                                    variant="outline"
                                                    size="sm"
                                                    className="h-9 gap-2 border-border/70 bg-background text-xs"
                                                >
                                                    <UploadCloud
                                                        className="size-3.5"
                                                        aria-hidden="true"
                                                    />
                                                    Pilih Berkas Excel
                                                </Button>
                                            </div>
                                        )}
                                    </div>
                                    <InputError message={form.errors.file} />
                                </div>

                                <div className="flex items-start gap-2 rounded-lg border border-border/60 bg-muted/20 px-3 py-2.5 text-xs text-muted-foreground">
                                    <Info
                                        className="mt-0.5 size-3.5 shrink-0"
                                        aria-hidden="true"
                                    />
                                    <p className="leading-relaxed">
                                        Format kolom:{' '}
                                        <span className="font-mono text-foreground/80">
                                            nisn, nis, nama, jenis_kelamin,
                                            kelas, jurusan, no_hp
                                        </span>
                                        . Akun peserta dibuat otomatis memakai
                                        NISN.
                                    </p>
                                </div>
                            </div>
                        ) : (
                            <div className="space-y-3">
                                <div className="flex flex-wrap items-center gap-2">
                                    <Button
                                        type="button"
                                        variant="outline"
                                        size="sm"
                                        className="h-8 gap-1.5 border-border/70 bg-transparent text-xs"
                                        onClick={pasteFromClipboard}
                                    >
                                        <ClipboardPaste
                                            className="size-3.5"
                                            aria-hidden="true"
                                        />
                                        Tempel
                                    </Button>
                                    <Button
                                        type="button"
                                        variant="ghost"
                                        size="sm"
                                        className="h-8 px-2.5 text-xs text-muted-foreground hover:text-foreground"
                                        onClick={() => addRows(1)}
                                    >
                                        +1 baris
                                    </Button>
                                    <Button
                                        type="button"
                                        variant="ghost"
                                        size="sm"
                                        className="h-8 px-2.5 text-xs text-muted-foreground hover:text-foreground"
                                        onClick={() => addRows(5)}
                                    >
                                        +5 baris
                                    </Button>
                                    <p className="text-xs text-muted-foreground sm:ml-auto">
                                        Bisa ketik langsung atau tempel dari
                                        Excel.
                                    </p>
                                </div>

                                <div className="max-h-[42vh] overflow-auto rounded-lg border border-border/60">
                                    <Table>
                                        <TableHeader className="sticky top-0 z-10 bg-muted/70 backdrop-blur">
                                            <TableRow className="hover:bg-transparent">
                                                <TableHead className="w-10 text-center text-[11px]">
                                                    #
                                                </TableHead>
                                                {manualColumns.map((column) => (
                                                    <TableHead
                                                        key={column.key}
                                                        className={cn(
                                                            'text-[11px]',
                                                            column.className,
                                                        )}
                                                    >
                                                        {column.label}
                                                    </TableHead>
                                                ))}
                                                <TableHead className="w-10" />
                                            </TableRow>
                                        </TableHeader>
                                        <TableBody>
                                            {form.data.rows.map(
                                                (row, rowIndex) => (
                                                    <TableRow
                                                        key={rowIndex}
                                                        className="divide-x divide-border/50 hover:bg-transparent"
                                                    >
                                                        <TableCell className="bg-muted/20 p-0 text-center font-mono text-[11px] text-muted-foreground">
                                                            {rowIndex + 1}
                                                        </TableCell>
                                                        {manualColumns.map(
                                                            (
                                                                column,
                                                                colIndex,
                                                            ) => (
                                                                <TableCell
                                                                    key={
                                                                        column.key
                                                                    }
                                                                    className="p-0"
                                                                >
                                                                    <Input
                                                                        ref={(
                                                                            el,
                                                                        ) => {
                                                                            cellRefs.current[
                                                                                `${rowIndex}-${colIndex}`
                                                                            ] =
                                                                                el;
                                                                        }}
                                                                        value={
                                                                            row[
                                                                                column
                                                                                    .key
                                                                            ]
                                                                        }
                                                                        onChange={(
                                                                            e,
                                                                        ) =>
                                                                            updateRow(
                                                                                rowIndex,
                                                                                column.key,
                                                                                e
                                                                                    .target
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
                                                                        onPaste={(
                                                                            e,
                                                                        ) =>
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
                                                                        className="h-9 rounded-none border-0 bg-transparent px-2 text-xs shadow-none focus-visible:ring-2 focus-visible:ring-ring/40 focus-visible:ring-inset"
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
                                                                    removeRow(
                                                                        rowIndex,
                                                                    )
                                                                }
                                                                className="size-9 rounded-none text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                                                            >
                                                                <Trash2
                                                                    className="size-3.5"
                                                                    aria-hidden="true"
                                                                />
                                                            </Button>
                                                        </TableCell>
                                                    </TableRow>
                                                ),
                                            )}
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

                                <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border/60 bg-muted/20 px-3 py-2 text-xs text-muted-foreground">
                                    <span>
                                        Terisi:{' '}
                                        <span className="font-medium text-foreground">
                                            {filledRows}
                                        </span>{' '}
                                        baris
                                    </span>
                                    <span>
                                        Baris kosong diabaikan otomatis.
                                    </span>
                                </div>
                                {pasteHint && (
                                    <p className="text-xs text-muted-foreground">
                                        {pasteHint}
                                    </p>
                                )}

                                <InputError message={form.errors.rows} />
                            </div>
                        )}

                        {importResult && (
                            <ImportResultSummary result={importResult} />
                        )}
                    </div>

                    <div className="flex shrink-0 items-center justify-end gap-2 border-t border-border/60 bg-background px-5 py-4 sm:px-6">
                        <DialogClose asChild>
                            <Button
                                type="button"
                                variant="ghost"
                                disabled={form.processing}
                                className="h-9 px-3 text-sm text-muted-foreground hover:text-foreground"
                            >
                                Tutup
                            </Button>
                        </DialogClose>
                        <Button
                            type="submit"
                            disabled={
                                form.processing ||
                                (mode === 'file'
                                    ? !selectedFile
                                    : filledRows === 0)
                            }
                            className="h-9 gap-2 px-4 text-sm"
                        >
                            {form.processing ? (
                                <RefreshDouble
                                    className="size-4 animate-spin motion-reduce:animate-none"
                                    aria-hidden="true"
                                />
                            ) : mode === 'file' ? (
                                <UploadCloud
                                    className="size-4"
                                    aria-hidden="true"
                                />
                            ) : (
                                <FileSpreadsheet
                                    className="size-4"
                                    aria-hidden="true"
                                />
                            )}
                            {form.processing
                                ? 'Memproses...'
                                : mode === 'file'
                                  ? 'Mulai Import'
                                  : 'Simpan Peserta'}
                        </Button>
                    </div>
                </form>
            </DialogContent>
        </Dialog>
    );
}

function ImportResultSummary({ result }: { result: ImportResult }) {
    return (
        <div className="space-y-3 rounded-lg border border-border/60 bg-muted/10 p-4">
            <h3 className="text-sm font-medium text-foreground">
                Hasil import terakhir
            </h3>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div className="rounded-lg border border-border/60 bg-background px-3 py-2.5">
                    <span className="text-xs text-muted-foreground">
                        Total baris
                    </span>
                    <div className="mt-1 text-lg font-semibold tabular-nums">
                        {result.total_processed}
                    </div>
                </div>
                <div className="rounded-lg border border-emerald-500/20 bg-emerald-500/5 px-3 py-2.5">
                    <div className="flex items-center gap-1.5 text-emerald-600 dark:text-emerald-400">
                        <CheckCircle2 className="size-3.5" aria-hidden="true" />
                        <span className="text-xs font-medium">Berhasil</span>
                    </div>
                    <div className="mt-1 text-lg font-semibold text-emerald-700 tabular-nums dark:text-emerald-300">
                        {result.success_count}
                    </div>
                </div>
                <div className="rounded-lg border border-rose-500/20 bg-rose-500/5 px-3 py-2.5">
                    <div className="flex items-center gap-1.5 text-rose-600 dark:text-rose-400">
                        <AlertTriangle
                            className="size-3.5"
                            aria-hidden="true"
                        />
                        <span className="text-xs font-medium">Gagal</span>
                    </div>
                    <div className="mt-1 text-lg font-semibold text-rose-700 tabular-nums dark:text-rose-300">
                        {result.failed_count}
                    </div>
                </div>
            </div>

            {result.failures.length > 0 && (
                <>
                    <div className="hidden overflow-hidden rounded-lg border border-border/60 sm:block">
                        <Table>
                            <TableHeader>
                                <TableRow className="hover:bg-transparent">
                                    <TableHead className="w-16 text-xs">
                                        Baris
                                    </TableHead>
                                    <TableHead className="text-xs">
                                        NISN
                                    </TableHead>
                                    <TableHead className="text-xs">
                                        Nama
                                    </TableHead>
                                    <TableHead className="text-xs">
                                        Keterangan
                                    </TableHead>
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {result.failures.map((fail, idx) => (
                                    <TableRow
                                        key={idx}
                                        className="bg-rose-500/[0.03]"
                                    >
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
                                                {fail.errors.map(
                                                    (err, eIdx) => (
                                                        <li key={eIdx}>
                                                            {err}
                                                        </li>
                                                    ),
                                                )}
                                            </ul>
                                        </TableCell>
                                    </TableRow>
                                ))}
                            </TableBody>
                        </Table>
                    </div>
                    <ul className="grid gap-2 sm:hidden">
                        {result.failures.map((fail, idx) => (
                            <li
                                key={idx}
                                className="rounded-lg border border-border/60 bg-background p-2.5"
                            >
                                <div className="flex items-start justify-between gap-2">
                                    <p className="min-w-0 text-xs font-medium break-words">
                                        {fail.name || '-'}
                                    </p>
                                    <span className="shrink-0 font-mono text-[11px] text-muted-foreground">
                                        #{fail.row}
                                    </span>
                                </div>
                                <p className="mt-0.5 font-mono text-[11px] break-all text-muted-foreground">
                                    NISN {fail.nisn || '-'}
                                </p>
                                <ul className="mt-1 list-inside list-disc space-y-0.5 text-xs text-rose-600 dark:text-rose-400">
                                    {fail.errors.map((err, eIdx) => (
                                        <li key={eIdx}>{err}</li>
                                    ))}
                                </ul>
                            </li>
                        ))}
                    </ul>
                </>
            )}
        </div>
    );
}
