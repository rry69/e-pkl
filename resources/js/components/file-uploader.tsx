import { useEffect, useRef, useState } from 'react';
import {
    CheckCircle,
    CloudUpload,
    MediaImagePlus,
    Page,
    RefreshDouble,
    WarningTriangle,
    Xmark,
} from 'iconoir-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

type UploadStatus = 'pending' | 'uploading' | 'success' | 'error';

type UploadItem = {
    key: string;
    file: File;
    previewUrl: string;
    isImage: boolean;
    status: UploadStatus;
    progress: number;
    uploadId: number | null;
    error: string | null;
};

export type FileUploadSummary = {
    ids: number[];
    uploading: boolean;
    hasError: boolean;
};

type Props = {
    id: string;
    endpoint: string;
    fieldName: string;
    accept: string;
    maxFiles: number;
    validateFile: (file: File) => boolean;
    invalidMessage: string;
    onChange: (summary: FileUploadSummary) => void;
    disabled?: boolean;
    itemLabel: string;
    fieldLabel: string;
    pickLabel: string;
    addLabel: string;
    fullLabel: string;
    listLabel: string;
};

const csrfToken = (): string =>
    document.querySelector<HTMLMetaElement>('meta[name="csrf-token"]')
        ?.content ?? '';

const makeKey = (): string =>
    typeof crypto !== 'undefined' && 'randomUUID' in crypto
        ? crypto.randomUUID()
        : `${Date.now()}-${Math.random().toString(36).slice(2)}`;

const isImageFile = (file: File): boolean =>
    file.type.startsWith('image/') || /\.(jpe?g|png)$/i.test(file.name);

const formatSize = (bytes: number): string =>
    bytes >= 1024 * 1024
        ? `${(bytes / (1024 * 1024)).toFixed(1)} MB`
        : `${Math.max(1, Math.round(bytes / 1024))} KB`;

const summarize = (items: UploadItem[]): FileUploadSummary => ({
    ids: items.flatMap((item) =>
        item.status === 'success' && item.uploadId !== null
            ? [item.uploadId]
            : [],
    ),
    uploading: items.some(
        (item) => item.status === 'pending' || item.status === 'uploading',
    ),
    hasError: items.some((item) => item.status === 'error'),
});

