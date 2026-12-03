export type Role = {
    name: string;
    label: string;
};

export type User = {
    id: number;
    name: string;
    username: string;
    email: string | null;
    avatar?: string;
    is_active: boolean;
    must_change_password: boolean;
    role: Role | null;
    permissions: string[];
    [key: string]: unknown;
};

export type Auth = {
    user: User | null;
};

export type Passkey = {
    id: number;
    name: string;
    authenticator: string | null;
    created_at_diff: string;
    last_used_at_diff: string | null;
};

export type TwoFactorSetupData = {
    svg: string;
    url: string;
};

export type TwoFactorSecretKey = {
    secretKey: string;
};
