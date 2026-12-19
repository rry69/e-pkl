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

        $pairs = [
            [PermissionEnum::ClassesView->value, PermissionEnum::ClassesManage->value],
            [PermissionEnum::MajorsView->value, PermissionEnum::MajorsManage->value],
        ];

        foreach ($pairs as [$viewName, $manageName]) {
            $view = Permission::findOrCreate($viewName, 'web');
            $manage = Permission::findOrCreate($manageName, 'web');

            Role::query()->where('guard_name', 'web')->get()
                ->filter(fn (Role $role) => $role->name === 'admin' || $role->hasPermissionTo($manage))
                ->each(fn (Role $role) => $role->hasPermissionTo($view) || $role->givePermissionTo($view));
        }
    }

    public function down(): void {}
};