export function FileUploader({
    id,
    endpoint,
    fieldName,
    accept,
    maxFiles,
    validateFile,
    invalidMessage,
    onChange,
    disabled = false,
    itemLabel,
    fieldLabel,
    pickLabel,
    addLabel,
    fullLabel,
    listLabel,
}: Props) {
    const [items, setItems] = useState<UploadItem[]>([]);
    const itemsRef = useRef<UploadItem[]>([]);
    const xhrRef = useRef(new Map<string, XMLHttpRequest>());
    const inputRef = useRef<HTMLInputElement>(null);
    const onChangeRef = useRef(onChange);
    const endpointRef = useRef(endpoint);
    const validateRef = useRef(validateFile);
    const invalidMessageRef = useRef(invalidMessage);

    useEffect(() => {
        onChangeRef.current = onChange;
        endpointRef.current = endpoint;
        validateRef.current = validateFile;
        invalidMessageRef.current = invalidMessage;
    }, [onChange, endpoint, validateFile, invalidMessage]);

    // Fire-and-forget cleanup: keepalive lets the DELETE finish when the modal unmounts.
    const deleteUpload = (uploadId: number): void => {
        void fetch(`${endpointRef.current}/${uploadId}`, {
            method: 'DELETE',
            headers: {
                Accept: 'application/json',
                'X-CSRF-TOKEN': csrfToken(),
            },
            keepalive: true,
        }).catch(() => undefined);
    };

    useEffect(() => {
        const xhrs = xhrRef.current;
        return () => {
            const remaining = itemsRef.current;
            itemsRef.current = [];
            xhrs.forEach((xhr) => xhr.abort());
            xhrs.clear();
            remaining.forEach((item) => {
                URL.revokeObjectURL(item.previewUrl);
                if (item.uploadId !== null) {
                    deleteUpload(item.uploadId);
                }
            });
            onChangeRef.current({ ids: [], uploading: false, hasError: false });
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    const commit = (next: UploadItem[]) => {
        itemsRef.current = next;
        setItems(next);
        onChangeRef.current(summarize(next));
    };

    const patchItem = (key: string, patch: Partial<UploadItem>) => {
        if (!itemsRef.current.some((item) => item.key === key)) {
            return;
        }
        commit(
            itemsRef.current.map((item) =>
                item.key === key ? { ...item, ...patch } : item,
            ),
        );
    };

    const failUpload = (key: string, xhr: XMLHttpRequest, message: string) => {
        if (xhrRef.current.get(key) !== xhr) {
            return;
        }
        xhrRef.current.delete(key);
        patchItem(key, {
            status: 'error',
            error: message,
            progress: 0,
            uploadId: null,
        });
    };

    const startUpload = (key: string) => {
        const item = itemsRef.current.find((entry) => entry.key === key);
        if (!item || xhrRef.current.has(key)) {
            return;
        }

        const xhr = new XMLHttpRequest();
        xhrRef.current.set(key, xhr);
        xhr.open('POST', endpointRef.current);
        xhr.setRequestHeader('Accept', 'application/json');
        xhr.setRequestHeader('X-CSRF-TOKEN', csrfToken());
        xhr.setRequestHeader('X-Requested-With', 'XMLHttpRequest');

        xhr.upload.onloadstart = () => {
            patchItem(key, { status: 'uploading' });
        };
        xhr.upload.onprogress = (event) => {
            if (
                xhrRef.current.get(key) !== xhr ||
                !event.lengthComputable ||
                event.total <= 0
            ) {
                return;
            }
            const progress = Math.min(
                100,
                Math.round((event.loaded / event.total) * 100),
            );
            patchItem(key, { status: 'uploading', progress });
        };
        xhr.upload.onload = () => {
            if (xhrRef.current.get(key) === xhr) {
                patchItem(key, { progress: 100 });
            }
        };
        xhr.onload = () => {
            if (xhrRef.current.get(key) !== xhr) {
                return;
            }
            xhrRef.current.delete(key);

            let payload: {
                id?: unknown;
                message?: unknown;
                errors?: Record<string, unknown>;
            } = {};
            try {
                payload = JSON.parse(xhr.responseText || '{}');
            } catch {
                // Non-JSON error page; fall back to the generic message below.
            }

            const fieldErrors = payload.errors?.[fieldName];
            const validationMessage =
                Array.isArray(fieldErrors) && typeof fieldErrors[0] === 'string'
                    ? fieldErrors[0]
                    : null;

            if (
                xhr.status >= 200 &&
                xhr.status < 300 &&
                typeof payload.id === 'number'
            ) {
                patchItem(key, {
                    status: 'success',
                    progress: 100,
                    uploadId: payload.id,
                    error: null,
                });
                return;
            }

            const message =
                validationMessage ??
                (typeof payload.message === 'string' && payload.message
                    ? payload.message
                    : `Gagal mengunggah ${itemLabel}. Coba lagi.`);
            patchItem(key, {
                status: 'error',
                error: message,
                progress: 0,
                uploadId: null,
            });
        };
        xhr.onerror = () =>
            failUpload(
                key,
                xhr,
                `Koneksi terputus saat mengunggah ${itemLabel}.`,
            );
        xhr.ontimeout = () =>
            failUpload(key, xhr, `Unggahan ${itemLabel} melewati batas waktu.`);
        xhr.onabort = () => {
            if (xhrRef.current.get(key) === xhr) {
                xhrRef.current.delete(key);
            }
        };

        const formData = new FormData();
        formData.append(fieldName, item.file);
        xhr.send(formData);
    };

    const addFiles = (files: File[]) => {
        const slots = Math.max(0, maxFiles - itemsRef.current.length);
        if (files.length === 0 || slots === 0) {
            return;
        }

        const newItems: UploadItem[] = files.slice(0, slots).map((file) => {
            const valid = validateRef.current(file);
            return {
                key: makeKey(),
                file,
                previewUrl: URL.createObjectURL(file),
                isImage: isImageFile(file),
                status: valid ? 'pending' : 'error',
                progress: 0,
                uploadId: null,
                error: valid ? null : invalidMessageRef.current,
            };
        });

        commit([...itemsRef.current, ...newItems]);
        newItems.forEach((item) => {
            if (item.status === 'pending') {
                requestAnimationFrame(() => startUpload(item.key));
            }
        });
    };

    const retry = (key: string) => {
        const item = itemsRef.current.find((entry) => entry.key === key);
        if (!item || xhrRef.current.has(key)) {
            return;
        }
        if (!validateRef.current(item.file)) {
            patchItem(key, {
                status: 'error',
                error: invalidMessageRef.current,
                progress: 0,
                uploadId: null,
            });
            return;
        }
        patchItem(key, {
            status: 'pending',
            progress: 0,
            uploadId: null,
            error: null,
        });
        requestAnimationFrame(() => startUpload(key));
    };

    const remove = (key: string) => {
        const item = itemsRef.current.find((entry) => entry.key === key);
        if (!item) {
            return;
        }
        const xhr = xhrRef.current.get(key);
        if (xhr) {
            xhrRef.current.delete(key);
            xhr.abort();
        }
        URL.revokeObjectURL(item.previewUrl);
        if (item.uploadId !== null) {
            deleteUpload(item.uploadId);
        }
        commit(itemsRef.current.filter((entry) => entry.key !== key));
    };

    const full = items.length >= maxFiles;
    const successCount = items.filter(
        (item) => item.status === 'success',
    ).length;
    const uploadingCount = items.filter(
        (item) => item.status === 'pending' || item.status === 'uploading',
    ).length;
    const errorCount = items.filter((item) => item.status === 'error').length;
    const summaryText =
        items.length === 0
            ? 'Belum ada file dipilih'
            : uploadingCount > 0
              ? `${uploadingCount} ${itemLabel} sedang diunggah`
              : errorCount > 0
                ? `${successCount} berhasil, ${errorCount} gagal`
                : `${successCount} dari ${items.length} ${itemLabel} siap disimpan`;

    return (
        <div className="grid gap-2">
            <input
                ref={inputRef}
                id={id}
                data-slot="photo-input"
                type="file"
                accept={accept}
                multiple={maxFiles > 1}
                disabled={full || disabled}
                className="hidden"
                onChange={(event) => {
                    addFiles(Array.from(event.target.files ?? []));
                    event.target.value = '';
                }}
            />
            <button
                id={`${id}-trigger`}
                type="button"
                data-slot="photo-picker"
                aria-label={
                    full
                        ? `${fieldLabel}: batas ${maxFiles} ${itemLabel} tercapai`
                        : items.length > 0
                          ? `${fieldLabel}: tambah ${itemLabel}, ${items.length} dari ${maxFiles} dipilih`
                          : `${fieldLabel}: pilih ${itemLabel}`
                }
                aria-describedby={`${id}-hint`}
                disabled={full || disabled}
                onClick={() => inputRef.current?.click()}
                className={cn(
                    'flex w-full items-center gap-3 rounded-lg border border-dashed border-input bg-muted/30 px-3 py-2.5 text-left transition-colors outline-none',
                    'cursor-pointer hover:border-ring/60 hover:bg-accent/50',
                    'focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50',
                    'disabled:cursor-not-allowed disabled:opacity-60 disabled:hover:border-input disabled:hover:bg-muted/30',
                )}
            >
                <span
                    aria-hidden="true"
                    className="flex size-9 shrink-0 items-center justify-center rounded-md border border-border bg-card text-primary shadow-xs"
                >
                    <MediaImagePlus className="size-4" aria-hidden="true" />
                </span>
                <span className="min-w-0 flex-1">
                    <span className="block text-sm font-medium">
                        {full
                            ? fullLabel
                            : items.length > 0
                              ? addLabel
                              : pickLabel}
                    </span>
                    <span className="block truncate text-xs text-muted-foreground">
                        {items.length > 0
                            ? `${items.length} dari ${maxFiles} ${itemLabel} dipilih`
                            : 'Belum ada file dipilih'}
                    </span>
                </span>
                {items.length > 0 && (
                    <span
                        className="hidden shrink-0 text-xs text-muted-foreground tabular-nums sm:block"
                        aria-live="polite"
                    >
                        {summaryText}
                    </span>
                )}
            </button>

            {items.length > 0 && (
                <ul aria-label={listLabel} className="grid gap-2">
                    {items.map((item, index) => {
                        const uploading =
                            item.status === 'pending' ||
                            item.status === 'uploading';
                        const statusLabel =
                            item.status === 'pending'
                                ? 'Menyiapkan unggahan...'
                                : item.status === 'uploading'
                                  ? item.progress >= 100
                                      ? `Memproses ${itemLabel}...`
                                      : `Mengunggah ${item.progress}%`
                                  : item.status === 'success'
                                    ? 'Berhasil diunggah'
                                    : (item.error ??
                                      `Gagal mengunggah ${itemLabel}. Coba lagi.`);
                        const progress =
                            item.status === 'success' ? 100 : item.progress;

                        return (
                            <li
                                key={item.key}
                                className={cn(
                                    'flex animate-in items-center gap-3 rounded-lg border bg-card p-2.5 transition-colors duration-200 fade-in-0 slide-in-from-bottom-1 motion-reduce:animate-none',
                                    item.status === 'error' &&
                                        'border-destructive/40 bg-destructive/5',
                                    item.status === 'success' &&
                                        'border-emerald-500/30',
                                )}
                            >
                                <div className="relative size-14 shrink-0 overflow-hidden rounded-md border bg-muted">
                                    {item.isImage ? (
                                        <img
                                            src={item.previewUrl}
                                            alt={`Pratinjau ${itemLabel} ${index + 1}: ${item.file.name}`}
                                            className={cn(
                                                'size-full object-cover transition-opacity duration-200',
                                                item.status === 'error'
                                                    ? 'opacity-50'
                                                    : 'opacity-100',
                                            )}
                                        />
                                    ) : (
                                        <span
                                            className={cn(
                                                'flex size-full items-center justify-center text-muted-foreground transition-opacity duration-200',
                                                item.status === 'error'
                                                    ? 'opacity-50'
                                                    : 'opacity-100',
                                            )}
                                        >
                                            <Page
                                                className="size-6"
                                                aria-hidden="true"
                                            />
                                        </span>
                                    )}
                                    {uploading && (
                                        <span className="absolute inset-0 flex items-center justify-center bg-background/55">
                                            <RefreshDouble
                                                role="status"
                                                aria-label="Sedang mengunggah"
                                                className="size-4 animate-spin text-primary motion-reduce:animate-none"
                                            />
                                        </span>
                                    )}
                                </div>

                                <div className="min-w-0 flex-1 space-y-1.5">
                                    <div className="flex items-baseline gap-2">
                                        <p
                                            className="min-w-0 flex-1 truncate text-sm font-medium"
                                            title={item.file.name}
                                        >
                                            {item.file.name}
                                        </p>
                                        <span className="shrink-0 text-[11px] text-muted-foreground tabular-nums">
                                            {formatSize(item.file.size)}
                                        </span>
                                    </div>

                                    <div
                                        className={cn(
                                            'flex items-center gap-1.5 text-xs',
                                            item.status === 'error'
                                                ? 'text-destructive'
                                                : item.status === 'success'
                                                  ? 'text-emerald-700 dark:text-emerald-400'
                                                  : 'text-muted-foreground',
                                        )}
                                    >
                                        {item.status === 'pending' && (
                                            <CloudUpload
                                                className="size-3.5 shrink-0"
                                                aria-hidden="true"
                                            />
                                        )}
                                        {item.status === 'uploading' && (
                                            <CloudUpload
                                                className="size-3.5 shrink-0 animate-pulse text-primary motion-reduce:animate-none"
                                                aria-hidden="true"
                                            />
                                        )}
                                        {item.status === 'success' && (
                                            <CheckCircle
                                                className="size-3.5 shrink-0"
                                                aria-hidden="true"
                                            />
                                        )}
                                        {item.status === 'error' && (
                                            <WarningTriangle
                                                className="size-3.5 shrink-0"
                                                aria-hidden="true"
                                            />
                                        )}
                                        <span className="min-w-0 flex-1 truncate">
                                            {statusLabel}
                                        </span>
                                        {uploading && (
                                            <span className="shrink-0 text-[11px] tabular-nums">
                                                {item.progress}%
                                            </span>
                                        )}
                                    </div>

                                    {item.status !== 'error' && (
                                        <div
                                            role="progressbar"
                                            aria-label={`Progres unggah ${item.file.name}`}
                                            aria-valuemin={0}
                                            aria-valuemax={100}
                                            aria-valuenow={progress}
                                            aria-valuetext={statusLabel}
                                            className="h-1.5 overflow-hidden rounded-full bg-secondary"
                                        >
                                            <div
                                                className={cn(
                                                    'h-full rounded-full transition-[width] duration-200 ease-out motion-reduce:transition-none',
                                                    item.status === 'success'
                                                        ? 'bg-emerald-500'
                                                        : 'bg-primary',
                                                )}
                                                style={{
                                                    width: `${progress}%`,
                                                }}
                                            />
                                        </div>
                                    )}
                                </div>

                                <div className="flex shrink-0 items-center gap-0.5">
                                    {item.status === 'error' && (
                                        <Button
                                            type="button"
                                            size="icon"
                                            variant="ghost"
                                            className="size-7 text-muted-foreground hover:text-foreground"
                                            aria-label={`Unggah ulang ${itemLabel} ${index + 1}: ${item.file.name}`}
                                            title="Unggah ulang"
                                            disabled={disabled}
                                            onClick={() => retry(item.key)}
                                        >
                                            <RefreshDouble
                                                className="size-3.5"
                                                aria-hidden="true"
                                            />
                                        </Button>
                                    )}
                                    <Button
                                        type="button"
                                        size="icon"
                                        variant="ghost"
                                        className="size-7 text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                                        aria-label={
                                            uploading
                                                ? `Batalkan unggahan ${itemLabel} ${index + 1}: ${item.file.name}`
                                                : `Hapus ${itemLabel} ${index + 1}: ${item.file.name}`
                                        }
                                        title={
                                            uploading
                                                ? 'Batalkan unggahan'
                                                : `Hapus ${itemLabel}`
                                        }
                                        disabled={disabled}
                                        onClick={() => remove(item.key)}
                                    >
                                        <Xmark
                                            className="size-3.5"
                                            aria-hidden="true"
                                        />
                                    </Button>
                                </div>
                            </li>
                        );
                    })}
                </ul>
            )}
        </div>
    );
}
