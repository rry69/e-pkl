import { router } from '@inertiajs/react';
import { Check, Trash, Xmark } from 'iconoir-react';
import { useEffect, useRef, useState, type PointerEvent } from 'react';
import AvatarPicker, {
    type AvatarValue,
} from '@/components/kokonutui/avatar-picker';
import FileUpload, {
    type UploadHelpers,
} from '@/components/kokonutui/file-upload';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import type { User } from '@/types';

const PHOTO_URL = '/settings/profile/photo';
const AVATAR_URL = '/settings/profile/avatar';
const MAX_EDGE = 1024;
/** Originals may be large because they are compressed before sending. */
const MAX_ORIGINAL_SIZE = 20 * 1024 * 1024;
const ACCEPTED_TYPES = [
    'image/jpeg',
    'image/png',
    'image/webp',
    'image/gif',
    'image/bmp',
    'image/avif',
];

type Tab = 'generated' | 'upload';

/** Recover the picker value from a stored seed without changing the face. */
function parseSeed(
    seed: string | null | undefined,
    fallbackName: string,
): AvatarValue {
    if (!seed) {
        return { displayName: fallbackName, variant: 0 };
    }

    const separator = seed.lastIndexOf(':');
    const variant = Number.parseInt(seed.slice(separator + 1), 10);

    return {
        displayName:
            separator > 0
                ? seed.slice(0, separator) || fallbackName
                : fallbackName,
        variant: Number.isFinite(variant) ? variant : 0,
    };
}

function loadImage(file: File): Promise<HTMLImageElement> {
    return new Promise((resolve, reject) => {
        const image = new Image();
        const url = URL.createObjectURL(file);
        image.onload = () => {
            URL.revokeObjectURL(url);
            resolve(image);
        };
        image.onerror = () => {
            URL.revokeObjectURL(url);
            reject(new Error('Gambar tidak dapat dibaca.'));
        };
        image.src = url;
    });
}

function canvasBlob(
    canvas: HTMLCanvasElement,
    type: string,
    quality: number,
): Promise<Blob | null> {
    return new Promise((resolve) => canvas.toBlob(resolve, type, quality));
}

/**
 * Resize to at most `MAX_EDGE` px and re-encode as WebP (JPEG fallback) so phone
 * photos upload small. If the browser cannot decode the file, the original is
 * sent and the server validates/compresses it instead.
 */
async function compressImage(file: File): Promise<File> {
    if (!file.type.startsWith('image/')) {
        return file;
    }

    try {
        const image = await loadImage(file);
        const scale = Math.min(
            1,
            MAX_EDGE / Math.max(image.naturalWidth, image.naturalHeight),
        );
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
        canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));

        const context = canvas.getContext('2d');

        if (!context) {
            return file;
        }

        context.drawImage(image, 0, 0, canvas.width, canvas.height);

        let blob = await canvasBlob(canvas, 'image/webp', 0.82);

        if (blob?.type !== 'image/webp') {
            const flat = document.createElement('canvas');
            flat.width = canvas.width;
            flat.height = canvas.height;
            const flatContext = flat.getContext('2d');
            if (flatContext) {
                flatContext.fillStyle = '#ffffff';
                flatContext.fillRect(0, 0, flat.width, flat.height);
                flatContext.drawImage(canvas, 0, 0);
            }
            blob = await canvasBlob(
                flatContext ? flat : canvas,
                'image/jpeg',
                0.85,
            );
        }

        if (!blob) {
            return file;
        }

        const extension = blob.type === 'image/webp' ? 'webp' : 'jpg';

        return new File([blob], `foto-profil.${extension}`, {
            lastModified: file.lastModified,
            type: blob.type,
        });
    } catch {
        return file;
    }
}

