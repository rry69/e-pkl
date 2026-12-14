<?php

namespace Tests\Feature;

use App\Enums\ApprovalStatus;
use App\Enums\AttendanceStatus;
use App\Enums\LeaveType;
use App\Enums\PlacementStatus;
use App\Models\Attendance;
use App\Models\Classroom;
use App\Models\Leave;
use App\Models\Place;
use App\Models\Placement;
use App\Models\Student;
use App\Models\User;
use Database\Seeders\RolePermissionSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class MonitoringTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();

        Carbon::setTestNow(Carbon::parse('2026-12-07 09:00:00'));
        $this->seed(RolePermissionSeeder::class);
    }

    protected function tearDown(): void
    {
        Carbon::setTestNow();

        parent::tearDown();
    }

    public function test_peserta_gets_403_on_monitoring_endpoints(): void
    {
        $peserta = User::factory()->create();
        $peserta->assignRole('peserta');

        $placement = Placement::factory()->create(['status' => 'aktif']);

        $this->actingAs($peserta)
            ->get(route('monitoring.index'))
            ->assertForbidden();

        $this->actingAs($peserta)
            ->get(route('monitoring.show', $placement))
            ->assertForbidden();
    }

    public function test_role_scoping_for_monitoring(): void
    {
        $guru = User::factory()->create();
        $guru->assignRole('guru');

        $pembimbing = User::factory()->create();
        $pembimbing->assignRole('pembimbing_lapangan');

        $admin = User::factory()->create();
        $admin->assignRole('admin');

        $placementGuru = $this->createPlacement(['teacher_id' => $guru->id]);
        $placementPembimbing = $this->createPlacement(['supervisor_id' => $pembimbing->id]);
        $placementOther = $this->createPlacement();

        // Guru only sees theirs
        $this->actingAs($guru)
            ->get(route('monitoring.index'))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->has('rows.data', 1)
                ->where('rows.data.0.placement_id', $placementGuru->id));

        // Pembimbing only sees theirs
        $this->actingAs($pembimbing)
            ->get(route('monitoring.index'))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->has('rows.data', 1)
                ->where('rows.data.0.placement_id', $placementPembimbing->id));

        // Admin sees all
        $this->actingAs($admin)
            ->get(route('monitoring.index'))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->has('rows.data', 3));
    }

    public function test_monitoring_daily_status_and_summary_totals(): void
    {
        $admin = User::factory()->create();
        $admin->assignRole('admin');

        $today = today()->toDateString();

        $p1 = $this->createPlacement();
        $p2 = $this->createPlacement();
        $p3 = $this->createPlacement();
        $p4 = $this->createPlacement();

        Attendance::factory()->create([
            'placement_id' => $p1->id,
            'date' => $today,
            'check_in_status' => AttendanceStatus::Hadir,
        ]);
        Attendance::factory()->create([
            'placement_id' => $p2->id,
            'date' => $today,
            'check_in_status' => AttendanceStatus::Terlambat,
        ]);
        Attendance::factory()->create([
            'placement_id' => $p3->id,
            'date' => $today,
            'check_in_status' => AttendanceStatus::LuarRadius,
        ]);
        Leave::factory()->create([
            'placement_id' => $p4->id,
            'type' => LeaveType::Izin,
            'start_date' => $today,
            'end_date' => $today,
            'status' => ApprovalStatus::Disetujui,
        ]);

        $this->actingAs($admin)
            ->get(route('monitoring.index'))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->where('summary.total', 4)
                ->where('summary.hadir', 1)
                ->where('summary.terlambat', 1)
                ->where('summary.izin', 1)
                ->where('summary.present', 3) // hadir + terlambat + izin
                ->where('summary.alpha', 1)); // luar_radius
    }

    public function test_filters_and_future_date_clamping(): void
    {
        $admin = User::factory()->create();
        $admin->assignRole('admin');

        $classroom = Classroom::factory()->create();
        $student = Student::factory()->create(['classroom_id' => $classroom->id]);
        $place = Place::factory()->create();

        $placement = Placement::factory()->create([
            'student_id' => $student->id,
            'place_id' => $place->id,
            'status' => 'aktif',
            'start_date' => today()->subDays(10)->toDateString(),
            'end_date' => today()->addDays(20)->toDateString(),
        ]);

        Attendance::factory()->create([
            'placement_id' => $placement->id,
            'date' => today()->toDateString(),
            'check_in_status' => AttendanceStatus::Hadir,
        ]);

        // Future date is clamped to today
        $this->actingAs($admin)
            ->get(route('monitoring.index', ['date' => today()->addDays(5)->toDateString()]))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->where('date', today()->toDateString()));

        // Filter by classroom
        $this->actingAs($admin)
            ->get(route('monitoring.index', ['classroom_id' => $classroom->id]))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->has('rows.data', 1)
                ->where('rows.data.0.placement_id', $placement->id));

        // Filter by non-existent classroom
        $this->actingAs($admin)
            ->get(route('monitoring.index', ['classroom_id' => 99999]))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->has('rows.data', 0));
    }

    public function test_historical_date_includes_selesai_placement(): void
    {
        $admin = User::factory()->create();
        $admin->assignRole('admin');

        $historicalDate = today()->subDays(40)->toDateString();

        $selesai = Placement::factory()->create([
            'status' => PlacementStatus::Selesai,
            'start_date' => today()->subDays(60)->toDateString(),
            'end_date' => today()->subDays(30)->toDateString(),
        ]);

        $this->actingAs($admin)
            ->get(route('monitoring.index', ['date' => $historicalDate]))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->where('date', $historicalDate)
                ->has('rows.data', 1)
                ->where('rows.data.0.placement_id', $selesai->id));
    }

    public function test_monitoring_show_30_day_recap(): void
    {
        $admin = User::factory()->create();
        $admin->assignRole('admin');

        $placement = $this->createPlacement([
            'start_date' => today()->subDays(40)->toDateString(),
            'end_date' => today()->addDays(10)->toDateString(),
        ]);

        Attendance::factory()->create([
            'placement_id' => $placement->id,
            'date' => today()->toDateString(),
            'check_in_status' => AttendanceStatus::Hadir,
        ]);

        $this->actingAs($admin)
            ->get(route('monitoring.show', $placement))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->where('placement.id', $placement->id)
                ->has('days', 30)
                ->where('summary.hadir', 1));
    }

    public function test_monitoring_detail_json_30_day_recap(): void
    {
        $admin = User::factory()->create();
        $admin->assignRole('admin');

        $placement = $this->createPlacement([
            'start_date' => today()->subDays(40)->toDateString(),
            'end_date' => today()->addDays(10)->toDateString(),
        ]);

        Attendance::factory()->create([
            'placement_id' => $placement->id,
            'date' => today()->toDateString(),
            'check_in_status' => AttendanceStatus::Hadir,
        ]);

        $this->actingAs($admin)
            ->getJson(route('monitoring.detail', $placement))
            ->assertOk()
            ->assertJsonPath('placement.id', $placement->id)
            ->assertJsonCount(30, 'days')
            ->assertJsonPath('summary.hadir', 1);

        $outsider = User::factory()->create();

        $this->actingAs($outsider)
            ->getJson(route('monitoring.detail', $placement))
            ->assertForbidden();
    }

    public function test_no_n_plus_one_on_monitoring_index(): void
    {
        $admin = User::factory()->create();
        $admin->assignRole('admin');

        for ($i = 0; $i < 20; $i++) {
            $this->createPlacement();
        }

        DB::flushQueryLog();
        DB::enableQueryLog();

        $this->actingAs($admin)->get(route('monitoring.index'))->assertOk();

        $queries = DB::getQueryLog();
        // Placements + count + eager loads (students, classrooms, majors, places, teachers,
        // supervisors, attendances, leaves, journals count) + operational settings cache
        // (3: work_days, holidays, work_end) + notifications (unread count + recent 10) (2).
        // Should be constant regardless of row count.
        $this->assertLessThanOrEqual(20, count($queries), 'Query count must remain small and constant, no N+1 query per placement.');
    }

    /** @param array<string, mixed> $attributes */
    private function createPlacement(array $attributes = []): Placement
    {
        $student = Student::factory()->create();

        return $student->placements()->create(array_merge([
            'place_id' => Place::factory()->create()->id,
            'academic_year_id' => $student->academic_year_id,
            'status' => PlacementStatus::Aktif,
            'start_date' => today()->subDays(30)->toDateString(),
            'end_date' => today()->addDays(30)->toDateString(),
        ], $attributes));
    }
}
