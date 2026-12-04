<?php

use App\Enums\Permission as PermissionEnum;
use App\Models\Role;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\Schema;
use Spatie\Permission\Models\Permission;

return new class extends Migration
{
    public function up(): void
    {
        if (! Schema::hasTable('roles')) {
            return;
        }

        $permissions = collect(PermissionEnum::cases())
            ->filter(fn (PermissionEnum $permission) => str_starts_with($permission->value, 'placements.'))
            ->map(fn (PermissionEnum $permission) => Permission::findOrCreate($permission->value, 'web'));

        foreach ([
            'guru' => ['placements.view', 'placements.approve'],
            'peserta' => ['placements.apply'],
        ] as $roleName => $permissionNames) {
            $role = Role::where('name', $roleName)->where('guard_name', 'web')->first();
            if ($role !== null) {
                $role->givePermissionTo($permissions->whereIn('name', $permissionNames)->all());
            }
        }
    }

    public function down(): void {}
};
