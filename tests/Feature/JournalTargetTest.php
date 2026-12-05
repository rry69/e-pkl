<?php

namespace Tests\Feature;

use App\Enums\JournalStatus;
use App\Models\Journal;
use App\Models\JournalTarget;
use App\Models\Place;
use App\Models\Placement;
use App\Models\Student;
use App\Models\User;
use App\Support\JournalProgress;
use Database\Seeders\RolePermissionSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class JournalTargetTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();

        $this->seed(RolePermissionSeeder::class);
    }

    public function test_admin_can_create_and_update_target_without_duplicates(): void
    {
        $admin = User::factory()->create();
        $admin->assignRole('admin');
        $placement = $this->makePlacement();

        $this->actingAs($admin)
            ->patch("/placements/{$placement->id}/journal-target", ['target' => 20])
            ->assertRedirect();
        $this->assertDatabaseHas('journal_targets', ['placement_id' => $placement->id, 'target' => 20]);

        $this->actingAs($admin)
            ->patch("/placements/{$placement->id}/journal-target", ['target' => 25])
            ->assertRedirect();

        $this->assertSame(1, JournalTarget::where('placement_id', $placement->id)->count());
        $this->assertSame(25, JournalTarget::where('placement_id', $placement->id)->value('target'));
    }

    public function test_target_requires_permission_and_an_active_placement(): void
    {
        $teacher = User::factory()->create();
        $teacher->assignRole('guru');
        $placement = $this->makePlacement(['teacher_id' => $teacher->id]);

        $this->actingAs($teacher)
            ->patch("/placements/{$placement->id}/journal-target", ['target' => 10])
            ->assertForbidden();
        $this->assertDatabaseMissing('journal_targets', ['placement_id' => $placement->id]);

        $admin = User::factory()->create();
        $admin->assignRole('admin');
        $completed = $this->makePlacement(['status' => 'selesai']);

        $this->actingAs($admin)
            ->patch("/placements/{$completed->id}/journal-target", ['target' => 10])
            ->assertStatus(422);
        $this->assertDatabaseMissing('journal_targets', ['placement_id' => $completed->id]);
    }

    public function test_progress_counts_only_validated_journals_and_caps_display_percentage(): void
    {
        $placement = $this->makePlacement();

        foreach ([JournalStatus::Divalidasi, JournalStatus::Divalidasi, JournalStatus::Menunggu, JournalStatus::Ditolak] as $status) {
            Journal::factory()->create(['placement_id' => $placement->id, 'status' => $status]);
        }

        JournalTarget::create(['placement_id' => $placement->id, 'target' => 3]);

        $progress = JournalProgress::forPlacement($placement->fresh(['journalTarget']));

        $this->assertSame([
            'target' => 3,
            'validated_count' => 2,
            'percentage' => 66,
            'remaining' => 1,
        ], $progress);

        JournalTarget::where('placement_id', $placement->id)->update(['target' => 1]);

        $capped = JournalProgress::forPlacement($placement->fresh(['journalTarget']));

        $this->assertSame(100, $capped['percentage']);
        $this->assertSame(0, $capped['remaining']);
    }

    public function test_progress_without_target_is_zero_and_review_page_exposes_assigned_progress(): void
    {
        $teacher = User::factory()->create();
        $teacher->assignRole('guru');
        $placement = $this->makePlacement(['teacher_id' => $teacher->id]);

        $this->assertSame(0, JournalProgress::forPlacement($placement)['target']);

        Journal::factory()->create(['placement_id' => $placement->id, 'status' => JournalStatus::Divalidasi]);
        JournalTarget::create(['placement_id' => $placement->id, 'target' => 4]);

        $this->actingAs($teacher)
            ->get('/journals/review')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->where("progress.{$placement->id}.target", 4)
                ->where("progress.{$placement->id}.validated_count", 1)
                ->where("progress.{$placement->id}.percentage", 25)
            );
    }

    public function test_participant_dashboard_and_journal_page_show_progress_without_blocking(): void
    {
        $placement = $this->makePlacement();
        $studentUser = $placement->student->user;
        $studentUser->assignRole('peserta');

        Journal::factory()->create(['placement_id' => $placement->id, 'status' => JournalStatus::Divalidasi]);
        JournalTarget::create(['placement_id' => $placement->id, 'target' => 2]);

        $this->actingAs($studentUser)
            ->get('/journals')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->where('progress.target', 2)
                ->where('progress.validated_count', 1)
                ->where('canWrite', true)
            );

        $this->actingAs($studentUser)
            ->get('/dashboard')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->where('own.journal_progress.target', 2)
                ->where('own.journal_progress.validated_count', 1)
            );
    }

    /** @param array<string, mixed> $overrides */
    private function makePlacement(array $overrides = []): Placement
    {
        $student = Student::factory()->create();
        $student->user->assignRole('peserta');
        $place = Place::factory()->create();
        $teacher = User::factory()->create();
        $teacher->assignRole('guru');
        $supervisor = User::factory()->create(['place_id' => $place->id]);
        $supervisor->assignRole('pembimbing_lapangan');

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
