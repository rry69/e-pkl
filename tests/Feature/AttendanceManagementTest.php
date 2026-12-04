<?php

namespace Tests\Feature;

use App\Enums\ApprovalStatus;
use App\Enums\AttendanceStatus;
use App\Enums\DailyStatus;
use App\Enums\LeaveType;
use App\Models\Attendance;
use App\Models\Leave;
use App\Models\Placement;
use App\Support\AttendanceDay;
use App\Support\Geo;
use Database\Seeders\RolePermissionSeeder;
use Illuminate\Database\QueryException;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Schema;
use Tests\TestCase;

class AttendanceManagementTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();

        $this->seed(RolePermissionSeeder::class);
    }

    protected function tearDown(): void
    {
        Carbon::setTestNow();

        parent::tearDown();
    }

    public function test_attendance_schema_casts_and_relationships(): void
    {
        $this->assertTrue(Schema::hasTable('attendances'));
        $this->assertTrue(Schema::hasColumns('attendances', [
            'placement_id', 'date', 'check_in_at', 'check_in_lat', 'check_in_lng',
            'check_in_distance', 'check_in_accuracy', 'check_in_status', 'check_out_at',
            'check_out_lat', 'check_out_lng', 'check_out_distance', 'check_out_accuracy',
            'source', 'note', 'created_at', 'updated_at',
        ]));
        $this->assertTrue(Schema::hasTable('attendance_corrections'));
        $this->assertTrue(Schema::hasTable('leaves'));

        $attendance = Attendance::factory()->create([
            'check_in_status' => AttendanceStatus::Terlambat,
        ]);

        $fresh = $attendance->fresh();
        $this->assertSame(AttendanceStatus::Terlambat, $fresh->check_in_status);
        $this->assertInstanceOf(\Carbon\CarbonInterface::class, $fresh->date);
        $this->assertInstanceOf(\Carbon\CarbonInterface::class, $fresh->check_in_at);
        $this->assertTrue($fresh->placement->is($attendance->placement));
    }

    public function test_attendance_unique_per_placement_per_day(): void
    {
        $attendance = Attendance::factory()->create();

        $this->expectException(QueryException::class);

        Attendance::factory()->create([
            'placement_id' => $attendance->placement_id,
            'date' => $attendance->date->toDateString(),
        ]);
    }

    public function test_geo_distance_uses_haversine_and_inclusive_boundaries(): void
    {
        $this->assertSame(111195.0, round(Geo::distanceMeters(0, 0, 1, 0)));
        $this->assertSame(0.0, Geo::distanceMeters(-6.2, 106.8, -6.2, 106.8));

        $distance = Geo::distanceMeters(-6.2, 106.8, -6.2009, 106.8);
        $this->assertGreaterThan(90, $distance);
        $this->assertLessThan(120, $distance);
    }

    public function test_attendance_day_resolves_daily_status(): void
    {
        Carbon::setTestNow(Carbon::parse('2026-12-03 10:00:00', 'Asia/Jakarta'));
        config()->set('pkl.work_days', [1, 2, 3, 4, 5]);
        config()->set('pkl.holidays', ['2026-12-02']);

        $placement = Placement::factory()->create([
            'status' => 'aktif',
            'start_date' => '2026-11-20',
            'end_date' => '2026-12-31',
        ]);

        $this->assertSame(DailyStatus::BelumCheckIn, AttendanceDay::resolve($placement, Carbon::parse('2026-12-03')));
        $this->assertSame(DailyStatus::Libur, AttendanceDay::resolve($placement, Carbon::parse('2026-12-02')));
        $this->assertSame(DailyStatus::Libur, AttendanceDay::resolve($placement, Carbon::parse('2026-12-05')));
        $this->assertSame(DailyStatus::DiLuarPeriode, AttendanceDay::resolve($placement, Carbon::parse('2026-11-19')));
        $this->assertSame(DailyStatus::Alpha, AttendanceDay::resolve($placement, Carbon::parse('2026-12-01')));

        $present = Attendance::factory()->create([
            'placement_id' => $placement->id,
            'date' => '2026-12-03',
            'check_in_status' => AttendanceStatus::Hadir,
        ]);
        $this->assertSame(DailyStatus::Hadir, AttendanceDay::resolve($placement, Carbon::parse('2026-12-03'), $present));

        $latePlacement = Placement::factory()->create([
            'status' => 'aktif',
            'start_date' => '2026-11-20',
            'end_date' => '2026-12-31',
        ]);
        $late = Attendance::factory()->create([
            'placement_id' => $latePlacement->id,
            'date' => '2026-12-03',
            'check_in_status' => AttendanceStatus::Terlambat,
        ]);
        $this->assertSame(DailyStatus::Terlambat, AttendanceDay::resolve($late->placement, Carbon::parse('2026-12-03'), $late));

        $leave = Leave::factory()->create([
            'placement_id' => $placement->id,
            'type' => LeaveType::Sakit,
            'start_date' => '2026-12-03',
            'end_date' => '2026-12-03',
            'status' => ApprovalStatus::Disetujui,
        ]);
        $this->assertSame(DailyStatus::Sakit, AttendanceDay::resolve($placement, Carbon::parse('2026-12-03'), null, $leave));
        $leave->update(['status' => ApprovalStatus::Diajukan]);
        $this->assertSame(DailyStatus::BelumCheckIn, AttendanceDay::resolve($placement, Carbon::parse('2026-12-03'), null, $leave->fresh()));
    }

    public function test_daily_status_present_and_alpha_counts(): void
    {
        $this->assertTrue(DailyStatus::Hadir->countsAsPresent());
        $this->assertTrue(DailyStatus::Terlambat->countsAsPresent());
        $this->assertTrue(DailyStatus::Izin->countsAsPresent());
        $this->assertTrue(DailyStatus::Sakit->countsAsPresent());
        $this->assertFalse(DailyStatus::Alpha->countsAsPresent());
        $this->assertFalse(DailyStatus::LuarRadius->countsAsPresent());

        $this->assertTrue(DailyStatus::Alpha->countsAsAlpha());
        $this->assertTrue(DailyStatus::LuarRadius->countsAsAlpha());
        $this->assertTrue(DailyStatus::PerluKoreksi->countsAsAlpha());
        $this->assertFalse(DailyStatus::Terlambat->countsAsAlpha());
        $this->assertFalse(DailyStatus::Libur->countsAsAlpha());
    }
}
