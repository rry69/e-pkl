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

    case AcademicYearsView = 'academic_years.view';
    case AcademicYearsManage = 'academic_years.manage';

    case StudentsView = 'students.view';
    case StudentsManage = 'students.manage';

    case ClassesManage = 'classes.manage';
    case MajorsManage = 'majors.manage';

    case PlacesView = 'places.view';
    case PlacesManage = 'places.manage';

    case PlacementsApply = 'placements.apply';
    case PlacementsView = 'placements.view';
    case PlacementsApprove = 'placements.approve';
    case PlacementsManage = 'placements.manage';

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
            self::AcademicYearsView => 'Lihat tahun ajaran',
            self::AcademicYearsManage => 'Kelola tahun ajaran',
            self::StudentsView => 'Lihat data peserta',
            self::StudentsManage => 'Kelola data peserta',
            self::ClassesManage => 'Kelola master kelas',
            self::MajorsManage => 'Kelola master jurusan',
            self::PlacesView => 'Lihat tempat magang',
            self::PlacesManage => 'Kelola tempat magang',
            self::PlacementsApply => 'Ajukan penempatan',
            self::PlacementsView => 'Lihat penempatan',
            self::PlacementsApprove => 'Setujui penempatan',
            self::PlacementsManage => 'Kelola penempatan',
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
            self::AcademicYearsView,
            self::AcademicYearsManage => 'Tahun Ajaran',
            self::StudentsView,
            self::StudentsManage => 'Peserta',
            self::ClassesManage,
            self::MajorsManage => 'Data Master',
            self::PlacesView,
            self::PlacesManage => 'Tempat Magang',
            self::PlacementsApply,
            self::PlacementsView,
            self::PlacementsApprove,
            self::PlacementsManage => 'Penempatan',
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
