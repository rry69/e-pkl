<?php

namespace Tests\Feature;

use App\Models\Setting;
use App\Models\User;
use Database\Seeders\RolePermissionSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class AdminSettingTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(RolePermissionSeeder::class);
    }

    private function admin(): User
    {
        $admin = User::factory()->create();
        $admin->assignRole('admin');

        return $admin;
    }

    public function test_admin_can_view_admin_settings_page(): void
    {
        $admin = $this->admin();

        $this->actingAs($admin)
            ->get(route('settings.admin'))
            ->assertOk()
            ->assertInertia(fn ($page) => $page
                ->component('settings/admin')
                ->has('settings.auto_deactivate')
            );
    }

    public function test_admin_can_update_auto_deactivate_setting_from_admin_settings(): void
    {
        $admin = $this->admin();

        $this->actingAs($admin)
            ->patch(route('settings.admin.update'), [
                'auto_deactivate' => false,
            ])
            ->assertRedirect();

        $this->assertFalse(Setting::get('auto_deactivate_previous_academic_year'));
    }

    public function test_unauthorized_user_cannot_access_or_update_admin_settings(): void
    {
        $user = User::factory()->create();

        $this->actingAs($user)
            ->get(route('settings.admin'))
            ->assertForbidden();

        $this->actingAs($user)
            ->patch(route('settings.admin.update'), [
                'auto_deactivate' => false,
            ])
            ->assertForbidden();
    }
}
