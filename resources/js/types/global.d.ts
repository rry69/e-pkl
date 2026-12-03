import type { Auth } from '@/types/auth';
import type { Flash } from '@/types/ui';

declare module 'react' {
    interface InputHTMLAttributes<T> {
        passwordrules?: string;
    }
}

declare module '@inertiajs/core' {
    export interface InertiaConfig {
        flashDataType: Flash;
        sharedPageProps: {
            name: string;
            auth: Auth;
            flash?: Flash;
            sidebarOpen: boolean;
            [key: string]: unknown;
        };
    }
}