export function ChangeProfilePhoto({ user }: { user: User }) {
    const [tab, setTab] = useState<Tab>(user.avatar ? 'upload' : 'generated');
    const [avatarValue, setAvatarValue] = useState<AvatarValue>(() =>
        parseSeed(user.avatar_seed, user.name),
    );
    const [savingAvatar, setSavingAvatar] = useState(false);
    const [deleting, setDeleting] = useState(false);
    const [cropFile, setCropFile] = useState<File | null>(null);
    const [cropUrl, setCropUrl] = useState<string | null>(null);
    const [zoom, setZoom] = useState(1);
    const [offset, setOffset] = useState({ x: 0, y: 0 });
    const [dragging, setDragging] = useState(false);
    const [cropError, setCropError] = useState<string | null>(null);
    const [cropSize, setCropSize] = useState({ width: 0, height: 0 });
    const cropViewport = useRef<HTMLDivElement>(null);
    const dragStart = useRef({ x: 0, y: 0, offsetX: 0, offsetY: 0 });
    const pendingCrop = useRef<{
        file: File;
        helpers: UploadHelpers;
        resolve: () => void;
        reject: (error: Error) => void;
    } | null>(null);

    useEffect(() => {
        setAvatarValue(parseSeed(user.avatar_seed, user.name));
    }, [user.avatar_seed, user.name]);

    useEffect(() => {
        if (!cropFile) {
            setCropUrl(null);
            return;
        }

        const url = URL.createObjectURL(cropFile);
        setCropUrl(url);

        return () => URL.revokeObjectURL(url);
    }, [cropFile]);

    const selectPhoto = (file: File) => {
        setCropError(null);
        setZoom(1);
        setOffset({ x: 0, y: 0 });
        setCropFile(file);
    };

    const saveCrop = async (file: File, helpers: UploadHelpers) => {
        try {
            const image = await loadImage(file);
            const viewport = cropViewport.current;

            if (!viewport) {
                throw new Error('Area crop tidak tersedia.');
            }

            const size = viewport.clientWidth;
            if (!size) throw new Error('Area crop tidak tersedia.');
            const baseScale =
                size / Math.min(image.naturalWidth, image.naturalHeight);
            const sourceSize = size / (baseScale * zoom);
            const sx = Math.max(
                0,
                Math.min(
                    image.naturalWidth - sourceSize,
                    (image.naturalWidth - sourceSize) / 2 -
                        offset.x / (baseScale * zoom),
                ),
            );
            const sy = Math.max(
                0,
                Math.min(
                    image.naturalHeight - sourceSize,
                    (image.naturalHeight - sourceSize) / 2 -
                        offset.y / (baseScale * zoom),
                ),
            );
            const canvas = document.createElement('canvas');
            canvas.width = MAX_EDGE;
            canvas.height = MAX_EDGE;
            const context = canvas.getContext('2d');

            if (!context) {
                throw new Error('Browser tidak dapat memproses crop foto.');
            }

            context.drawImage(
                image,
                sx,
                sy,
                sourceSize,
                sourceSize,
                0,
                0,
                MAX_EDGE,
                MAX_EDGE,
            );
            const blob = await canvasBlob(canvas, 'image/webp', 0.82);

            if (!blob) {
                throw new Error('Crop foto gagal diproses.');
            }

            const cropped = new File([blob], 'foto-profil.webp', {
                type: 'image/webp',
            });
            await uploadPhoto(cropped, helpers);
            setCropFile(null);
            setCropUrl(null);
        } catch (error) {
            setCropError(
                error instanceof Error ? error.message : 'Crop foto gagal.',
            );
            throw error;
        }
    };

    const queueCrop = (file: File, helpers: UploadHelpers) => {
        return new Promise<void>((resolve, reject) => {
            const abort = () => {
                if (pendingCrop.current?.file === file) {
                    pendingCrop.current = null;
                    setCropFile(null);
                }
                reject(new DOMException('Upload cancelled', 'AbortError'));
            };
            helpers.signal.addEventListener('abort', abort, { once: true });
            pendingCrop.current = {
                file,
                helpers,
                resolve: () => {
                    helpers.signal.removeEventListener('abort', abort);
                    resolve();
                },
                reject: (error) => {
                    helpers.signal.removeEventListener('abort', abort);
                    reject(error);
                },
            };
            selectPhoto(file);
        });
    };

    const confirmCrop = async () => {
        const pending = pendingCrop.current;
        if (!pending) return;

        try {
            await saveCrop(pending.file, pending.helpers);
            pending.resolve();
            pendingCrop.current = null;
        } catch (error) {
            pending.reject(
                error instanceof Error ? error : new Error('Crop foto gagal.'),
            );
            pendingCrop.current = null;
        }
    };

    const cancelCrop = () => {
        const pending = pendingCrop.current;
        pending?.reject(new DOMException('Upload cancelled', 'AbortError'));
        pendingCrop.current = null;
        setCropFile(null);
    };

    const handlePointerDown = (event: PointerEvent<HTMLDivElement>) => {
        event.currentTarget.setPointerCapture(event.pointerId);
        dragStart.current = {
            x: event.clientX,
            y: event.clientY,
            offsetX: offset.x,
            offsetY: offset.y,
        };
        setDragging(true);
    };

    const handlePointerMove = (event: PointerEvent<HTMLDivElement>) => {
        if (!dragging) return;
        const viewport = cropViewport.current;
        if (!viewport) return;
        const size = viewport.clientWidth;
        const image = event.currentTarget.querySelector('img');
        if (!image) return;
        const baseScale =
            size / Math.min(image.naturalWidth, image.naturalHeight);
        const renderedWidth = image.naturalWidth * baseScale * zoom;
        const renderedHeight = image.naturalHeight * baseScale * zoom;
        const limitX = Math.max(0, (renderedWidth - size) / 2);
        const limitY = Math.max(0, (renderedHeight - size) / 2);
        setOffset({
            x: Math.max(
                -limitX,
                Math.min(
                    limitX,
                    dragStart.current.offsetX +
                        event.clientX -
                        dragStart.current.x,
                ),
            ),
            y: Math.max(
                -limitY,
                Math.min(
                    limitY,
                    dragStart.current.offsetY +
                        event.clientY -
                        dragStart.current.y,
                ),
            ),
        });
    };

    const uploadPhoto = async (file: File, helpers: UploadHelpers) => {
        const compressed = await compressImage(file);

        if (helpers.signal.aborted) {
            throw new DOMException('Upload cancelled', 'AbortError');
        }

        helpers.onProgress(30);

        await new Promise<void>((resolve, reject) => {
            let settled = false;

            router.post(
                PHOTO_URL,
                { photo: compressed },
                {
                    forceFormData: true,
                    preserveScroll: true,
                    onProgress: (event) => {
                        if (!helpers.signal.aborted) {
                            helpers.onProgress(
                                30 + (event?.percentage ?? 0) * 0.7,
                            );
                        }
                    },
                    onSuccess: () => {
                        settled = true;
                        resolve();
                    },
                    onError: (errors) => {
                        settled = true;
                        reject(
                            new Error(
                                errors.photo ?? 'Unggahan gagal. Coba lagi.',
                            ),
                        );
                    },
                    onFinish: () => {
                        if (!settled) {
                            settled = true;
                            reject(new Error('Unggahan gagal. Coba lagi.'));
                        }
                    },
                },
            );
        });
    };

    const tabs: { id: Tab; label: string }[] = [
        { id: 'generated', label: 'Avatar' },
        { id: 'upload', label: 'Unggah foto' },
    ];

    return (
        <div className="space-y-4">
            <div
                aria-label="Jenis foto profil"
                className="flex rounded-full bg-muted p-1"
                role="group"
            >
                {tabs.map((item) => (
                    <button
                        aria-pressed={tab === item.id}
                        className={cn(
                            'flex-1 rounded-full px-3 py-1.5 text-sm font-medium transition-colors',
                            tab === item.id
                                ? 'bg-background text-foreground shadow-xs'
                                : 'text-muted-foreground hover:text-foreground',
                        )}
                        key={item.id}
                        onClick={() => setTab(item.id)}
                        type="button"
                    >
                        {item.label}
                    </button>
                ))}
            </div>

            {tab === 'generated' ? (
                <div className="space-y-3">
                    <fieldset
                        className="m-0 min-w-0 border-0 p-0"
                        disabled={savingAvatar}
                    >
                        <AvatarPicker
                            description="Dibuat otomatis dari namamu. Putar koinnya atau acak untuk memilih wajah."
                            hideDisplayName
                            onChange={(value) =>
                                setAvatarValue({
                                    displayName: value.displayName,
                                    variant: value.variant,
                                })
                            }
                            onComplete={(value) => {
                                setSavingAvatar(true);
                                router.post(
                                    AVATAR_URL,
                                    { avatar_seed: value.seed },
                                    {
                                        preserveScroll: true,
                                        onFinish: () => setSavingAvatar(false),
                                    },
                                );
                            }}
                            submitLabel={
                                savingAvatar ? 'Menyimpan...' : 'Simpan avatar'
                            }
                            title="Avatar kamu"
                            value={avatarValue}
                        />
                    </fieldset>
                    {user.avatar_seed && (
                        <Button
                            className="text-destructive"
                            disabled={deleting}
                            onClick={() => {
                                setDeleting(true);
                                router.delete(AVATAR_URL, {
                                    preserveScroll: true,
                                    onFinish: () => setDeleting(false),
                                });
                            }}
                            type="button"
                            variant="ghost"
                        >
                            <Trash className="size-4" />
                            Hapus avatar generated
                        </Button>
                    )}
                </div>
            ) : (
                <div className="space-y-3">
                    <FileUpload
                        acceptedFileTypes={ACCEPTED_TYPES}
                        className="max-w-none"
                        maxFileSize={MAX_ORIGINAL_SIZE}
                        maxFiles={1}
                        multiple={false}
                        onUpload={queueCrop}
                        onFileRemove={() => {
                            pendingCrop.current?.reject(
                                new DOMException(
                                    'Upload cancelled',
                                    'AbortError',
                                ),
                            );
                            pendingCrop.current = null;
                            setCropFile(null);
                        }}
                    />
                    {cropFile && cropUrl && (
                        <div className="space-y-3 rounded-lg border p-3">
                            <div className="flex items-center justify-between gap-3">
                                <h3 className="text-sm font-medium">
                                    Potong foto
                                </h3>
                                <Button
                                    aria-label="Batal crop"
                                    onClick={cancelCrop}
                                    size="icon"
                                    type="button"
                                    variant="ghost"
                                >
                                    <Xmark className="size-4" />
                                </Button>
                            </div>
                            <div
                                aria-label="Geser foto untuk mengatur crop persegi"
                                className="relative mx-auto aspect-square w-full max-w-64 cursor-grab touch-none overflow-hidden rounded-md bg-black active:cursor-grabbing"
                                onPointerDown={handlePointerDown}
                                onPointerMove={handlePointerMove}
                                onPointerUp={() => setDragging(false)}
                                onPointerCancel={() => setDragging(false)}
                                ref={cropViewport}
                                role="application"
                            >
                                <img
                                    alt="Pratinjau crop foto profil"
                                    className="pointer-events-none absolute top-1/2 left-1/2 max-w-none select-none"
                                    draggable={false}
                                    onLoad={(event) => {
                                        const size =
                                            cropViewport.current?.clientWidth ??
                                            0;
                                        const image = event.currentTarget;
                                        const scale =
                                            size /
                                            Math.min(
                                                image.naturalWidth,
                                                image.naturalHeight,
                                            );
                                        setCropSize({
                                            width: image.naturalWidth * scale,
                                            height: image.naturalHeight * scale,
                                        });
                                    }}
                                    src={cropUrl}
                                    style={{
                                        width: cropSize.width,
                                        height: cropSize.height,
                                        transform: `translate(calc(-50% + ${offset.x}px), calc(-50% + ${offset.y}px)) scale(${zoom})`,
                                    }}
                                />
                                <div
                                    aria-hidden="true"
                                    className="pointer-events-none absolute inset-0 border border-white/70"
                                />
                            </div>
                            <label className="grid gap-2 text-sm">
                                <span>Perbesar foto</span>
                                <input
                                    aria-label="Perbesar foto"
                                    max="3"
                                    min="1"
                                    onChange={(event) => {
                                        const value = Number(
                                            event.target.value,
                                        );
                                        setZoom(value);
                                        const size =
                                            cropViewport.current?.clientWidth ??
                                            0;
                                        const image =
                                            cropViewport.current?.querySelector(
                                                'img',
                                            );
                                        if (!image || !size) return;
                                        const scale =
                                            size /
                                            Math.min(
                                                image.naturalWidth,
                                                image.naturalHeight,
                                            );
                                        const limitX = Math.max(
                                            0,
                                            (image.naturalWidth *
                                                scale *
                                                value -
                                                size) /
                                                2,
                                        );
                                        const limitY = Math.max(
                                            0,
                                            (image.naturalHeight *
                                                scale *
                                                value -
                                                size) /
                                                2,
                                        );
                                        setOffset((current) => ({
                                            x: Math.max(
                                                -limitX,
                                                Math.min(limitX, current.x),
                                            ),
                                            y: Math.max(
                                                -limitY,
                                                Math.min(limitY, current.y),
                                            ),
                                        }));
                                    }}
                                    step="0.01"
                                    type="range"
                                    value={zoom}
                                />
                            </label>
                            {cropError && (
                                <p
                                    role="alert"
                                    className="text-sm text-destructive"
                                >
                                    {cropError}
                                </p>
                            )}
                            <Button
                                className="w-full"
                                onClick={confirmCrop}
                                type="button"
                                variant="secondary"
                            >
                                <Check className="size-4" />
                                Gunakan crop & unggah
                            </Button>
                        </div>
                    )}
                    <p className="text-xs text-muted-foreground">
                        JPG, PNG, WebP, GIF, BMP, atau AVIF. Foto otomatis
                        dikompresi (maks 1024px, WebP) sebelum diunggah.
                    </p>
                    {user.avatar && (
                        <Button
                            className="text-destructive"
                            disabled={deleting}
                            onClick={() => {
                                setDeleting(true);
                                router.delete(PHOTO_URL, {
                                    preserveScroll: true,
                                    onFinish: () => setDeleting(false),
                                });
                            }}
                            type="button"
                            variant="ghost"
                        >
                            <Trash className="size-4" />
                            Hapus foto
                        </Button>
                    )}
                </div>
            )}
        </div>
    );
}
