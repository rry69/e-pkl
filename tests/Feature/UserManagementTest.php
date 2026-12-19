<?php

namespace Tests\Feature;

use App\Models\Place;
use App\Models\Role;
use App\Models\User;
use Database\Seeders\RolePermissionSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class UserManagementTest extends TestCase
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

        $this->actingAs($user)->get(route('users.index'))->assertForbidden();
    }

    public function test_admins_can_list_users()
    {
        $admin = $this->admin();
        $other = User::factory()->create();

        $this->actingAs($admin)
            ->get(route('users.index'))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('users/index')
                ->has('users', 2)
            );
    }

    public function test_admins_can_create_a_user_with_a_manual_password()
    {
        $admin = $this->admin();

        $this->actingAs($admin)
            ->post(route('users.store'), [
                'name' => 'Guru Satu',
                'username' => 'guru.satu',
                'email' => 'guru@example.sch.id',
                'role' => 'guru',
                'is_active' => true,
                'password_mode' => 'manual',
                'password' => 'rahasia123',
                'password_confirmation' => 'rahasia123',
            ])
            ->assertSessionHasNoErrors()
            ->assertRedirect(route('users.index'));

        $user = User::where('username', 'guru.satu')->firstOrFail();

        $this->assertTrue($user->hasRole('guru'));
        $this->assertFalse($user->must_change_password);
        $this->assertTrue(Hash::check('rahasia123', $user->password));
    }

    public function test_supervisor_place_is_required_saved_and_cleared_when_role_changes(): void
    {
        $admin = $this->admin();
        $place = Place::factory()->create();
        $payload = [
            'name' => 'Pembimbing', 'username' => 'pembimbing.satu', 'email' => null,
            'role' => 'pembimbing_lapangan', 'is_active' => true, 'password_mode' => 'manual',
            'password' => 'rahasia123', 'password_confirmation' => 'rahasia123',
        ];

        $this->actingAs($admin)->post(route('users.store'), $payload)->assertSessionHasErrors('place_id');
        $this->actingAs($admin)->post(route('users.store'), [...$payload, 'place_id' => $place->id])->assertRedirect();
        $supervisor = User::where('username', 'pembimbing.satu')->firstOrFail();
        $this->assertSame($place->id, $supervisor->place_id);
        $this->assertFalse($supervisor->must_change_password);

        $this->actingAs($admin)->patch(route('users.update', $supervisor), [
            'name' => $supervisor->name, 'username' => $supervisor->username, 'email' => null,
            'role' => 'guru', 'is_active' => true, 'place_id' => $place->id,
        ])->assertRedirect();
        $this->assertNull($supervisor->fresh()->place_id);
    }

    public function test_generated_passwords_are_flashed_once()
    {
        $admin = $this->admin();

        $this->actingAs($admin)
            ->post(route('users.store'), [
                'name' => 'Guru Dua',
                'username' => 'guru.dua',
                'email' => null,
                'role' => 'guru',
                'is_active' => true,
                'password_mode' => 'generate',
            ])
            ->assertRedirect(route('users.index'));

        $this->assertTrue(User::where('username', 'guru.dua')->firstOrFail()->must_change_password);

        $this->actingAs($admin)
            ->get(route('users.index'))
            ->assertInertia(fn (Assert $page) => $page
                ->hasFlash('generated_password')
            );
    }

    public function test_a_user_without_manage_permission_can_not_create_users()
    {
        $user = User::factory()->create();
        $user->assignRole('guru');

        $this->actingAs($user)
            ->post(route('users.store'), [])
            ->assertForbidden();
    }

    public function test_admins_can_update_another_user()
    {
        $admin = $this->admin();
        $place = Place::factory()->create();
        $target = User::factory()->create();
        $target->assignRole('guru');

        $this->actingAs($admin)
            ->patch(route('users.update', $target), [
                'name' => 'Nama Baru',
                'username' => $target->username,
                'email' => null,
                'role' => 'pembimbing_lapangan',
                'place_id' => $place->id,
                'is_active' => false,
            ])
            ->assertSessionHasNoErrors()
            ->assertRedirect(route('users.index'));

        $target->refresh();

        $this->assertSame('Nama Baru', $target->name);
        $this->assertFalse($target->is_active);
        $this->assertTrue($target->hasRole('pembimbing_lapangan'));
    }

    public function test_admins_can_not_change_their_own_role_or_status()
    {
        $admin = $this->admin();

        $this->actingAs($admin)
            ->patch(route('users.update', $admin), [
                'name' => $admin->name,
                'username' => $admin->username,
                'email' => $admin->email,
                'role' => 'guru',
                'is_active' => true,
            ])
            ->assertSessionHasErrors('role');

        $this->assertTrue($admin->fresh()->hasRole('admin'));
    }

    public function test_admins_can_reset_another_users_password()
    {
        $admin = $this->admin();
        $target = User::factory()->create();
        $oldHash = $target->password;

        $this->actingAs($admin)
            ->post(route('users.reset-password', $target))
            ->assertRedirect()
            ->assertSessionHas('generated_password');

        $flash = session('generated_password');
        $this->assertEquals($target->username, $flash['username']);
        $this->assertMatchesRegularExpression('/^[A-Za-z0-9]{10}$/', $flash['password']);

        $this->actingAs($admin)
            ->get(route('users.index'))
            ->assertInertia(fn (Assert $page) => $page
                ->hasFlash('generated_password')
                ->hasFlash('toast', ['type' => 'success', 'message' => 'Password berhasil direset.'])
            );

        $this->assertTrue(Hash::check($flash['password'], $target->fresh()->password));

        $target->refresh();

        $this->assertNotSame($oldHash, $target->password);
        $this->assertTrue($target->must_change_password);
    }

    public function test_admins_can_not_reset_their_own_password_from_the_user_page()
    {
        $admin = $this->admin();

        $this->actingAs($admin)
            ->post(route('users.reset-password', $admin))
            ->assertSessionHasErrors('password');
    }

    public function test_admins_can_delete_another_user()
    {
        $admin = $this->admin();
        $target = User::factory()->create();
        $target->assignRole('guru');

        $this->actingAs($admin)
            ->delete(route('users.destroy', $target))
            ->assertRedirect(route('users.index'));

        $this->assertDatabaseMissing('users', ['id' => $target->id]);
    }

    public function test_admins_can_not_delete_themselves()
    {
        $admin = $this->admin();

        $this->actingAs($admin)
            ->delete(route('users.destroy', $admin))
            ->assertRedirect();

        $this->assertDatabaseHas('users', ['id' => $admin->id]);
    }

    public function test_users_without_permission_can_not_delete_users()
    {
        $user = User::factory()->create();
        $user->assignRole('guru');
        $target = User::factory()->create();

        $this->actingAs($user)
            ->delete(route('users.destroy', $target))
            ->assertForbidden();

        $this->assertDatabaseHas('users', ['id' => $target->id]);
    }

    public function test_last_active_admin_can_not_be_deleted()
    {
        $admin = $this->admin();

        $manager = User::factory()->create();
        $managerRole = Role::create(['name' => 'user_manager', 'label' => 'User Manager', 'guard_name' => 'web']);
        $managerRole->syncPermissions(['users.view', 'users.manage']);
        $manager->assignRole($managerRole);

        $this->actingAs($manager)
            ->delete(route('users.destroy', $admin))
            ->assertRedirect();

        $this->actingAs($manager)
            ->get(route('users.index'))
            ->assertInertia(fn (Assert $page) => $page
                ->hasFlash('toast', ['type' => 'error', 'message' => 'Tidak dapat menghapus admin aktif terakhir.'])
            );

        $this->assertDatabaseHas('users', ['id' => $admin->id]);

        $inactiveAdmin = User::factory()->create(['is_active' => false]);
        $inactiveAdmin->assignRole('admin');

        $this->actingAs($manager)
            ->delete(route('users.destroy', $admin))
            ->assertRedirect();

        $this->assertDatabaseHas('users', ['id' => $admin->id]);
    }

    public function test_non_admin_can_not_assign_admin_role_when_creating_or_updating_user()
    {
        $manager = User::factory()->create();
        $managerRole = Role::create(['name' => 'user_manager', 'label' => 'User Manager', 'guard_name' => 'web']);
        $managerRole->syncPermissions(['users.view', 'users.manage']);
        $manager->assignRole($managerRole);

        $this->actingAs($manager)
            ->post(route('users.store'), [
                'name' => 'Admin Baru',
                'username' => 'admin.baru',
                'email' => 'adminbaru@example.com',
                'role' => 'admin',
                'is_active' => true,
                'password_mode' => 'manual',
                'password' => 'password123',
                'password_confirmation' => 'password123',
            ])
            ->assertSessionHasErrors('role');

        $this->assertDatabaseMissing('users', ['username' => 'admin.baru']);

        $targetUser = User::factory()->create();
        $targetUser->assignRole('guru');

        $this->actingAs($manager)
            ->patch(route('users.update', $targetUser), [
                'name' => $targetUser->name,
                'username' => $targetUser->username,
                'email' => $targetUser->email,
                'role' => 'admin',
                'is_active' => true,
            ])
            ->assertSessionHasErrors('role');

        $this->assertFalse($targetUser->fresh()->hasRole('admin'));
    }

    public function test_admins_can_toggle_user_status_successfully(): void
    {
        $admin = $this->admin();
        $target = User::factory()->create(['is_active' => true]);
        $target->assignRole('guru');

        $this->actingAs($admin)
            ->patch(route('users.toggle-status', $target))
            ->assertSessionHasNoErrors()
            ->assertRedirect();

        $this->assertFalse($target->fresh()->is_active);
        $this->assertDatabaseHas('master_data_audits', [
            'entity_type' => 'user',
            'entity_id' => $target->id,
            'action' => 'update',
            'reason' => 'Akun dinonaktifkan',
        ]);

        $this->actingAs($admin)
            ->patch(route('users.toggle-status', $target))
            ->assertSessionHasNoErrors()
            ->assertRedirect();

        $this->assertTrue($target->fresh()->is_active);
        $this->assertDatabaseHas('master_data_audits', [
            'entity_type' => 'user',
            'entity_id' => $target->id,
            'action' => 'update',
            'reason' => 'Akun diaktifkan',
        ]);
    }

    public function test_admins_cannot_deactivate_themselves(): void
    {
        $admin = $this->admin();

        $this->actingAs($admin)
            ->patch(route('users.toggle-status', $admin))
            ->assertSessionHasErrors('is_active');

        $this->assertTrue($admin->fresh()->is_active);
    }

    public function test_last_active_admin_cannot_be_deactivated(): void
    {
        $admin = $this->admin();

        $manager = User::factory()->create();
        $managerRole = Role::create(['name' => 'user_manager', 'label' => 'User Manager', 'guard_name' => 'web']);
        $managerRole->syncPermissions(['users.view', 'users.manage']);
        $manager->assignRole($managerRole);

        $this->actingAs($manager)
            ->patch(route('users.toggle-status', $admin))
            ->assertSessionHasErrors('is_active');

        $this->assertTrue($admin->fresh()->is_active);

        $otherAdmin = User::factory()->create(['is_active' => true]);
        $otherAdmin->assignRole('admin');

        $this->actingAs($manager)
            ->patch(route('users.toggle-status', $admin))
            ->assertSessionHasNoErrors()
            ->assertRedirect();

        $this->assertFalse($admin->fresh()->is_active);
    }

    public function test_sessions_and_tokens_are_revoked_when_user_is_deactivated(): void
    {
        $admin = $this->admin();
        $target = User::factory()->create([
            'is_active' => true,
            'remember_token' => 'secret_token_123',
        ]);
        $target->assignRole('guru');

        DB::table('sessions')->insert([
            'id' => 'dummy_session_id',
            'user_id' => $target->id,
            'ip_address' => '127.0.0.1',
            'user_agent' => 'PHPUnit',
            'payload' => base64_encode('data'),
            'last_activity' => time(),
        ]);

        $this->assertDatabaseHas('sessions', ['user_id' => $target->id]);

        $this->actingAs($admin)
            ->patch(route('users.toggle-status', $target))
            ->assertSessionHasNoErrors()
            ->assertRedirect();

        $this->assertFalse($target->fresh()->is_active);
        $this->assertNull($target->fresh()->remember_token);
        $this->assertDatabaseMissing('sessions', ['user_id' => $target->id]);
    }

    private function admin(): User
    {
        $admin = User::factory()->create();
        $admin->assignRole('admin');

        return $admin;
    }
}
