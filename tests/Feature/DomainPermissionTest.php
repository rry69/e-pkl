<?php

namespace Tests\Feature;

use App\Enums\Permission as PermissionEnum;
use App\Models\User;
use Database\Seeders\RolePermissionSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class DomainPermissionTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();

        $this->seed(RolePermissionSeeder::class);
    }

    public function test_all_domain_permissions_are_registered(): void
    {
        $expected = [
            'academic_years.view',
            'academic_years.manage',
            'students.view',
            'students.manage',
            'classes.manage',
            'majors.manage',
            'places.view',
            'places.manage',
            'settings.manage',
        ];

        foreach ($expected as $permission) {
            $this->assertDatabaseHas('permissions', [
                'name' => $permission,
                'guard_name' => 'web',
            ]);
            $this->assertContains($permission, PermissionEnum::values());
        }
    }

    public function test_admin_has_all_domain_permissions(): void
    {
        $admin = User::factory()->create();
        $admin->assignRole('admin');

        $this->assertTrue($admin->can('academic_years.view'));
        $this->assertTrue($admin->can('academic_years.manage'));
        $this->assertTrue($admin->can('students.view'));
        $this->assertTrue($admin->can('students.manage'));
        $this->assertTrue($admin->can('classes.manage'));
        $this->assertTrue($admin->can('majors.manage'));
        $this->assertTrue($admin->can('places.view'));
        $this->assertTrue($admin->can('places.manage'));
        $this->assertTrue($admin->can('settings.manage'));
    }

    public function test_guru_has_students_view_permission_only_from_master_domain(): void
    {
        $guru = User::factory()->create();
        $guru->assignRole('guru');

        $this->assertTrue($guru->can('students.view'));
        $this->assertFalse($guru->can('academic_years.manage'));
        $this->assertFalse($guru->can('students.manage'));
        $this->assertFalse($guru->can('classes.manage'));
        $this->assertFalse($guru->can('majors.manage'));
        $this->assertTrue($guru->can('places.view'));
        $this->assertFalse($guru->can('places.manage'));
        $this->assertFalse($guru->can('settings.manage'));
    }

    public function test_peserta_has_no_master_domain_permissions(): void
    {
        $peserta = User::factory()->create();
        $peserta->assignRole('peserta');

        $this->assertFalse($peserta->can('academic_years.view'));
        $this->assertFalse($peserta->can('academic_years.manage'));
        $this->assertFalse($peserta->can('students.view'));
        $this->assertFalse($peserta->can('students.manage'));
        $this->assertFalse($peserta->can('classes.manage'));
        $this->assertFalse($peserta->can('majors.manage'));
        $this->assertFalse($peserta->can('places.view'));
        $this->assertFalse($peserta->can('places.manage'));
        $this->assertFalse($peserta->can('settings.manage'));
    }

    public function test_assessment_permissions_are_registered_and_granted(): void
    {
        foreach (['assessments.manage', 'assessments.field', 'assessments.school'] as $permission) {
            $this->assertContains($permission, PermissionEnum::values());
            $this->assertDatabaseHas('permissions', ['name' => $permission, 'guard_name' => 'web']);
        }

        $admin = User::factory()->create();
        $admin->assignRole('admin');
        $guru = User::factory()->create();
        $guru->assignRole('guru');
        $supervisor = User::factory()->create();
        $supervisor->assignRole('pembimbing_lapangan');
        $peserta = User::factory()->create();
        $peserta->assignRole('peserta');

        $this->assertTrue($admin->can('assessments.manage'));
        $this->assertTrue($admin->can('assessments.field'));
        $this->assertTrue($admin->can('assessments.school'));

        $this->assertTrue($guru->can('assessments.school'));
        $this->assertFalse($guru->can('assessments.field'));

        $this->assertTrue($supervisor->can('assessments.field'));
        $this->assertFalse($supervisor->can('assessments.school'));

        $this->assertFalse($peserta->can('assessments.manage'));
        $this->assertFalse($peserta->can('assessments.field'));
        $this->assertFalse($peserta->can('assessments.school'));
    }

    public function test_attendance_journal_and_monitoring_permissions_are_registered_and_granted(): void
    {
        $expected = [
            'attendance.check', 'attendance.view', 'attendance.decide',
            'journals.write', 'journals.review', 'journals.comment', 'monitoring.view',
        ];

        foreach ($expected as $permission) {
            $this->assertContains($permission, PermissionEnum::values());
            $this->assertDatabaseHas('permissions', ['name' => $permission, 'guard_name' => 'web']);
        }

        $admin = User::factory()->create();
        $admin->assignRole('admin');
        $guru = User::factory()->create();
        $guru->assignRole('guru');
        $supervisor = User::factory()->create();
        $supervisor->assignRole('pembimbing_lapangan');
        $peserta = User::factory()->create();
        $peserta->assignRole('peserta');

        $this->assertTrue($admin->can('attendance.decide'));
        $this->assertTrue($admin->can('journals.comment'));

        $this->assertTrue($guru->can('attendance.view'));
        $this->assertTrue($guru->can('attendance.decide'));
        $this->assertTrue($guru->can('journals.review'));
        $this->assertTrue($guru->can('monitoring.view'));
        $this->assertFalse($guru->can('journals.comment'));

        $this->assertTrue($supervisor->can('attendance.view'));
        $this->assertFalse($supervisor->can('attendance.decide'));
        $this->assertTrue($supervisor->can('journals.comment'));
        $this->assertTrue($supervisor->can('monitoring.view'));

        $this->assertTrue($peserta->can('attendance.check'));
        $this->assertTrue($peserta->can('journals.write'));
        $this->assertFalse($peserta->can('monitoring.view'));
    }
}
