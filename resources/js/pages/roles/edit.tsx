import { Head } from '@inertiajs/react';
import {
    RoleForm,
    type PermissionGroups,
    type RoleDetail,
} from '@/components/role-form';

type Props = {
    role: RoleDetail;
    permissionGroups: PermissionGroups;
    locked: boolean;
    canManageSensitive?: boolean;
    sensitivePermissions?: string[];
};

export default function RolesEdit({
    role,
    permissionGroups,
    locked,
    canManageSensitive = true,
    sensitivePermissions = [],
}: Props) {
    return (
        <>
            <Head title="Ubah peran" />

            <div className="flex flex-1 flex-col gap-6 p-4">
                <div>
                    <h1 className="text-2xl font-semibold tracking-tight">
                        Ubah peran
                    </h1>
                    <p className="text-sm text-muted-foreground">
                        Perbarui nama dan hak akses peran {role.label}.
                    </p>
                </div>

                <RoleForm
                    role={role}
                    permissionGroups={permissionGroups}
                    locked={locked}
                    canManageSensitive={canManageSensitive}
                    sensitivePermissions={sensitivePermissions}
                />
            </div>
        </>
    );
}

RolesEdit.layout = {
    breadcrumbs: [
        {
            title: 'Peran & Hak Akses',
            href: '/roles',
        },
        {
            title: 'Ubah',
            href: '/roles',
        },
    ],
};
