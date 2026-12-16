<?php

namespace Tests\Feature;

use App\Models\Assessment;
use App\Models\AssessmentAudit;
use App\Models\AssessmentWeightAudit;
use App\Models\Place;
use App\Models\Placement;
use App\Models\Role;
use App\Models\Student;
use App\Models\User;
use Database\Seeders\RolePermissionSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;
use RuntimeException;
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
        $supervisor->update(['place_id' => $placement->place_id]);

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

    public function test_custom_role_with_field_permission_sees_and_edits_assigned_placement(): void
    {
        $placement = $this->makePlacement();
        $evaluator = User::factory()->create(['place_id' => $placement->place_id]);
        $role = Role::firstOrCreate(
            ['name' => 'penilai_khusus', 'guard_name' => 'web'],
            ['label' => 'Penilai Khusus'],
        );
        $role->givePermissionTo('assessments.field');
        $evaluator->assignRole($role);
        $placement->update(['supervisor_id' => $evaluator->id]);

        $this->actingAs($evaluator)
            ->get('/assessments')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->has('rows', 1)
                ->where('rows.0.placement_id', $placement->id));

        $this->actingAs($evaluator)
            ->patch("/placements/{$placement->id}/assessments/lapangan", ['score' => 88, 'status' => 'draft'])
            ->assertRedirect();
    }

    public function test_score_rejects_more_than_two_decimals_and_unknown_fields(): void
    {
        $admin = $this->makeAdmin();
        $placement = $this->makePlacement();
        $url = "/placements/{$placement->id}/assessments/lapangan";

        $this->actingAs($admin)
            ->patch($url, ['score' => 80.123, 'status' => 'draft'])
            ->assertSessionHasErrors('score');
        $this->actingAs($admin)
            ->patch($url, ['score' => 80, 'status' => 'draft', 'is_admin' => true])
            ->assertSessionHasErrors('is_admin');
        $this->actingAs($admin)
            ->patch("/placements/{$placement->id}/assessment-weights", ['lapangan' => 50, 'sekolah' => 50, 'school_id' => 9])
            ->assertSessionHasErrors('school_id');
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

    private function makeSupervisor(?int $placeId = null): User
    {
        $supervisor = User::factory()->create(['place_id' => $placeId]);
        $supervisor->assignRole('pembimbing_lapangan');

        return $supervisor;
    }

    public function test_finalize_rolls_back_when_audit_creation_fails(): void
    {
        $admin = $this->makeAdmin();
        $placement = $this->makePlacement();
        $url = "/placements/{$placement->id}/assessments/lapangan";

        $this->actingAs($admin)
            ->patch($url, ['score' => 50, 'status' => 'draft'])
            ->assertRedirect();

        AssessmentAudit::creating(function (): void {
            throw new RuntimeException('audit boom');
        });

        $this->actingAs($admin)
            ->patch($url, ['score' => 80, 'status' => 'final'])
            ->assertStatus(500);

        // Transaksi: nilai tetap draft 50 karena audit gagal me-rollback finalisasi.
        $this->assertDatabaseHas('assessments', [
            'placement_id' => $placement->id,
            'component' => 'lapangan',
            'status' => 'draft',
            'score' => 50,
        ]);
        $this->assertSame(0, AssessmentAudit::where('action', 'finalized')->count());
    }

    public function test_admin_can_correct_final_score_with_reason_and_original_audit_remains(): void
    {
        $admin = $this->makeAdmin();
        $placement = $this->makePlacement();

        $this->actingAs($admin)
            ->patch("/placements/{$placement->id}/assessments/lapangan", ['score' => 8, 'status' => 'final'])
            ->assertRedirect();
        $this->actingAs($admin)
            ->patch("/placements/{$placement->id}/assessments/sekolah", ['score' => 90, 'status' => 'final'])
            ->assertRedirect();

        $this->actingAs($admin)
            ->patch("/placements/{$placement->id}/assessments/lapangan/correct", [
                'score' => 80,
                'reason' => 'Salah input 8, seharusnya 80.',
            ])
            ->assertRedirect();

        $this->assertDatabaseHas('assessments', [
            'placement_id' => $placement->id,
            'component' => 'lapangan',
            'status' => 'final',
            'score' => 80,
        ]);
        // Audit finalisasi asli tetap utuh; koreksi adalah entri baru terpisah.
        $this->assertDatabaseHas('assessment_audits', [
            'action' => 'finalized',
            'old_score' => null,
            'new_score' => 8,
            'user_id' => $admin->id,
        ]);
        $this->assertDatabaseHas('assessment_audits', [
            'action' => 'corrected',
            'old_score' => 8,
            'new_score' => 80,
            'old_status' => 'final',
            'new_status' => 'final',
            'note' => 'Salah input 8, seharusnya 80.',
            'user_id' => $admin->id,
        ]);

        $this->actingAs($admin)
            ->get('/assessments')
            ->assertInertia(fn (Assert $page) => $page
                ->where('rows.0.final.display', 84)
                ->where('rows.0.components.lapangan.can_correct', true)
                ->where('rows.0.components.sekolah.can_correct', true)
            );
    }

    public function test_correction_requires_reason_admin_and_final_status(): void
    {
        $admin = $this->makeAdmin();
        $placement = $this->makePlacement();
        $supervisor = $placement->supervisor;
        $url = "/placements/{$placement->id}/assessments/lapangan/correct";

        $this->actingAs($admin)
            ->patch("/placements/{$placement->id}/assessments/lapangan", ['score' => 8, 'status' => 'final'])
            ->assertRedirect();

        $this->actingAs($supervisor)
            ->patch($url, ['score' => 80, 'reason' => 'Salah input.'])
            ->assertForbidden();

        $this->actingAs($admin)
            ->patch($url, ['score' => 80])
            ->assertSessionHasErrors('reason');

        $this->actingAs($admin)
            ->patch("/placements/{$placement->id}/assessments/sekolah/correct", [
                'score' => 80,
                'reason' => 'Belum final.',
            ])
            ->assertStatus(422);

        $this->assertDatabaseHas('assessments', [
            'placement_id' => $placement->id,
            'component' => 'lapangan',
            'status' => 'final',
            'score' => 8,
        ]);
        $this->assertSame(0, AssessmentAudit::where('action', 'corrected')->count());
    }

    public function test_correction_blocked_when_placement_withdrawn_or_year_archived(): void
    {
        $admin = $this->makeAdmin();
        $placement = $this->makePlacement();
        $url = "/placements/{$placement->id}/assessments/lapangan/correct";

        $this->actingAs($admin)
            ->patch("/placements/{$placement->id}/assessments/lapangan", ['score' => 8, 'status' => 'final'])
            ->assertRedirect();

        $placement->update(['status' => 'ditarik']);
        $this->actingAs($admin)
            ->patch($url, ['score' => 80, 'reason' => 'Salah input.'])
            ->assertStatus(422);

        $placement->update(['status' => 'aktif']);
        $placement->academicYear->update(['archived_at' => now(), 'archived_by' => $admin->id]);
        $this->actingAs($admin)
            ->patch($url, ['score' => 80, 'reason' => 'Salah input.'])
            ->assertStatus(422);

        $this->assertDatabaseHas('assessments', [
            'placement_id' => $placement->id,
            'component' => 'lapangan',
            'status' => 'final',
            'score' => 8,
        ]);
        $this->assertSame(0, AssessmentAudit::where('action', 'corrected')->count());
    }

    public function test_stale_screen_cannot_overwrite_newer_draft_or_finalize_over_it(): void
    {
        $admin = $this->makeAdmin();
        $placement = $this->makePlacement();
        $url = "/placements/{$placement->id}/assessments/lapangan";

        $this->actingAs($admin)
            ->patch($url, ['score' => 90, 'status' => 'draft'])
            ->assertRedirect();

        $this->actingAs($admin)
            ->patch($url, ['score' => 80, 'status' => 'final', 'expected_score' => 80])
            ->assertSessionHasErrors('score');

        $this->assertDatabaseHas('assessments', [
            'placement_id' => $placement->id,
            'component' => 'lapangan',
            'status' => 'draft',
            'score' => 90,
        ]);
        $this->assertSame(0, AssessmentAudit::where('action', 'finalized')->count());

        $this->actingAs($admin)
            ->patch($url, ['score' => 80, 'status' => 'final', 'expected_score' => 90])
            ->assertRedirect();

        $this->assertDatabaseHas('assessments', [
            'placement_id' => $placement->id,
            'component' => 'lapangan',
            'status' => 'final',
            'score' => 80,
        ]);
    }

    public function test_stale_correction_cannot_overwrite_newer_correction(): void
    {
        $admin = $this->makeAdmin();
        $placement = $this->makePlacement();
        $url = "/placements/{$placement->id}/assessments/lapangan/correct";

        $this->actingAs($admin)
            ->patch("/placements/{$placement->id}/assessments/lapangan", ['score' => 80, 'status' => 'final'])
            ->assertRedirect();
        $this->actingAs($admin)
            ->patch($url, ['score' => 85, 'reason' => 'Koreksi pertama.', 'expected_score' => 80])
            ->assertRedirect();

        $this->actingAs($admin)
            ->patch($url, ['score' => 70, 'reason' => 'Koreksi basi.', 'expected_score' => 80])
            ->assertSessionHasErrors('score');

        $this->assertDatabaseHas('assessments', [
            'placement_id' => $placement->id,
            'component' => 'lapangan',
            'status' => 'final',
            'score' => 85,
        ]);
        $this->assertSame(1, AssessmentAudit::where('action', 'corrected')->count());
    }

    public function test_supervisor_from_another_place_loses_assessment_access(): void
    {
        $placement = $this->makePlacement();
        $supervisor = $placement->supervisor;

        $this->actingAs($supervisor)->get('/assessments')
            ->assertInertia(fn (Assert $page) => $page->has('rows', 1));

        // Tempat berubah di luar alur penugasan resmi: akses penilaian tertutup.
        $placement->update(['place_id' => Place::factory()->create()->id]);

        $this->actingAs($supervisor)->get('/assessments')
            ->assertInertia(fn (Assert $page) => $page->has('rows', 0));
        $this->actingAs($supervisor)
            ->patch("/placements/{$placement->id}/assessments/lapangan", ['score' => 81, 'status' => 'draft'])
            ->assertForbidden();
        $this->assertSame(0, AssessmentAudit::count());
    }

    public function test_single_component_final_notification_says_final_score_is_waiting_and_both_final_says_available(): void
    {
        $placement = $this->makePlacement();
        $studentUser = $placement->student->user;

        $this->actingAs($placement->supervisor)
            ->patch("/placements/{$placement->id}/assessments/lapangan", ['score' => 80, 'status' => 'final'])
            ->assertRedirect();

        $firstTeacher = $placement->teacher->notifications->firstWhere('data.type', 'assessment_finalized');
        $this->assertStringContainsString('masih menunggu', $firstTeacher->data['body']);
        $this->assertStringContainsString($placement->student->name, $firstTeacher->data['body']);

        $firstStudent = $studentUser->notifications->firstWhere('data.type', 'assessment_finalized');
        $this->assertStringContainsString('Nilai akhir belum tersedia', $firstStudent->data['body']);
        $this->assertStringContainsString('masih menunggu', $firstStudent->data['body']);

        $this->actingAs($placement->teacher)
            ->patch("/placements/{$placement->id}/assessments/sekolah", ['score' => 90, 'status' => 'final'])
            ->assertRedirect();

        $studentNotifications = $studentUser->fresh()->notifications
            ->filter(fn ($n) => ($n->data['type'] ?? null) === 'assessment_finalized')
            ->values();
        $this->assertCount(2, $studentNotifications);
        $this->assertStringContainsString('nilai akhir Anda sekarang tersedia', $studentNotifications->last()->data['body']);
    }

    public function test_weight_change_writes_weight_audit_with_old_and_new_values(): void
    {
        $admin = $this->makeAdmin();
        $placement = $this->makePlacement();

        $this->actingAs($admin)
            ->patch("/placements/{$placement->id}/assessment-weights", ['lapangan' => 70, 'sekolah' => 30])
            ->assertRedirect();

        $this->assertDatabaseHas('assessment_weight_audits', [
            'placement_id' => $placement->id,
            'user_id' => $admin->id,
            'old_lapangan' => 60,
            'old_sekolah' => 40,
            'new_lapangan' => 70,
            'new_sekolah' => 30,
        ]);

        $this->actingAs($admin)->get('/assessments')
            ->assertInertia(fn (Assert $page) => $page
                ->where('rows.0.audits_total', 1)
                ->where('rows.0.audits.0.action', 'weights_updated')
                ->where('rows.0.audits.0.note', 'Bobot diubah: Lapangan 60% menjadi 70%, Sekolah 40% menjadi 30%.')
            );

        // Menyimpan bobot yang sama bukan perubahan: tidak ada audit baru.
        $this->actingAs($admin)
            ->patch("/placements/{$placement->id}/assessment-weights", ['lapangan' => 70, 'sekolah' => 30])
            ->assertRedirect();
        $this->assertSame(1, AssessmentWeightAudit::count());
    }

    public function test_assessment_index_ships_all_filtered_rows_for_client_paging_and_searches_on_server(): void
    {
        $admin = $this->makeAdmin();

        for ($i = 0; $i < 29; $i++) {
            $this->makePlacement();
        }
        $lastPlacement = $this->makePlacement();

        // Every filtered row ships once (per_page=25 metadata describes the
        // client slices), so next/prev never re-request.
        $this->actingAs($admin)->get('/assessments')
            ->assertInertia(fn (Assert $page) => $page
                ->has('rows', 30)
                ->where('pagination.total', 30)
                ->where('pagination.per_page', 25)
                ->where('pagination.last_page', 2)
                ->where('pagination.current_page', 1)
                ->where('rows.0.academic_year', $lastPlacement->fresh()->academicYear->name)
            );

        $this->actingAs($admin)->get('/assessments?page=2')
            ->assertInertia(fn (Assert $page) => $page
                ->has('rows', 30)
                ->where('pagination.current_page', 1)
            );

        $student = Student::factory()->create(['name' => 'SiswaCariUnikXYZ']);
        $place = Place::factory()->create();
        $target = $student->placements()->create([
            'place_id' => $place->id,
            'academic_year_id' => $student->academic_year_id,
            'teacher_id' => $this->makeTeacher()->id,
            'supervisor_id' => $this->makeSupervisor($place->id)->id,
            'status' => 'aktif',
            'start_date' => '2026-11-20',
            'end_date' => '2026-12-31',
        ]);

        $this->actingAs($admin)->get('/assessments?search=SiswaCariUnikXYZ')
            ->assertInertia(fn (Assert $page) => $page
                ->has('rows', 1)
                ->where('rows.0.student.name', 'SiswaCariUnikXYZ')
                ->where('pagination.total', 1)
                ->where('filters.search', 'SiswaCariUnikXYZ')
            );

        // GET murni membaca: tidak lagi membuat baris komponen.
        $this->assertSame(0, $target->fresh()->assessments()->count());
    }

    public function test_assessment_audit_history_endpoint_pages_beyond_twenty_and_rejects_unassigned(): void
    {
        $admin = $this->makeAdmin();
        $placement = $this->makePlacement();

        for ($i = 1; $i <= 25; $i++) {
            $this->actingAs($admin)
                ->patch("/placements/{$placement->id}/assessments/sekolah", ['score' => 50 + $i, 'status' => 'draft'])
                ->assertRedirect();
        }

        $this->actingAs($this->makeTeacher())
            ->getJson("/placements/{$placement->id}/assessment-audits?page=1")
            ->assertForbidden();

        $this->actingAs($placement->supervisor)
            ->getJson("/placements/{$placement->id}/assessment-audits?page=1")
            ->assertOk();

        $this->actingAs($admin)
            ->getJson("/placements/{$placement->id}/assessment-audits?page=1")
            ->assertOk()
            ->assertJsonCount(20, 'data')
            ->assertJsonPath('total', 25)
            ->assertJsonPath('last_page', 2);
        $firstPage = $this->actingAs($admin)
            ->getJson("/placements/{$placement->id}/assessment-audits?page=1")->json('data');
        $this->assertEquals(75.0, (float) $firstPage[0]['new_score']);

        $secondPage = $this->actingAs($admin)
            ->getJson("/placements/{$placement->id}/assessment-audits?page=2")
            ->assertOk()
            ->assertJsonCount(5, 'data')
            ->json('data');
        $this->assertEquals(55.0, (float) $secondPage[0]['new_score']);

        // Audit bobot ikut satu riwayat yang sama.
        $this->actingAs($admin)
            ->patch("/placements/{$placement->id}/assessment-weights", ['lapangan' => 70, 'sekolah' => 30])
            ->assertRedirect();
        $merged = $this->actingAs($admin)
            ->getJson("/placements/{$placement->id}/assessment-audits?page=1")->json('data');
        $this->assertContains('weights_updated', array_column($merged, 'action'));
    }

    public function test_participant_dashboard_placement_choice_is_scoped_to_own_placements(): void
    {
        $admin = $this->makeAdmin();
        $first = $this->makePlacement();
        $student = $first->student;
        $studentUser = $student->user;
        $studentUser->assignRole('peserta');

        $this->actingAs($admin)
            ->patch("/placements/{$first->id}/assessments/lapangan", ['score' => 80, 'status' => 'final'])
            ->assertRedirect();
        $this->actingAs($admin)
            ->patch("/placements/{$first->id}/assessments/sekolah", ['score' => 90, 'status' => 'final'])
            ->assertRedirect();

        $secondPlace = Place::factory()->create();
        $second = $student->placements()->create([
            'place_id' => $secondPlace->id,
            'academic_year_id' => $student->academic_year_id,
            'teacher_id' => $first->teacher_id,
            'supervisor_id' => $this->makeSupervisor($secondPlace->id)->id,
            'status' => 'aktif',
            'start_date' => '2026-11-20',
            'end_date' => '2026-12-31',
        ]);
        $second->forceFill(['created_at' => now()->addMinute()])->save();

        $this->actingAs($studentUser)->get('/dashboard')
            ->assertInertia(fn (Assert $page) => $page
                ->where('own.assessment', null)
                ->where('own.selected_placement_id', $second->id)
                ->has('own.placements', 2)
            );

        $this->actingAs($studentUser)->get("/dashboard?placement_id={$first->id}")
            ->assertInertia(fn (Assert $page) => $page
                ->where('own.selected_placement_id', $first->id)
                ->where('own.assessment.display', 84)
            );

        $other = $this->makePlacement();
        $this->actingAs($studentUser)->get("/dashboard?placement_id={$other->id}")
            ->assertInertia(fn (Assert $page) => $page
                ->where('own.selected_placement_id', $second->id)
                ->where('own.assessment', null)
            );
    }

    public function test_student_account_with_placement_cannot_be_deleted(): void
    {
        $admin = $this->makeAdmin();
        $placement = $this->makePlacement();
        $studentUser = $placement->student->user;

        $this->actingAs($admin)->delete("/users/{$studentUser->id}")->assertRedirect();
        $this->assertDatabaseHas('users', ['id' => $studentUser->id]);
        $this->assertDatabaseHas('placements', ['id' => $placement->id]);

        $lonelyStudent = Student::factory()->create();
        $this->actingAs($admin)->delete("/users/{$lonelyStudent->user->id}")->assertRedirect('/users');
        $this->assertDatabaseMissing('users', ['id' => $lonelyStudent->user->id]);
    }

    public function test_assessment_update_endpoint_is_throttled(): void
    {
        $admin = $this->makeAdmin();
        $placement = $this->makePlacement();

        for ($i = 1; $i <= 60; $i++) {
            $this->actingAs($admin)
                ->patch("/placements/{$placement->id}/assessments/sekolah", ['score' => 50 + ($i % 10), 'status' => 'draft'])
                ->assertRedirect();
        }

        $this->actingAs($admin)
            ->patch("/placements/{$placement->id}/assessments/sekolah", ['score' => 60, 'status' => 'draft'])
            ->assertStatus(429);
    }

    public function test_rubric_aspects_are_computed_stored_with_note_and_must_match_score(): void
    {
        $admin = $this->makeAdmin();
        $placement = $this->makePlacement();

        $aspects = [
            'kedisiplinan' => 80,
            'keterampilan' => 90,
            'tanggung_jawab' => 85,
            'sikap' => 75,
        ];

        // 80*20% + 90*40% + 85*20% + 75*20% = 84.00 — nilai lain ditolak server.
        $this->actingAs($admin)
            ->patch("/placements/{$placement->id}/assessments/sekolah", [
                'score' => 90,
                'status' => 'draft',
                'aspects' => $aspects,
                'note' => 'Rajin, cepat membantu teman.',
            ])
            ->assertSessionHasErrors('score');

        // Aspek tidak lengkap dan aspek tak dikenal ditolak validasi.
        $incomplete = $aspects;
        unset($incomplete['sikap']);
        $this->actingAs($admin)
            ->patch("/placements/{$placement->id}/assessments/sekolah", [
                'score' => 84,
                'status' => 'draft',
                'aspects' => $incomplete,
            ])
            ->assertSessionHasErrors('aspects.sikap');

        $this->actingAs($admin)
            ->patch("/placements/{$placement->id}/assessments/sekolah", [
                'score' => 84,
                'status' => 'draft',
                'aspects' => $aspects + ['bonus' => 10],
            ])
            ->assertSessionHasErrors('aspects.bonus');

        $this->actingAs($admin)
            ->patch("/placements/{$placement->id}/assessments/sekolah", [
                'score' => 84,
                'status' => 'final',
                'aspects' => $aspects,
                'note' => 'Rajin, cepat membantu teman.',
            ])
            ->assertRedirect();

        $assessment = $placement->fresh()->assessments()
            ->where('component', 'sekolah')->first();
        $this->assertSame('84.00', $assessment->score);
        $this->assertSame([
            'kedisiplinan' => '80.00',
            'keterampilan' => '90.00',
            'tanggung_jawab' => '85.00',
            'sikap' => '75.00',
        ], $assessment->aspects);
        $this->assertSame('Rajin, cepat membantu teman.', $assessment->note);
        $this->assertDatabaseHas('assessment_audits', [
            'assessment_id' => $assessment->id,
            'note' => 'Rajin, cepat membantu teman.',
        ]);

        // Indeks menampilkan aspek dan catatan tersimpan untuk penilai lain.
        $this->actingAs($placement->teacher)->get('/assessments')
            ->assertInertia(fn (Assert $page) => $page
                ->where('rows.0.components.sekolah.aspects.keterampilan', '90.00')
                ->where('rows.0.components.sekolah.note', 'Rajin, cepat membantu teman.')
                ->where('rows.0.progress.final_count', 1)
                ->where('rows.0.progress.percent', 50)
            );
    }

    public function test_assessment_index_filters_by_progress_teacher_and_placement_status(): void
    {
        $admin = $this->makeAdmin();
        $draftPlacement = $this->makePlacement();
        $completePlacement = $this->makePlacement();
        $donePlacement = $this->makePlacement(['status' => 'selesai']);

        $this->actingAs($admin)
            ->patch("/placements/{$completePlacement->id}/assessments/lapangan", ['score' => 80, 'status' => 'final'])
            ->assertRedirect();
        $this->actingAs($admin)
            ->patch("/placements/{$completePlacement->id}/assessments/sekolah", ['score' => 90, 'status' => 'final'])
            ->assertRedirect();

        $this->actingAs($admin)->get('/assessments?assessment_status=lengkap')
            ->assertInertia(fn (Assert $page) => $page
                ->where('pagination.total', 1)
                ->where('rows.0.placement_id', $completePlacement->id)
                ->where('rows.0.progress.final_count', 2)
                ->where('rows.0.progress.percent', 100)
                ->where('filters.assessment_status', 'lengkap')
            );

        $this->actingAs($admin)->get('/assessments?assessment_status=belum')
            ->assertInertia(fn (Assert $page) => $page
                ->where('pagination.total', 2)
                ->where('filters.assessment_status', 'belum')
            );

        $this->actingAs($admin)->get('/assessments?assessment_status=sebagian')
            ->assertInertia(fn (Assert $page) => $page
                ->where('pagination.total', 0)
            );

        $this->actingAs($admin)->get("/assessments?teacher_id={$draftPlacement->teacher_id}")
            ->assertInertia(fn (Assert $page) => $page
                ->where('pagination.total', 1)
                ->where('rows.0.placement_id', $draftPlacement->id)
                ->where('filters.teacher_id', $draftPlacement->teacher_id)
            );

        $this->actingAs($admin)->get("/assessments?supervisor_id={$draftPlacement->supervisor_id}")
            ->assertInertia(fn (Assert $page) => $page
                ->where('pagination.total', 1)
                ->where('rows.0.placement_id', $draftPlacement->id)
            );

        $this->actingAs($admin)->get('/assessments?placement_status=selesai')
            ->assertInertia(fn (Assert $page) => $page
                ->where('pagination.total', 1)
                ->where('rows.0.placement_id', $donePlacement->id)
                ->where('filters.placement_status', 'selesai')
            );

        // Opsi dropdown hanya berisi penilai yang benar-benar ditugaskan.
        $this->actingAs($admin)->get('/assessments')
            ->assertInertia(fn (Assert $page) => $page
                ->has('filterOptions.teachers', 3)
                ->has('filterOptions.supervisors', 3)
            );
    }

    public function test_assessment_summary_counts_visible_scope_before_filters_and_role_pending(): void
    {
        $admin = $this->makeAdmin();
        $teacher = $this->makeTeacher();
        $complete = $this->makePlacement(['teacher_id' => $teacher->id]);
        $partial = $this->makePlacement(['teacher_id' => $teacher->id]);
        $blank = $this->makePlacement(['teacher_id' => $teacher->id]);

        foreach (['lapangan', 'sekolah'] as $component) {
            $this->actingAs($admin)
                ->patch("/placements/{$complete->id}/assessments/{$component}", ['score' => 80, 'status' => 'final'])
                ->assertRedirect();
        }
        $this->actingAs($admin)
            ->patch("/placements/{$partial->id}/assessments/lapangan", ['score' => 80, 'status' => 'final'])
            ->assertRedirect();

        // Pencarian tanpa hasil tidak mengubah ringkasan (dihitung sebelum filter).
        $this->actingAs($teacher)->get('/assessments?search=tidak-ada-hasil-xyz')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('assessments/index')
                ->has('rows', 0)
                ->where('summary.total', 3)
                ->where('summary.lengkap', 1)
                ->where('summary.sebagian', 1)
                ->where('summary.belum', 1)
                ->where('summary.lapangan_final', 2)
                ->where('summary.sekolah_final', 1)
                ->where('summary.my_sekolah_pending', 2)
                ->where('summary.my_lapangan_pending', null)
            );

        $this->actingAs($admin)->get('/assessments')
            ->assertInertia(fn (Assert $page) => $page
                ->where('summary.total', 3)
            );
    }

    public function test_non_manager_with_placements_manage_cannot_see_other_placements_or_filter_options(): void
    {
        $role = Role::firstOrCreate(
            ['name' => 'pembimbing_terbatas', 'guard_name' => 'web'],
            ['label' => 'Pembimbing Terbatas'],
        );
        $role->givePermissionTo(['assessments.field', 'placements.manage']);
        $evaluator = User::factory()->create();
        $evaluator->assignRole($role);

        $place = Place::factory()->create();
        $evaluator->update(['place_id' => $place->id]);

        $own = $this->makePlacement(['place_id' => $place->id, 'supervisor_id' => $evaluator->id]);
        $other = $this->makePlacement();

        $this->actingAs($evaluator)->get('/assessments')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('assessments/index')
                ->where('canManage', false)
                ->has('rows', 1)
                ->where('rows.0.placement_id', $own->id)
                ->where('summary.total', 1)
                ->where('pagination.total', 1)
                ->has('filterOptions.teachers', 1)
                ->where('filterOptions.teachers.0.id', $own->teacher_id)
                ->has('filterOptions.supervisors', 1)
                ->where('filterOptions.supervisors.0.id', $evaluator->id)
            );

        // Filter dari URL tidak boleh memperlebar scope ke penempatan lain.
        $this->actingAs($evaluator)
            ->get("/assessments?teacher_id={$other->teacher_id}&supervisor_id={$other->supervisor_id}")
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->has('rows', 0)
                ->where('summary.total', 1)
            );
    }

    public function test_teacher_sees_only_own_placements_and_scoped_filter_options(): void
    {
        $teacher = $this->makeTeacher();
        $own = $this->makePlacement(['teacher_id' => $teacher->id]);
        $other = $this->makePlacement();

        $this->actingAs($teacher)->get('/assessments')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('assessments/index')
                ->has('rows', 1)
                ->where('rows.0.placement_id', $own->id)
                ->where('summary.total', 1)
                ->where('pagination.total', 1)
                ->has('filterOptions.teachers', 1)
                ->where('filterOptions.teachers.0.id', $teacher->id)
                ->has('filterOptions.supervisors', 1)
                ->where('filterOptions.supervisors.0.id', $own->supervisor_id)
            );

        $this->actingAs($teacher)
            ->get("/assessments?teacher_id={$other->teacher_id}")
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->has('rows', 0)
                ->where('summary.total', 1)
            );
    }

    /** @param array<string, mixed> $overrides */
    private function makePlacement(array $overrides = []): Placement
    {
        $student = Student::factory()->create();
        $place = Place::factory()->create();
        $teacher = $this->makeTeacher();
        $supervisor = $this->makeSupervisor($place->id);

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
