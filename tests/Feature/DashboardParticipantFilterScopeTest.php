<?php

namespace Tests\Feature;

use App\Enums\PlacementStatus;
use App\Models\AcademicYear;
use App\Models\Place;
use App\Models\Placement;
use App\Models\Student;
use App\Models\User;
use Database\Seeders\RolePermissionSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use Illuminate\Testing\TestResponse;
use Tests\TestCase;

/**
 * Monitoring peserta filters are role-bound in the assigned scope:
 * guru/pembimbing only ever see their own placements, get no Guru filter
 * (admin-only), and DUDI/period options cover only their placements.
 * A crafted participant_* value can narrow within that scope but can
 * never widen it to another guru's or DUDI's peserta.
 */
class DashboardParticipantFilterScopeTest extends TestCase
{
    use RefreshDatabase;

    private User $guruA;

    private User $guruB;

    private User $pembimbing;

    private Place $placeX;

    private Place $placeY;

    private Place $placeZ;

    private AcademicYear $yearA;

    private AcademicYear $yearB;

    private AcademicYear $yearUnused;

    protected function setUp(): void
    {
        parent::setUp();

        Carbon::setTestNow(Carbon::parse('2026-12-07 09:00:00'));
        $this->seed(RolePermissionSeeder::class);

        $this->guruA = $this->userWithRole('guru');
        $this->guruB = $this->userWithRole('guru');
        $this->pembimbing = $this->userWithRole('pembimbing_lapangan');

        $this->placeX = Place::factory()->create(['name' => 'DUDI X']);
        $this->placeY = Place::factory()->create(['name' => 'DUDI Y']);
        $this->placeZ = Place::factory()->create(['name' => 'DUDI Z']);

        $this->yearA = AcademicYear::factory()->create(['name' => 'TA A', 'start_date' => '2026-01-01', 'end_date' => '2026-12-31']);
        $this->yearB = AcademicYear::factory()->create(['name' => 'TA B', 'start_date' => '2025-01-01', 'end_date' => '2025-12-31']);
        $this->yearUnused = AcademicYear::factory()->create(['name' => 'TA Kosong', 'start_date' => '2024-01-01', 'end_date' => '2024-12-31']);

        // Guru A's own placement, also supervised by the pembimbing.
        $this->placement([
            'teacher_id' => $this->guruA->id,
            'supervisor_id' => $this->pembimbing->id,
            'place_id' => $this->placeX->id,
            'academic_year_id' => $this->yearA->id,
        ], 'Milik Guru A');

        // Guru B's placement at a DUDI/year the pembimbing does not cover.
        $this->placement([
            'teacher_id' => $this->guruB->id,
            'supervisor_id' => $this->guruB->id,
            'place_id' => $this->placeY->id,
            'academic_year_id' => $this->yearB->id,
        ], 'Milik Guru B');

        // The pembimbing's second placement, taught by Guru B.
        $this->placement([
            'teacher_id' => $this->guruB->id,
            'supervisor_id' => $this->pembimbing->id,
            'place_id' => $this->placeZ->id,
            'academic_year_id' => $this->yearB->id,
        ], 'Binaan Pembimbing');
    }

    protected function tearDown(): void
    {
        Carbon::setTestNow();

        parent::tearDown();
    }

    public function test_guru_hanya_mendapat_opsi_miliknya_dan_tanpa_filter_guru(): void
    {
        $props = $this->props($this->actingAs($this->guruA)->get(route('dashboard')))['assigned'];

        $this->assertSame([], $props['participant_options']['teachers']);
        $this->assertSame([$this->placeX->id], array_column($props['participant_options']['places'], 'id'));
        $this->assertSame([$this->yearA->id], array_column($props['participant_options']['years'], 'id'));

        $this->assertSame(1, $props['participants']['total']);
        $this->assertSame(1, $props['participants']['summary']['total']);
        $this->assertSame('Milik Guru A', $props['participants']['data'][0]['student']['name']);
        $this->assertSame(1, $props['cumulative']['total_placements']);
    }

    public function test_pembimbing_hanya_mendapat_opsi_dudi_dan_periode_miliknya(): void
    {
        $props = $this->props($this->actingAs($this->pembimbing)->get(route('dashboard')))['assigned'];

        $this->assertSame([], $props['participant_options']['teachers']);
        $this->assertSame(
            [$this->placeX->id, $this->placeZ->id],
            array_column($props['participant_options']['places'], 'id'),
        );
        $this->assertSame(
            [$this->yearA->id, $this->yearB->id],
            array_column($props['participant_options']['years'], 'id'),
        );

        $this->assertSame(2, $props['participants']['total']);
        $this->assertSame(2, $props['participants']['summary']['total']);
        $this->assertSame(2, $props['cumulative']['total_placements']);
    }

