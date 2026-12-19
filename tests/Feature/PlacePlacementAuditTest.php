<?php

namespace Tests\Feature;

use App\Models\AcademicYear;
use App\Models\MasterDataAudit;
use App\Models\Place;
use App\Models\Student;
use App\Models\User;
use Database\Seeders\RolePermissionSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class PlacePlacementAuditTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();

        $this->seed(RolePermissionSeeder::class);
    }

    public function test_place_create_and_update_are_recorded_in_audit_log(): void
    {
        $admin = User::factory()->create();
        $admin->assignRole('admin');

        $payload = [
            'name' => 'PT Mitra Audit',
            'address' => 'Jl. Audit No. 1',
            'contact_name' => 'Budi',
            'phone' => '0211234567',
            'quota' => 5,
            'latitude' => -6.2,
            'longitude' => 106.8,
            'radius_m' => 100,
            'is_active' => true,
        ];

        $this->actingAs($admin)
            ->post(route('places.store'), $payload)
            ->assertRedirect(route('places.index'));

        $place = Place::where('name', 'PT Mitra Audit')->firstOrFail();

        $this->actingAs($admin)
            ->patch(route('places.update', $place), [...$payload, 'radius_m' => 500, 'quota' => 9])
            ->assertRedirect(route('places.index'));

        $this->assertDatabaseHas('master_data_audits', ['entity_type' => 'place', 'entity_id' => $place->id, 'action' => 'create', 'user_id' => $admin->id]);

        $update = MasterDataAudit::where('entity_type', 'place')
            ->where('entity_id', $place->id)
            ->where('action', 'update')
            ->firstOrFail();

        $this->assertSame($admin->id, $update->user_id);
        $this->assertSame(100, $update->old_values['radius_m']);
        $this->assertSame(500, $update->new_values['radius_m']);
        $this->assertSame(9, $update->new_values['quota']);
        $this->assertArrayNotHasKey('name', $update->new_values);
    }

    public function test_placement_approval_is_recorded_in_audit_log(): void
    {
        $admin = User::factory()->create();
        $admin->assignRole('admin');
        $teacher = User::factory()->create(['is_active' => true]);
        $teacher->assignRole('guru');

        $year = AcademicYear::factory()->create(['is_active' => true]);
        $student = Student::factory()->create(['academic_year_id' => $year->id]);
        $place = Place::factory()->create(['quota' => 5, 'is_active' => true]);
        $supervisor = User::factory()->create(['place_id' => $place->id, 'is_active' => true]);
        $supervisor->assignRole('pembimbing_lapangan');

        $placement = $student->placements()->create([
            'place_id' => $place->id,
            'academic_year_id' => $year->id,
            'status' => 'diajukan',
            'start_date' => $year->start_date,
            'end_date' => $year->end_date,
        ]);

        $this->actingAs($admin)
            ->patch(route('placements.approve', $placement), [
                'teacher_id' => $teacher->id,
                'supervisor_id' => $supervisor->id,
            ])
            ->assertRedirect();

        $audit = MasterDataAudit::where('entity_type', 'placement')
            ->where('entity_id', $placement->id)
            ->where('action', 'approve')
            ->firstOrFail();

        $this->assertSame($admin->id, $audit->user_id);
        $this->assertSame('diajukan', $audit->old_values['status']);
        $this->assertSame('aktif', $audit->new_values['status']);
        $this->assertSame($teacher->id, $audit->new_values['teacher_id']);
        $this->assertSame($supervisor->id, $audit->new_values['supervisor_id']);
    }
}
