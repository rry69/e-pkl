<?php

namespace Tests\Feature;

use App\Enums\ApprovalStatus;
use App\Enums\AttendanceStatus;
use App\Enums\DailyStatus;
use App\Enums\LeaveType;
use App\Enums\PlacementStatus;
use App\Models\AcademicYear;
use App\Models\Attendance;
use App\Models\AttendanceCorrection;
use App\Models\Leave;
use App\Models\Place;
use App\Models\Placement;
use App\Models\Setting;
use App\Models\Student;
use App\Models\User;
use App\Support\AttendanceDay;
use App\Support\AttendanceRequestService;
use App\Support\Geo;
use Carbon\CarbonInterface;
use Database\Seeders\RolePermissionSeeder;
use Illuminate\Database\QueryException;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Facades\Storage;
use Inertia\Testing\AssertableInertia as Assert;
use RuntimeException;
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
        $this->assertInstanceOf(CarbonInterface::class, $fresh->date);
        $this->assertInstanceOf(CarbonInterface::class, $fresh->check_in_at);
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

    public function test_check_in_records_hadir_when_on_time_and_accurate(): void
    {
        $this->freeze('2026-12-03 07:05:00');
        $ctx = $this->participant();

        $this->actingAs($ctx['user'])->post('/attendance/check-in', $this->gps())->assertRedirect();

        $this->assertDatabaseHas('attendances', [
            'placement_id' => $ctx['placement']->id,
            'date' => '2026-12-03',
            'check_in_status' => AttendanceStatus::Hadir->value,
            'source' => 'gps',
            'check_in_distance' => 0,
            'check_in_accuracy' => 20,
        ]);
    }

    public function test_check_in_status_priority_accuracy_then_radius_then_lateness(): void
    {
        $this->freeze('2026-12-03 07:20:00');
        $ctx = $this->participant();

        $this->actingAs($ctx['user'])->post('/attendance/check-in', $this->gps(-6.2, 106.8, 500))->assertRedirect();
        $this->assertSame(AttendanceStatus::PerluKoreksi, $ctx['placement']->attendances()->firstOrFail()->check_in_status);

        $this->freeze('2026-12-03 07:20:00');
        $late = $this->participant();
        $this->actingAs($late['user'])->post('/attendance/check-in', $this->gps(-6.201, 106.8, 20))->assertRedirect();
        $this->assertSame(AttendanceStatus::LuarRadius, $late['placement']->attendances()->firstOrFail()->check_in_status);
    }

    public function test_check_in_marks_terlambat_after_late_grace(): void
    {
        $this->freeze('2026-12-03 07:16:00');
        $ctx = $this->participant();

        $this->actingAs($ctx['user'])->post('/attendance/check-in', $this->gps())->assertRedirect();

        $this->assertSame(AttendanceStatus::Terlambat, $ctx['placement']->attendances()->firstOrFail()->check_in_status);
    }

    public function test_check_in_boundaries_are_inclusive(): void
    {
        $radius = (int) round(Geo::distanceMeters(-6.2, 106.8, -6.2009, 106.8));
        $this->freeze('2026-12-03 07:15:00');
        $ctx = $this->participant([], ['radius_m' => $radius]);

        $this->actingAs($ctx['user'])->post('/attendance/check-in', $this->gps(-6.2009, 106.8, 100))->assertRedirect();

        $this->assertSame(AttendanceStatus::Hadir, $ctx['placement']->attendances()->firstOrFail()->check_in_status);
    }

    public function test_check_in_rejected_outside_window_period_and_calendar(): void
    {
        $this->freeze('2026-12-03 05:59:00');
        $ctx = $this->participant();
        $this->actingAs($ctx['user'])->post('/attendance/check-in', $this->gps())->assertSessionHasErrors('attendance');

        $this->freeze('2026-12-03 15:01:00');
        $this->actingAs($ctx['user'])->post('/attendance/check-in', $this->gps())->assertSessionHasErrors('attendance');

        $this->freeze();
        $future = $this->participant(['start_date' => '2026-12-04']);
        $this->actingAs($future['user'])->post('/attendance/check-in', $this->gps())->assertSessionHasErrors('attendance');
        $past = $this->participant(['end_date' => '2026-12-02']);
        $this->actingAs($past['user'])->post('/attendance/check-in', $this->gps())->assertSessionHasErrors('attendance');

        $this->freeze('2026-12-05 10:00:00');
        $weekend = $this->participant();
        $this->actingAs($weekend['user'])->post('/attendance/check-in', $this->gps())->assertSessionHasErrors('attendance');

        $this->freeze();
        config()->set('pkl.holidays', ['2026-12-03']);
        $holiday = $this->participant();
        $this->actingAs($holiday['user'])->post('/attendance/check-in', $this->gps())->assertSessionHasErrors('attendance');
    }

    public function test_saved_operational_settings_drive_check_in(): void
    {
        $this->freeze('2026-12-03 07:20:00');
        Setting::set('pkl_late_grace_minutes', 30);
        $ctx = $this->participant();

        $this->actingAs($ctx['user'])->post('/attendance/check-in', $this->gps())->assertRedirect();
        $this->assertSame(AttendanceStatus::Hadir, $ctx['placement']->attendances()->firstOrFail()->check_in_status);

        Setting::set('pkl_max_accuracy_m', 10);
        $inaccurate = $this->participant();
        $this->actingAs($inaccurate['user'])->post('/attendance/check-in', $this->gps())->assertRedirect();
        $this->assertSame(AttendanceStatus::PerluKoreksi, $inaccurate['placement']->attendances()->firstOrFail()->check_in_status);

        Setting::set('pkl_work_days', [1, 2, 3]);
        $offDay = $this->participant();
        $this->actingAs($offDay['user'])->post('/attendance/check-in', $this->gps())->assertSessionHasErrors('attendance');

        Setting::set('pkl_work_days', [1, 2, 3, 4, 5]);
        Setting::set('pkl_holidays', ['2026-12-03']);
        $holiday = $this->participant();
        $this->actingAs($holiday['user'])->post('/attendance/check-in', $this->gps())->assertSessionHasErrors('attendance');
    }

    public function test_attendance_day_uses_saved_operational_settings(): void
    {
        Setting::set('pkl_work_days', [1, 2, 3]);
        Setting::set('pkl_holidays', ['2026-12-01']);

        $placement = Placement::factory()->create([
            'status' => 'aktif',
            'start_date' => '2026-11-20',
            'end_date' => '2026-12-31',
        ]);

        $this->assertSame(DailyStatus::Libur, AttendanceDay::resolve($placement, Carbon::parse('2026-12-03')));
        $this->assertSame(DailyStatus::Libur, AttendanceDay::resolve($placement, Carbon::parse('2026-12-01')));
        $this->assertSame(DailyStatus::Alpha, AttendanceDay::resolve($placement, Carbon::parse('2026-12-02')));
    }

    public function test_check_in_requires_active_placement(): void
    {
        $this->freeze();
        $ctx = $this->participant(['status' => PlacementStatus::Selesai]);

        $this->actingAs($ctx['user'])->post('/attendance/check-in', $this->gps())->assertForbidden();

        $outsider = $this->outsider();
        $this->actingAs($outsider)->post('/attendance/check-in', $this->gps())->assertForbidden();
        $this->actingAs($outsider)->get('/attendance')->assertForbidden();
    }

    public function test_approved_leave_blocks_check_in_but_pending_leave_does_not(): void
    {
        $this->freeze();
        $ctx = $this->participant();
        Leave::factory()->create([
            'placement_id' => $ctx['placement']->id,
            'type' => LeaveType::Sakit,
            'start_date' => '2026-12-03',
            'end_date' => '2026-12-03',
            'status' => ApprovalStatus::Disetujui,
        ]);
        $this->actingAs($ctx['user'])->post('/attendance/check-in', $this->gps())->assertSessionHasErrors('attendance');

        $pending = $this->participant();
        Leave::factory()->create([
            'placement_id' => $pending['placement']->id,
            'start_date' => '2026-12-03',
            'end_date' => '2026-12-03',
            'status' => ApprovalStatus::Diajukan,
        ]);
        $this->actingAs($pending['user'])->post('/attendance/check-in', $this->gps())->assertRedirect();
        $this->assertSame(1, $pending['placement']->attendances()->count());
    }

    public function test_second_check_in_is_rejected(): void
    {
        $this->freeze('2026-12-03 07:05:00');
        $ctx = $this->participant();

        $this->actingAs($ctx['user'])->post('/attendance/check-in', $this->gps())->assertRedirect();
        $this->actingAs($ctx['user'])->post('/attendance/check-in', $this->gps())
            ->assertSessionHasErrors(['attendance' => 'Absensi hari ini sudah tercatat.']);

        $this->assertSame(1, $ctx['placement']->attendances()->count());
    }

    public function test_check_out_requires_check_in_and_happens_once(): void
    {
        $this->freeze();
        $ctx = $this->participant();
        $this->actingAs($ctx['user'])->post('/attendance/check-out', $this->gps())->assertSessionHasErrors('attendance');

        $row = $this->attendanceRow($ctx['placement'], '2026-12-03', AttendanceStatus::Hadir, '2026-12-03 07:05:00');
        $this->actingAs($ctx['user'])->post('/attendance/check-out', $this->gps(-6.2009, 106.8))->assertRedirect();
        $this->assertNotNull($row->fresh()->check_out_at);
        $this->assertGreaterThan(0, $row->fresh()->check_out_distance);

        $this->actingAs($ctx['user'])->post('/attendance/check-out', $this->gps())->assertSessionHasErrors('attendance');
    }

    public function test_check_out_before_work_end_is_allowed_and_saves_gps_details(): void
    {
        $this->freeze('2026-12-03 12:00:00');
        $ctx = $this->participant();
        $row = $this->attendanceRow($ctx['placement']);

        $this->actingAs($ctx['user'])->post('/attendance/check-out', $this->gps(-6.2009, 106.8, 33))->assertRedirect();

        $fresh = $row->fresh();
        $this->assertSame('2026-12-03 12:00:00', $fresh->check_out_at->format('Y-m-d H:i:s'));
        $this->assertEqualsWithDelta(-6.2009, (float) $fresh->check_out_lat, 0.0000001);
        $this->assertGreaterThan(0, $fresh->check_out_distance);
        $this->assertSame(33, $fresh->check_out_accuracy);
        $this->assertSame(AttendanceStatus::Hadir, $fresh->check_in_status);
    }

    public function test_check_out_after_midnight_is_rejected(): void
    {
        $this->freeze('2026-12-04 00:30:00');
        $ctx = $this->participant();
        $this->attendanceRow($ctx['placement'], '2026-12-03');

        $this->actingAs($ctx['user'])->post('/attendance/check-out', $this->gps())->assertSessionHasErrors('attendance');
    }

    public function test_check_out_requires_placement_to_stay_active(): void
    {
        $this->freeze();
        $ctx = $this->participant();
        $this->attendanceRow($ctx['placement']);
        $ctx['placement']->update(['status' => PlacementStatus::Selesai]);

        $this->actingAs($ctx['user'])->post('/attendance/check-out', $this->gps())->assertForbidden();
    }

    public function test_check_in_validation_error_keys_are_indonesian(): void
    {
        $this->freeze();
        $ctx = $this->participant();

        $this->actingAs($ctx['user'])->post('/attendance/check-in', [
            'latitude' => 100,
            'longitude' => 200,
            'accuracy' => 20000,
        ])->assertSessionHasErrors(['latitude', 'longitude', 'accuracy']);
    }

    public function test_check_in_page_exposes_required_props(): void
    {
        $this->freeze();
        $ctx = $this->participant();

        $this->actingAs($ctx['user'])->get('/attendance')->assertInertia(fn (Assert $page) => $page
            ->component('attendance/index')
            ->where('today', '2026-12-03')
            ->where('placement.id', $ctx['placement']->id)
            ->where('placement.place.name', $ctx['place']->name)
            ->where('window.start', '06:00')
            ->where('window.end', '15:00')
            ->where('isReadOnly', false)
            ->where('canCorrect', true)
            ->has('history', 30)
            ->has('requests.corrections')
            ->has('requests.leaves'));
    }

    public function test_finished_placement_page_is_read_only_with_history(): void
    {
        $this->freeze();
        $ctx = $this->participant(['status' => PlacementStatus::Selesai]);

        $this->actingAs($ctx['user'])->get('/attendance')->assertInertia(fn (Assert $page) => $page
            ->component('attendance/index')
            ->where('placement.id', $ctx['placement']->id)
            ->where('isReadOnly', true)
            ->where('canCorrect', false)
            ->has('history', 30));

        $this->actingAs($ctx['user'])->post('/attendance/check-in', $this->gps())->assertForbidden();
    }

    public function test_correction_can_be_filed_without_attendance_and_links_problem_rows(): void
    {
        $this->freeze();
        $ctx = $this->participant();

        $this->actingAs($ctx['user'])->post('/attendance/corrections', ['date' => '2026-12-02', 'reason' => 'GPS gagal.'])->assertRedirect();
        $this->assertDatabaseHas('attendance_corrections', [
            'placement_id' => $ctx['placement']->id,
            'date' => '2026-12-02',
            'attendance_id' => null,
            'status' => ApprovalStatus::Diajukan->value,
        ]);

        foreach ([['2026-11-30', AttendanceStatus::LuarRadius], ['2026-12-01', AttendanceStatus::PerluKoreksi]] as [$date, $status]) {
            $row = $this->attendanceRow($ctx['placement'], $date, $status);
            $this->actingAs($ctx['user'])->post('/attendance/corrections', ['date' => $date, 'reason' => 'Perlu koreksi.'])->assertRedirect();
            $this->assertDatabaseHas('attendance_corrections', [
                'placement_id' => $ctx['placement']->id,
                'date' => $date,
                'attendance_id' => $row->id,
            ]);
        }
    }

    public function test_correction_rejected_for_valid_attendance_duplicate_and_bad_dates(): void
    {
        $this->freeze();
        $ctx = $this->participant();

        foreach ([['2026-11-28', AttendanceStatus::Hadir], ['2026-11-29', AttendanceStatus::Terlambat]] as [$date, $status]) {
            $this->attendanceRow($ctx['placement'], $date, $status);
            $this->actingAs($ctx['user'])->post('/attendance/corrections', ['date' => $date, 'reason' => 'Minta koreksi.'])->assertSessionHasErrors('date');
        }

        $payload = ['date' => '2026-12-02', 'reason' => 'GPS gagal.'];
        $this->actingAs($ctx['user'])->post('/attendance/corrections', $payload)->assertRedirect();
        $this->actingAs($ctx['user'])->post('/attendance/corrections', $payload)->assertSessionHasErrors('date');
        $this->actingAs($ctx['user'])->post('/attendance/corrections', ['date' => '2026-12-04', 'reason' => 'Besok.'])->assertSessionHasErrors('date');
        $this->actingAs($ctx['user'])->post('/attendance/corrections', ['date' => '2025-12-31', 'reason' => 'Lama.'])->assertSessionHasErrors('date');
    }

    public function test_correction_rejected_when_leave_covers_the_date(): void
    {
        $this->freeze();
        $ctx = $this->participant();

        foreach ([ApprovalStatus::Diajukan, ApprovalStatus::Disetujui] as $index => $status) {
            $date = $index === 0 ? '2026-12-01' : '2026-12-02';
            Leave::factory()->create([
                'placement_id' => $ctx['placement']->id,
                'start_date' => $date,
                'end_date' => $date,
                'status' => $status,
            ]);

            $this->actingAs($ctx['user'])->post('/attendance/corrections', ['date' => $date, 'reason' => 'GPS gagal.'])->assertSessionHasErrors('date');
        }
    }

    public function test_approved_correction_keeps_existing_check_in_and_check_out_details(): void
    {
        $this->freeze();
        $ctx = $this->participant();
        $row = $this->attendanceRow($ctx['placement'], '2026-12-02', AttendanceStatus::LuarRadius, '2026-12-02 07:10:00');
        $row->update([
            'check_in_distance' => 150,
            'check_out_at' => Carbon::parse('2026-12-02 15:00:00'),
            'check_out_lat' => -6.2,
            'check_out_lng' => 106.8,
            'check_out_distance' => 0,
            'check_out_accuracy' => 20,
        ]);
        $correction = AttendanceCorrection::factory()->create([
            'placement_id' => $ctx['placement']->id,
            'date' => '2026-12-02',
            'attendance_id' => $row->id,
            'status' => ApprovalStatus::Diajukan,
        ]);

        $this->actingAs($ctx['teacher'])->patch("/attendance/corrections/{$correction->id}/approve", [
            'decision_note' => 'Sudah diverifikasi.',
            'placement_id' => 999999,
        ])->assertRedirect();

        $fresh = $row->fresh();
        $this->assertSame(AttendanceStatus::Hadir, $fresh->check_in_status);
        $this->assertSame('correction', $fresh->source);
        $this->assertSame('2026-12-02 07:10:00', $fresh->check_in_at->format('Y-m-d H:i:s'));
        $this->assertSame('2026-12-02 15:00:00', $fresh->check_out_at->format('Y-m-d H:i:s'));
        $this->assertSame(150, $fresh->check_in_distance);
        $this->assertSame(ApprovalStatus::Disetujui, $correction->fresh()->status);
        $this->assertSame($ctx['teacher']->id, $correction->fresh()->decided_by);
        $this->assertNotNull($correction->fresh()->decided_at);
        $this->assertSame('Sudah diverifikasi.', $correction->fresh()->decision_note);
        $this->assertSame($ctx['placement']->id, $correction->fresh()->placement_id);
    }

    public function test_correction_rejection_requires_a_note(): void
    {
        $this->freeze();
        $ctx = $this->participant();
        $row = $this->attendanceRow($ctx['placement'], '2026-12-02', AttendanceStatus::LuarRadius, '2026-12-02 07:10:00');
        $correction = AttendanceCorrection::factory()->create([
            'placement_id' => $ctx['placement']->id,
            'date' => '2026-12-02',
            'attendance_id' => $row->id,
        ]);

        $this->actingAs($ctx['teacher'])->patch("/attendance/corrections/{$correction->id}/reject")->assertSessionHasErrors('decision_note');
        $this->actingAs($ctx['teacher'])->patch("/attendance/corrections/{$correction->id}/reject", ['decision_note' => 'Bukti tidak cukup.'])->assertRedirect();

        $this->assertSame(ApprovalStatus::Ditolak, $correction->fresh()->status);
        $this->assertSame('Bukti tidak cukup.', $correction->fresh()->decision_note);
        $this->assertSame($ctx['teacher']->id, $correction->fresh()->decided_by);
        $this->assertNotNull($correction->fresh()->decided_at);

        $freshRow = $row->fresh();
        $this->assertSame(AttendanceStatus::LuarRadius, $freshRow->check_in_status);
        $this->assertSame('gps', $freshRow->source);
        $this->assertSame('2026-12-02 07:10:00', $freshRow->check_in_at->format('Y-m-d H:i:s'));
    }

    public function test_leave_rejection_requires_a_note_and_persists_decision_fields(): void
    {
        $this->freeze();
        $ctx = $this->participant();
        $leave = Leave::factory()->create([
            'placement_id' => $ctx['placement']->id,
            'start_date' => '2026-12-02',
            'end_date' => '2026-12-02',
        ]);

        $this->actingAs($ctx['teacher'])->patch("/leaves/{$leave->id}/reject")->assertSessionHasErrors('decision_note');
        $this->assertSame(ApprovalStatus::Diajukan, $leave->fresh()->status);

        $this->actingAs($ctx['teacher'])->patch("/leaves/{$leave->id}/reject", ['decision_note' => 'Dokumen kurang.'])->assertRedirect();

        $fresh = $leave->fresh();
        $this->assertSame(ApprovalStatus::Ditolak, $fresh->status);
        $this->assertSame($ctx['teacher']->id, $fresh->decided_by);
        $this->assertNotNull($fresh->decided_at);
        $this->assertSame('Dokumen kurang.', $fresh->decision_note);
    }

    public function test_two_correction_approvals_cannot_both_win(): void
    {
        $this->freeze();
        $ctx = $this->participant();
        $correction = AttendanceCorrection::factory()->create([
            'placement_id' => $ctx['placement']->id,
            'date' => '2026-12-02',
        ]);

        $this->actingAs($ctx['teacher'])->patch("/attendance/corrections/{$correction->id}/approve")->assertRedirect();
        $this->actingAs($ctx['teacher'])->patch("/attendance/corrections/{$correction->id}/approve")->assertStatus(422);

        $this->assertSame(1, Attendance::where('placement_id', $ctx['placement']->id)->where('date', '2026-12-02')->count());
    }

    public function test_leave_range_and_backdate_validation(): void
    {
        $this->freeze();
        $ctx = $this->participant();

        $this->actingAs($ctx['user'])->post('/leaves', [
            'type' => LeaveType::Izin->value,
            'start_date' => '2026-11-01',
            'end_date' => '2026-12-31',
            'reason' => 'Libur panjang.',
        ])->assertSessionHasErrors('end_date');

        $this->actingAs($ctx['user'])->post('/leaves', [
            'type' => LeaveType::Izin->value,
            'start_date' => '2026-11-25',
            'end_date' => '2026-11-26',
            'reason' => 'Sakit.',
        ])->assertSessionHasErrors('start_date');

        $this->actingAs($ctx['user'])->post('/leaves', [
            'type' => LeaveType::Sakit->value,
            'start_date' => '2026-11-26',
            'end_date' => '2026-11-27',
            'reason' => 'Sakit.',
        ])->assertRedirect();
    }

    public function test_leave_store_rejects_overlapping_leave_and_pending_correction(): void
    {
        $this->freeze();
        $ctx = $this->participant();

        foreach ([ApprovalStatus::Diajukan, ApprovalStatus::Disetujui] as $index => $status) {
            $date = $index === 0 ? '2026-12-01' : '2026-12-02';
            Leave::factory()->create([
                'placement_id' => $ctx['placement']->id,
                'start_date' => $date,
                'end_date' => $date,
                'status' => $status,
            ]);

            $this->actingAs($ctx['user'])->post('/leaves', [
                'type' => LeaveType::Izin->value,
                'start_date' => $date,
                'end_date' => $date,
                'reason' => 'Keperluan.',
            ])->assertSessionHasErrors('start_date');
        }

        AttendanceCorrection::factory()->create([
            'placement_id' => $ctx['placement']->id,
            'date' => '2026-11-30',
            'status' => ApprovalStatus::Diajukan,
        ]);
        $this->actingAs($ctx['user'])->post('/leaves', [
            'type' => LeaveType::Izin->value,
            'start_date' => '2026-11-30',
            'end_date' => '2026-12-01',
            'reason' => 'Keperluan.',
        ])->assertSessionHasErrors('start_date');
    }

    public function test_rejected_leave_does_not_block_a_new_request(): void
    {
        $this->freeze();
        $ctx = $this->participant();
        Leave::factory()->create([
            'placement_id' => $ctx['placement']->id,
            'start_date' => '2026-12-02',
            'end_date' => '2026-12-03',
            'status' => ApprovalStatus::Ditolak,
        ]);

        $this->actingAs($ctx['user'])->post('/leaves', [
            'type' => LeaveType::Sakit->value,
            'start_date' => '2026-12-02',
            'end_date' => '2026-12-03',
            'reason' => 'Sakit.',
        ])->assertRedirect();

        $this->assertSame(2, $ctx['placement']->leaves()->count());
    }

    public function test_leave_approval_rechecks_attendance_and_competing_requests(): void
    {
        $this->freeze();
        $ctx = $this->participant();

        $leave = Leave::factory()->create([
            'placement_id' => $ctx['placement']->id,
            'start_date' => '2026-12-02',
            'end_date' => '2026-12-03',
        ]);
        $this->attendanceRow($ctx['placement'], '2026-12-03');
        $this->actingAs($ctx['teacher'])->patch("/leaves/{$leave->id}/approve")->assertSessionHasErrors('attendance');
        $this->assertSame(ApprovalStatus::Diajukan, $leave->fresh()->status);

        $other = $this->participant();
        $target = Leave::factory()->create([
            'placement_id' => $other['placement']->id,
            'start_date' => '2026-12-01',
            'end_date' => '2026-12-02',
        ]);
        Leave::factory()->create([
            'placement_id' => $other['placement']->id,
            'start_date' => '2026-12-02',
            'end_date' => '2026-12-03',
        ]);
        $this->actingAs($other['teacher'])->patch("/leaves/{$target->id}/approve")->assertSessionHasErrors('start_date');

        $third = $this->participant();
        $leaveWithCorrection = Leave::factory()->create([
            'placement_id' => $third['placement']->id,
            'start_date' => '2026-12-01',
            'end_date' => '2026-12-02',
        ]);
        AttendanceCorrection::factory()->create([
            'placement_id' => $third['placement']->id,
            'date' => '2026-12-02',
            'status' => ApprovalStatus::Diajukan,
        ]);
        $this->actingAs($third['teacher'])->patch("/leaves/{$leaveWithCorrection->id}/approve")->assertSessionHasErrors('date');
    }

    public function test_approved_leave_resolves_as_izin_and_blocks_check_in(): void
    {
        $this->freeze();
        $ctx = $this->participant();
        $leave = Leave::factory()->create([
            'placement_id' => $ctx['placement']->id,
            'type' => LeaveType::Izin,
            'start_date' => '2026-12-02',
            'end_date' => '2026-12-03',
        ]);

        $this->actingAs($ctx['teacher'])->patch("/leaves/{$leave->id}/approve")->assertRedirect();

        $this->assertSame(DailyStatus::Izin, AttendanceDay::resolve($ctx['placement'], Carbon::parse('2026-12-02'), null, $leave->fresh()));
        $this->assertSame(DailyStatus::Izin, AttendanceDay::resolve($ctx['placement'], Carbon::parse('2026-12-03'), null, $leave->fresh()));
        $this->actingAs($ctx['user'])->post('/attendance/check-in', $this->gps())->assertSessionHasErrors('attendance');
        $this->actingAs($ctx['user'])->get('/attendance')->assertInertia(fn (Assert $page) => $page
            ->where('leaveToday.id', $leave->id)
            ->where('canCorrect', false));
    }

    public function test_attachment_validation_and_private_access(): void
    {
        Storage::fake('local');
        $this->freeze();
        $ctx = $this->participant();

        $this->actingAs($ctx['user'])->post('/attendance/corrections', [
            'date' => '2026-12-02',
            'reason' => 'GPS gagal.',
            'attachment' => UploadedFile::fake()->create('surat.pdf', 100, 'application/pdf'),
        ])->assertRedirect();
        $correction = AttendanceCorrection::firstOrFail();
        $this->assertNotNull($correction->attachment_path);
        $this->assertTrue(Storage::disk('local')->exists($correction->attachment_path));

        $this->actingAs($ctx['user'])->post('/attendance/corrections', [
            'date' => '2026-12-01',
            'reason' => 'Salah format.',
            'attachment' => UploadedFile::fake()->create('surat.txt', 10, 'text/plain'),
        ])->assertSessionHasErrors('attachment');
        $this->actingAs($ctx['user'])->post('/attendance/corrections', [
            'date' => '2026-11-30',
            'reason' => 'Terlalu besar.',
            'attachment' => UploadedFile::fake()->create('surat.pdf', 5121, 'application/pdf'),
        ])->assertSessionHasErrors('attachment');

        $this->actingAs($this->outsider())->get("/attendance/corrections/{$correction->id}/attachment")->assertForbidden();
        $this->actingAs($ctx['user'])->get("/attendance/corrections/{$correction->id}/attachment")->assertOk();
        $this->actingAs($ctx['teacher'])->get("/attendance/corrections/{$correction->id}/attachment")->assertOk();
        $this->actingAs($ctx['supervisor'])->get("/attendance/corrections/{$correction->id}/attachment")->assertOk();

        $this->actingAs($ctx['user'])->post('/leaves', [
            'type' => LeaveType::Sakit->value,
            'start_date' => '2026-11-28',
            'end_date' => '2026-11-28',
            'reason' => 'Sakit.',
            'attachment' => UploadedFile::fake()->image('surat.jpg', 10, 10),
        ])->assertRedirect();
        $leave = Leave::firstOrFail();
        $this->assertNotNull($leave->attachment_path);

        $this->actingAs($this->outsider())->get("/leaves/{$leave->id}/attachment")->assertForbidden();
        $this->actingAs($ctx['user'])->get("/leaves/{$leave->id}/attachment")->assertOk();
        $this->actingAs($ctx['teacher'])->get("/leaves/{$leave->id}/attachment")->assertOk();
        $this->actingAs($ctx['supervisor'])->get("/leaves/{$leave->id}/attachment")->assertOk();

        $this->actingAs($ctx['user'])->post('/leaves', [
            'type' => LeaveType::Sakit->value,
            'start_date' => '2026-11-29',
            'end_date' => '2026-11-29',
            'reason' => 'Sakit.',
            'attachment' => UploadedFile::fake()->create('surat.txt', 10, 'text/plain'),
        ])->assertSessionHasErrors('attachment');
        $this->actingAs($ctx['user'])->post('/leaves', [
            'type' => LeaveType::Sakit->value,
            'start_date' => '2026-11-30',
            'end_date' => '2026-11-30',
            'reason' => 'Sakit.',
            'attachment' => UploadedFile::fake()->create('surat.pdf', 5121, 'application/pdf'),
        ])->assertSessionHasErrors('attachment');
    }

    public function test_only_owning_teacher_or_admin_can_decide(): void
    {
        $this->freeze();
        $ctx = $this->participant();
        $correction = AttendanceCorrection::factory()->create([
            'placement_id' => $ctx['placement']->id,
            'date' => '2026-12-02',
        ]);
        $leave = Leave::factory()->create([
            'placement_id' => $ctx['placement']->id,
            'start_date' => '2026-12-01',
            'end_date' => '2026-12-01',
        ]);
        $urls = [
            "/attendance/corrections/{$correction->id}/approve",
            "/leaves/{$leave->id}/approve",
        ];

        $otherTeacher = User::factory()->create();
        $otherTeacher->assignRole('guru');
        foreach ($urls as $url) {
            $this->actingAs($otherTeacher)->patch($url)->assertForbidden();
            $this->actingAs($ctx['supervisor'])->patch($url)->assertForbidden();
            $this->actingAs($ctx['user'])->patch($url)->assertForbidden();
        }

        foreach (["/attendance/corrections/{$correction->id}/reject", "/leaves/{$leave->id}/reject"] as $url) {
            $this->actingAs($otherTeacher)->patch($url, ['decision_note' => 'Bukti tidak cukup.'])->assertForbidden();
            $this->actingAs($ctx['supervisor'])->patch($url, ['decision_note' => 'Bukti tidak cukup.'])->assertForbidden();
            $this->actingAs($ctx['user'])->patch($url, ['decision_note' => 'Bukti tidak cukup.'])->assertForbidden();
        }

        $this->actingAs($ctx['user'])->get('/attendance/review')->assertForbidden();

        $admin = User::factory()->create();
        $admin->assignRole('admin');
        $this->actingAs($admin)->patch($urls[0])->assertRedirect();
        $this->actingAs($admin)->patch($urls[1])->assertRedirect();
    }

    public function test_review_page_props_distinguish_teacher_and_supervisor(): void
    {
        $this->freeze();
        $ctx = $this->participant();
        AttendanceCorrection::factory()->create([
            'placement_id' => $ctx['placement']->id,
            'date' => '2026-12-02',
        ]);
        Leave::factory()->create([
            'placement_id' => $ctx['placement']->id,
            'start_date' => '2026-12-02',
            'end_date' => '2026-12-02',
        ]);

        $this->actingAs($ctx['teacher'])->get('/attendance/review')->assertInertia(fn (Assert $page) => $page
            ->component('attendance/review')
            ->where('canDecide', true)
            ->where('isReadOnly', false)
            ->has('corrections.data', 1)
            ->has('leaves.data', 1));

        $this->actingAs($ctx['supervisor'])->get('/attendance/review')->assertInertia(fn (Assert $page) => $page
            ->component('attendance/review')
            ->where('canDecide', false)
            ->where('isReadOnly', true));
    }

    public function test_review_pending_counts_follow_visible_scope_and_archived_year_disables_decide(): void
    {
        $this->freeze();
        $ctx = $this->participant();
        $other = $this->participant();

        $pendingCorrection = AttendanceCorrection::factory()->create([
            'placement_id' => $ctx['placement']->id,
            'date' => '2026-12-02',
        ]);
        AttendanceCorrection::factory()->create([
            'placement_id' => $ctx['placement']->id,
            'date' => '2026-12-01',
            'status' => ApprovalStatus::Disetujui,
            'decided_by' => $ctx['teacher']->id,
            'decided_at' => '2026-12-01 09:00:00',
            'decision_note' => 'Sudah dicek.',
        ]);
        $pendingLeave = Leave::factory()->create([
            'placement_id' => $ctx['placement']->id,
            'start_date' => '2026-12-02',
            'end_date' => '2026-12-02',
        ]);
        Leave::factory()->create([
            'placement_id' => $ctx['placement']->id,
            'start_date' => '2026-12-01',
            'end_date' => '2026-12-01',
        ]);
        $rejectedLeave = Leave::factory()->create([
            'placement_id' => $ctx['placement']->id,
            'start_date' => '2026-11-30',
            'end_date' => '2026-11-30',
            'status' => ApprovalStatus::Ditolak,
            'decided_by' => $ctx['teacher']->id,
            'decided_at' => '2026-11-30 08:00:00',
            'decision_note' => 'Bukti belum cukup.',
        ]);
        // Pending submissions of another teacher must not leak into the counts.
        AttendanceCorrection::factory()->create(['placement_id' => $other['placement']->id]);
        Leave::factory()->create(['placement_id' => $other['placement']->id]);

        $this->actingAs($ctx['teacher'])->get('/attendance/review')->assertInertia(fn (Assert $page) => $page
            ->component('attendance/review')
            ->where('pendingCounts.corrections', 1)
            ->where('pendingCounts.leaves', 2)
            ->where('corrections.total', 2)
            ->where('leaves.total', 3)
            ->where('corrections.data', fn ($data) => collect($data)->contains(fn ($c) => $c['status'] === 'disetujui'
                && $c['decider']['name'] === $ctx['teacher']->name
                && str_starts_with((string) $c['decided_at'], '2026-12-01')
                && $c['decision_note'] === 'Sudah dicek.'))
            ->where('leaves.data', fn ($data) => collect($data)->contains(fn ($l) => $l['id'] === $rejectedLeave->id
                && $l['status'] === 'ditolak'
                && $l['decider']['name'] === $ctx['teacher']->name
                && str_starts_with((string) $l['decided_at'], '2026-11-30')
                && $l['decision_note'] === 'Bukti belum cukup.')));
        $this->actingAs($ctx['supervisor'])->get('/attendance/review')->assertInertia(fn (Assert $page) => $page
            ->where('pendingCounts.corrections', 1)
            ->where('pendingCounts.leaves', 2));

        $admin = User::factory()->create();
        $admin->assignRole('admin');
        $this->actingAs($admin)->get('/attendance/review')->assertInertia(fn (Assert $page) => $page
            ->component('attendance/review')
            ->where('canDecide', true)
            ->where('isReadOnly', false)
            ->where('pendingCounts.corrections', 2)
            ->where('pendingCounts.leaves', 3)
            ->where('corrections.total', 3)
            ->where('leaves.total', 4));

        $ctx['placement']->academicYear->update(['archived_at' => now()]);

        $this->actingAs($ctx['teacher'])->get('/attendance/review')->assertInertia(fn (Assert $page) => $page
            ->where('corrections.data', fn ($data) => collect($data)->contains(fn ($c) => $c['id'] === $pendingCorrection->id && $c['can_decide'] === false))
            ->where('leaves.data', fn ($data) => collect($data)->contains(fn ($l) => $l['id'] === $pendingLeave->id && $l['can_decide'] === false)));

        $this->actingAs($ctx['teacher'])->patch("/attendance/corrections/{$pendingCorrection->id}/approve")->assertStatus(422);
        $this->actingAs($ctx['teacher'])->patch("/attendance/corrections/{$pendingCorrection->id}/reject", ['decision_note' => 'Tidak bisa.'])->assertStatus(422);
        $this->actingAs($ctx['teacher'])->patch("/leaves/{$pendingLeave->id}/approve")->assertStatus(422);
        $this->actingAs($ctx['teacher'])->patch("/leaves/{$pendingLeave->id}/reject", ['decision_note' => 'Tidak bisa.'])->assertStatus(422);
        $this->assertSame(ApprovalStatus::Diajukan, $pendingCorrection->fresh()->status);
        $this->assertSame(ApprovalStatus::Diajukan, $pendingLeave->fresh()->status);
    }

    public function test_review_paginates_twenty_newest_first_while_badge_counts_all_pending(): void
    {
        $this->freeze();
        $ctx = $this->participant();

        $ids = [];
        for ($i = 0; $i < 21; $i++) {
            $ids[] = AttendanceCorrection::factory()->create([
                'placement_id' => $ctx['placement']->id,
                'date' => '2026-12-02',
                'created_at' => now()->addMinutes($i),
            ])->id;
        }

        $leaveIds = [];
        for ($i = 0; $i < 21; $i++) {
            $leaveIds[] = Leave::factory()->create([
                'placement_id' => $ctx['placement']->id,
                'start_date' => '2026-12-02',
                'end_date' => '2026-12-02',
                'created_at' => now()->addMinutes($i),
            ])->id;
        }

        $this->actingAs($ctx['teacher'])->get('/attendance/review')->assertInertia(fn (Assert $page) => $page
            ->component('attendance/review')
            ->where('pendingCounts.corrections', 21)
            ->where('pendingCounts.leaves', 21)
            ->where('corrections.total', 21)
            ->where('corrections.last_page', 2)
            ->has('corrections.data', 20)
            ->where('corrections.data.0.id', $ids[20])
            ->where('leaves.total', 21)
            ->where('leaves.last_page', 2)
            ->has('leaves.data', 20)
            ->where('leaves.data.0.id', $leaveIds[20]));

        $this->actingAs($ctx['teacher'])->get('/attendance/review?corrections_page=2&leaves_page=2')->assertInertia(fn (Assert $page) => $page
            ->has('corrections.data', 1)
            ->where('corrections.data.0.id', $ids[0])
            ->has('leaves.data', 1)
            ->where('leaves.data.0.id', $leaveIds[0]));
    }

    public function test_decision_survives_notification_failure(): void
    {
        $this->freeze();
        $ctx = $this->participant();
        $correction = AttendanceCorrection::factory()->create([
            'placement_id' => $ctx['placement']->id,
            'date' => '2026-12-02',
        ]);

        // Any notification insert now throws; the committed decision must stand.
        DB::statement("CREATE TRIGGER fail_notification_insert BEFORE INSERT ON notifications BEGIN SELECT RAISE(ABORT, 'boom'); END");

        $this->actingAs($ctx['teacher'])->patch("/attendance/corrections/{$correction->id}/approve")->assertRedirect();

        $this->assertSame(ApprovalStatus::Disetujui, $correction->fresh()->status);
        $this->assertSame($ctx['teacher']->id, $correction->fresh()->decided_by);
    }

    public function test_dual_role_user_can_decide_only_own_teacher_placements(): void
    {
        $this->freeze();
        $own = $this->participant();
        $supervised = $this->participant();

        $dual = User::factory()->create();
        $dual->assignRole('guru');
        $dual->assignRole('pembimbing_lapangan');

        $own['placement']->update(['teacher_id' => $dual->id]);
        $supervised['placement']->update(['supervisor_id' => $dual->id]);

        $ownLeave = Leave::factory()->create([
            'placement_id' => $own['placement']->id,
            'start_date' => '2026-12-01',
            'end_date' => '2026-12-01',
        ]);
        $supervisedLeave = Leave::factory()->create([
            'placement_id' => $supervised['placement']->id,
            'start_date' => '2026-12-01',
            'end_date' => '2026-12-01',
        ]);

        $this->actingAs($dual)->get('/attendance/review')
            ->assertInertia(fn (Assert $page) => $page
                ->component('attendance/review')
                ->where('canDecide', true)
                ->has('leaves.data', 2)
                ->where('leaves.data', fn ($data) => collect($data)->contains(fn ($leave) => $leave['id'] === $ownLeave->id && $leave['can_decide'] === true)
                    && collect($data)->contains(fn ($leave) => $leave['id'] === $supervisedLeave->id && $leave['can_decide'] === false)));

        $this->actingAs($dual)->patch("/leaves/{$supervisedLeave->id}/approve")->assertForbidden();
        $this->assertSame(ApprovalStatus::Diajukan, $supervisedLeave->fresh()->status);

        $this->actingAs($dual)->patch("/leaves/{$ownLeave->id}/approve")->assertRedirect();
        $this->assertSame(ApprovalStatus::Disetujui, $ownLeave->fresh()->status);
    }

    public function test_decided_submission_cannot_be_decided_again_and_rejected_requests_do_not_block(): void
    {
        $this->freeze();
        $ctx = $this->participant();

        $leave = Leave::factory()->create([
            'placement_id' => $ctx['placement']->id,
            'start_date' => '2026-12-01',
            'end_date' => '2026-12-02',
        ]);
        AttendanceCorrection::factory()->create([
            'placement_id' => $ctx['placement']->id,
            'date' => '2026-12-02',
            'status' => ApprovalStatus::Ditolak,
        ]);

        $this->actingAs($ctx['teacher'])->patch("/leaves/{$leave->id}/approve")->assertRedirect();
        $this->assertSame(ApprovalStatus::Disetujui, $leave->fresh()->status);

        $this->actingAs($ctx['teacher'])->patch("/leaves/{$leave->id}/approve")->assertStatus(422);
        $this->actingAs($ctx['teacher'])->patch("/leaves/{$leave->id}/reject", ['decision_note' => 'Sudah diputuskan.'])
            ->assertSessionHasErrors('status');
        $this->assertSame($ctx['teacher']->id, $leave->fresh()->decided_by);
        $this->assertSame(ApprovalStatus::Disetujui, $leave->fresh()->status);

        $correction = AttendanceCorrection::factory()->create([
            'placement_id' => $ctx['placement']->id,
            'date' => '2026-12-03',
        ]);
        $this->actingAs($ctx['teacher'])->patch("/attendance/corrections/{$correction->id}/approve")->assertRedirect();
        $this->actingAs($ctx['teacher'])->patch("/attendance/corrections/{$correction->id}/approve")->assertStatus(422);
        $this->assertSame(ApprovalStatus::Disetujui, $correction->fresh()->status);

        $other = $this->participant();
        Leave::factory()->create([
            'placement_id' => $other['placement']->id,
            'start_date' => '2026-12-01',
            'end_date' => '2026-12-02',
            'status' => ApprovalStatus::Ditolak,
        ]);
        $newLeave = Leave::factory()->create([
            'placement_id' => $other['placement']->id,
            'start_date' => '2026-12-02',
            'end_date' => '2026-12-03',
        ]);
        $this->actingAs($other['teacher'])->patch("/leaves/{$newLeave->id}/approve")->assertRedirect();
        $this->assertSame(ApprovalStatus::Disetujui, $newLeave->fresh()->status);
    }

    public function test_approved_correction_rolls_back_decision_when_attendance_update_fails(): void
    {
        $this->freeze();
        $ctx = $this->participant();
        $row = $this->attendanceRow($ctx['placement'], '2026-12-02', AttendanceStatus::LuarRadius, '2026-12-02 07:10:00');
        $correction = AttendanceCorrection::factory()->create([
            'placement_id' => $ctx['placement']->id,
            'date' => '2026-12-02',
            'attendance_id' => $row->id,
        ]);

        // Force the attendance write to fail inside the decision transaction.
        Attendance::saving(function (): void {
            throw new RuntimeException('Forced attendance failure.');
        });

        $thrown = null;
        try {
            AttendanceRequestService::approveCorrection($ctx['teacher'], $correction, 'Sudah diverifikasi.');
        } catch (RuntimeException $e) {
            $thrown = $e;
        }

        $this->assertNotNull($thrown);

        // Whole transaction must roll back: decision not recorded, attendance untouched.
        $freshCorrection = $correction->fresh();
        $this->assertSame(ApprovalStatus::Diajukan, $freshCorrection->status);
        $this->assertNull($freshCorrection->decided_by);
        $this->assertNull($freshCorrection->decided_at);

        $freshRow = $row->fresh();
        $this->assertSame(AttendanceStatus::LuarRadius, $freshRow->check_in_status);
        $this->assertSame('gps', $freshRow->source);
    }

    private function freeze(string $at = '2026-12-03 10:00:00'): void
    {
        Carbon::setTestNow(Carbon::parse($at, 'Asia/Jakarta'));
    }

    /** @return array{latitude: float, longitude: float, accuracy: int} */
    private function gps(float $latitude = -6.2, float $longitude = 106.8, int $accuracy = 20): array
    {
        return ['latitude' => $latitude, 'longitude' => $longitude, 'accuracy' => $accuracy];
    }

    private function attendanceRow(
        Placement $placement,
        string $date = '2026-12-03',
        AttendanceStatus $status = AttendanceStatus::Hadir,
        ?string $checkInAt = '2026-12-03 07:05:00',
    ): Attendance {
        return Attendance::factory()->create([
            'placement_id' => $placement->id,
            'date' => $date,
            'check_in_at' => $checkInAt === null ? null : Carbon::parse($checkInAt),
            'check_in_status' => $status,
            'check_in_lat' => -6.2,
            'check_in_lng' => 106.8,
            'check_in_distance' => 0,
            'check_in_accuracy' => 20,
        ]);
    }

    private function outsider(): User
    {
        $user = User::factory()->create();
        $user->assignRole('peserta');

        return $user;
    }

    /**
     * @param  array<string, mixed>  $placementState
     * @param  array<string, mixed>  $placeState
     * @return array{user: User, student: Student, placement: Placement, place: Place, teacher: User, supervisor: User}
     */
    private function participant(array $placementState = [], array $placeState = []): array
    {
        $place = Place::factory()->create(array_merge(
            ['latitude' => -6.2, 'longitude' => 106.8, 'radius_m' => 100],
            $placeState,
        ));
        $teacher = User::factory()->create();
        $teacher->assignRole('guru');
        $supervisor = User::factory()->create(['place_id' => $place->id]);
        $supervisor->assignRole('pembimbing_lapangan');
        $year = AcademicYear::factory()->create([
            'start_date' => '2026-01-01',
            'end_date' => '2026-12-31',
            'is_active' => true,
        ]);
        $student = Student::factory()->create(['academic_year_id' => $year->id]);
        $user = $student->user;
        $user->assignRole('peserta');
        $placement = $student->placements()->create(array_merge([
            'place_id' => $place->id,
            'academic_year_id' => $year->id,
            'status' => PlacementStatus::Aktif,
            'teacher_id' => $teacher->id,
            'supervisor_id' => $supervisor->id,
            'start_date' => '2026-01-01',
            'end_date' => '2026-12-31',
        ], $placementState));

        return [
            'user' => $user,
            'student' => $student,
            'placement' => $placement,
            'place' => $place,
            'teacher' => $teacher,
            'supervisor' => $supervisor,
        ];
    }
}
