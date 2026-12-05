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

        $grant = [
            'admin' => [
                PermissionEnum::AssessmentsManage,
                PermissionEnum::AssessmentsField,
                PermissionEnum::AssessmentsSchool,
            ],
            'guru' => [PermissionEnum::AssessmentsSchool],
            'pembimbing_lapangan' => [PermissionEnum::AssessmentsField],
        ];

        foreach ($grant as $roleName => $permissions) {
            $role = Role::where('name', $roleName)->where('guard_name', 'web')->first();

            if ($role === null) {
                continue;
            }

            foreach ($permissions as $permission) {
                $model = Permission::findOrCreate($permission->value, 'web');

                if (! $role->hasPermissionTo($model)) {
                    $role->givePermissionTo($model);
                }
            }
        }
    }

    public function down(): void {}
};
