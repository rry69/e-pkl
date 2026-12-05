<?php

namespace Tests\Feature;

use App\Models\Assessment;
use App\Models\Place;
use App\Models\Placement;
use App\Models\Student;
use App\Models\User;
use Database\Seeders\RolePermissionSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class AssessmentManagementTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();

        $this->seed(RolePermissionSeeder::class);
    }

    public function test_admin_can_finalize_both_components_and_see_weighted_result(): void
    {
        $admin = $this->makeAdmin();
        $placement = $this->makePlacement();

        $this->actingAs($admin)
            ->get('/assessments')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('assessments/index')
                ->has('rows', 1)
                ->where('rows.0.components.lapangan.weight', 60)
                ->where('rows.0.components.sekolah.weight', 40)
                ->where('rows.0.final', null)
            );

        $this->actingAs($admin)
            ->patch("/placements/{$placement->id}/assessments/lapangan", ['score' => 80, 'status' => 'final'])
            ->assertRedirect();
        $this->actingAs($admin)
            ->patch("/placements/{$placement->id}/assessments/sekolah", ['score' => 90, 'status' => 'final'])
            ->assertRedirect();

        $this->assertDatabaseHas('assessments', [
            'placement_id' => $placement->id,
            'component' => 'lapangan',
            'status' => 'final',
        ]);
        $this->assertDatabaseHas('assessment_audits', ['action' => 'finalized', 'new_score' => 80]);

        $this->actingAs($admin)
            ->get('/assessments')
            ->assertInertia(fn (Assert $page) => $page
                ->where('rows.0.final.display', 84)
                ->where('rows.0.components.lapangan.status', 'final')
                ->where('rows.0.components.sekolah.status', 'final')
                ->has('rows.0.audits', 2)
            );
    }

    public function test_evaluators_only_edit_their_own_component_for_assigned_placements(): void
    {
        $teacher = $this->makeTeacher();
        $otherTeacher = $this->makeTeacher();
        $supervisor = $this->makeSupervisor();
        $placement = $this->makePlacement([
            'teacher_id' => $teacher->id,
            'supervisor_id' => $supervisor->id,
        ]);
        $otherPlacement = $this->makePlacement(['teacher_id' => $otherTeacher->id]);

        $this->actingAs($teacher)
            ->get('/assessments')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->has('rows', 1)
                ->where('rows.0.placement_id', $placement->id)
            );

        $this->actingAs($teacher)
            ->patch("/placements/{$placement->id}/assessments/sekolah", ['score' => 85, 'status' => 'draft'])
            ->assertRedirect();
        $this->actingAs($teacher)
            ->patch("/placements/{$placement->id}/assessments/lapangan", ['score' => 85, 'status' => 'draft'])
            ->assertForbidden();
        $this->actingAs($teacher)
            ->patch("/placements/{$otherPlacement->id}/assessments/sekolah", ['score' => 85, 'status' => 'draft'])
            ->assertForbidden();

        $this->actingAs($supervisor)
            ->patch("/placements/{$placement->id}/assessments/lapangan", ['score' => 90, 'status' => 'draft'])
            ->assertRedirect();
        $this->actingAs($supervisor)
            ->patch("/placements/{$placement->id}/assessments/sekolah", ['score' => 90, 'status' => 'draft'])
            ->assertForbidden();

        $studentUser = $placement->student->user;
        $studentUser->assignRole('peserta');

        $this->actingAs($studentUser)->get('/assessments')->assertForbidden();
    }

    public function test_final_component_is_read_only_and_participant_sees_result_only_when_complete(): void
    {
        $admin = $this->makeAdmin();
        $placement = $this->makePlacement();
        $studentUser = $placement->student->user;
        $studentUser->assignRole('peserta');

        $this->actingAs($admin)
            ->patch("/placements/{$placement->id}/assessments/lapangan", ['score' => 80, 'status' => 'final'])
            ->assertRedirect();

        $this->actingAs($admin)
            ->patch("/placements/{$placement->id}/assessments/lapangan", ['score' => 70, 'status' => 'final'])
            ->assertStatus(422);

        $this->actingAs($studentUser)
            ->get('/dashboard')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page->where('own.assessment', null));

        $this->actingAs($admin)
            ->patch("/placements/{$placement->id}/assessments/sekolah", ['score' => 90, 'status' => 'final'])
            ->assertRedirect();

        $this->actingAs($studentUser)
            ->get('/dashboard')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->where('own.assessment.raw', 84)
                ->where('own.assessment.display', 84)
            );
    }

    public function test_admin_can_change_weights_only_when_total_is_one_hundred(): void
    {
        $admin = $this->makeAdmin();
        $teacher = $this->makeTeacher();
        $placement = $this->makePlacement(['teacher_id' => $teacher->id]);

        $this->actingAs($admin)
            ->patch("/placements/{$placement->id}/assessment-weights", ['lapangan' => 50, 'sekolah' => 40])
            ->assertSessionHasErrors('lapangan');

        $this->actingAs($teacher)
            ->patch("/placements/{$placement->id}/assessment-weights", ['lapangan' => 50, 'sekolah' => 50])
            ->assertForbidden();

        $this->actingAs($admin)
            ->patch("/placements/{$placement->id}/assessment-weights", ['lapangan' => 50, 'sekolah' => 50])
            ->assertRedirect();

        $this->assertSame(50, Assessment::where('placement_id', $placement->id)->where('component', 'lapangan')->value('weight'));
        $this->assertSame(50, Assessment::where('placement_id', $placement->id)->where('component', 'sekolah')->value('weight'));

        $this->actingAs($admin)
            ->patch("/placements/{$placement->id}/assessments/lapangan", ['score' => 80, 'status' => 'final'])
            ->assertRedirect();
        $this->actingAs($admin)
            ->patch("/placements/{$placement->id}/assessment-weights", ['lapangan' => 60, 'sekolah' => 40])
            ->assertStatus(422);
    }

    public function test_only_active_or_completed_placements_can_be_assessed(): void
    {
        $admin = $this->makeAdmin();
        $placement = $this->makePlacement(['status' => 'diajukan']);

        $this->actingAs($admin)
            ->patch("/placements/{$placement->id}/assessments/lapangan", ['score' => 80, 'status' => 'draft'])
            ->assertStatus(422);

        $this->actingAs($admin)
            ->get('/assessments')
            ->assertInertia(fn (Assert $page) => $page->has('rows', 0));
    }

    private function makeAdmin(): User
    {
        $admin = User::factory()->create();
        $admin->assignRole('admin');

        return $admin;
    }

    private function makeTeacher(): User
    {
        $teacher = User::factory()->create();
        $teacher->assignRole('guru');

        return $teacher;
    }

    private function makeSupervisor(): User
    {
        $supervisor = User::factory()->create();
        $supervisor->assignRole('pembimbing_lapangan');

        return $supervisor;
    }

    /** @param array<string, mixed> $overrides */
    private function makePlacement(array $overrides = []): Placement
    {
        $student = Student::factory()->create();
        $place = Place::factory()->create();
        $teacher = $this->makeTeacher();
        $supervisor = $this->makeSupervisor();

        return $student->placements()->create([
            'place_id' => $place->id,
            'academic_year_id' => $student->academic_year_id,
            'teacher_id' => $teacher->id,
            'supervisor_id' => $supervisor->id,
            'status' => 'aktif',
            'start_date' => '2026-11-20',
            'end_date' => '2026-12-31',
            ...$overrides,
        ]);
    }
}
