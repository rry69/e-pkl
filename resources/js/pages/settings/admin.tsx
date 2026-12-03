import { Head, router } from '@inertiajs/react';
import Heading from '@/components/heading';
import { Label } from '@/components/ui/label';
import { SmoothSwitch } from '@/components/kokonutui/smooth-switch';

type Props = {
    settings: {
        auto_deactivate: boolean;
    };
};

export default function AdminSettings({ settings }: Props) {
    const handleToggleAutoDeactivate = (checked: boolean) => {
        router.patch(
            '/settings/admin',
            { auto_deactivate: checked },
            { preserveScroll: true }
        );
    };

    return (
        <>
            <Head title="Pengaturan Admin" />

            <h1 className="sr-only">Pengaturan Admin</h1>

            <div className="space-y-6">
                <Heading
                    variant="small"
                    title="Pengaturan Admin"
                    description="Kelola konfigurasi sistem dan perilaku modul."
                />

                <div className="rounded-xl border bg-card p-4 shadow-xs">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                        <div className="space-y-0.5">
                            <Label htmlFor="auto-deactivate-setting" className="text-sm font-medium cursor-pointer">
                                Otomatis Nonaktifkan Periode Lama
                            </Label>
                            <p className="text-xs text-muted-foreground">
                                Saat periode baru diaktifkan, periode yang sedang aktif akan otomatis dinonaktifkan.
                            </p>
                        </div>
                        <div className="flex items-center self-end sm:self-auto">
                            <SmoothSwitch
                                id="auto-deactivate-setting"
                                checked={settings.auto_deactivate}
                                onCheckedChange={handleToggleAutoDeactivate}
                            />
                        </div>
                    </div>
                </div>
            </div>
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
