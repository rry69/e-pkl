<?php

namespace Tests\Feature;

use App\Enums\PlacementStatus;
use App\Enums\Permission;
use App\Models\AcademicYear;
use App\Models\Place;
use App\Models\Student;
use App\Models\User;
use Database\Seeders\RolePermissionSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Schema;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class PlacementManagementTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();

        $this->seed(RolePermissionSeeder::class);
    }

    public function test_placement_schema_columns_casts_and_relationships(): void
    {
        $this->assertTrue(Schema::hasTable('placements'));
        $this->assertTrue(Schema::hasColumns('placements', [
            'student_id', 'place_id', 'academic_year_id', 'teacher_id', 'supervisor_id',
            'status', 'start_date', 'end_date', 'note', 'decision_note', 'decided_by',
            'decided_at', 'created_at', 'updated_at',
        ]));

        $year = AcademicYear::factory()->create();
        $student = Student::factory()->create(['academic_year_id' => $year->id]);
        $place = Place::factory()->create();
        $teacher = User::factory()->create();
        $supervisor = User::factory()->create();
        $decider = User::factory()->create();
        $placement = $student->placements()->create([
            'place_id' => $place->id,
            'academic_year_id' => $year->id,
            'teacher_id' => $teacher->id,
            'supervisor_id' => $supervisor->id,
            'decided_by' => $decider->id,
            'start_date' => $year->start_date,
            'end_date' => $year->end_date,
        ]);

        $this->assertSame(PlacementStatus::Diajukan, $placement->fresh()->status);
        $this->assertTrue($placement->student->is($student));
        $this->assertTrue($placement->place->is($place));
        $this->assertTrue($placement->academicYear->is($year));
        $this->assertTrue($placement->teacher->is($teacher));
        $this->assertTrue($placement->supervisor->is($supervisor));
        $this->assertTrue($placement->decider->is($decider));
    }

    public function test_user_place_relation_and_place_supervisors(): void
    {
        $place = Place::factory()->create();
        $supervisor = User::factory()->create(['place_id' => $place->id]);

        $this->assertTrue($supervisor->place->is($place));
        $this->assertTrue($place->supervisors->contains($supervisor));
    }

    public function test_placement_permission_catalog_and_default_role_grants(): void
    {
        $this->assertContains('placements.apply', Permission::values());
        $this->assertContains('placements.view', Permission::values());
        $this->assertContains('placements.approve', Permission::values());
        $this->assertContains('placements.manage', Permission::values());
        $this->assertTrue($this->role('admin')->hasAllPermissions(Permission::values()));
        $this->assertTrue($this->role('guru')->hasPermissionTo('placements.view'));
        $this->assertTrue($this->role('guru')->hasPermissionTo('placements.approve'));
        $this->assertTrue($this->role('peserta')->hasPermissionTo('placements.apply'));
    }

    public function test_staff_and_peserta_placement_page_access(): void
    {
        $admin = $this->admin();
        $guru = User::factory()->create();
        $guru->assignRole('guru');
        $peserta = User::factory()->create();
        $peserta->assignRole('peserta');

        $this->actingAs($admin)->get('/placements')->assertOk();
        $this->actingAs($guru)->get('/placements')->assertOk();
        $this->actingAs($peserta)->get('/placements')->assertForbidden();
        $this->actingAs($peserta)->get('/my-placement')->assertOk();
        $this->actingAs($guru)->get('/my-placement')->assertForbidden();
    }

    private function role(string $name): \App\Models\Role
    {
        return \App\Models\Role::findByName($name);
    }
}
