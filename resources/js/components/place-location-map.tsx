import { useCallback, useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import {
    Check,
    LocateFixed,
    MapPin,
    Navigation,
    Search,
    TestTube2,
    X,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import 'leaflet/dist/leaflet.css';

type Props = {
    latitude: number;
    longitude: number;
    radius_m?: number;
    autoLocate?: boolean;
    onChange: (latitude: number, longitude: number) => void;
};

const pinIcon = L.divIcon({
    className: '',
    html: '<svg xmlns="http://www.w3.org/2000/svg" width="30" height="30" viewBox="0 0 24 24" fill="#dc2626" stroke="#ffffff" stroke-width="1.5"><path d="M12 2a7 7 0 0 0-7 7c0 5 7 13 7 13s7-8 7-13a7 7 0 0 0-7-7Z"/><circle cx="12" cy="9" r="2.5" fill="#ffffff" stroke="none"/></svg>',
    iconSize: [30, 30],
    iconAnchor: [15, 29],
});

const testPinIcon = L.divIcon({
    className: '',
    html: '<svg xmlns="http://www.w3.org/2000/svg" width="28" height="28" viewBox="0 0 24 24" fill="#2563eb" stroke="#ffffff" stroke-width="1.5"><path d="M12 2a7 7 0 0 0-7 7c0 5 7 13 7 13s7-8 7-13a7 7 0 0 0-7-7Z"/><circle cx="12" cy="9" r="2.5" fill="#ffffff" stroke="none"/></svg>',
    iconSize: [28, 28],
    iconAnchor: [14, 27],
});

export default function PlaceLocationMap({
    latitude,
    longitude,
    radius_m = 100,
    autoLocate = false,
    onChange,
}: Props) {
    const containerRef = useRef<HTMLDivElement>(null);
    const mapRef = useRef<L.Map | null>(null);
    const markerRef = useRef<L.Marker | null>(null);
    const circleRef = useRef<L.Circle | null>(null);
    const testMarkerRef = useRef<L.Marker | null>(null);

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

    const [isTestingRadius, setIsTestingRadius] = useState(false);
    const isTestingRef = useRef(false);
    const [testResult, setTestResult] = useState<{
        distance: number;
        inRadius: boolean;
        lat: number;
        lng: number;
    } | null>(null);

    onChangeRef.current = onChange;
    isTestingRef.current = isTestingRadius;

    const pick = useCallback((lat: number, lng: number) => {
        const picked = {
            latitude: Number(lat.toFixed(7)),
            longitude: Number(lng.toFixed(7)),
        };
        lastEmitted.current = picked;
        markerRef.current?.setLatLng([picked.latitude, picked.longitude]);
        circleRef.current?.setLatLng([picked.latitude, picked.longitude]);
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

    const runRadiusTestAt = useCallback(
        (testLat: number, testLng: number) => {
            if (!mapRef.current) return;
            const currentCenter =
                markerRef.current?.getLatLng() ?? L.latLng(latitude, longitude);
            const dist = Math.round(
                currentCenter.distanceTo(L.latLng(testLat, testLng)),
            );
            const within = dist <= radius_m;

            if (!testMarkerRef.current) {
                testMarkerRef.current = L.marker([testLat, testLng], {
                    icon: testPinIcon,
                    draggable: false,
                }).addTo(mapRef.current);
            } else {
                testMarkerRef.current.setLatLng([testLat, testLng]);
            }

            setTestResult({
                distance: dist,
                inRadius: within,
                lat: Number(testLat.toFixed(7)),
                lng: Number(testLng.toFixed(7)),
            });
        },
        [latitude, longitude, radius_m],
    );

    const testCurrentGps = useCallback(() => {
        if (!navigator.geolocation) {
            setStatus('Browser tidak mendukung deteksi lokasi.');
            return;
        }

        setStatus('Mengambil koordinat GPS Anda untuk simulasi...');
        navigator.geolocation.getCurrentPosition(
            (pos) => {
                setStatus(null);
                runRadiusTestAt(pos.coords.latitude, pos.coords.longitude);
            },
            () =>
                setStatus(
                    'Gagal membaca GPS perangkat untuk pengujian radius.',
                ),
            { enableHighAccuracy: true, timeout: 10000 },
        );
    }, [runRadiusTestAt]);

    const locate = useCallback(() => {
        if (!navigator.geolocation) {
            setStatus('Browser tidak mendukung deteksi lokasi.');
            return;
        }

        setStatus('Mendeteksi lokasi Anda...');
        userPicked.current = false;
        navigator.geolocation.getCurrentPosition(
            (position) => {
                if (!userPicked.current) {
                    goTo(position.coords.latitude, position.coords.longitude);
                }
                if (!pendingRef.current) {
                    setStatus(null);
                }
            },
            () =>
                setStatus(
                    'Lokasi tidak tersedia. Izinkan akses lokasi di browser atau cari manual.',
                ),
            { enableHighAccuracy: true, timeout: 10000 },
        );
    }, [goTo]);

    const markCenter = useCallback(() => {
        const center = mapRef.current?.getCenter();
        if (!center) return;

        userPicked.current = true;
        pendingRef.current = true;
        setPending(true);
        const lat = Number(center.lat.toFixed(7));
        const lng = Number(center.lng.toFixed(7));
        markerRef.current?.setLatLng([lat, lng]);
        circleRef.current?.setLatLng([lat, lng]);
        markerRef.current?.dragging?.disable();
        setStatus(
            `Titik di tengah peta: ${lat}, ${lng}. Geser/zoom peta, lalu tekan "Konfirmasi titik".`,
        );
    }, []);

    const confirmPoint = useCallback(() => {
        const center = mapRef.current?.getCenter();
        if (!center) return;
        pick(center.lat, center.lng);
        setStatus(null);
    }, [pick]);

    const cancelMark = useCallback(() => {
        const last = lastEmitted.current;
        if (last) {
            markerRef.current?.setLatLng([last.latitude, last.longitude]);
            circleRef.current?.setLatLng([last.latitude, last.longitude]);
        }
        markerRef.current?.dragging?.enable();
        pendingRef.current = false;
        setPending(false);
        setStatus(null);
    }, []);

    const search = useCallback(async () => {
        const keyword = query.trim();
        if (keyword === '') return;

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
        if (!containerRef.current) return;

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

        const circle = L.circle([start.latitude, start.longitude], {
            radius: radius_m > 0 ? radius_m : 100,
            color: '#2563eb',
            fillColor: '#3b82f6',
            fillOpacity: 0.15,
            weight: 2,
        }).addTo(map);

        const marker = L.marker([start.latitude, start.longitude], {
            icon: pinIcon,
            draggable: true,
        }).addTo(map);

        map.on('click', (event: L.LeafletMouseEvent) => {
            if (pendingRef.current) return;
            if (isTestingRef.current) {
                runRadiusTestAt(event.latlng.lat, event.latlng.lng);
                return;
            }
            userPicked.current = true;
            pick(event.latlng.lat, event.latlng.lng);
        });

        marker.on('dragend', () => {
            if (pendingRef.current) return;
            userPicked.current = true;
            const { lat, lng } = marker.getLatLng();
            pick(lat, lng);
        });

        map.on('move', () => {
            if (pendingRef.current) {
                marker.setLatLng(map.getCenter());
                circle.setLatLng(map.getCenter());
            }
        });

        map.on('moveend', () => {
            if (!pendingRef.current) return;
            const center = map.getCenter();
            setStatus(
                `Titik di tengah peta: ${center.lat.toFixed(7)}, ${center.lng.toFixed(7)}. Tekan "Konfirmasi titik" untuk menyimpan.`,
            );
        });

        const frame = requestAnimationFrame(() => map.invalidateSize());

        mapRef.current = map;
        markerRef.current = marker;
        circleRef.current = circle;

        if (autoLocate) {
            locate();
        }

        return () => {
            cancelAnimationFrame(frame);
            if (testMarkerRef.current) {
                testMarkerRef.current.remove();
                testMarkerRef.current = null;
            }
            map.remove();
            mapRef.current = null;
            markerRef.current = null;
            circleRef.current = null;
        };
    }, [autoLocate, locate, pick, radius_m, runRadiusTestAt]);

    useEffect(() => {
        if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) return;
        const last = lastEmitted.current;
        if (last?.latitude === latitude && last.longitude === longitude) return;

        mapRef.current?.setView([latitude, longitude]);
        markerRef.current?.setLatLng([latitude, longitude]);
        circleRef.current?.setLatLng([latitude, longitude]);
    }, [latitude, longitude]);

    useEffect(() => {
        if (circleRef.current && Number.isFinite(radius_m) && radius_m > 0) {
            circleRef.current.setRadius(radius_m);
        }
    }, [radius_m]);

    const toggleTesting = () => {
        if (isTestingRadius) {
            setIsTestingRadius(false);
            if (testMarkerRef.current) {
                testMarkerRef.current.remove();
                testMarkerRef.current = null;
            }
            setTestResult(null);
        } else {
            setIsTestingRadius(true);
            setPending(false);
        }
    };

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
                        placeholder="Cari lokasi kantor/industri..."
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

                <div className="flex shrink-0 items-center gap-1.5">
                    <Button
                        type="button"
                        variant={isTestingRadius ? 'default' : 'outline'}
                        size="sm"
                        onClick={toggleTesting}
                        className="h-9 gap-1.5 text-xs"
                        title="Simulasi titik kehadiran siswa terhadap radius kantor"
                    >
                        <TestTube2 className="size-3.5" />
                        {isTestingRadius ? 'Selesai Uji' : 'Uji Radius'}
                    </Button>

                    <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={locate}
                        className="h-9 gap-1.5 text-xs"
                    >
                        <LocateFixed className="size-3.5" />
                        Lokasi saya
                    </Button>

                    {pending ? (
                        <div className="flex items-center gap-1.5">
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
                                Simpan titik
                            </Button>
                        </div>
                    ) : (
                        <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={markCenter}
                            className="h-9 gap-1.5 text-xs"
                        >
                            <MapPin className="size-3.5" />
                            Tandai tengah
                        </Button>
                    )}
                </div>
            </div>

            {isTestingRadius && (
                <div className="flex flex-col gap-2 rounded-lg border border-sky-500/30 bg-sky-500/10 p-2.5 text-xs text-sky-900 sm:flex-row sm:items-center sm:justify-between dark:text-sky-200">
                    <div className="flex items-center gap-2">
                        <Navigation className="size-4 shrink-0 text-sky-600" />
                        <span>
                            <strong>Mode Uji Radius Aktif:</strong> Klik
                            sembarang titik di peta untuk menguji apakah absensi
                            siswa akan valid.
                        </span>
                    </div>
                    <div className="flex items-center gap-2">
                        <Button
                            type="button"
                            size="sm"
                            variant="secondary"
                            onClick={testCurrentGps}
                            className="h-7 gap-1 px-2 text-xs"
                        >
                            Uji Posisi GPS Saya
                        </Button>
                        <Button
                            type="button"
                            size="icon"
                            variant="ghost"
                            onClick={toggleTesting}
                            className="size-7"
                        >
                            <X className="size-3.5" />
                        </Button>
                    </div>
                </div>
            )}

            {testResult && (
                <div
                    className={`flex items-center justify-between rounded-lg border p-2.5 text-xs font-medium ${
                        testResult.inRadius
                            ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-800 dark:text-emerald-200'
                            : 'border-rose-500/30 bg-rose-500/10 text-rose-800 dark:text-rose-200'
                    }`}
                >
                    <div className="flex items-center gap-2">
                        <div
                            className={`size-2.5 rounded-full ${
                                testResult.inRadius
                                    ? 'bg-emerald-500'
                                    : 'bg-rose-500'
                            }`}
                        />
                        <span>
                            {testResult.inRadius
                                ? `✅ VALID: Titik simulasi berada dalam radius absensi (${testResult.distance} m dari kantor, toleransi ${radius_m} m).`
                                : `❌ DITOLAK: Titik simulasi di luar radius (${testResult.distance} m dari kantor, melebihi batas ${testResult.distance - radius_m} m).`}
                        </span>
                    </div>
                    <span className="font-mono text-[11px] opacity-80">
                        ({testResult.lat}, {testResult.lng})
                    </span>
                </div>
            )}

            <div
                ref={containerRef}
                className="h-64 w-full overflow-hidden rounded-md border"
            />

            <p className="text-xs text-muted-foreground">
                {status ??
                    `Lingkaran biru menampilkan toleransi radius absensi (${radius_m} meter). Geser pin merah untuk mengatur koordinat kantor.`}
            </p>
        </div>
    );
}
