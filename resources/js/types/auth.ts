export type Role = {
    name: string;
    label: string;
};

export type User = {
    id: number;
    name: string;
    username: string;
    email: string | null;
    /** Public URL of the uploaded profile photo, or null when using a generated avatar/initials. */
    avatar?: string | null;
    /** Seed (`name:variant`) of the generated avatar; stored verbatim so the face stays stable. */
    avatar_seed?: string | null;
    is_active: boolean;
    must_change_password: boolean;
    role: Role | null;
    permissions: string[];
    is_student: boolean;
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
