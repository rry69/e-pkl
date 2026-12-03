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
        $this->actingAs($this->admin())
            ->delete(route('roles.destroy', $this->roleId('pembimbing_lapangan')))
            ->assertRedirect(route('roles.index'));

        $this->assertDatabaseMissing('roles', ['name' => 'pembimbing_lapangan']);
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
}
