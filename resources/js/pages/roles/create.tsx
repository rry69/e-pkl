import { Head } from '@inertiajs/react';
import { RoleForm, type PermissionGroups } from '@/components/role-form';

type Props = {
    permissionGroups: PermissionGroups;
    canManageSensitive?: boolean;
    sensitivePermissions?: string[];
};

export default function RolesCreate({
    permissionGroups,
    canManageSensitive = true,
    sensitivePermissions = [],
}: Props) {
    return (
        <>
            <Head title="Tambah peran" />

            <div className="flex flex-1 flex-col gap-6 p-4">
                <div>
                    <h1 className="text-2xl font-semibold tracking-tight">
                        Tambah peran
                    </h1>
                    <p className="text-sm text-muted-foreground">
                        Pilih hak akses yang melekat pada peran ini.
                    </p>
                </div>

                <RoleForm
                    permissionGroups={permissionGroups}
                    canManageSensitive={canManageSensitive}
                    sensitivePermissions={sensitivePermissions}
                />
            </div>
        </>
    );
}

RolesCreate.layout = {
    breadcrumbs: [
        {
            title: 'Peran & Hak Akses',
            href: '/roles',
        },
        {
            title: 'Tambah',
            href: '/roles/create',
        },
    ],
};
