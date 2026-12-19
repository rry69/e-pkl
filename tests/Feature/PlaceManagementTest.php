<?php

namespace Tests\Feature;

use App\Models\AcademicYear;
use App\Models\Place;
use App\Models\Placement;
use App\Models\Student;
use App\Models\User;
use Database\Seeders\RolePermissionSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class PlaceManagementTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();

        $this->seed(RolePermissionSeeder::class);
    }

    public function test_places_table_has_expected_defaults_and_casts(): void
    {
        $this->assertTrue(Schema::hasTable('places'));
        $this->assertTrue(Schema::hasColumns('places', [
            'id',
            'name',
            'address',
            'contact_name',
            'phone',
            'quota',
            'latitude',
            'longitude',
            'radius_m',
            'is_active',
            'created_at',
            'updated_at',
        ]));

        DB::table('places')->insert([
            'name' => 'PT Default',
            'address' => 'Jl. Default',
            'quota' => 3,
            'latitude' => -6.2,
            'longitude' => 106.8,
            'created_at' => now(),
            'updated_at' => now(),
        ]);

        $row = DB::table('places')->first();
        $this->assertSame(100, (int) $row->radius_m);
        $this->assertSame(1, (int) $row->is_active);

        $place = $this->createPlace();

        $this->assertIsInt($place->quota);
        $this->assertIsFloat($place->latitude);
        $this->assertIsFloat($place->longitude);
        $this->assertIsInt($place->radius_m);
        $this->assertTrue($place->is_active);
    }

    public function test_admin_can_create_a_place(): void
    {
        $admin = $this->admin();

        $this->actingAs($admin)
            ->post(route('places.store'), [
                'name' => 'PT Mitra Industri',
                'address' => 'Jl. Industri No. 1',
                'contact_name' => 'Budi',
                'phone' => '0211234567',
                'quota' => 5,
                'latitude' => -6.2,
                'longitude' => 106.8,
                'radius_m' => 150,
                'is_active' => true,
            ])
            ->assertRedirect(route('places.index'))
            ->assertSessionHasNoErrors();

        $this->assertDatabaseHas('places', [
            'name' => 'PT Mitra Industri',
            'quota' => 5,
            'radius_m' => 150,
        ]);
    }

    public function test_place_list_is_ordered_by_active_status_then_name(): void
    {
        $admin = $this->admin();
        $this->createPlace(['name' => 'Zeta']);
        $this->createPlace(['name' => 'Alpha']);
        $this->createPlace(['name' => 'Beta', 'is_active' => false]);

        $this->actingAs($admin)
            ->get(route('places.index'))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('places/index')
                ->has('places.data', 3)
                ->where('places.data.0.name', 'Alpha')
                ->where('places.data.0.is_active', true)
                ->where('places.data.1.name', 'Zeta')
                ->where('places.data.2.name', 'Beta')
                ->where('places.data.2.is_active', false)
                ->where('places.data.0.supervisors_count', 0)
                ->where('canManage', true)
            );
    }

    public function test_duplicate_name_with_different_spacing_and_case_is_rejected(): void
    {
        $admin = $this->admin();
        $this->createPlace(['name' => 'PT Mitra Industri']);

        $this->actingAs($admin)
            ->post(route('places.store'), $this->payload(['name' => '  pt   mitra   industri  ']))
            ->assertSessionHasErrors('name');

        $this->assertDatabaseCount('places', 1);
    }

    public function test_invalid_coordinates_radius_and_quota_are_rejected(): void
    {
        $admin = $this->admin();

        $this->actingAs($admin)
            ->post(route('places.store'), $this->payload([
                'address' => '',
                'quota' => 0,
                'latitude' => 91,
                'longitude' => -181,
                'radius_m' => 0,
            ]))
            ->assertSessionHasErrors(['address', 'quota', 'latitude', 'longitude', 'radius_m']);

        $this->actingAs($admin)
            ->post(route('places.store'), $this->payload(['radius_m' => 10001]))
            ->assertSessionHasErrors('radius_m');
    }

    public function test_update_ignores_its_own_name_but_rejects_another_place_name(): void
    {
        $admin = $this->admin();
        $place = $this->createPlace(['name' => 'PT Satu']);
        $other = $this->createPlace(['name' => 'PT Dua']);

        $this->actingAs($admin)
            ->patch(route('places.update', $place), $this->payload([
                'name' => 'PT Satu',
                'quota' => 8,
            ]))
            ->assertRedirect(route('places.index'))
            ->assertSessionHasNoErrors();

        $this->assertSame(8, $place->fresh()->quota);

        $this->actingAs($admin)
            ->patch(route('places.update', $other), $this->payload(['name' => 'pt satu']))
            ->assertSessionHasErrors('name');
    }

    public function test_inactive_place_can_be_updated_and_still_listed(): void
    {
        $admin = $this->admin();
        $place = $this->createPlace(['name' => 'PT Nonaktif']);

        $this->actingAs($admin)
            ->patch(route('places.update', $place), $this->payload([
                'name' => 'PT Nonaktif',
                'is_active' => false,
            ]))
            ->assertRedirect(route('places.index'));

        $this->assertFalse($place->fresh()->is_active);

        $this->actingAs($admin)
            ->get(route('places.index'))
            ->assertInertia(fn (Assert $page) => $page
                ->where('places.data.0.name', 'PT Nonaktif')
                ->where('places.data.0.is_active', false)
            );
    }

    public function test_unused_place_can_be_deleted(): void
    {
        $admin = $this->admin();
        $place = $this->createPlace();

        $this->actingAs($admin)
            ->delete(route('places.destroy', $place))
            ->assertRedirect(route('places.index'))
            ->assertSessionHas('success');

        $this->assertDatabaseMissing('places', ['id' => $place->id]);
    }

    public function test_place_in_use_by_supervisor_or_placement_cannot_be_deleted(): void
    {
        $admin = $this->admin();
        $place = $this->createPlace();
        $supervisor = User::factory()->create(['place_id' => $place->id]);
        $supervisor->assignRole('pembimbing_lapangan');

        $this->actingAs($admin)->delete(route('places.destroy', $place))->assertSessionHas('error');
        $this->assertDatabaseHas('places', ['id' => $place->id]);

        $supervisor->forceFill(['place_id' => null])->save();
        $year = AcademicYear::factory()->create();
        $student = Student::factory()->create(['academic_year_id' => $year->id]);
        Placement::create([
            'student_id' => $student->id, 'place_id' => $place->id, 'academic_year_id' => $year->id,
            'status' => 'ditolak', 'start_date' => $year->start_date, 'end_date' => $year->end_date,
        ]);

        $this->actingAs($admin)->delete(route('places.destroy', $place))->assertSessionHas('error');
        $this->assertDatabaseHas('places', ['id' => $place->id]);
    }

    public function test_guru_can_list_places_but_cannot_manage_them(): void
    {
        $guru = User::factory()->create();
        $guru->assignRole('guru');
        $place = $this->createPlace();

        $this->actingAs($guru)
            ->get(route('places.index'))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('places/index')
                ->has('places.data', 1)
                ->where('canManage', false)
            );

        $this->actingAs($guru)
            ->post(route('places.store'), $this->payload())
            ->assertForbidden();

        $this->actingAs($guru)
            ->patch(route('places.update', $place), $this->payload())
            ->assertForbidden();

        $this->actingAs($guru)
            ->delete(route('places.destroy', $place))
            ->assertForbidden();
    }

    public function test_peserta_cannot_access_places(): void
    {
        $peserta = User::factory()->create();
        $peserta->assignRole('peserta');

        $this->actingAs($peserta)
            ->get(route('places.index'))
            ->assertForbidden();
    }

    /**
     * @param  array<string, mixed>  $overrides
     * @return array<string, mixed>
     */
    public function test_active_place_with_active_placements_cannot_be_deactivated(): void
    {
        $admin = $this->admin();
        $place = $this->createPlace(['name' => 'PT Ada Siswa', 'is_active' => true]);
        $year = AcademicYear::factory()->create();
        $student = Student::factory()->create(['academic_year_id' => $year->id]);

        Placement::create([
            'student_id' => $student->id,
            'place_id' => $place->id,
            'academic_year_id' => $year->id,
            'status' => 'aktif',
            'start_date' => $year->start_date,
            'end_date' => $year->end_date,
        ]);

        $this->actingAs($admin)
            ->patch(route('places.update', $place), $this->payload([
                'name' => 'PT Ada Siswa',
                'is_active' => false,
            ]))
            ->assertSessionHas('error');

        $this->assertTrue($place->fresh()->is_active);
    }

    private function payload(array $overrides = []): array
    {
        return array_merge([
            'name' => 'PT Mitra Baru',
            'address' => 'Jl. Baru No. 2',
            'contact_name' => 'Sari',
            'phone' => '08123456789',
            'quota' => 4,
            'latitude' => -6.2,
            'longitude' => 106.8,
            'radius_m' => 100,
            'is_active' => true,
        ], $overrides);
    }

    /**
     * @param  array<string, mixed>  $overrides
     */
    private function createPlace(array $overrides = []): Place
    {
        return Place::create(array_merge([
            'name' => 'PT Mitra Industri',
            'address' => 'Jl. Industri No. 1',
            'contact_name' => 'Budi',
            'phone' => '0211234567',
            'quota' => 5,
            'latitude' => -6.2,
            'longitude' => 106.8,
            'radius_m' => 100,
            'is_active' => true,
        ], $overrides));
    }

    private function admin(): User
    {
        $admin = User::factory()->create();
        $admin->assignRole('admin');

        return $admin;
    }
}
