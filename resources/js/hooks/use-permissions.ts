import { usePage } from '@inertiajs/react';

export function usePermissions() {
    const user = usePage().props.auth.user;
    const permissions = user?.permissions ?? [];

    return {
        permissions,
        can: (permission: string) => permissions.includes(permission),
        isStudent: user?.is_student ?? false,
        roleName: user?.role?.name ?? null,
    };
}
