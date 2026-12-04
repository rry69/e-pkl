<?php

namespace Tests\Feature;

use App\Enums\PlacementStatus;
use App\Models\AcademicYear;
use App\Models\Place;
use App\Models\Student;
use App\Models\User;
use Database\Seeders\RolePermissionSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Schema;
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
}
