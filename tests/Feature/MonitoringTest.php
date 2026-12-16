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
                ->where('summary.alpha', 1) // luar_radius
                ->has('rows.data.0.student.name')
                ->has('rows.data.0.student.classroom')
                ->has('rows.data.0.place.name')
                ->where('rows.data.0.journal_count', 0));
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

    public function test_monitoring_show_redirects_to_index_with_modal_param(): void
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
            ->assertRedirect(route('monitoring.index', ['rekap' => $placement->id]));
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
        // Placements + count + eager loads (students, classrooms, majors, places, attendees,
        // leaves) + settings cache (4) + permission/role lookups (4) + Inertia share props (1)
        // + notifications (unread count + recent 10) (2). Constant regardless of row count.
        $this->assertLessThanOrEqual(25, count($queries), 'Query count must remain small and constant, no N+1 query per placement.');
    }

    public function test_guru_cannot_open_other_teachers_placement_recap(): void
    {
        $guru = User::factory()->create();
        $guru->assignRole('guru');

        $own = $this->createPlacement(['teacher_id' => $guru->id]);
        $other = $this->createPlacement();

        $this->actingAs($guru)
            ->get(route('monitoring.show', $own))
            ->assertRedirect(route('monitoring.index', ['rekap' => $own->id]));

        $this->actingAs($guru)
            ->get(route('monitoring.show', $other))
            ->assertForbidden();

        $this->actingAs($guru)
            ->getJson(route('monitoring.detail', $other))
            ->assertForbidden();
    }

    public function test_classroom_filter_cannot_widen_teacher_scope(): void
    {
        $guru = User::factory()->create();
        $guru->assignRole('guru');

        $otherClassroom = Classroom::factory()->create();
        $otherStudent = Student::factory()->create(['classroom_id' => $otherClassroom->id]);
        $otherPlacement = $otherStudent->placements()->create([
            'place_id' => Place::factory()->create()->id,
            'academic_year_id' => $otherStudent->academic_year_id,
            'status' => PlacementStatus::Aktif,
            'start_date' => today()->subDays(30)->toDateString(),
            'end_date' => today()->addDays(30)->toDateString(),
        ]);

        $own = $this->createPlacement(['teacher_id' => $guru->id]);

        $this->actingAs($guru)
            ->get(route('monitoring.index', ['classroom_id' => $otherClassroom->id]))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->has('rows.data', 0)
                ->where('rows.total', 0));

        $this->actingAs($guru)
            ->get(route('monitoring.index'))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->has('rows.data', 1)
                ->where('rows.data.0.placement_id', $own->id));
    }

    public function test_monitoring_endpoints_are_read_only(): void
    {
        $admin = User::factory()->create();
        $admin->assignRole('admin');

        $placement = $this->createPlacement();

        $this->actingAs($admin)
            ->post(route('monitoring.index'))
            ->assertStatus(405);

        $this->actingAs($admin)
            ->post(route('monitoring.show', $placement))
            ->assertStatus(405);
    }

    public function test_pagination_keeps_scope_and_fixed_page_size(): void
    {
        $guru = User::factory()->create();
        $guru->assignRole('guru');

        $own = $this->createPlacement(['teacher_id' => $guru->id]);

        // 52 placements owned by other teachers, enough to fill more than one page.
        $other = $this->createPlacement();
        Student::factory()->count(51)->create([
            'academic_year_id' => $other->academic_year_id,
            'classroom_id' => $other->student->classroom_id,
            'major_id' => $other->student->major_id,
        ])->each(fn (Student $student) => $student->placements()->create([
            'place_id' => $other->place_id,
            'academic_year_id' => $other->academic_year_id,
            'status' => PlacementStatus::Aktif,
            'start_date' => today()->subDays(30)->toDateString(),
            'end_date' => today()->addDays(30)->toDateString(),
        ]));

        // Page 2 must not leak other teachers' rows.
        $this->actingAs($guru)
            ->get(route('monitoring.index', ['page' => 2]))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->where('rows.total', 1)
                ->has('rows.data', 0));

        $this->actingAs($guru)
            ->get(route('monitoring.index'))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->where('rows.data.0.placement_id', $own->id));

        // Admin sees all 53 rows, so the dataset really spans pages.
        $admin = User::factory()->create();
        $admin->assignRole('admin');

        $this->actingAs($admin)
            ->get(route('monitoring.index', ['page' => 2]))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->where('rows.total', 53)
                ->has('rows.data', 3));

        // per_page cannot be raised from the request.
        $this->actingAs($admin)
            ->get(route('monitoring.index', ['per_page' => 10000]))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->where('rows.per_page', 50)
                ->has('rows.data', 50));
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
