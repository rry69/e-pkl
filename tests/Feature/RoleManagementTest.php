<?php

namespace Tests\Feature;

use App\Models\Role;
use App\Models\User;
use Database\Seeders\RolePermissionSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class RoleManagementTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();

        $this->seed(RolePermissionSeeder::class);
    }

    public function test_users_without_permission_can_not_access_the_page()
    {
        $user = User::factory()->create();

        $this->actingAs($user)->get(route('roles.index'))->assertForbidden();
    }

    public function test_admins_can_list_roles()
    {
        $this->actingAs($this->admin())
            ->get(route('roles.index'))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('roles/index')
                ->has('roles', 4)
            );
    }

    public function test_admins_can_create_a_role()
    {
        $this->actingAs($this->admin())
            ->post(route('roles.store'), [
                'name' => 'wali_kelas',
                'label' => 'Wali Kelas',
                'permissions' => ['dashboard.view_assigned', 'users.view'],
            ])
            ->assertSessionHasNoErrors()
            ->assertRedirect(route('roles.index'));

        $role = Role::where('name', 'wali_kelas')->firstOrFail();

        $this->assertSame('Wali Kelas', $role->label);
        $this->assertEqualsCanonicalizing(
            ['dashboard.view_assigned', 'users.view'],
            $role->permissions()->pluck('name')->all(),
        );
    }

    public function test_unknown_permissions_are_rejected()
    {
        $this->actingAs($this->admin())
            ->post(route('roles.store'), [
                'name' => 'aneh',
                'label' => 'Aneh',
                'permissions' => ['roles.delete_everything'],
            ])
            ->assertSessionHasErrors('permissions.0');
    }

    public function test_admins_can_update_a_role()
    {
        $this->actingAs($this->admin())
            ->patch(route('roles.update', $this->roleId('guru')), [
                'label' => 'Guru Pembimbing Baru',
                'permissions' => ['dashboard.view_assigned'],
            ])
            ->assertSessionHasNoErrors();

        $role = Role::where('name', 'guru')->firstOrFail();

        $this->assertSame('Guru Pembimbing Baru', $role->label);
        $this->assertSame(
            ['dashboard.view_assigned'],
            $role->permissions()->pluck('name')->all(),
        );
    }

    public function test_the_admin_role_can_not_be_updated()
    {
        $this->actingAs($this->admin())
            ->patch(route('roles.update', $this->roleId('admin')), [
                'label' => 'Super Admin',
                'permissions' => [],
            ])
            ->assertSessionHasErrors('label');

        $this->assertSame('Admin', Role::where('name', 'admin')->firstOrFail()->label);
    }

    public function test_roles_in_use_can_not_be_deleted()
    {
        $user = User::factory()->create();
        $user->assignRole('guru');

        $this->actingAs($this->admin())
            ->delete(route('roles.destroy', $this->roleId('guru')))
            ->assertRedirect();

        $this->assertDatabaseHas('roles', ['name' => 'guru']);
    }

    public function test_unused_roles_can_be_deleted()
    {
        $customRole = Role::create([
            'name' => 'staf_tu',
            'label' => 'Staf Tata Usaha',
            'guard_name' => 'web',
        ]);

        $this->actingAs($this->admin())
            ->delete(route('roles.destroy', $customRole->id))
            ->assertRedirect(route('roles.index'));

        $this->assertDatabaseMissing('roles', ['name' => 'staf_tu']);
    }

    public function test_system_roles_can_not_be_deleted()
    {
        $admin = $this->admin();

        foreach (['guru', 'pembimbing_lapangan', 'peserta'] as $roleName) {
            $this->actingAs($admin)
                ->delete(route('roles.destroy', $this->roleId($roleName)))
                ->assertRedirect();

            $this->assertDatabaseHas('roles', ['name' => $roleName]);
        }

        $guruPembimbing = Role::create(['name' => 'guru_pembimbing', 'label' => 'Guru Pembimbing', 'guard_name' => 'web']);
        $siswa = Role::create(['name' => 'siswa', 'label' => 'Siswa', 'guard_name' => 'web']);

        $this->actingAs($admin)
            ->delete(route('roles.destroy', $guruPembimbing->id))
            ->assertRedirect();
        $this->assertDatabaseHas('roles', ['name' => 'guru_pembimbing']);

        $this->actingAs($admin)
            ->delete(route('roles.destroy', $siswa->id))
            ->assertRedirect();
        $this->assertDatabaseHas('roles', ['name' => 'siswa']);
    }

    public function test_non_admin_can_not_update_role_with_sensitive_permissions()
    {
        $manager = $this->roleManager();

        $customRole = Role::create(['name' => 'operator', 'label' => 'Operator', 'guard_name' => 'web']);

        $this->actingAs($manager)
            ->patch(route('roles.update', $customRole), [
                'label' => 'Operator Baru',
                'permissions' => ['users.manage'],
            ])
            ->assertSessionHasErrors('permissions');

        $customRole->syncPermissions(['audit_logs.view']);

        $this->actingAs($manager)
            ->patch(route('roles.update', $customRole), [
                'label' => 'Operator Super',
                'permissions' => [],
            ])
            ->assertSessionHasErrors('permissions');
    }

    public function test_non_admin_can_not_create_role_with_sensitive_permissions()
    {
        $this->actingAs($this->roleManager())
            ->post(route('roles.store'), [
                'name' => 'operator_super',
                'label' => 'Operator Super',
                'permissions' => ['settings.manage'],
            ])
            ->assertSessionHasErrors('permissions');

        $this->assertDatabaseMissing('roles', ['name' => 'operator_super']);
    }

    public function test_non_admin_can_create_role_without_sensitive_permissions()
    {
        $this->actingAs($this->roleManager())
            ->post(route('roles.store'), [
                'name' => 'wali_kelas',
                'label' => 'Wali Kelas',
                'permissions' => ['dashboard.view_assigned', 'attendance.view'],
            ])
            ->assertSessionHasNoErrors()
            ->assertRedirect(route('roles.index'));

        $this->assertDatabaseHas('roles', ['name' => 'wali_kelas']);
    }

    public function test_non_admin_can_not_update_a_system_role()
    {
        $guruId = $this->roleId('guru');
        $before = Role::findOrFail($guruId)->permissions()->pluck('name')->all();

        $this->actingAs($this->roleManager())
            ->patch(route('roles.update', $guruId), [
                'label' => 'Guru Diubah',
                'permissions' => [],
            ])
            ->assertSessionHasErrors('permissions');

        $guru = Role::findOrFail($guruId);
        $this->assertSame('Guru Pembimbing', $guru->label);
        $this->assertEqualsCanonicalizing($before, $guru->permissions()->pluck('name')->all());
    }

    public function test_non_admin_can_not_delete_a_role_with_sensitive_permissions()
    {
        $role = Role::create(['name' => 'operator_super', 'label' => 'Operator Super', 'guard_name' => 'web']);
        $role->syncPermissions(['settings.manage']);

        $this->actingAs($this->roleManager())
            ->delete(route('roles.destroy', $role))
            ->assertRedirect();

        $this->assertDatabaseHas('roles', ['name' => 'operator_super']);
    }

    public function test_the_admin_role_can_not_be_deleted()
    {
        $this->actingAs($this->admin())
            ->delete(route('roles.destroy', $this->roleId('admin')))
            ->assertRedirect();

        $this->assertDatabaseHas('roles', ['name' => 'admin']);
    }

    private function roleId(string $name): int
    {
        return Role::where('name', $name)->firstOrFail()->id;
    }

    private function admin(): User
    {
        $admin = User::factory()->create();
        $admin->assignRole('admin');

        return $admin;
    }

    private function roleManager(): User
    {
        $manager = User::factory()->create();
        $managerRole = Role::create(['name' => 'role_manager', 'label' => 'Role Manager', 'guard_name' => 'web']);
        $managerRole->syncPermissions(['roles.view', 'roles.manage']);
        $manager->assignRole($managerRole);

        return $manager;
    }
}
