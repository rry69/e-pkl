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

        $permission = Permission::findOrCreate(PermissionEnum::JournalTargetsManage->value, 'web');

        $admin = Role::where('name', 'admin')->where('guard_name', 'web')->first();

        if ($admin !== null && ! $admin->hasPermissionTo($permission)) {
            $admin->givePermissionTo($permission);
        }
    }

    public function down(): void {}
};
