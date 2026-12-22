import { Head } from '@inertiajs/react';
import { UserForm } from '@/components/user-form';
import type { UserRow } from '@/pages/users/index';

type Props = {
    user: UserRow;
    roles: { name: string; label: string }[];
    places: { id: number; name: string; is_active: boolean }[];
    isSelf: boolean;
};

export default function UsersEdit({ user, roles, places, isSelf }: Props) {
    return (
        <>
            <Head title="Ubah pengguna" />

            <div className="flex flex-1 flex-col gap-6 p-4">
                <div>
                    <h1 className="text-2xl font-semibold tracking-tight">
                        Ubah pengguna
                    </h1>
                    <p className="text-sm text-muted-foreground">
                        Perbarui data akun {user.username}.
                    </p>
                </div>

                <UserForm
                    user={user}
                    roles={roles}
                    places={places}
                    isSelf={isSelf}
                />
            </div>
        </>
    );
}

UsersEdit.layout = {
    breadcrumbs: [
        {
            title: 'Pengguna',
            href: '/users',
        },
        {
            title: 'Ubah',
            href: '/users',
        },
    ],
};
