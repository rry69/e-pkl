import type { ReactNode } from 'react';
import type { BreadcrumbItem } from '@/types/navigation';

export type AppLayoutProps = {
    children: ReactNode;
    breadcrumbs?: BreadcrumbItem[];
};

export type AppVariant = 'header' | 'sidebar';

export type FlashToast = {
    type: 'success' | 'info' | 'warning' | 'error';
    message: string;
};

export type Flash = {
    toast?: FlashToast;
    generated_password?: {
        username: string;
        password: string;
    };
};

export type ProfileSettings = {
    admin: { settings: { auto_deactivate: boolean } } | null;
    security: {
        canManageTwoFactor: boolean;
        canManagePasskeys: boolean;
        passkeys: import('@/types/auth').Passkey[];
        mustChangePassword: boolean;
        passwordRules: string;
        twoFactorEnabled?: boolean;
        requiresConfirmation?: boolean;
    } | null;
};

export type NotificationItem = {
    id: string;
    type: string;
    title: string;
    body: string;
    url: string | null;
    read_at: string | null;
    created_at_label: string | null;
};

declare module '@inertiajs/core' {
    interface PageProps {
        profileSettings?: ProfileSettings;
        notifications?: {
            unread_count: number;
            recent: NotificationItem[];
        } | null;
    }
}

export type AuthLayoutProps = {
    children?: ReactNode;
    name?: string;
    title?: string;
    description?: string;
};
