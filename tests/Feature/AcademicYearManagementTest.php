<?php

namespace Tests\Feature;

use App\Models\AcademicYear;
use App\Models\Classroom;
use App\Models\Major;
use App\Models\MasterDataAudit;
use App\Models\Setting;
use App\Models\Student;
use App\Models\User;
use Database\Seeders\RolePermissionSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class AcademicYearManagementTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();

        $this->seed(RolePermissionSeeder::class);
    }

    public function test_guests_cannot_access_academic_years(): void
    {
        $this->get(route('academic-years.index'))->assertRedirect(route('login'));
    }

    public function test_users_without_permission_cannot_access_academic_years(): void
    {
        $user = User::factory()->create();

        $this->actingAs($user)
            ->get(route('academic-years.index'))
            ->assertForbidden();
    }

    public function test_users_with_view_permission_can_list_academic_years(): void
    {
        $admin = $this->admin();
        AcademicYear::factory()->create(['name' => '2025/2026']);

        $this->actingAs($admin)
            ->get(route('academic-years.index'))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('academic-years/index')
                ->has('academicYears', 1)
                ->has('settings.auto_deactivate')
            );
    }

    public function test_admin_can_create_academic_year(): void
    {
        $admin = $this->admin();

        $this->actingAs($admin)
            ->post(route('academic-years.store'), [
                'name' => '2026/2027',
                'start_date' => '2026-07-01',
                'end_date' => '2027-06-30',
                'is_active' => true,
            ])
            ->assertRedirect(route('academic-years.index'));

        $this->assertDatabaseHas('academic_years', [
            'name' => '2026/2027',
            'is_active' => true,
        ]);
    }

    public function test_start_date_must_be_before_end_date(): void
    {
        $admin = $this->admin();

        $this->actingAs($admin)
            ->post(route('academic-years.store'), [
                'name' => '2026/2027',
                'start_date' => '2027-07-01',
                'end_date' => '2026-06-30',
                'is_active' => false,
            ])
            ->assertSessionHasErrors('end_date');
    }

    public function test_activating_new_period_auto_deactivates_old_period_by_default(): void
    {
        $admin = $this->admin();

        $oldYear = AcademicYear::factory()->active()->create([
            'name' => '2025/2026',
        ]);

        $this->actingAs($admin)
            ->post(route('academic-years.store'), [
                'name' => '2026/2027',
                'start_date' => '2026-07-01',
                'end_date' => '2027-06-30',
                'is_active' => true,
            ])
            ->assertRedirect(route('academic-years.index'));

        $this->assertFalse($oldYear->fresh()->is_active);
        $newYear = AcademicYear::where('name', '2026/2027')->first();
        $this->assertTrue($newYear->is_active);
    }

    public function test_activating_new_period_rejected_when_auto_deactivate_is_disabled(): void
    {
        $admin = $this->admin();
        Setting::set('auto_deactivate_previous_academic_year', false);

        $oldYear = AcademicYear::factory()->active()->create([
            'name' => '2025/2026',
        ]);

        $this->actingAs($admin)
            ->post(route('academic-years.store'), [
                'name' => '2026/2027',
                'start_date' => '2026-07-01',
                'end_date' => '2027-06-30',
                'is_active' => true,
            ])
            ->assertSessionHasErrors('is_active');

        $this->assertTrue($oldYear->fresh()->is_active);
        $this->assertDatabaseMissing('academic_years', ['name' => '2026/2027']);
    }

    public function test_admin_can_toggle_auto_deactivate_setting(): void
    {
        $admin = $this->admin();

        $this->actingAs($admin)
            ->patch(route('academic-years.settings'), [
                'auto_deactivate' => false,
            ])
            ->assertRedirect(route('academic-years.index'));

        $this->assertFalse(Setting::get('auto_deactivate_previous_academic_year'));
    }

    public function test_referenced_academic_year_cannot_be_deleted(): void
    {
        $admin = $this->admin();
        $year = AcademicYear::factory()->create(['name' => '2025/2026']);
        $user = User::factory()->create();
        $classroom = Classroom::create(['name' => 'XII RPL 1']);
        $major = Major::create(['name' => 'RPL']);

        Student::create([
            'user_id' => $user->id,
            'academic_year_id' => $year->id,
            'classroom_id' => $classroom->id,
            'major_id' => $major->id,
            'nisn' => '0011223344',
            'name' => 'Siswa Satu',
            'gender' => 'L',
        ]);

        $this->actingAs($admin)
            ->delete(route('academic-years.destroy', $year))
            ->assertRedirect(route('academic-years.index'))
            ->assertSessionHas('error');

        $this->assertDatabaseHas('academic_years', ['id' => $year->id]);
    }

    public function test_unused_academic_year_can_be_deleted(): void
    {
        $admin = $this->admin();
        $year = AcademicYear::factory()->create(['name' => '2025/2026']);

        $this->actingAs($admin)
            ->delete(route('academic-years.destroy', $year))
            ->assertRedirect(route('academic-years.index'))
            ->assertSessionHas('success');

        $this->assertDatabaseMissing('academic_years', ['id' => $year->id]);
    }

    public function test_referenced_academic_year_dates_and_name_cannot_be_modified(): void
    {
        $admin = $this->admin();
        $year = AcademicYear::factory()->create([
            'name' => '2025/2026',
            'start_date' => '2025-07-01',
            'end_date' => '2026-06-30',
        ]);
        $user = User::factory()->create();
        $classroom = Classroom::create(['name' => 'XII RPL 1']);
        $major = Major::create(['name' => 'RPL']);

        Student::create([
            'user_id' => $user->id,
            'academic_year_id' => $year->id,
            'classroom_id' => $classroom->id,
            'major_id' => $major->id,
            'nisn' => '0011223344',
            'name' => 'Siswa Satu',
            'gender' => 'L',
        ]);

        $this->actingAs($admin)
            ->patch(route('academic-years.update', $year), [
                'name' => '2025/2026 Revisi',
                'start_date' => '2025-08-01',
                'end_date' => '2026-07-31',
                'is_active' => false,
            ])
            ->assertRedirect(route('academic-years.index'))
            ->assertSessionHas('error');

        $this->assertEquals('2025/2026', $year->fresh()->name);
    }

    public function test_academic_year_dates_serialize_as_date_only(): void
    {
        $admin = $this->admin();
        AcademicYear::factory()->create([
            'name' => '2026/2027',
            'start_date' => '2026-06-30',
            'end_date' => '2027-06-29',
        ]);

        $this->actingAs($admin)
            ->get(route('academic-years.index'))
            ->assertInertia(fn (Assert $page) => $page
                ->component('academic-years/index')
                ->where('academicYears.0.start_date', '2026-06-30')
                ->where('academicYears.0.end_date', '2027-06-29')
            );
    }

    public function test_referenced_academic_year_can_be_activated_without_changing_dates(): void
    {
        $admin = $this->admin();
        $active = AcademicYear::factory()->active()->create(['name' => '2027/2028']);
        $year = AcademicYear::factory()->create([
            'name' => '2026/2027',
            'start_date' => '2026-06-30',
            'end_date' => '2027-06-29',
            'is_active' => false,
        ]);

        Student::create([
            'user_id' => User::factory()->create()->id,
            'academic_year_id' => $year->id,
            'classroom_id' => Classroom::create(['name' => 'XII TKJ'])->id,
            'major_id' => Major::create(['name' => 'TKJ'])->id,
            'nisn' => '0051234567',
            'name' => 'Siswa Satu',
            'gender' => 'L',
        ]);

        $this->actingAs($admin)
            ->patch(route('academic-years.update', $year), [
                'name' => '2026/2027',
                'start_date' => '2026-06-30',
                'end_date' => '2027-06-29',
                'is_active' => true,
            ])
            ->assertRedirect(route('academic-years.index'))
            ->assertSessionHas('success');

        $year->refresh();
        $this->assertTrue($year->is_active);
        $this->assertSame('2026-06-30', $year->start_date->format('Y-m-d'));
        $this->assertSame('2027-06-29', $year->end_date->format('Y-m-d'));
        $this->assertFalse($active->fresh()->is_active);
    }

    public function test_reopen_requires_reason_and_records_it(): void
    {
        $admin = $this->admin();
        $year = AcademicYear::factory()->create([
            'name' => '2025/2026',
            'archived_at' => now(),
            'archived_by' => $admin->id,
        ]);

        $this->actingAs($admin)
            ->patch(route('academic-years.reopen', $year), [])
            ->assertSessionHasErrors('reason');

        $this->assertNotNull($year->fresh()->archived_at);

        $this->actingAs($admin)
            ->patch(route('academic-years.reopen', $year), ['reason' => 'Koreksi tanggal periode.'])
            ->assertRedirect(route('academic-years.index'));

        $this->assertNull($year->fresh()->archived_at);

        $audit = MasterDataAudit::where('entity_type', 'academic_year')
            ->where('entity_id', $year->id)
            ->where('action', 'reopen')
            ->first();

        $this->assertNotNull($audit);
        $this->assertSame('Koreksi tanggal periode.', $audit->reason);
    }

    public function test_archived_year_cannot_be_deleted(): void
    {
        $admin = $this->admin();
        $year = AcademicYear::factory()->create([
            'name' => '2024/2025',
            'archived_at' => now(),
            'archived_by' => $admin->id,
        ]);

        $this->actingAs($admin)
            ->delete(route('academic-years.destroy', $year))
            ->assertRedirect(route('academic-years.index'))
            ->assertSessionHas('error');

        $this->assertDatabaseHas('academic_years', ['id' => $year->id]);
    }

    public function test_year_update_writes_audit_with_old_and_new_values(): void
    {
        $admin = $this->admin();
        $year = AcademicYear::factory()->create([
            'name' => '2026/2027',
            'start_date' => '2026-07-01',
            'end_date' => '2027-06-30',
            'is_active' => false,
        ]);

        $this->actingAs($admin)
            ->patch(route('academic-years.update', $year), [
                'name' => '2026/2027',
                'start_date' => '2026-07-15',
                'end_date' => '2027-06-30',
                'is_active' => false,
            ])
            ->assertRedirect(route('academic-years.index'));

        $audit = MasterDataAudit::where('entity_type', 'academic_year')
            ->where('entity_id', $year->id)
            ->where('action', 'update')
            ->first();

        $this->assertNotNull($audit);
        $this->assertSame('2026-07-01', $audit->old_values['start_date']);
        $this->assertSame('2026-07-15', $audit->new_values['start_date']);
    }

    private function admin(): User
    {
        $admin = User::factory()->create();
        $admin->assignRole('admin');

        return $admin;
    }
}
