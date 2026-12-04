import { useCallback, useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import { Check, LocateFixed, MapPin, Search } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import 'leaflet/dist/leaflet.css';

type Props = {
    latitude: number;
    longitude: number;
    autoLocate?: boolean;
    onChange: (latitude: number, longitude: number) => void;
};

const pinIcon = L.divIcon({
    className: '',
    html: '<svg xmlns="http://www.w3.org/2000/svg" width="30" height="30" viewBox="0 0 24 24" fill="#dc2626" stroke="#ffffff" stroke-width="1.5"><path d="M12 2a7 7 0 0 0-7 7c0 5 7 13 7 13s7-8 7-13a7 7 0 0 0-7-7Z"/><circle cx="12" cy="9" r="2.5" fill="#ffffff" stroke="none"/></svg>',
    iconSize: [30, 30],
    iconAnchor: [15, 29],
});

export default function PlaceLocationMap({
    latitude,
    longitude,
    autoLocate = false,
    onChange,
}: Props) {
    const containerRef = useRef<HTMLDivElement>(null);
    const mapRef = useRef<L.Map | null>(null);
    const markerRef = useRef<L.Marker | null>(null);
    const onChangeRef = useRef(onChange);
    const lastEmitted = useRef<{ latitude: number; longitude: number } | null>(
        null,
    );
    const initial = useRef({ latitude, longitude });
    const userPicked = useRef(false);
    const [query, setQuery] = useState('');
    const [status, setStatus] = useState<string | null>(null);
    const [pending, setPending] = useState(false);
    const pendingRef = useRef(false);

    onChangeRef.current = onChange;

    const pick = useCallback((lat: number, lng: number) => {
        const picked = {
            latitude: Number(lat.toFixed(7)),
            longitude: Number(lng.toFixed(7)),
        };
        lastEmitted.current = picked;
        markerRef.current?.setLatLng([picked.latitude, picked.longitude]);
        markerRef.current?.dragging?.enable();
        pendingRef.current = false;
        setPending(false);
        onChangeRef.current(picked.latitude, picked.longitude);
    }, []);

    const goTo = useCallback(
        (lat: number, lng: number) => {
            pick(lat, lng);
            mapRef.current?.setView([lat, lng], 17);
        },
        [pick],
    );

    const locate = useCallback(() => {
        if (!navigator.geolocation) {
            setStatus('Browser tidak mendukung deteksi lokasi.');
            return;
        }

        setStatus('Mendeteksi lokasi Anda...');
        userPicked.current = false;
        navigator.geolocation.getCurrentPosition(
            (position) => {
                // Skip if the user already picked a spot while GPS was resolving.
                if (!userPicked.current) {
                    goTo(position.coords.latitude, position.coords.longitude);
                }
                if (!pendingRef.current) {
                    setStatus(null);
                }
            },
            () =>
                setStatus(
                    'Lokasi tidak tersedia. Izinkan akses lokasi di browser atau cari secara manual.',
                ),
            { enableHighAccuracy: true, timeout: 10000 },
        );
    }, [goTo]);

    const markCenter = useCallback(() => {
        const center = mapRef.current?.getCenter();

        if (!center) {
            return;
        }

        userPicked.current = true;
        pendingRef.current = true;
        setPending(true);
        const latitude = Number(center.lat.toFixed(7));
        const longitude = Number(center.lng.toFixed(7));
        markerRef.current?.setLatLng([latitude, longitude]);
        markerRef.current?.dragging?.disable();
        setStatus(
            `Titik di tengah peta: ${latitude}, ${longitude}. Geser/zoom peta (pin tetap di tengah), lalu tekan "Konfirmasi titik".`,
        );
    }, []);

    const confirmPoint = useCallback(() => {
        const center = mapRef.current?.getCenter();

        if (!center) {
            return;
        }

        pick(center.lat, center.lng);
        setStatus(null);
    }, [pick]);

    const cancelMark = useCallback(() => {
        const last = lastEmitted.current;
        if (last) {
            markerRef.current?.setLatLng([last.latitude, last.longitude]);
        }
        markerRef.current?.dragging?.enable();
        pendingRef.current = false;
        setPending(false);
        setStatus(null);
    }, []);

    // shortcut: Nominatim publik untuk pencarian alamat; batasi ~1 permintaan/detik dan ganti penyedia bila trafik naik.
    const search = useCallback(async () => {
        const keyword = query.trim();

        if (keyword === '') {
            return;
        }

        setStatus('Mencari lokasi...');

        try {
            const response = await fetch(
                `https://nominatim.openstreetmap.org/search?format=jsonv2&limit=1&accept-language=id&q=${encodeURIComponent(keyword)}`,
            );
            const results = (await response.json()) as Array<{
                lat: string;
                lon: string;
            }>;

            if (!Array.isArray(results) || results.length === 0) {
                setStatus('Lokasi tidak ditemukan. Coba kata kunci lain.');
                return;
            }

            goTo(Number(results[0].lat), Number(results[0].lon));
            setStatus(null);
        } catch {
            setStatus('Pencarian gagal. Periksa koneksi internet.');
        }
    }, [goTo, query]);

    useEffect(() => {
        if (!containerRef.current) {
            return;
        }

        const start = initial.current;
        const map = L.map(containerRef.current).setView(
            [start.latitude, start.longitude],
            16,
        );

        L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
            maxZoom: 19,
            attribution:
                '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
        }).addTo(map);

        const marker = L.marker([start.latitude, start.longitude], {
            icon: pinIcon,
            draggable: true,
        }).addTo(map);

        map.on('click', (event: L.LeafletMouseEvent) => {
            if (pendingRef.current) {
                return;
            }

            userPicked.current = true;
            pick(event.latlng.lat, event.latlng.lng);
        });

        marker.on('dragend', () => {
            if (pendingRef.current) {
                return;
            }

            userPicked.current = true;
            const { lat, lng } = marker.getLatLng();
            pick(lat, lng);
        });

        // While marking manually, the pin stays fixed at the map center.
        map.on('move', () => {
            if (pendingRef.current) {
                marker.setLatLng(map.getCenter());
            }
        });

        map.on('moveend', () => {
            if (!pendingRef.current) {
                return;
            }

            const center = map.getCenter();
            setStatus(
                `Titik di tengah peta: ${center.lat.toFixed(7)}, ${center.lng.toFixed(7)}. Tekan "Konfirmasi titik" untuk menyimpan.`,
            );
        });

        // Dialog animates open; Leaflet needs a size recalc once layout settles.
        const frame = requestAnimationFrame(() => map.invalidateSize());

        mapRef.current = map;
        markerRef.current = marker;

        if (autoLocate) {
            locate();
        }

        return () => {
            cancelAnimationFrame(frame);
            map.remove();
            mapRef.current = null;
            markerRef.current = null;
        };
    }, [autoLocate, locate, pick]);

    useEffect(() => {
        if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) {
            return;
        }

        const last = lastEmitted.current;

        if (last?.latitude === latitude && last.longitude === longitude) {
            return;
        }

        mapRef.current?.setView([latitude, longitude]);
        markerRef.current?.setLatLng([latitude, longitude]);
    }, [latitude, longitude]);

    return (
        <div className="space-y-2">
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                <div className="relative min-w-0 flex-1">
                    <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
                    <Input
                        value={query}
                        onChange={(e) => setQuery(e.target.value)}
                        onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                                e.preventDefault();
                                void search();
                            }
                        }}
                        placeholder="Cari lokasi, mis. SMK Negeri 1 Bandung"
                        className="h-9 pr-14 pl-9 text-sm"
                    />
                    <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        onClick={() => void search()}
                        disabled={query.trim() === ''}
                        className="absolute top-1/2 right-1 h-7 -translate-y-1/2 px-2 text-xs font-medium text-muted-foreground hover:text-foreground disabled:opacity-40"
                    >
                        Cari
                    </Button>
                </div>

                <div className="flex shrink-0 items-center gap-2">
                    <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={locate}
                        className="h-9 flex-1 gap-1.5 text-xs sm:flex-initial"
                    >
                        <LocateFixed className="size-3.5" />
                        Lokasi saya
                    </Button>
                    {pending ? (
                        <div className="flex flex-1 items-center gap-1.5 sm:flex-initial">
                            <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                onClick={cancelMark}
                                className="h-9 px-2 text-xs text-muted-foreground hover:text-foreground"
                            >
                                Batal
                            </Button>
                            <Button
                                type="button"
                                size="sm"
                                onClick={confirmPoint}
                                className="h-9 gap-1.5 text-xs"
                            >
                                <Check className="size-3.5" />
                                Konfirmasi titik
                            </Button>
                        </div>
                    ) : (
                        <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={markCenter}
                            className="h-9 flex-1 gap-1.5 text-xs sm:flex-initial"
                        >
                            <MapPin className="size-3.5" />
                            Tandai titik ini
                        </Button>
                    )}
                </div>
            </div>

            <div
                ref={containerRef}
                className="h-64 w-full overflow-hidden rounded-md border"
            />

            <p className="text-xs text-muted-foreground">
                {status ??
                    'Geser peta lalu tekan "Tandai titik ini": pin mengikuti tengah peta, tekan "Konfirmasi titik" untuk menyimpan. Bisa juga klik peta atau geser pin.'}
            </p>
        </div>
    );
}
