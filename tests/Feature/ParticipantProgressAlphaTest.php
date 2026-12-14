<?php

namespace Tests\Feature;

use App\Enums\ApprovalStatus;
use App\Enums\AttendanceStatus;
use App\Enums\LeaveType;
use App\Enums\PlacementStatus;
use App\Models\Attendance;
use App\Models\Leave;
use App\Models\Place;
use App\Models\Placement;
use App\Models\Setting;
use App\Models\Student;
use App\Support\ParticipantProgress;
use App\Support\PklSettings;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use Tests\TestCase;

/**
 * Alpha contract for ParticipantProgress (Monitoring), deterministic week:
 * Mon 2026-11-30 .. Fri 2026-12-04 workdays, today Mon 2026-12-07.
 * "today" is pending at the 09:00 testNow (work_end 15:00) unless a test
 * moves the clock past work_end.
 */
class ParticipantProgressAlphaTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();

        Carbon::setTestNow(Carbon::parse('2026-12-07 09:00:00'));
    }

    protected function tearDown(): void
    {
        Carbon::setTestNow();
        PklSettings::forget();

        parent::tearDown();
    }

    public function test_semua_hari_kerja_terpenuhi_tidak_ada_alpha(): void
    {
        $placement = $this->placement('2026-11-30', '2026-12-11');
        $this->attend($placement, ['2026-11-30', '2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04']);

        $att = $this->row($placement)['attendance'];

        $this->assertSame(100.0, $att['rate']);
        $this->assertSame(5, $att['present_days']);
        $this->assertSame(5, $att['recorded_days']);
        $this->assertSame(0, $att['alpha_days']);
        $this->assertSame('normal', $this->row($placement)['condition']);
    }

    public function test_presensi_parsial_hanya_alpha_pada_hari_yang_belum_terpenuhi(): void
    {
        $placement = $this->placement('2026-11-30', '2026-12-11');
        $this->attend($placement, ['2026-11-30', '2026-12-01', '2026-12-02']);

        $att = $this->row($placement)['attendance'];

        // Rate stays 100%: its denominator is recorded entries, not expected
        // days (dashboard-metric-contract.md). Thu+Fri are the alpha days.
        $this->assertSame(100.0, $att['rate']);
        $this->assertSame(3, $att['present_days']);
        $this->assertSame(3, $att['recorded_days']);
        $this->assertSame(6, $att['expected_days']); // 5 past workdays + pending today
        $this->assertSame(2, $att['alpha_days']);
    }

    public function test_akhir_pekan_bukan_hari_kerja_tidak_menghasilkan_alpha(): void
    {
        $placement = $this->placement('2026-12-05', '2026-12-11'); // Sat start

        $att = $this->row($placement)['attendance'];

        $this->assertSame(1, $att['expected_days']); // only pending Monday
        $this->assertSame(0, $att['alpha_days']);
        $this->assertNull($att['rate']);
    }

    public function test_presensi_di_akhir_pekan_tidak_menutupi_alpha_hari_kerja(): void
    {
        $placement = $this->placement('2026-11-30', '2026-12-11');
        $this->attend($placement, ['2026-11-30', '2026-12-01', '2026-12-02', '2026-12-05']); // + Saturday

        $att = $this->row($placement)['attendance'];

        $this->assertSame(3, $att['present_days']);
        $this->assertSame(3, $att['recorded_days']);
        $this->assertSame(2, $att['alpha_days']); // Thu+Fri still unfulfilled
    }

    public function test_hari_libur_tidak_dihitung_alpha(): void
    {
        Setting::set('pkl_holidays', ['2026-12-03']); // Thursday
        PklSettings::forget();

        $placement = $this->placement('2026-11-30', '2026-12-11');
        $this->attend($placement, ['2026-11-30', '2026-12-01', '2026-12-02', '2026-12-04']);

        $att = $this->row($placement)['attendance'];

        $this->assertSame(4, $att['present_days']);
        $this->assertSame(4, $att['recorded_days']);
        $this->assertSame(5, $att['expected_days']); // 4 real workdays + pending today
        $this->assertSame(0, $att['alpha_days']);
    }

    public function test_cuti_disetujui_tidak_dihitung_alpha(): void
    {
        $placement = $this->placement('2026-11-30', '2026-12-11');
        $this->attend($placement, ['2026-11-30', '2026-12-01']);
        $this->leave($placement, '2026-12-02', '2026-12-04', LeaveType::Izin, ApprovalStatus::Disetujui);

        $att = $this->row($placement)['attendance'];

        $this->assertSame(5, $att['present_days']);
        $this->assertSame(0, $att['alpha_days']);
        $this->assertSame(100.0, $att['rate']);
    }

    public function test_cuti_ditolak_tidak_memenuhi_hari(): void
    {
        $placement = $this->placement('2026-11-30', '2026-12-11');
        $this->attend($placement, ['2026-11-30', '2026-12-01']);
        $this->leave($placement, '2026-12-02', '2026-12-04', LeaveType::Izin, ApprovalStatus::Ditolak);

        $att = $this->row($placement)['attendance'];

        $this->assertSame(2, $att['present_days']);
        $this->assertSame(2, $att['recorded_days']);
        $this->assertSame(3, $att['alpha_days']);
    }

    public function test_presensi_dan_cuti_sebelum_penempatan_tidak_dihitung(): void
    {
        $placement = $this->placement('2026-12-02', '2026-12-11'); // starts Wed
        $this->attend($placement, ['2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04']);
        $this->leave($placement, '2026-11-30', '2026-12-01', LeaveType::Sakit, ApprovalStatus::Disetujui);

        $att = $this->row($placement)['attendance'];

        $this->assertSame(3, $att['present_days']);
        $this->assertSame(3, $att['recorded_days']);
        $this->assertSame(0, $att['alpha_days']);
    }

    public function test_presensi_dan_cuti_setelah_penempatan_berakhir_tidak_dihitung(): void
    {
        $placement = $this->placement('2026-11-30', '2026-12-02'); // ends Wed
        $this->attend($placement, ['2026-11-30', '2026-12-01', '2026-12-02', '2026-12-03']);
        $this->leave($placement, '2026-12-03', '2026-12-04', LeaveType::Izin, ApprovalStatus::Disetujui);

        $att = $this->row($placement)['attendance'];

        $this->assertSame(3, $att['expected_days']);
        $this->assertSame(3, $att['present_days']);
        $this->assertSame(0, $att['alpha_days']);
    }

    public function test_peserta_selesai_tidak_terus_menambah_alpha(): void
    {
        $placement = $this->placement('2026-11-30', '2026-12-04', PlacementStatus::Selesai);
        $this->attend($placement, ['2026-11-30', '2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04']);

        $now = $this->row($placement)['attendance'];
        $later = $this->row($placement, Carbon::parse('2026-12-21 09:00:00'))['attendance'];

        $this->assertSame(0, $now['alpha_days']);
        $this->assertSame($now['expected_days'], $later['expected_days']);
        $this->assertSame(0, $later['alpha_days']);
    }

    public function test_hari_ini_sebelum_work_end_bukan_alpha_dan_setelahnya_alpha(): void
    {
        $placement = $this->placement('2026-12-04', '2026-12-11'); // starts Fri
        $this->attend($placement, ['2026-12-04']);

        $this->assertSame(0, $this->row($placement)['attendance']['alpha_days']);

        Carbon::setTestNow(Carbon::parse('2026-12-07 16:00:00'));
        $this->assertSame(1, $this->row($placement, Carbon::parse('2026-12-07 16:00:00'))['attendance']['alpha_days']);
    }

    public function test_presensi_dan_cuti_disetujui_pada_tanggal_yang_sama_tidak_dihitung_ganda(): void
    {
        $placement = $this->placement('2026-11-30', '2026-12-11');
        $this->attend($placement, ['2026-11-30']);
        $this->leave($placement, '2026-11-30', '2026-12-04', LeaveType::Izin, ApprovalStatus::Disetujui);
        // Overlapping approved leave must not double-count Wednesday either.
        $this->leave($placement, '2026-12-02', '2026-12-02', LeaveType::Sakit, ApprovalStatus::Disetujui);

        $att = $this->row($placement)['attendance'];

        $this->assertSame(5, $att['present_days']);
        $this->assertSame(5, $att['recorded_days']);
        $this->assertSame(0, $att['alpha_days']);
        $this->assertSame(0, $att['anomaly_days']);
        $this->assertSame(100.0, $att['rate']);
    }

    public function test_cuti_disetujui_menekan_presensi_anomali_pada_tanggal_yang_sama(): void
    {
        // B: Tuesday has approved leave AND an anomaly row; the leave wins,
        // so Tuesday is present, not anomaly, and recorded does not grow.
        // Wednesday's uncovered anomaly still counts in recorded/anomalies.
        $placement = $this->placement('2026-11-30', '2026-12-11');
        $this->attendOn($placement, '2026-11-30', AttendanceStatus::Hadir);
        $this->attendOn($placement, '2026-12-01', AttendanceStatus::LuarRadius);
        $this->attendOn($placement, '2026-12-02', AttendanceStatus::PerluKoreksi);
        $this->attendOn($placement, '2026-12-03', AttendanceStatus::Hadir);
        $this->leave($placement, '2026-12-01', '2026-12-01', LeaveType::Izin, ApprovalStatus::Disetujui);
        // Friday 2026-12-04 has no record: the only alpha day.

        $att = $this->row($placement)['attendance'];

        $this->assertSame(3, $att['present_days']); // Mon hadir + Tue leave + Thu hadir
        $this->assertSame(1, $att['anomaly_days']); // Wed only; Tue suppressed by leave
        $this->assertSame(4, $att['recorded_days']);
        $this->assertSame(6, $att['expected_days']); // 5 past workdays + pending today
        $this->assertSame(1, $att['alpha_days']);
        $this->assertSame(75.0, $att['rate']);
    }

    public function test_dua_cuti_disetujui_overlap_dan_di_luar_periode_tidak_dihitung_ganda(): void
    {
        // C: placement starts Wednesday; leave 1 spans Mon-Thu, leave 2
        // spans Wed-Fri. Only Wed-Fri are inside the period, counted once.
        $placement = $this->placement('2026-12-02', '2026-12-11');
        $this->leave($placement, '2026-11-30', '2026-12-03', LeaveType::Izin, ApprovalStatus::Disetujui);
        $this->leave($placement, '2026-12-02', '2026-12-04', LeaveType::Sakit, ApprovalStatus::Disetujui);

        $att = $this->row($placement)['attendance'];

        $this->assertSame(3, $att['present_days']);
        $this->assertSame(3, $att['recorded_days']);
        $this->assertSame(0, $att['anomaly_days']);
        $this->assertSame(4, $att['expected_days']); // Wed-Fri + pending today
        $this->assertSame(0, $att['alpha_days']);
        $this->assertSame(100.0, $att['rate']);
    }

    public function test_presensi_pada_hari_libur_dan_akhir_pekan_tidak_mengubah_penyelesaian(): void
    {
        // D: hadir on the Thursday holiday and Saturday, anomaly on Sunday
        // — none of them settle an effective workday or enter recorded.
        Setting::set('pkl_holidays', ['2026-12-03']);
        PklSettings::forget();

        $placement = $this->placement('2026-11-30', '2026-12-11');
        $this->attendOn($placement, '2026-11-30', AttendanceStatus::Hadir);
        $this->attendOn($placement, '2026-12-01', AttendanceStatus::Hadir);
        $this->attendOn($placement, '2026-12-02', AttendanceStatus::Hadir);
        $this->attendOn($placement, '2026-12-03', AttendanceStatus::Hadir); // holiday
        $this->attendOn($placement, '2026-12-05', AttendanceStatus::Hadir); // Saturday
        $this->attendOn($placement, '2026-12-06', AttendanceStatus::PerluKoreksi); // Sunday
        // Friday 2026-12-04 has no record: the only alpha day.

        $att = $this->row($placement)['attendance'];

        $this->assertSame(3, $att['present_days']);
        $this->assertSame(3, $att['recorded_days']);
        $this->assertSame(0, $att['anomaly_days']);
        $this->assertSame(5, $att['expected_days']); // Mon-Wed + Fri + pending today
        $this->assertSame(1, $att['alpha_days']);
        $this->assertSame(100.0, $att['rate']);
    }

    public function test_kombinasi_cuti_dengan_hadir_dan_anomali_hanya_satu_penyelesaian_per_tanggal(): void
    {
        // E (as far as the schema allows: attendances are unique per
        // placement+date, so hadir and anomaly rows cannot share a date).
        // Tuesday: leave + hadir -> leave. Wednesday: leave + anomaly ->
        // leave. Thursday: terlambat alone -> present. No double counting.
        $placement = $this->placement('2026-11-30', '2026-12-11');
        $this->leave($placement, '2026-12-01', '2026-12-02', LeaveType::Izin, ApprovalStatus::Disetujui);
        $this->attendOn($placement, '2026-12-01', AttendanceStatus::Hadir);
        $this->attendOn($placement, '2026-12-02', AttendanceStatus::LuarRadius);
        $this->attendOn($placement, '2026-12-03', AttendanceStatus::Terlambat);
        // Mon 2026-11-30 and Fri 2026-12-04 have no record: two alpha days.

        $att = $this->row($placement)['attendance'];

        $this->assertSame(3, $att['present_days']);
        $this->assertSame(3, $att['recorded_days']);
        $this->assertSame(0, $att['anomaly_days']);
        $this->assertSame(6, $att['expected_days']);
        $this->assertSame(2, $att['alpha_days']);
        $this->assertSame(100.0, $att['rate']);
    }

    /** @param  list<string>  $dates */
    private function attend(Placement $placement, array $dates): void
    {
        foreach ($dates as $date) {
            $this->attendOn($placement, $date, AttendanceStatus::Hadir);
        }
    }

    private function attendOn(Placement $placement, string $date, AttendanceStatus $status): void
    {
        Attendance::factory()->create([
            'placement_id' => $placement->id,
            'date' => $date,
            'check_in_status' => $status,
        ]);
    }

    private function leave(Placement $placement, string $from, string $to, LeaveType $type, ApprovalStatus $status): void
    {
        Leave::factory()->create([
            'placement_id' => $placement->id,
            'type' => $type,
            'start_date' => $from,
            'end_date' => $to,
            'status' => $status,
        ]);
    }

    private function placement(string $start, string $end, PlacementStatus $status = PlacementStatus::Aktif): Placement
    {
        $student = Student::factory()->create();

        return $student->placements()->create([
            'place_id' => Place::factory()->create()->id,
            'academic_year_id' => $student->academic_year_id,
            'status' => $status,
            'start_date' => $start,
            'end_date' => $end,
        ]);
    }

    /** @return array<string, mixed> */
    private function row(Placement $placement, ?Carbon $today = null): array
    {
        $rows = ParticipantProgress::rows(
            Placement::whereKey($placement->id),
            $today ?? Carbon::parse('2026-12-07 09:00:00'),
        );

        return $rows[0];
    }
}