    public function test_filter_guru_karangan_diabaikan_untuk_role_assigned(): void
    {
        // Guru asks for another guru: the teacher filter is discarded, the
        // result stays exactly their own peserta (never the other guru's).
        $guruProps = $this->props($this->actingAs($this->guruA)->get(route('dashboard', ['participant_teacher_id' => $this->guruB->id])))['assigned'];
        $this->assertNull($guruProps['participant_filters']['teacher_id']);
        $this->assertSame(1, $guruProps['participants']['total']);
        $this->assertSame('Milik Guru A', $guruProps['participants']['data'][0]['student']['name']);

        $pembimbingProps = $this->props($this->actingAs($this->pembimbing)->get(route('dashboard', ['participant_teacher_id' => $this->guruA->id])))['assigned'];
        $this->assertNull($pembimbingProps['participant_filters']['teacher_id']);
        $this->assertSame(2, $pembimbingProps['participants']['total']);
        $this->assertSame(2, $pembimbingProps['participants']['summary']['total']);

        // A DUDI outside the caller's scope narrows to nothing, never widens.
        $guruPlace = $this->props($this->actingAs($this->guruA)->get(route('dashboard', ['participant_place_id' => $this->placeY->id])))['assigned'];
        $this->assertSame(0, $guruPlace['participants']['total']);
        $this->assertSame(0, $guruPlace['participants']['summary']['total']);

        $pembimbingPlace = $this->props($this->actingAs($this->pembimbing)->get(route('dashboard', ['participant_place_id' => $this->placeZ->id])))['assigned'];
        $this->assertSame(1, $pembimbingPlace['participants']['total']);
        $this->assertSame('Binaan Pembimbing', $pembimbingPlace['participants']['data'][0]['student']['name']);
    }

    public function test_guru_dengan_permission_manage_tetap_hanya_melihat_miliknya(): void
    {
        $this->guruA->givePermissionTo('placements.manage');

        $props = $this->props($this->actingAs($this->guruA)->get(route('dashboard')))['assigned'];

        $this->assertSame([], $props['participant_options']['teachers']);
        $this->assertSame([$this->placeX->id], array_column($props['participant_options']['places'], 'id'));
        $this->assertSame(1, $props['participants']['total']);
        $this->assertSame(1, $props['participants']['summary']['total']);
        $this->assertSame(1, $props['cumulative']['total_placements']);
    }

    public function test_admin_tetap_mendapat_semua_opsi_dan_filter_guru(): void
    {
        $admin = $this->userWithRole('admin');

        $props = $this->props($this->actingAs($admin)->get(route('dashboard')))['all'];

        $teacherIds = array_column($props['participant_options']['teachers'], 'id');
        $this->assertContains($this->guruA->id, $teacherIds);
        $this->assertContains($this->guruB->id, $teacherIds);
        $this->assertSame(
            [$this->placeX->id, $this->placeY->id, $this->placeZ->id],
            array_column($props['participant_options']['places'], 'id'),
        );
        $this->assertContains($this->yearUnused->id, array_column($props['participant_options']['years'], 'id'));

        $filtered = $this->props($this->actingAs($admin)->get(route('dashboard', ['participant_teacher_id' => $this->guruA->id])))['all'];
        $this->assertSame($this->guruA->id, $filtered['participant_filters']['teacher_id']);
        $this->assertSame(1, $filtered['participants']['total']);
        $this->assertSame('Milik Guru A', $filtered['participants']['data'][0]['student']['name']);
    }

    /** @return array<string, mixed> */
    private function props(TestResponse $response): array
    {
        return $response->viewData('page')['props'];
    }

    private function userWithRole(string $role): User
    {
        $user = User::factory()->create();
        $user->assignRole($role);

        return $user;
    }

    /** @param array<string, mixed> $attributes */
    private function placement(array $attributes = [], string $studentName = 'Siswa'): Placement
    {
        $student = Student::factory()->create(['name' => $studentName]);

        return $student->placements()->create(array_merge([
            'place_id' => Place::factory()->create()->id,
            'academic_year_id' => $student->academic_year_id,
            'status' => PlacementStatus::Aktif,
            'start_date' => today()->subDays(4)->toDateString(),
            'end_date' => today()->addDays(30)->toDateString(),
        ], $attributes));
    }
}
