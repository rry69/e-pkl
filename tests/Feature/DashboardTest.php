<?php

namespace Tests\Feature;

use App\Models\User;
use Database\Seeders\RolePermissionSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class DashboardTest extends TestCase
{
    use RefreshDatabase;

    public function test_guests_are_redirected_to_the_login_page()
    {
        $this->get(route('dashboard'))->assertRedirect(route('login'));
    }

    public function test_dashboard_scope_follows_the_assigned_role()
    {
        $this->seed(RolePermissionSeeder::class);

        $admin = User::factory()->create();
        $admin->assignRole('admin');

        $guru = User::factory()->create();
        $guru->assignRole('guru');

        $peserta = User::factory()->create();
        $peserta->assignRole('peserta');

        $this->actingAs($admin)
            ->get(route('dashboard'))
            ->assertInertia(fn (Assert $page) => $page->where('scope', 'all'));

        $this->actingAs($guru)
            ->get(route('dashboard'))
            ->assertInertia(fn (Assert $page) => $page->where('scope', 'assigned'));

        $this->actingAs($peserta)
            ->get(route('dashboard'))
            ->assertInertia(fn (Assert $page) => $page->where('scope', 'own'));
    }

    public function test_dashboard_without_permissions_shows_an_empty_scope()
    {
        $user = User::factory()->create();

        $this->actingAs($user)
            ->get(route('dashboard'))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page->where('scope', null));
    }

    public function test_disabled_accounts_are_logged_out_on_their_next_request()
    {
        $user = User::factory()->inactive()->create();

        $this->actingAs($user)
            ->get(route('dashboard'))
            ->assertRedirect(route('login'));

        $this->assertGuest();
    }
}
