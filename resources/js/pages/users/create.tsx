import { Head } from '@inertiajs/react';
import { UserForm } from '@/components/user-form';

type Props = {
    roles: { name: string; label: string }[];
    places: { id: number; name: string; is_active: boolean }[];
};

export default function UsersCreate({ roles, places }: Props) {
    return (
        <>
            <Head title="Tambah pengguna" />

            <div className="flex flex-1 flex-col gap-6 p-4">
                <div>
                    <h1 className="text-2xl font-semibold tracking-tight">
                        Tambah pengguna
                    </h1>
                    <p className="text-sm text-muted-foreground">
                        Password otomatis bersifat sementara; password manual
                        langsung bisa dipakai.
                    </p>
                </div>

                <UserForm roles={roles} places={places} />
            </div>
        </>
    );
}

UsersCreate.layout = {
    breadcrumbs: [
        {
            title: 'Pengguna',
            href: '/users',
        },
        {
            title: 'Tambah',
            href: '/users/create',
        },
    ],
};
