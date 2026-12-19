<?php

namespace Tests\Feature;

use App\Enums\Permission;
use App\Enums\PlacementStatus;
use App\Models\AcademicYear;
use App\Models\Place;
use App\Models\Placement;
use App\Models\Role;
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
        $admin = User::factory()->create();
        $admin->assignRole('admin');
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

    public function test_submission_peserta_can_submit_valid_placement_and_withdraw_it(): void
    {
        $year = AcademicYear::factory()->active()->create();
        $student = Student::factory()->create(['academic_year_id' => $year->id]);
        $student->user->assignRole('peserta');
        $place = Place::factory()->create();
        $payload = ['place_id' => $place->id, 'start_date' => $year->start_date, 'end_date' => $year->end_date];

        $this->actingAs($student->user)->post('/my-placement', $payload)->assertRedirect();
        $placement = Placement::firstOrFail();
        $this->assertSame(PlacementStatus::Diajukan, $placement->status);

        $this->actingAs($student->user)->patch("/my-placement/{$placement->id}/withdraw")->assertRedirect();
        $this->assertSame(PlacementStatus::Ditarik, $placement->fresh()->status);
    }

    public function test_submission_rejects_invalid_period_quota_and_duplicate_active_requests(): void
    {
        $year = AcademicYear::factory()->active()->create();
        $student = Student::factory()->create(['academic_year_id' => $year->id]);
        $student->user->assignRole('peserta');
        $place = Place::factory()->create(['quota' => 1]);
        $payload = ['place_id' => $place->id, 'start_date' => $year->start_date, 'end_date' => $year->end_date];

        $this->actingAs($student->user)->post('/my-placement', [...$payload, 'end_date' => $year->start_date->copy()->subDay()->toDateString()])
            ->assertSessionHasErrors('end_date');
        $this->actingAs($student->user)->post('/my-placement', [...$payload, 'start_date' => $year->start_date->copy()->subDay()->toDateString()])
            ->assertSessionHasErrors('start_date');

        $another = Student::factory()->create(['academic_year_id' => $year->id]);
        $another->user->assignRole('peserta');
        Placement::create([
            'student_id' => $student->id,
            'place_id' => $place->id,
            'academic_year_id' => $year->id,
            'status' => PlacementStatus::Aktif,
            'start_date' => $year->start_date,
            'end_date' => $year->end_date,
        ]);
        $place->update(['quota' => 2]);
        Placement::where('academic_year_id', $year->id)->where('status', PlacementStatus::Aktif)->delete();
        Placement::create([
            'student_id' => $another->id,
            'place_id' => $place->id,
            'academic_year_id' => $year->id,
            'status' => PlacementStatus::Diajukan,
            'start_date' => $year->start_date,
            'end_date' => $year->end_date,
        ]);
        $this->actingAs($another->user)->post('/my-placement', $payload)->assertSessionHasErrors('place_id');
    }

    public function test_submission_rejects_inactive_places_and_full_quota(): void
    {
        $year = AcademicYear::factory()->active()->create();
        $student = Student::factory()->create(['academic_year_id' => $year->id]);
        $student->user->assignRole('peserta');
        $inactive = Place::factory()->create(['is_active' => false]);
        $full = Place::factory()->create(['quota' => 1]);
        $payload = ['start_date' => $year->start_date, 'end_date' => $year->end_date];

        $this->actingAs($student->user)->post('/my-placement', [...$payload, 'place_id' => $inactive->id])
            ->assertSessionHasErrors('place_id');

        Placement::create([
            'student_id' => Student::factory()->create(['academic_year_id' => $year->id])->id,
            'place_id' => $full->id,
            'academic_year_id' => $year->id,
            'status' => PlacementStatus::Aktif,
            'start_date' => $year->start_date,
            'end_date' => $year->end_date,
        ]);
        $this->actingAs($student->user)->post('/my-placement', [...$payload, 'place_id' => $full->id])
            ->assertSessionHasErrors('place_id');
    }

    public function test_staff_can_submit_for_student_and_rejected_or_withdrawn_can_reapply(): void
    {
        $year = AcademicYear::factory()->active()->create();
        $student = Student::factory()->create(['academic_year_id' => $year->id]);
        $staff = User::factory()->create();
        $staff->assignRole('guru');
        $place = Place::factory()->create();
        $payload = [
            'student_id' => $student->id,
            'place_id' => $place->id,
            'start_date' => $year->start_date,
            'end_date' => $year->end_date,
        ];

        $this->actingAs($staff)->post('/placements', $payload)->assertRedirect();
        $first = Placement::firstOrFail();
        $first->update(['status' => PlacementStatus::Ditolak]);
        $this->actingAs($staff)->post('/placements', $payload)->assertRedirect();
        $second = Placement::latest('id')->firstOrFail();
        $second->update(['status' => PlacementStatus::Ditarik]);
        $this->actingAs($staff)->post('/placements', $payload)->assertRedirect();

        $this->assertSame(3, Placement::count());
    }

    public function test_withdraw_is_limited_to_own_pending_request_and_student_endpoint(): void
    {
        $year = AcademicYear::factory()->active()->create();
        $owner = Student::factory()->create(['academic_year_id' => $year->id]);
        $other = Student::factory()->create(['academic_year_id' => $year->id]);
        $owner->user->assignRole('peserta');
        $other->user->assignRole('peserta');
        $placement = Placement::create([
            'student_id' => $owner->id,
            'place_id' => Place::factory()->create()->id,
            'academic_year_id' => $year->id,
            'status' => PlacementStatus::Diajukan,
            'start_date' => $year->start_date,
            'end_date' => $year->end_date,
        ]);

        $this->actingAs($other->user)->patch("/my-placement/{$placement->id}/withdraw")->assertForbidden();
        $this->actingAs($owner->user)->patch('/my-placement', [])->assertForbidden();
        $placement->update(['status' => PlacementStatus::Aktif]);
        $this->actingAs($owner->user)->patch("/my-placement/{$placement->id}/withdraw")->assertStatus(422);
        $this->assertSame(PlacementStatus::Aktif, $placement->fresh()->status);
    }

    public function test_approval_requires_matching_teacher_supervisor_and_available_quota(): void
    {
        $year = AcademicYear::factory()->active()->create();
        $student = Student::factory()->create(['academic_year_id' => $year->id]);
        $place = Place::factory()->create(['quota' => 1]);
        $otherPlace = Place::factory()->create();
        $teacher = User::factory()->create();
        $teacher->assignRole('guru');
        $wrongRole = User::factory()->create();
        $wrongRole->assignRole('peserta');
        $supervisor = User::factory()->create(['place_id' => $place->id]);
        $supervisor->assignRole('pembimbing_lapangan');
        $wrongPlaceSupervisor = User::factory()->create(['place_id' => $otherPlace->id]);
        $wrongPlaceSupervisor->assignRole('pembimbing_lapangan');
        $admin = User::factory()->create();
        $admin->assignRole('admin');
        $placement = Placement::create([
            'student_id' => $student->id,
            'place_id' => $place->id,
            'academic_year_id' => $year->id,
            'status' => PlacementStatus::Diajukan,
            'start_date' => $year->start_date,
            'end_date' => $year->end_date,
        ]);

        $this->actingAs($admin)->patch("/placements/{$placement->id}/approve", [
            'teacher_id' => $wrongRole->id,
            'supervisor_id' => $supervisor->id,
        ])->assertSessionHasErrors('teacher_id');
        $this->actingAs($admin)->patch("/placements/{$placement->id}/approve", [
            'teacher_id' => $teacher->id,
            'supervisor_id' => $wrongPlaceSupervisor->id,
        ])->assertSessionHasErrors('supervisor_id');

        $this->actingAs($admin)->patch("/placements/{$placement->id}/approve", [
            'teacher_id' => $teacher->id,
            'supervisor_id' => $supervisor->id,
            'decision_note' => 'Disetujui',
        ])->assertSessionHasNoErrors();
        $this->assertSame(PlacementStatus::Aktif, $placement->fresh()->status);
        $this->assertSame($admin->id, $placement->fresh()->decided_by);
        $this->assertNotNull($placement->fresh()->decided_at);
    }

    public function test_approval_rejects_inactive_or_full_place_and_second_active_placement(): void
    {
        $year = AcademicYear::factory()->active()->create();
        $place = Place::factory()->create(['quota' => 1]);
        $teacher = User::factory()->create();
        $teacher->assignRole('guru');
        $supervisor = User::factory()->create(['place_id' => $place->id]);
        $supervisor->assignRole('pembimbing_lapangan');
        $firstStudent = Student::factory()->create(['academic_year_id' => $year->id]);
        $secondStudent = Student::factory()->create(['academic_year_id' => $year->id]);
        $admin = User::factory()->create();
        $admin->assignRole('admin');
        $data = ['teacher_id' => $teacher->id, 'supervisor_id' => $supervisor->id];
        $first = Placement::create([
            'student_id' => $firstStudent->id, 'place_id' => $place->id, 'academic_year_id' => $year->id,
            'status' => PlacementStatus::Diajukan, 'start_date' => $year->start_date, 'end_date' => $year->end_date,
        ]);
        $second = Placement::create([
            'student_id' => $secondStudent->id, 'place_id' => $place->id, 'academic_year_id' => $year->id,
            'status' => PlacementStatus::Diajukan, 'start_date' => $year->start_date, 'end_date' => $year->end_date,
        ]);

        $this->actingAs($admin)->patch("/placements/{$first->id}/approve", $data)->assertRedirect();
        $this->actingAs($admin)->patch("/placements/{$second->id}/approve", $data)->assertSessionHasErrors('place_id');
        $this->assertSame(PlacementStatus::Diajukan, $second->fresh()->status);
    }

    public function test_reject_complete_and_admin_correction_enforce_status_and_permissions(): void
    {
        $year = AcademicYear::factory()->active()->create();
        $place = Place::factory()->create();
        $student = Student::factory()->create(['academic_year_id' => $year->id]);
        $teacher = User::factory()->create();
        $teacher->assignRole('guru');
        $otherTeacher = User::factory()->create();
        $otherTeacher->assignRole('guru');
        $supervisor = User::factory()->create(['place_id' => $place->id]);
        $supervisor->assignRole('pembimbing_lapangan');
        $admin = User::factory()->create();
        $admin->assignRole('admin');
        $placement = Placement::create([
            'student_id' => $student->id, 'place_id' => $place->id, 'academic_year_id' => $year->id,
            'status' => PlacementStatus::Diajukan, 'start_date' => $year->start_date, 'end_date' => $year->end_date,
        ]);

        $this->actingAs($admin)->patch("/placements/{$placement->id}/reject", [])->assertSessionHasErrors('decision_note');
        $this->actingAs($admin)->patch("/placements/{$placement->id}/reject", ['decision_note' => 'Tidak sesuai'])->assertRedirect();
        $this->assertSame(PlacementStatus::Ditolak, $placement->fresh()->status);

        $placement->update(['status' => PlacementStatus::Aktif, 'teacher_id' => $teacher->id, 'supervisor_id' => $supervisor->id]);
        $this->actingAs($otherTeacher)->patch("/placements/{$placement->id}/complete")->assertForbidden();
        $this->actingAs($teacher)->patch("/placements/{$placement->id}/complete")->assertRedirect();
        $this->assertSame(PlacementStatus::Selesai, $placement->fresh()->status);

        $placement->update(['status' => PlacementStatus::Aktif]);
        $this->actingAs($admin)->patch("/placements/{$placement->id}", [
            'start_date' => $year->start_date,
            'end_date' => $year->end_date,
            'teacher_id' => $teacher->id,
            'supervisor_id' => $supervisor->id,
        ])->assertSessionHasNoErrors();
        $this->assertSame($teacher->id, $placement->fresh()->teacher_id);
        $this->actingAs($teacher)->patch("/placements/{$placement->id}", [])->assertForbidden();
    }

    public function test_staff_placement_page_exposes_rows_and_options(): void
    {
        $admin = User::factory()->create();
        $admin->assignRole('admin');
        $year = AcademicYear::factory()->active()->create();
        $student = Student::factory()->create(['academic_year_id' => $year->id]);
        $place = Place::factory()->create(['quota' => 3]);
        $teacher = User::factory()->create();
        $teacher->assignRole('guru');
        $supervisor = User::factory()->create(['place_id' => $place->id]);
        $supervisor->assignRole('pembimbing_lapangan');
        Placement::create([
            'student_id' => $student->id, 'place_id' => $place->id, 'academic_year_id' => $year->id,
            'teacher_id' => $teacher->id, 'supervisor_id' => $supervisor->id, 'status' => PlacementStatus::Aktif,
            'start_date' => $year->start_date, 'end_date' => $year->end_date,
        ]);

        $this->actingAs($admin)->get(route('placements.index'))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('placements/index')
                ->has('placements.data', 1)
                ->has('students')
                ->has('places')
                ->has('teachers', 1)
                ->has('supervisors', 1)
                ->where('canApprove', true)
                ->where('canManage', true)
            );
    }

    public function test_student_placement_page_exposes_submission_data(): void
    {
        $year = AcademicYear::factory()->active()->create();
        $student = Student::factory()->create(['academic_year_id' => $year->id]);
        $student->user->givePermissionTo('placements.apply');
        $place = Place::factory()->create(['quota' => 2]);

        $this->actingAs($student->user)->get(route('placements.mine'))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('placements/my')
                ->where('placement', null)
                ->has('history', 0)
                ->has('places', 1)
                ->where('places.0.remaining_quota', 2)
                ->where('canSubmit', true)
            );
    }

    public function test_my_placement_dates_serialize_as_date_only(): void
    {
        $year = AcademicYear::factory()->active()->create([
            'start_date' => '2026-06-30',
            'end_date' => '2027-06-29',
        ]);
        $student = Student::factory()->create(['academic_year_id' => $year->id]);
        $student->user->givePermissionTo('placements.apply');
        $place = Place::factory()->create();

        Placement::create([
            'student_id' => $student->id,
            'place_id' => $place->id,
            'academic_year_id' => $year->id,
            'status' => PlacementStatus::Diajukan,
            'start_date' => '2026-07-01',
            'end_date' => '2026-12-31',
        ]);

        $this->actingAs($student->user)->get(route('placements.mine'))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('placements/my')
                ->where('placement.start_date', '2026-07-01')
                ->where('placement.end_date', '2026-12-31')
                ->where('history.0.start_date', '2026-07-01')
                ->where('history.0.end_date', '2026-12-31')
            );
    }

    public function test_inactive_teacher_and_supervisor_cannot_be_assigned_and_are_not_offered(): void
    {
        $year = AcademicYear::factory()->active()->create();
        $place = Place::factory()->create(['quota' => 3]);
        $student = Student::factory()->create(['academic_year_id' => $year->id]);
        $admin = User::factory()->create();
        $admin->assignRole('admin');
        $teacher = User::factory()->create();
        $teacher->assignRole('guru');
        $inactiveTeacher = User::factory()->inactive()->create();
        $inactiveTeacher->assignRole('guru');
        $supervisor = User::factory()->create(['place_id' => $place->id]);
        $supervisor->assignRole('pembimbing_lapangan');
        $inactiveSupervisor = User::factory()->inactive()->create(['place_id' => $place->id]);
        $inactiveSupervisor->assignRole('pembimbing_lapangan');

        $placement = Placement::create([
            'student_id' => $student->id, 'place_id' => $place->id, 'academic_year_id' => $year->id,
            'status' => PlacementStatus::Diajukan, 'start_date' => $year->start_date, 'end_date' => $year->end_date,
        ]);

        $this->actingAs($admin)->get(route('placements.index'))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page->has('teachers', 1)->has('supervisors', 1));

        $this->actingAs($admin)->patch("/placements/{$placement->id}/approve", [
            'teacher_id' => $inactiveTeacher->id, 'supervisor_id' => $supervisor->id,
        ])->assertSessionHasErrors('teacher_id');
        $this->actingAs($admin)->patch("/placements/{$placement->id}/approve", [
            'teacher_id' => $teacher->id, 'supervisor_id' => $inactiveSupervisor->id,
        ])->assertSessionHasErrors('supervisor_id');
        $this->assertSame(PlacementStatus::Diajukan, $placement->fresh()->status);

        $this->actingAs($admin)->patch("/placements/{$placement->id}/approve", [
            'teacher_id' => $teacher->id, 'supervisor_id' => $supervisor->id,
        ])->assertSessionHasNoErrors();
        $this->assertSame(PlacementStatus::Aktif, $placement->fresh()->status);

        $payload = ['start_date' => $year->start_date, 'end_date' => $year->end_date];
        $this->actingAs($admin)->patch("/placements/{$placement->id}", [
            ...$payload, 'teacher_id' => $inactiveTeacher->id, 'supervisor_id' => $supervisor->id,
        ])->assertSessionHasErrors('teacher_id');
        $this->actingAs($admin)->patch("/placements/{$placement->id}", [
            ...$payload, 'teacher_id' => $teacher->id, 'supervisor_id' => $inactiveSupervisor->id,
        ])->assertSessionHasErrors('supervisor_id');
        $this->assertSame($teacher->id, $placement->fresh()->teacher_id);
        $this->assertSame($supervisor->id, $placement->fresh()->supervisor_id);
    }

    public function test_reassignment_is_blocked_after_a_final_component(): void
    {
        $year = AcademicYear::factory()->active()->create();
        $place = Place::factory()->create(['quota' => 3]);
        $student = Student::factory()->create(['academic_year_id' => $year->id]);
        $admin = User::factory()->create();
        $admin->assignRole('admin');
        $teacher = User::factory()->create();
        $teacher->assignRole('guru');
        $otherTeacher = User::factory()->create();
        $otherTeacher->assignRole('guru');
        $supervisor = User::factory()->create(['place_id' => $place->id]);
        $supervisor->assignRole('pembimbing_lapangan');
        $otherSupervisor = User::factory()->create(['place_id' => $place->id]);
        $otherSupervisor->assignRole('pembimbing_lapangan');

        $placement = Placement::create([
            'student_id' => $student->id, 'place_id' => $place->id, 'academic_year_id' => $year->id,
            'teacher_id' => $teacher->id, 'supervisor_id' => $supervisor->id,
            'status' => PlacementStatus::Aktif, 'start_date' => $year->start_date, 'end_date' => $year->end_date,
        ]);
        $payload = fn (int $teacherId, int $supervisorId): array => [
            'start_date' => $year->start_date, 'end_date' => $year->end_date,
            'teacher_id' => $teacherId, 'supervisor_id' => $supervisorId,
        ];

        // Sebelum ada komponen final, pergantian guru masih boleh.
        $this->actingAs($admin)->patch("/placements/{$placement->id}", $payload($otherTeacher->id, $supervisor->id))
            ->assertSessionHasNoErrors();
        $this->assertSame($otherTeacher->id, $placement->fresh()->teacher_id);

        $this->actingAs($admin)
            ->patch("/placements/{$placement->id}/assessments/sekolah", ['score' => 90, 'status' => 'final'])
            ->assertRedirect();

        // Setelah final, guru maupun pembimbing tidak bisa diganti.
        $this->actingAs($admin)->patch("/placements/{$placement->id}", $payload($teacher->id, $supervisor->id))
            ->assertSessionHasErrors('teacher_id');
        $this->actingAs($admin)->patch("/placements/{$placement->id}", $payload($otherTeacher->id, $otherSupervisor->id))
            ->assertSessionHasErrors('supervisor_id');
        $this->assertSame($otherTeacher->id, $placement->fresh()->teacher_id);
        $this->assertSame($supervisor->id, $placement->fresh()->supervisor_id);

        // Update tanpa mengganti penugasan tetap boleh.
        $this->actingAs($admin)->patch("/placements/{$placement->id}", $payload($otherTeacher->id, $supervisor->id))
            ->assertSessionHasNoErrors();
    }

    private function role(string $name): Role
    {
        return Role::findByName($name);
    }
}
