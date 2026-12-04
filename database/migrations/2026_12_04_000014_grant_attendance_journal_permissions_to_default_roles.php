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
            ->filter(fn (PermissionEnum $permission) => str_starts_with($permission->value, 'attendance.')
                || str_starts_with($permission->value, 'journals.')
                || str_starts_with($permission->value, 'monitoring.'))
            ->map(fn (PermissionEnum $permission) => Permission::findOrCreate($permission->value, 'web'));

        foreach ([
            'admin' => $permissions->all(),
            'guru' => $permissions->whereIn('name', ['attendance.view', 'attendance.decide', 'journals.review', 'monitoring.view'])->all(),
            'pembimbing_lapangan' => $permissions->whereIn('name', ['attendance.view', 'journals.comment', 'monitoring.view'])->all(),
            'peserta' => $permissions->whereIn('name', ['attendance.check', 'journals.write'])->all(),
        ] as $roleName => $rolePermissions) {
            $role = Role::where('name', $roleName)->where('guard_name', 'web')->first();
            if ($role !== null) {
                $role->givePermissionTo($rolePermissions);
            }
        }
    }

    public function down(): void {}
};
