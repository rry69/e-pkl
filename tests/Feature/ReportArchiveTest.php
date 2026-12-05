<?php

namespace Tests\Feature;

use App\Enums\AssessmentComponent;
use App\Enums\AssessmentStatus;
use App\Enums\AttendanceStatus;
use App\Enums\JournalStatus;
use App\Models\AcademicYear;
use App\Models\Assessment;
use App\Models\Attendance;
use App\Models\Classroom;
use App\Models\Journal;
use App\Models\Major;
use App\Models\Place;
use App\Models\Placement;
use App\Models\Student;
use App\Models\User;
use App\Support\RecapExportData;
use Database\Seeders\RolePermissionSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class ReportArchiveTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();

        $this->seed(RolePermissionSeeder::class);
    }

    public function test_report_combines_filters_and_isolates_years(): void
    {
        $admin = $this->makeAdmin();
        $oldYear = AcademicYear::factory()->create(['name' => '2025/2026', 'is_active' => false]);
        $newYear = AcademicYear::factory()->create(['name' => '2026/2027', 'is_active' => true]);
        $classroom = Classroom::factory()->create();
        $major = Major::factory()->create();

        $old = $this->makePlacement($oldYear, [
            'status' => 'selesai',
            'student' => Student::factory()->create([
                'academic_year_id' => $oldYear->id,
                'classroom_id' => $classroom->id,
                'major_id' => $major->id,
            ]),
        ]);
        $this->makePlacement($newYear, ['status' => 'aktif']);

        $this->actingAs($admin)
            ->get('/reports')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('reports/index')
                ->has('rows', 2)
                ->where('summary.placements', 2)
            );

        $this->actingAs($admin)
            ->get("/reports?academic_year_id={$oldYear->id}")
            ->assertInertia(fn (Assert $page) => $page
                ->has('rows', 1)
                ->where('rows.0.placement_id', $old->id)
                ->where('rows.0.academic_year', '2025/2026')
            );

        $this->actingAs($admin)
            ->get("/reports?academic_year_id={$oldYear->id}&classroom_id={$classroom->id}&major_id={$major->id}&status=selesai")
            ->assertInertia(fn (Assert $page) => $page
                ->has('rows', 1)
                ->where('rows.0.placement_id', $old->id)
            );

        $this->actingAs($admin)
            ->get("/reports?academic_year_id={$newYear->id}&status=selesai")
            ->assertInertia(fn (Assert $page) => $page
                ->has('rows', 0)
                ->where('summary.placements', 0)
            );
    }

    public function test_report_totals_attendance_and_validated_journals_and_final_score(): void
    {
        $admin = $this->makeAdmin();
        $placement = $this->makePlacement(AcademicYear::factory()->create());

        Attendance::factory()->create([
            'placement_id' => $placement->id,
            'date' => '2026-12-01',
            'check_in_status' => AttendanceStatus::Hadir,
        ]);
        Attendance::factory()->create([
            'placement_id' => $placement->id,
            'date' => '2026-12-02',
            'check_in_status' => AttendanceStatus::Terlambat,
        ]);
        Journal::factory()->create([
            'placement_id' => $placement->id,
            'date' => '2026-12-01',
            'status' => JournalStatus::Divalidasi,
        ]);
        Journal::factory()->create([
            'placement_id' => $placement->id,
            'date' => '2026-12-02',
            'status' => JournalStatus::Menunggu,
        ]);

        Assessment::create([
            'placement_id' => $placement->id,
            'component' => AssessmentComponent::Lapangan,
            'name' => 'Lapangan',
            'weight' => 60,
            'score' => 80,
            'status' => AssessmentStatus::Final,
            'finalized_at' => now(),
        ]);
        Assessment::create([
            'placement_id' => $placement->id,
            'component' => AssessmentComponent::Sekolah,
            'name' => 'Sekolah',
            'weight' => 40,
            'score' => 90,
            'status' => AssessmentStatus::Final,
            'finalized_at' => now(),
        ]);

        $this->actingAs($admin)
            ->get('/reports')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->where('rows.0.attendance.hadir', 1)
                ->where('rows.0.attendance.terlambat', 1)
                ->where('rows.0.validated_journals', 1)
                ->where('rows.0.final.display', 84)
                ->where('summary.hadir', 1)
                ->where('summary.validated_journals', 1)
                ->where('summary.finalized', 1)
            );
    }

    public function test_teacher_only_sees_assigned_placements_and_participant_is_forbidden(): void
    {
        $teacher = $this->makeTeacher();
        $otherTeacher = $this->makeTeacher();
        $mine = $this->makePlacement(AcademicYear::factory()->create(), ['teacher_id' => $teacher->id]);
        $this->makePlacement(AcademicYear::factory()->create(), ['teacher_id' => $otherTeacher->id]);

        $this->actingAs($teacher)
            ->get('/reports')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->has('rows', 1)
                ->where('rows.0.placement_id', $mine->id)
            );

        $participant = $mine->student->user;
        $participant->assignRole('peserta');

        $this->actingAs($participant)->get('/reports')->assertForbidden();
    }

    public function test_archived_year_blocks_attendance_journal_and_assessment_writes_but_keeps_history(): void
    {
        $admin = $this->makeAdmin();
        $year = AcademicYear::factory()->create(['is_active' => false]);
        $placement = $this->makePlacement($year);
        $studentUser = $placement->student->user;
        $studentUser->assignRole('peserta');

        $this->actingAs($admin)
            ->patch("/academic-years/{$year->id}/archive")
            ->assertRedirect();

        $this->assertNotNull($year->fresh()->archived_at);
        $this->assertDatabaseHas('academic_year_audits', [
            'academic_year_id' => $year->id,
            'user_id' => $admin->id,
            'action' => 'archive',
        ]);

        $this->actingAs($studentUser)
            ->post('/attendance/check-in', [
                'latitude' => -6.2,
                'longitude' => 106.8,
                'accuracy' => 5,
            ])
            ->assertStatus(422);

        $this->actingAs($studentUser)
            ->post('/journals', [
                'date' => '2026-12-01',
                'title' => 'Kegiatan',
                'description' => 'Deskripsi kegiatan.',
            ])
            ->assertStatus(422);

        $this->actingAs($admin)
            ->patch("/placements/{$placement->id}/assessments/lapangan", ['score' => 80, 'status' => 'draft'])
            ->assertStatus(422);

        $this->assertDatabaseCount('attendances', 0);
        $this->assertDatabaseCount('journals', 0);
        $this->assertDatabaseCount('assessments', 0);

        $this->actingAs($admin)
            ->get("/reports?academic_year_id={$year->id}")
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->has('rows', 1)
                ->where('rows.0.archived', true)
            );

        $this->actingAs($admin)
            ->patch("/academic-years/{$year->id}/reopen")
            ->assertRedirect();

        $this->assertNull($year->fresh()->archived_at);
        $this->assertDatabaseHas('academic_year_audits', [
            'academic_year_id' => $year->id,
            'action' => 'reopen',
        ]);
    }

    public function test_active_year_cannot_be_archived_and_non_admin_cannot_archive(): void
    {
        $teacher = $this->makeTeacher();
        $active = AcademicYear::factory()->create(['is_active' => true]);

        $this->actingAs($teacher)
            ->patch("/academic-years/{$active->id}/archive")
            ->assertForbidden();

        $admin = $this->makeAdmin();

        $this->actingAs($admin)
            ->patch("/academic-years/{$active->id}/archive")
            ->assertRedirect()
            ->assertSessionHas('error');

        $this->assertNull($active->fresh()->archived_at);
        $this->assertDatabaseCount('academic_year_audits', 0);
    }

    public function test_archived_year_cannot_be_edited(): void
    {
        $admin = $this->makeAdmin();
        $year = AcademicYear::factory()->create(['is_active' => false]);
        $originalName = $year->name;
        $year->update(['archived_at' => now(), 'archived_by' => $admin->id]);

        $this->actingAs($admin)
            ->patch("/academic-years/{$year->id}", [
                'name' => 'Berubah',
                'start_date' => '2025-07-01',
                'end_date' => '2026-06-30',
                'is_active' => false,
            ])
            ->assertRedirect()
            ->assertSessionHas('error');

        $this->assertSame($originalName, $year->fresh()->name);
    }

    public function test_report_export_query_rejects_other_years_when_filtered(): void
    {
        $admin = $this->makeAdmin();
        $first = AcademicYear::factory()->create();
        $second = AcademicYear::factory()->create();
        $this->makePlacement($first);
        $this->makePlacement($second);

        $this->assertSame(1, RecapExportData::placements($admin, ['academic_year_id' => $first->id])->count());
        $this->assertSame(0, RecapExportData::placements($admin, ['academic_year_id' => $first->id, 'status' => 'selesai'])->count());
    }

    public function test_report_query_count_stays_constant_for_many_placements(): void
    {
        $admin = $this->makeAdmin();
        $year = AcademicYear::factory()->create();

        for ($i = 0; $i < 30; $i++) {
            $placement = $this->makePlacement($year);

            Attendance::factory()->create([
                'placement_id' => $placement->id,
                'date' => '2026-12-01',
                'check_in_status' => AttendanceStatus::Hadir,
            ]);
            Journal::factory()->create([
                'placement_id' => $placement->id,
                'date' => '2026-12-01',
                'status' => JournalStatus::Divalidasi,
            ]);
            Assessment::create([
                'placement_id' => $placement->id,
                'component' => AssessmentComponent::Lapangan,
                'name' => 'Lapangan',
                'weight' => 60,
                'score' => 80,
                'status' => AssessmentStatus::Final,
                'finalized_at' => now(),
            ]);
            Assessment::create([
                'placement_id' => $placement->id,
                'component' => AssessmentComponent::Sekolah,
                'name' => 'Sekolah',
                'weight' => 40,
                'score' => 90,
                'status' => AssessmentStatus::Final,
                'finalized_at' => now(),
            ]);
        }

        DB::flushQueryLog();
        DB::enableQueryLog();

        $this->actingAs($admin)
            ->get('/reports')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page->has('rows', 30));

        // Main placement query + assessment/student relations + filter option queries.
        // Must stay constant, not grow per placement.
        $this->assertLessThanOrEqual(25, count(DB::getQueryLog()));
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
    private function makePlacement(AcademicYear $year, array $overrides = []): Placement
    {
        $student = $overrides['student'] ?? Student::factory()->create(['academic_year_id' => $year->id]);
        $place = $overrides['place'] ?? Place::factory()->create();
        $teacher = $overrides['teacher'] ?? $this->makeTeacher();
        $supervisor = $overrides['supervisor'] ?? $this->makeSupervisor();

        unset($overrides['student'], $overrides['place'], $overrides['teacher'], $overrides['supervisor']);

        return $student->placements()->create([
            'place_id' => $place->id,
            'academic_year_id' => $year->id,
            'teacher_id' => $teacher->id,
            'supervisor_id' => $supervisor->id,
            'status' => 'aktif',
            'start_date' => $year->start_date,
            'end_date' => $year->end_date,
            ...$overrides,
        ]);
    }
}
