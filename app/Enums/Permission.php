<?php

namespace App\Enums;

enum Permission: string
{
    case DashboardViewAll = 'dashboard.view_all';
    case DashboardViewAssigned = 'dashboard.view_assigned';
    case DashboardViewOwn = 'dashboard.view_own';

    case UsersView = 'users.view';
    case UsersManage = 'users.manage';

    case RolesView = 'roles.view';
    case RolesManage = 'roles.manage';

    case SecurityTwoFactor = 'security.two_factor';

    public function label(): string
    {
        return match ($this) {
            self::DashboardViewAll => 'Lihat dashboard seluruh sekolah',
            self::DashboardViewAssigned => 'Lihat dashboard binaan',
            self::DashboardViewOwn => 'Lihat dashboard pribadi',
            self::UsersView => 'Lihat pengguna',
            self::UsersManage => 'Kelola pengguna',
            self::RolesView => 'Lihat peran',
            self::RolesManage => 'Kelola peran dan hak akses',
            self::SecurityTwoFactor => 'Kelola 2FA dan passkey',
        };
    }

    public function group(): string
    {
        return match ($this) {
            self::DashboardViewAll,
            self::DashboardViewAssigned,
            self::DashboardViewOwn => 'Dashboard',
            self::UsersView,
            self::UsersManage => 'Pengguna',
            self::RolesView,
            self::RolesManage => 'Peran & Hak Akses',
            self::SecurityTwoFactor => 'Keamanan',
        };
    }

    /**
     * Grouped catalog used by the role permission matrix.
     *
     * @return array<string, list<array{value: string, label: string}>>
     */
    public static function grouped(): array
    {
        $groups = [];

        foreach (self::cases() as $permission) {
            $groups[$permission->group()][] = [
                'value' => $permission->value,
                'label' => $permission->label(),
            ];
        }

        return $groups;
    }

    /**
     * @return list<string>
     */
    public static function values(): array
    {
        return array_column(self::cases(), 'value');
    }
}
