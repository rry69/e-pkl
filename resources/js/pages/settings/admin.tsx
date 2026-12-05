import { FormEvent } from 'react';
import { Head, useForm } from '@inertiajs/react';
import Heading from '@/components/heading';
import InputError from '@/components/input-error';
import { SmoothSwitch } from '@/components/kokonutui/smooth-switch';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

type Props = {
    settings: {
        auto_deactivate: boolean;
        work_days: number[];
        work_start: string;
        work_end: string;
        late_grace_minutes: number;
        max_accuracy_m: number;
        default_radius_m: number;
        holidays: string[];
    };
};

const DAYS = [
    { value: 1, label: 'Senin' },
    { value: 2, label: 'Selasa' },
    { value: 3, label: 'Rabu' },
    { value: 4, label: 'Kamis' },
    { value: 5, label: 'Jumat' },
    { value: 6, label: 'Sabtu' },
    { value: 7, label: 'Minggu' },
];

export default function AdminSettings({ settings }: Props) {
    const form = useForm({
        auto_deactivate: settings.auto_deactivate,
        work_days: settings.work_days,
        work_start: settings.work_start,
        work_end: settings.work_end,
        late_grace_minutes: settings.late_grace_minutes,
        max_accuracy_m: settings.max_accuracy_m,
        default_radius_m: settings.default_radius_m,
        holidays: settings.holidays.join('\n'),
    });

    const toggleDay = (day: number, checked: boolean) => {
        form.setData(
            'work_days',
            checked
                ? [...form.data.work_days, day].sort((a, b) => a - b)
                : form.data.work_days.filter((value) => value !== day),
        );
    };

    const submit = (event: FormEvent) => {
        event.preventDefault();

        form.transform((data) => ({
            ...data,
            holidays: data.holidays
                .split('\n')
                .map((line) => line.trim())
                .filter(Boolean),
        }));
        form.patch('/settings/admin', { preserveScroll: true });
    };

    return (
        <>
            <Head title="Pengaturan Admin" />

            <h1 className="sr-only">Pengaturan Admin</h1>

            <form onSubmit={submit} className="space-y-6">
                <Heading
                    variant="small"
                    title="Pengaturan Admin"
                    description="Kelola konfigurasi sistem dan perilaku modul."
                />

                <section className="rounded-xl border bg-card p-4 shadow-xs">
                    <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                        <div className="space-y-0.5">
                            <Label
                                htmlFor="auto-deactivate-setting"
                                className="cursor-pointer text-sm font-medium"
                            >
                                Otomatis Nonaktifkan Periode Lama
                            </Label>
                            <p className="text-xs text-muted-foreground">
                                Saat periode baru diaktifkan, periode yang
                                sedang aktif akan otomatis dinonaktifkan.
                            </p>
                        </div>
                        <SmoothSwitch
                            id="auto-deactivate-setting"
                            checked={form.data.auto_deactivate}
                            onCheckedChange={(checked) =>
                                form.setData('auto_deactivate', checked)
                            }
                        />
                    </div>
                </section>

                <section className="space-y-4 rounded-xl border bg-card p-4 shadow-xs">
                    <div>
                        <h2 className="text-sm font-semibold">
                            Hari Kerja Absensi
                        </h2>
                        <p className="text-xs text-muted-foreground">
                            Hari yang dipilih dihitung sebagai hari kerja.
                        </p>
                    </div>

                    <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                        {DAYS.map((day) => (
                            <div
                                key={day.value}
                                className="flex items-center gap-2"
                            >
                                <Checkbox
                                    id={`work-day-${day.value}`}
                                    checked={form.data.work_days.includes(
                                        day.value,
                                    )}
                                    onCheckedChange={(checked) =>
                                        toggleDay(day.value, checked === true)
                                    }
                                />
                                <Label
                                    htmlFor={`work-day-${day.value}`}
                                    className="cursor-pointer text-sm font-normal"
                                >
                                    {day.label}
                                </Label>
                            </div>
                        ))}
                    </div>

                    <InputError message={form.errors.work_days} />
                </section>

                <section className="space-y-4 rounded-xl border bg-card p-4 shadow-xs">
                    <div>
                        <h2 className="text-sm font-semibold">
                            Jam Kerja dan Toleransi
                        </h2>
                        <p className="text-xs text-muted-foreground">
                            Berlaku untuk check-in, batas terlambat, dan
                            akurasi GPS.
                        </p>
                    </div>

                    <div className="grid gap-4 sm:grid-cols-2">
                        <div className="grid gap-2">
                            <Label htmlFor="work-start">Jam mulai</Label>
                            <Input
                                id="work-start"
                                type="time"
                                value={form.data.work_start}
                                onChange={(event) =>
                                    form.setData('work_start', event.target.value)
                                }
                                required
                            />
                            <InputError message={form.errors.work_start} />
                        </div>

                        <div className="grid gap-2">
                            <Label htmlFor="work-end">Jam selesai</Label>
                            <Input
                                id="work-end"
                                type="time"
                                value={form.data.work_end}
                                onChange={(event) =>
                                    form.setData('work_end', event.target.value)
                                }
                                required
                            />
                            <InputError message={form.errors.work_end} />
                        </div>

                        <div className="grid gap-2">
                            <Label htmlFor="late-grace">
                                Toleransi terlambat (menit)
                            </Label>
                            <Input
                                id="late-grace"
                                type="number"
                                min={0}
                                max={120}
                                value={form.data.late_grace_minutes}
                                onChange={(event) =>
                                    form.setData(
                                        'late_grace_minutes',
                                        Number(event.target.value),
                                    )
                                }
                                required
                            />
                            <InputError
                                message={form.errors.late_grace_minutes}
                            />
                        </div>

                        <div className="grid gap-2">
                            <Label htmlFor="max-accuracy">
                                Akurasi GPS maksimal (meter)
                            </Label>
                            <Input
                                id="max-accuracy"
                                type="number"
                                min={1}
                                max={10000}
                                value={form.data.max_accuracy_m}
                                onChange={(event) =>
                                    form.setData(
                                        'max_accuracy_m',
                                        Number(event.target.value),
                                    )
                                }
                                required
                            />
                            <InputError
                                message={form.errors.max_accuracy_m}
                            />
                        </div>

                        <div className="grid gap-2">
                            <Label htmlFor="default-radius">
                                Radius default tempat magang (meter)
                            </Label>
                            <Input
                                id="default-radius"
                                type="number"
                                min={1}
                                max={10000}
                                value={form.data.default_radius_m}
                                onChange={(event) =>
                                    form.setData(
                                        'default_radius_m',
                                        Number(event.target.value),
                                    )
                                }
                                required
                            />
                            <InputError
                                message={form.errors.default_radius_m}
                            />
                        </div>
                    </div>
                </section>

                <section className="space-y-3 rounded-xl border bg-card p-4 shadow-xs">
                    <div>
                        <h2 className="text-sm font-semibold">Hari Libur</h2>
                        <p className="text-xs text-muted-foreground">
                            Satu tanggal per baris dengan format YYYY-MM-DD.
                        </p>
                    </div>

                    <textarea
                        id="holidays"
                        value={form.data.holidays}
                        onChange={(event) =>
                            form.setData('holidays', event.target.value)
                        }
                        rows={4}
                        placeholder="2026-12-25"
                        className="flex min-h-24 w-full rounded-md border border-input bg-transparent px-3 py-2 text-sm shadow-xs outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50"
                    />
                    <InputError message={form.errors.holidays} />
                </section>

                <div className="flex items-center gap-4">
                    <Button disabled={form.processing}>Simpan</Button>
                    {form.recentlySuccessful && (
                        <p className="text-sm text-muted-foreground">
                            Pengaturan tersimpan.
                        </p>
                    )}
                </div>
            </form>
        </>
    );
}

AdminSettings.layout = {
    breadcrumbs: [
        {
            title: 'Pengaturan Admin',
            href: '/settings/admin',
        },
    ],
};
