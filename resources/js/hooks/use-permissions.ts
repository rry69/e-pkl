import { usePage } from '@inertiajs/react';

export function usePermissions() {
    const permissions = usePage().props.auth.user?.permissions ?? [];

    return {
        permissions,
        can: (permission: string) => permissions.includes(permission),
    };
}
