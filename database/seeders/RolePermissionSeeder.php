<?php

namespace Database\Seeders;

use App\Enums\Permission as PermissionEnum;
use App\Models\Role;
use Illuminate\Database\Seeder;
use Spatie\Permission\Models\Permission;
use Spatie\Permission\PermissionRegistrar;

class RolePermissionSeeder extends Seeder
{
    /**
     * Roles created on a fresh installation. The admin role is managed
     * separately because it always receives every permission.
     *
     * @var array<string, array{label: string, permissions: list<PermissionEnum>}>
     */
    private const ROLES = [
        'guru' => [
            'label' => 'Guru Pembimbing',
            'permissions' => [PermissionEnum::DashboardViewAssigned, PermissionEnum::SecurityTwoFactor, PermissionEnum::StudentsView, PermissionEnum::PlacesView, PermissionEnum::PlacementsView, PermissionEnum::PlacementsApprove, PermissionEnum::AttendanceView, PermissionEnum::AttendanceDecide, PermissionEnum::JournalsReview, PermissionEnum::MonitoringView, PermissionEnum::ExportsView, PermissionEnum::ReportsView, PermissionEnum::AssessmentsSchool, PermissionEnum::DocumentsView, PermissionEnum::DocumentsManage],
        ],
        'pembimbing_lapangan' => [
            'label' => 'Pembimbing Lapangan',
            'permissions' => [PermissionEnum::DashboardViewAssigned, PermissionEnum::SecurityTwoFactor, PermissionEnum::AttendanceView, PermissionEnum::JournalsComment, PermissionEnum::MonitoringView, PermissionEnum::ExportsView, PermissionEnum::ReportsView, PermissionEnum::AssessmentsField, PermissionEnum::DocumentsView],
        ],
        'peserta' => [
            'label' => 'Peserta',
            'permissions' => [PermissionEnum::DashboardViewOwn, PermissionEnum::PlacementsApply, PermissionEnum::AttendanceCheck, PermissionEnum::JournalsWrite],
        ],
    ];

    /**
     * Seed the role and permission catalog.
     */
    public function run(): void
    {
        $permissions = collect(PermissionEnum::cases())
            ->map(fn (PermissionEnum $permission) => Permission::findOrCreate($permission->value, 'web'));

        $admin = Role::firstOrCreate(
            ['name' => 'admin', 'guard_name' => 'web'],
            ['label' => 'Admin'],
        );

        $admin->syncPermissions($permissions);

        foreach (self::ROLES as $name => $definition) {
            $role = Role::firstOrCreate(
                ['name' => $name, 'guard_name' => 'web'],
                ['label' => $definition['label']],
            );

            if ($role->wasRecentlyCreated) {
                $role->syncPermissions(
                    array_map(fn (PermissionEnum $permission) => $permission->value, $definition['permissions']),
                );
            }
        }

        app(PermissionRegistrar::class)->forgetCachedPermissions();
    }
}
