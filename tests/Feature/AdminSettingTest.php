<?php

namespace Tests\Feature;

use App\Models\Setting;
use App\Models\User;
use App\Support\PklSettings;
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

    /**
     * @param  array<string, mixed>  $overrides
     * @return array<string, mixed>
     */
    private function payload(array $overrides = []): array
    {
        return array_merge([
            'auto_deactivate' => true,
            'work_days' => [1, 2, 3, 4, 5],
            'work_start' => '07:00',
            'work_end' => '15:00',
            'late_grace_minutes' => 15,
            'max_accuracy_m' => 100,
            'default_radius_m' => 100,
            'holidays' => [],
        ], $overrides);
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
                ->has('settings.work_days')
                ->has('settings.work_start')
                ->has('settings.work_end')
                ->has('settings.late_grace_minutes')
                ->has('settings.max_accuracy_m')
                ->has('settings.default_radius_m')
                ->has('settings.holidays')
            );
    }

    public function test_admin_can_update_auto_deactivate_setting_from_admin_settings(): void
    {
        $admin = $this->admin();

        $this->actingAs($admin)
            ->patch(route('settings.admin.update'), $this->payload(['auto_deactivate' => false]))
            ->assertRedirect();

        $this->assertFalse(Setting::get('auto_deactivate_previous_academic_year'));
    }

    public function test_admin_can_update_operational_settings(): void
    {
        $admin = $this->admin();

        $this->actingAs($admin)
            ->patch(route('settings.admin.update'), $this->payload([
                'work_days' => [1, 2, 3, 4, 6],
                'work_start' => '06:30',
                'work_end' => '14:30',
                'late_grace_minutes' => 10,
                'max_accuracy_m' => 75,
                'default_radius_m' => 150,
                'holidays' => ['2026-12-25', '2027-01-01'],
            ]))
            ->assertRedirect();

        $this->assertSame([1, 2, 3, 4, 6], PklSettings::workDays());
        $this->assertSame('06:30', PklSettings::workStart());
        $this->assertSame('14:30', PklSettings::workEnd());
        $this->assertSame(10, PklSettings::lateGraceMinutes());
        $this->assertSame(75, PklSettings::maxAccuracyMeters());
        $this->assertSame(150, PklSettings::defaultRadiusMeters());
        $this->assertSame(['2026-12-25', '2027-01-01'], PklSettings::holidays());
    }

    public function test_operational_settings_validate_ranges_and_formats(): void
    {
        $admin = $this->admin();

        $this->actingAs($admin)
            ->patch(route('settings.admin.update'), $this->payload(['work_days' => []]))
            ->assertSessionHasErrors('work_days');

        $this->actingAs($admin)
            ->patch(route('settings.admin.update'), $this->payload(['work_days' => [8]]))
            ->assertSessionHasErrors('work_days.0');

        $this->actingAs($admin)
            ->patch(route('settings.admin.update'), $this->payload(['work_start' => '25:00']))
            ->assertSessionHasErrors('work_start');

        $this->actingAs($admin)
            ->patch(route('settings.admin.update'), $this->payload(['work_end' => '06:00']))
            ->assertSessionHasErrors('work_end');

        $this->actingAs($admin)
            ->patch(route('settings.admin.update'), $this->payload(['late_grace_minutes' => 121]))
            ->assertSessionHasErrors('late_grace_minutes');

        $this->actingAs($admin)
            ->patch(route('settings.admin.update'), $this->payload(['max_accuracy_m' => 0]))
            ->assertSessionHasErrors('max_accuracy_m');

        $this->actingAs($admin)
            ->patch(route('settings.admin.update'), $this->payload(['default_radius_m' => 10001]))
            ->assertSessionHasErrors('default_radius_m');

        $this->actingAs($admin)
            ->patch(route('settings.admin.update'), $this->payload(['holidays' => ['2026-13-01']]))
            ->assertSessionHasErrors('holidays.0');
    }

    public function test_operational_settings_fall_back_to_config_defaults(): void
    {
        $this->assertSame(config('pkl.work_days'), PklSettings::workDays());
        $this->assertSame(config('pkl.work_start'), PklSettings::workStart());
        $this->assertSame(config('pkl.work_end'), PklSettings::workEnd());
        $this->assertSame(config('pkl.late_grace_minutes'), PklSettings::lateGraceMinutes());
        $this->assertSame(config('pkl.max_accuracy_m'), PklSettings::maxAccuracyMeters());
        $this->assertSame(config('pkl.default_radius_m'), PklSettings::defaultRadiusMeters());
        $this->assertSame(config('pkl.holidays'), PklSettings::holidays());
    }

    public function test_unauthorized_user_cannot_access_or_update_admin_settings(): void
    {
        $user = User::factory()->create();

        $this->actingAs($user)
            ->get(route('settings.admin'))
            ->assertForbidden();

        $this->actingAs($user)
            ->patch(route('settings.admin.update'), $this->payload())
            ->assertForbidden();
    }
}
