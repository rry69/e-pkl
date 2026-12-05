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
        if (! Schema::hasTable('permissions') || ! Schema::hasTable('roles')) {
            return;
        }

        $view = Permission::findOrCreate(PermissionEnum::DocumentsView->value, 'web');
        $manage = Permission::findOrCreate(PermissionEnum::DocumentsManage->value, 'web');

        $grants = [
            'admin' => [$view, $manage],
            'guru' => [$view, $manage],
            'pembimbing_lapangan' => [$view],
        ];

        foreach ($grants as $roleName => $permissions) {
            $role = Role::where('name', $roleName)->where('guard_name', 'web')->first();

            if ($role === null) {
                continue;
            }

            foreach ($permissions as $permission) {
                if (! $role->hasPermissionTo($permission)) {
                    $role->givePermissionTo($permission);
                }
            }
        }
    }

    public function down(): void {}
};
