<?php

namespace Tests\Feature;

use App\Enums\ApprovalStatus;
use App\Enums\AssessmentStatus;
use App\Enums\AttendanceStatus;
use App\Enums\JournalStatus;
use App\Enums\LeaveType;
use App\Enums\PlacementStatus;
use App\Models\Attendance;
use App\Models\Journal;
use App\Models\Leave;
use App\Models\Place;
use App\Models\Placement;
use App\Models\Setting;
use App\Models\Student;
use App\Models\User;
use App\Support\PklSettings;
use Database\Seeders\RolePermissionSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use Illuminate\Testing\TestResponse;
use Tests\TestCase;

class DashboardDevelopmentTest extends TestCase
{
    use RefreshDatabase;

    // Today is Monday 2026-12-07 (setUp). Analysis weeks used below:
    // week A = Mon 2026-11-23 .. Fri 2026-11-27, week B = Mon 2026-11-30 .. Fri 2026-12-04.

    protected function setUp(): void
    {
        parent::setUp();

        Carbon::setTestNow(Carbon::parse('2026-12-07 09:00:00')); // Senin
        $this->seed(RolePermissionSeeder::class);
    }

    protected function tearDown(): void
    {
        Carbon::setTestNow();

        parent::tearDown();
    }

    public function test_admin_melihat_semua_peserta_dengan_tren_dan_angka_yang_benar(): void
    {
        $admin = $this->userWithRole('admin');

        $menurun = $this->placement([], 'Siswa Menurun');
        $this->attendWeek($menurun, '2026-11-23', [0, 1, 2, 3, 4]); // 5/5 = 100%
        $this->attendWeek($menurun, '2026-11-30', [0, 1]);           // 2/5 = 40%

        $membaik = $this->placement([], 'Siswa Membaik');
        $this->attendWeek($membaik, '2026-11-23', [0, 1]);           // 2/5 = 40%
        $this->attendWeek($membaik, '2026-11-30', [0, 1, 2, 3, 4]);  // 5/5 = 100%

        $stabil = $this->placement([], 'Siswa Stabil');
        $this->attendWeek($stabil, '2026-11-23', [0, 1, 2, 3, 4]);
        $this->attendWeek($stabil, '2026-11-30', [0, 1, 2, 3, 4]);

        $dev = $this->development($this->actingAs($admin)->get($this->analysisUrl()));

        $this->assertSame(3, $dev['summary']['total']);
        $this->assertSame(1, $dev['summary']['counts']['menurun']);
        $this->assertSame(1, $dev['summary']['counts']['membaik']);
        $this->assertSame(1, $dev['summary']['counts']['stabil']);
        $this->assertSame('Siswa Menurun', $dev['summary']['decreasing'][0]['student_name']);
        $this->assertSame('Siswa Membaik', $dev['summary']['improving'][0]['student_name']);

        $rows = collect($dev['participants']['data'])->keyBy('placement_id');
        $this->assertSame(100.0, $rows[$menurun->id]['previous_week']['rate']);
        $this->assertSame(40.0, $rows[$menurun->id]['current_week']['rate']);
        $this->assertSame(-60.0, $rows[$menurun->id]['delta_pp']);
        $this->assertSame('menurun', $rows[$menurun->id]['trend']);
        $this->assertSame(60.0, $rows[$membaik->id]['delta_pp']);
        $this->assertSame('membaik', $rows[$membaik->id]['trend']);
        $this->assertSame(0.0, $rows[$stabil->id]['delta_pp']);
        $this->assertSame('stabil', $rows[$stabil->id]['trend']);
        // Menurun peserta tampil lebih dahulu (prioritas perhatian).
        $this->assertSame($menurun->id, $dev['participants']['data'][0]['placement_id']);
        // Pooled weekly aggregate: (5+2+5)/15 and (2+5+5)/15.
        $this->assertSame(80.0, $dev['weeks'][0]['rate']);
        $this->assertSame(80.0, $dev['weeks'][1]['rate']);
    }

    public function test_guru_hanya_melihat_peserta_binaannya(): void
    {
        $guru = $this->userWithRole('guru');
        $guruLain = $this->userWithRole('guru');

        $mine = $this->placement(['teacher_id' => $guru->id], 'Binaan Guru');
        $other = $this->placement(['teacher_id' => $guruLain->id], 'Binaan Lain');
        foreach ([$mine, $other] as $placement) {
            $this->attendWeek($placement, '2026-11-23', [0, 1]);
            $this->attendWeek($placement, '2026-11-30', [0, 1, 2, 3, 4]);
        }

        $dev = $this->development($this->actingAs($guru)->get($this->analysisUrl()));

        $this->assertSame(1, $dev['summary']['total']);
        $this->assertSame('Binaan Guru', $dev['participants']['data'][0]['student']['name']);
    }

    public function test_pembimbing_hanya_melihat_peserta_dalam_lingkupnya(): void
    {
        $pembimbing = $this->userWithRole('pembimbing_lapangan');

        $mine = $this->placement(['supervisor_id' => $pembimbing->id], 'Binaan Lapangan');
        $other = $this->placement([], 'Di Luar Lingkup');
        foreach ([$mine, $other] as $placement) {
            $this->attendWeek($placement, '2026-11-23', [0, 1, 2, 3, 4]);
            $this->attendWeek($placement, '2026-11-30', [0, 1]);
        }

        $dev = $this->development($this->actingAs($pembimbing)->get($this->analysisUrl()));

        $this->assertSame(1, $dev['summary']['total']);
        $this->assertSame('Binaan Lapangan', $dev['participants']['data'][0]['student']['name']);
        $this->assertSame('menurun', $dev['participants']['data'][0]['trend']);
    }

    public function test_peserta_hanya_melihat_analisis_dirinya_sendiri(): void
    {
        $userA = $this->userWithRole('peserta');
        $userB = $this->userWithRole('peserta');
        $this->pesertaPlacement($userA, 'Peserta A');
        $this->pesertaPlacement($userB, 'Peserta B');

        $props = $this->props($this->actingAs($userA)->get(route('dashboard', ['analysis_trend' => 'menurun'])));

        $this->assertSame(1, $props['own']['development']['summary']['total']);
        $this->assertSame('Peserta A', $props['own']['development']['participants']['data'][0]['student']['name']);
        $this->assertSame('/my-placement', $props['own']['development']['participants']['data'][0]['detail_url']);
    }

    public function test_hari_libur_tidak_dihitung_sebagai_hari_kerja(): void
    {
        Setting::set('pkl_holidays', ['2026-11-25']); // Rabu pada minggu A
        PklSettings::forget();

        $admin = $this->userWithRole('admin');
        $placement = $this->placement([], 'Siswa Libur');
        $this->attendWeek($placement, '2026-11-23', [0, 1, 3, 4]); // Rab libur: 4 hari kerja, semua hadir
        $this->attendWeek($placement, '2026-11-30', [0, 1, 2, 3, 4]);

        $row = $this->development($this->actingAs($admin)->get($this->analysisUrl()))['participants']['data'][0];

        $this->assertSame(4, $row['previous_week']['expected_days']);
        $this->assertSame(100.0, $row['previous_week']['rate']);
        $this->assertSame(0, $row['previous_week']['alpha_days']);
        $this->assertSame(0.0, $row['delta_pp']);
        $this->assertSame('stabil', $row['trend']);
    }

    public function test_izin_dan_sakit_tidak_dihitung_alpha(): void
    {
        $admin = $this->userWithRole('admin');
        $placement = $this->placement([], 'Siswa Izin');

        $this->attendWeek($placement, '2026-11-23', [0, 2, 4]); // Senin, Rabu, Jumat
        Leave::factory()->create([
            'placement_id' => $placement->id, 'type' => LeaveType::Izin,
            'start_date' => '2026-11-24', 'end_date' => '2026-11-24', 'status' => ApprovalStatus::Disetujui,
        ]);
        Leave::factory()->create([
            'placement_id' => $placement->id, 'type' => LeaveType::Sakit,
            'start_date' => '2026-11-26', 'end_date' => '2026-11-26', 'status' => ApprovalStatus::Disetujui,
        ]);
        $this->attendWeek($placement, '2026-11-30', [0, 1, 2, 3, 4]);

        $row = $this->development($this->actingAs($admin)->get($this->analysisUrl()))['participants']['data'][0];

        $this->assertSame(5, $row['previous_week']['present_days']);
        $this->assertSame(1, $row['previous_week']['izin']);
        $this->assertSame(1, $row['previous_week']['sakit']);
        $this->assertSame(0, $row['previous_week']['alpha_days']);
        $this->assertSame(100.0, $row['previous_week']['rate']);
    }

    public function test_peserta_baru_bukan_data_belum_cukup_bukan_menurun(): void
    {
        $admin = $this->userWithRole('admin');
        $placement = $this->placement([], 'Siswa Baru', today()); // mulai hari ini (Senin)
        Attendance::factory()->create([
            'placement_id' => $placement->id,
            'date' => today()->toDateString(),
            'check_in_status' => AttendanceStatus::Hadir,
        ]);

        $row = $this->development($this->actingAs($admin)->get(route('dashboard')))['participants']['data'][0];

        $this->assertSame('data_belum_cukup', $row['trend']);
        $this->assertNull($row['delta_pp']);
        $this->assertNull($row['previous_week']);
        $this->assertSame(100.0, $row['current_week']['rate']);
    }

    public function test_rentang_satu_minggu_menghasilkan_data_belum_cukup(): void
    {
        $admin = $this->userWithRole('admin');
        $placement = $this->placement([], 'Siswa Satu Minggu');
        $this->attendWeek($placement, '2026-11-30', [0, 1, 2, 3, 4]);

        $url = route('dashboard', ['analysis_start' => '2026-11-30', 'analysis_end' => '2026-12-04']);
        $row = $this->development($this->actingAs($admin)->get($url))['participants']['data'][0];

        $this->assertSame('data_belum_cukup', $row['trend']);
        $this->assertNull($row['previous_week']);
    }

    public function test_perubahan_jurnal_tercermin_dalam_analisis(): void
    {
        $admin = $this->userWithRole('admin');
        $placement = $this->placement([], 'Siswa Jurnal');
        $this->attendWeek($placement, '2026-11-23', [0, 1, 2, 3, 4]);
        $this->attendWeek($placement, '2026-11-30', [0, 1, 2, 3, 4]);

        Journal::factory()->create(['placement_id' => $placement->id, 'date' => '2026-11-24', 'status' => JournalStatus::Divalidasi]);
        Journal::factory()->count(3)->sequence(
            ['date' => '2026-12-01'], ['date' => '2026-12-02'], ['date' => '2026-12-03'],
        )->create(['placement_id' => $placement->id, 'status' => JournalStatus::Divalidasi]);
        Journal::factory()->create(['placement_id' => $placement->id, 'date' => '2026-12-04', 'status' => JournalStatus::Menunggu]);

        $row = $this->development($this->actingAs($admin)->get($this->analysisUrl()))['participants']['data'][0];

        $this->assertSame(1, $row['previous_week']['journals_validated']);
        $this->assertSame(3, $row['current_week']['journals_validated']);
        $this->assertContains('Jurnal tervalidasi 1 → 3.', $row['reasons']);
        $this->assertContains('1 jurnal menunggu validasi.', $row['reasons']);
    }

    public function test_filter_dan_pagination_tidak_melewati_scope(): void
    {
        $admin = $this->userWithRole('admin');
        $guru = $this->userWithRole('guru');

        for ($i = 1; $i <= 11; $i++) {
            $this->placement([], "Peserta {$i}", today()->subDays(30));
        }
        $this->placement(['teacher_id' => $guru->id], 'Khusus Guru', today()->subDays(30));

        $page1 = $this->development($this->actingAs($admin)->get(route('dashboard')));
        $this->assertSame(12, $page1['participants']['total']);
        $this->assertSame(5, $page1['participants']['per_page']);
        $this->assertCount(5, $page1['participants']['data']);

        $page2 = $this->development($this->actingAs($admin)->get(route('dashboard', ['analysis_page' => 2])));
        $this->assertCount(5, $page2['participants']['data']);

        $page3 = $this->development($this->actingAs($admin)->get(route('dashboard', ['analysis_page' => 3])));
        $this->assertCount(2, $page3['participants']['data']);

        // Halaman di luar jangkauan di-clamp ke halaman terakhir, bukan kosong.
        $page99 = $this->development($this->actingAs($admin)->get(route('dashboard', ['analysis_page' => 99])));
        $this->assertSame(3, $page99['participants']['current_page']);
        $this->assertCount(2, $page99['participants']['data']);

        $search = $this->development($this->actingAs($admin)->get(route('dashboard', ['analysis_search' => 'Khusus'])));
        $this->assertSame(1, $search['participants']['total']);

        // Guru dengan filter tren apa pun tetap hanya melihat binaannya
        // (summary tidak berubah; daftar menyempit sesuai filter).
        $guruDev = $this->development($this->actingAs($guru)->get(route('dashboard', ['analysis_trend' => 'membaik'])));
        $this->assertSame(1, $guruDev['summary']['total']);
        $this->assertSame(0, $guruDev['participants']['total']);

        $guruAll = $this->development($this->actingAs($guru)->get(route('dashboard')));
        $this->assertSame('Khusus Guru', $guruAll['participants']['data'][0]['student']['name']);
    }

    public function test_search_mencakup_nama_dudi_dan_nisn(): void
    {
        $admin = $this->userWithRole('admin');

        $target = $this->placement([], 'Peserta Target');
        $target->place->update(['name' => 'PT Zaitun Nusantara']);
        $target->student->update(['nisn' => '9998887776655443']);
        $this->placement([], 'Peserta Lain');

        $byPlace = $this->development($this->actingAs($admin)->get(route('dashboard', ['analysis_search' => 'Zaitun'])));
        $this->assertSame(1, $byPlace['participants']['total']);
        $this->assertSame('Peserta Target', $byPlace['participants']['data'][0]['student']['name']);
        $this->assertSame('9998887776655443', $byPlace['participants']['data'][0]['student']['nisn']);

        $byNisn = $this->development($this->actingAs($admin)->get(route('dashboard', ['analysis_search' => '9998887776'])));
        $this->assertSame(1, $byNisn['participants']['total']);
        $this->assertSame('Peserta Target', $byNisn['participants']['data'][0]['student']['name']);
    }

    public function test_status_penilaian_ditampilkan_tanpa_tren_buatan(): void
    {
        $admin = $this->userWithRole('admin');
        $sudah = $this->placement([], 'Sudah Dinilai');
        $sudah->assessments()->create(['component' => 'lapangan', 'name' => 'Nilai Lapangan', 'weight' => 60, 'score' => 80, 'status' => AssessmentStatus::Final, 'finalized_at' => now()]);
        $sudah->assessments()->create(['component' => 'sekolah', 'name' => 'Nilai Sekolah', 'weight' => 40, 'score' => 90, 'status' => AssessmentStatus::Final, 'finalized_at' => now()]);
        $belum = $this->placement([], 'Belum Dinilai');

        $rows = collect($this->development($this->actingAs($admin)->get(route('dashboard')))['participants']['data'])
            ->keyBy('placement_id');

        $this->assertSame('completed', $rows[$sudah->id]['assessment_status']);
        $this->assertSame('Selesai', $rows[$sudah->id]['assessment_label']);
        $this->assertSame('none', $rows[$belum->id]['assessment_status']);
        $this->assertSame('Belum dinilai', $rows[$belum->id]['assessment_label']);
    }

    public function test_analisis_kosong_memiliki_empty_state_yang_jelas(): void
    {
        $admin = $this->userWithRole('admin');

        $dev = $this->development($this->actingAs($admin)->get(route('dashboard')));

        $this->assertSame(0, $dev['summary']['total']);
        $this->assertSame(0, $dev['participants']['total']);
        $this->assertSame([], $dev['participants']['data']);
        // Rentang default 4 minggu kalender, semuanya tanpa data (rate null, bukan 0).
        $this->assertCount(4, $dev['weeks']);
        $this->assertNull($dev['weeks'][0]['rate']);
    }

    public function test_senin_pagi_sebelum_checkin_bukan_menurun(): void
    {
        $admin = $this->userWithRole('admin');
        $placement = $this->placement([], 'Senin Pagi');
        $this->attendWeek($placement, '2026-11-30', [0, 1, 2, 3, 4]); // minggu lalu penuh

        $url = route('dashboard', ['analysis_start' => '2026-11-30', 'analysis_end' => '2026-12-07']);
        $dev = $this->development($this->actingAs($admin)->get($url));
        $row = $dev['participants']['data'][0];

        // Senin 09:00 belum check-in: belum jatuh tempo, bukan alpha dan
        // bukan dasar untuk label Menurun.
        $this->assertSame('data_belum_cukup', $row['trend']);
        $this->assertNull($row['delta_pp']);
        $this->assertSame(100.0, $row['current_week']['rate']);
        $lastWeek = $dev['weeks'][count($dev['weeks']) - 1];
        $this->assertSame(0, $lastWeek['expected_days']);
        $this->assertNull($lastWeek['rate']);
    }

    public function test_senin_setelah_jam_kerja_alpha_dihitung_tetapi_tren_belum_sebanding(): void
    {
        Carbon::setTestNow(Carbon::parse('2026-12-07 16:00:00')); // lewat work_end default 15:00
        $admin = $this->userWithRole('admin');
        $placement = $this->placement([], 'Senin Sore');
        $this->attendWeek($placement, '2026-11-23', [0, 1, 2, 3, 4]);
        $this->attendWeek($placement, '2026-11-30', [0, 1, 2, 3, 4]);

        $row = $this->development($this->actingAs($admin)->get(route('dashboard')))['participants']['data'][0];

        $this->assertSame(1, $row['current_week']['expected_days']);
        $this->assertSame(1, $row['current_week']['alpha_days']);
        $this->assertSame(0.0, $row['current_week']['rate']);
        // Minggu berjalan belum tuntas: tidak dibandingkan dengan minggu penuh.
        $this->assertSame('data_belum_cukup', $row['trend']);
        $this->assertNull($row['delta_pp']);
        $this->assertSame(100.0, $row['previous_week']['rate']);
    }

    public function test_selasa_pagi_hanya_senin_yang_sudah_jatuh_tempo(): void
    {
        Carbon::setTestNow(Carbon::parse('2026-12-08 09:00:00')); // Selasa pagi
        $admin = $this->userWithRole('admin');
        $placement = $this->placement([], 'Selasa Pagi');
        $this->attendWeek($placement, '2026-11-30', [0, 1, 2, 3, 4]);

        $url = route('dashboard', ['analysis_start' => '2026-11-30', 'analysis_end' => '2026-12-08']);
        $row = $this->development($this->actingAs($admin)->get($url))['participants']['data'][0];

        // Senin jatuh tempo (alpha), Selasa pending belum masuk penyebut.
        $this->assertSame(1, $row['current_week']['expected_days']);
        $this->assertSame(1, $row['current_week']['alpha_days']);
        $this->assertSame('data_belum_cukup', $row['trend']);
    }

    public function test_minggu_satu_hari_kerja_yang_tuntas_dapat_dibandingkan(): void
    {
        Setting::set('pkl_holidays', ['2026-12-08', '2026-12-09', '2026-12-10', '2026-12-11']);
        PklSettings::forget();
        Carbon::setTestNow(Carbon::parse('2026-12-07 16:00:00'));

        $admin = $this->userWithRole('admin');
        $placement = $this->placement([], 'Satu Hari Kerja');
        $this->attendWeek($placement, '2026-11-30', [0, 1, 2, 3, 4]);

        $url = route('dashboard', ['analysis_start' => '2026-11-30', 'analysis_end' => '2026-12-07']);
        $row = $this->development($this->actingAs($admin)->get($url))['participants']['data'][0];

        // Hanya Senin hari kerja pada minggu ini dan sudah jatuh tempo:
        // minggu tuntas sehingga sah dibandingkan (alpha pada satu-satunya
        // hari kerja memang penurunan).
        $this->assertSame(1, $row['current_week']['expected_days']);
        $this->assertSame(0.0, $row['current_week']['rate']);
        $this->assertSame(-100.0, $row['delta_pp']);
        $this->assertSame('menurun', $row['trend']);
    }

    public function test_minggu_parsial_yang_hadir_tetap_belum_cukup_dibanding(): void
    {
        $admin = $this->userWithRole('admin');
        $placement = $this->placement([], 'Parsial Hadir');
        $this->attendWeek($placement, '2026-11-23', [0, 1, 2, 3, 4]);
        $this->attendWeek($placement, '2026-11-30', [0, 1, 2, 3, 4]);
        $this->attendOn($placement, '2026-12-07'); // Senin hadir sebelum jam kerja selesai

        $url = route('dashboard', ['analysis_start' => '2026-11-23', 'analysis_end' => '2026-12-07']);
        $row = $this->development($this->actingAs($admin)->get($url))['participants']['data'][0];

        $this->assertSame(1, $row['current_week']['present_days']);
        $this->assertSame(100.0, $row['current_week']['rate']);
        $this->assertSame('data_belum_cukup', $row['trend']);
        $this->assertNull($row['delta_pp']);
    }

    public function test_peserta_baru_tanpa_presensi_hari_ini_bukan_alpha(): void
    {
        $admin = $this->userWithRole('admin');
        $this->placement([], 'Peserta Baru Kosong', today());

        $row = $this->development($this->actingAs($admin)->get(route('dashboard')))['participants']['data'][0];

        $this->assertSame('data_belum_cukup', $row['trend']);
        $this->assertNull($row['previous_week']);
        $this->assertSame(0, $row['current_week']['expected_days']);
        $this->assertSame(0, $row['current_week']['alpha_days']);
        $this->assertNull($row['current_week']['rate']);
    }

    public function test_hari_ini_libur_tidak_menjadi_alpha(): void
    {
        Setting::set('pkl_holidays', ['2026-12-07']);
        PklSettings::forget();

        $admin = $this->userWithRole('admin');
        $placement = $this->placement([], 'Senin Libur');
        $this->attendWeek($placement, '2026-11-30', [0, 1, 2, 3, 4]);

        $url = route('dashboard', ['analysis_start' => '2026-11-30', 'analysis_end' => '2026-12-07']);
        $row = $this->development($this->actingAs($admin)->get($url))['participants']['data'][0];

        $this->assertSame('data_belum_cukup', $row['trend']);
        $this->assertSame(100.0, $row['current_week']['rate']);
    }

    public function test_cuti_hari_ini_terhitung_present_sebelum_jam_kerja_selesai(): void
    {
        $admin = $this->userWithRole('admin');
        $placement = $this->placement([], 'Cuti Hari Ini');
        $this->attendWeek($placement, '2026-11-30', [0, 1, 2, 3, 4]);
        Leave::factory()->create([
            'placement_id' => $placement->id, 'type' => LeaveType::Izin,
            'start_date' => '2026-12-07', 'end_date' => '2026-12-07', 'status' => ApprovalStatus::Disetujui,
        ]);

        $url = route('dashboard', ['analysis_start' => '2026-11-30', 'analysis_end' => '2026-12-07']);
        $row = $this->development($this->actingAs($admin)->get($url))['participants']['data'][0];

        $this->assertSame(1, $row['current_week']['izin']);
        $this->assertSame(1, $row['current_week']['present_days']);
        $this->assertSame(0, $row['current_week']['alpha_days']);
        $this->assertSame(100.0, $row['current_week']['rate']);
        $this->assertSame('data_belum_cukup', $row['trend']);
    }

    public function test_presensi_akhir_pekan_tidak_menaikkan_rate_mingguan(): void
    {
        $admin = $this->userWithRole('admin');
        $placement = $this->placement([], 'Weekend Hadir');
        $this->attendWeek($placement, '2026-11-23', [0, 1, 2, 3, 4]);
        $this->attendWeek($placement, '2026-11-30', [0, 1, 2, 3, 4]);
        $this->attendOn($placement, '2026-12-05'); // Sabtu
        $this->attendOn($placement, '2026-12-06'); // Minggu

        $url = route('dashboard', ['analysis_start' => '2026-11-23', 'analysis_end' => '2026-12-06']);
        $row = $this->development($this->actingAs($admin)->get($url))['participants']['data'][0];

        $this->assertSame(5, $row['current_week']['present_days']);
        $this->assertSame(5, $row['current_week']['expected_days']);
        $this->assertSame(100.0, $row['current_week']['rate']);
        $this->assertSame('stabil', $row['trend']);
    }

    public function test_presensi_hari_libur_tidak_menaikkan_rate_mingguan(): void
    {
        Setting::set('pkl_holidays', ['2026-11-25']); // Rabu pada minggu A
        PklSettings::forget();

        $admin = $this->userWithRole('admin');
        $placement = $this->placement([], 'Libur Hadir');
        $this->attendWeek($placement, '2026-11-23', [0, 1, 2, 3, 4]); // termasuk Rabu libur
        $this->attendWeek($placement, '2026-11-30', [0, 1, 2, 3, 4]);

        $row = $this->development($this->actingAs($admin)->get($this->analysisUrl()))['participants']['data'][0];

        $this->assertSame(4, $row['previous_week']['expected_days']);
        $this->assertSame(4, $row['previous_week']['present_days']);
        $this->assertSame(100.0, $row['previous_week']['rate']);
    }

    public function test_presensi_di_luar_periode_placement_tidak_dihitung(): void
    {
        $admin = $this->userWithRole('admin');
        $placement = $this->placement([
            'start_date' => '2026-11-23', 'end_date' => '2026-12-04',
        ], 'Periode Terbatas');
        $this->attendOn($placement, '2026-11-20'); // sebelum mulai
        $this->attendWeek($placement, '2026-11-23', [0, 1, 2, 3, 4]);
        $this->attendWeek($placement, '2026-11-30', [0, 1, 2, 3, 4]);
        $this->attendOn($placement, '2026-12-07'); // setelah selesai

        $url = route('dashboard', ['analysis_start' => '2026-11-20', 'analysis_end' => '2026-12-07']);
        $row = $this->development($this->actingAs($admin)->get($url))['participants']['data'][0];

        $this->assertSame(5, $row['previous_week']['present_days']);
        $this->assertSame(5, $row['current_week']['present_days']);
        $this->assertSame(100.0, $row['current_week']['rate']);
    }

    public function test_cuti_overlap_dan_presensi_bersamaan_dihitung_sekali_per_hari(): void
    {
        $admin = $this->userWithRole('admin');
        $placement = $this->placement([], 'Cuti Overlap');
        $this->attendOn($placement, '2026-11-23'); // Senin hadir + izin di hari yang sama
        Leave::factory()->create([
            'placement_id' => $placement->id, 'type' => LeaveType::Izin,
            'start_date' => '2026-11-23', 'end_date' => '2026-11-25', 'status' => ApprovalStatus::Disetujui,
        ]);
        Leave::factory()->create([
            'placement_id' => $placement->id, 'type' => LeaveType::Sakit,
            'start_date' => '2026-11-25', 'end_date' => '2026-11-26', 'status' => ApprovalStatus::Disetujui,
        ]);
        $this->attendOn($placement, '2026-11-27'); // Jumat hadir
        $this->attendWeek($placement, '2026-11-30', [0, 1, 2, 3, 4]);

        $row = $this->development($this->actingAs($admin)->get($this->analysisUrl()))['participants']['data'][0];

        // Senin izin, Selasa izin, Rabu izin (overlap pertama), Kamis sakit,
        // Jumat hadir: lima hari present, tidak ada yang terhitung ganda.
        $this->assertSame(5, $row['previous_week']['present_days']);
        $this->assertSame(3, $row['previous_week']['izin']);
        $this->assertSame(1, $row['previous_week']['sakit']);
        $this->assertSame(1, $row['previous_week']['hadir']);
        $this->assertSame(100.0, $row['previous_week']['rate']);
        $this->assertSame(0, $row['previous_week']['alpha_days']);
    }

    public function test_presensi_anomali_tidak_menambah_present_mingguan(): void
    {
        $admin = $this->userWithRole('admin');
        $placement = $this->placement([], 'Anomali Mingguan');
        $this->attendOn($placement, '2026-11-23');
        $this->attendOn($placement, '2026-11-24');
        $this->attendOn($placement, '2026-11-25', AttendanceStatus::LuarRadius);
        $this->attendOn($placement, '2026-11-26', AttendanceStatus::PerluKoreksi);
        $this->attendWeek($placement, '2026-11-30', [0, 1, 2, 3, 4]);

        $row = $this->development($this->actingAs($admin)->get($this->analysisUrl()))['participants']['data'][0];

        $this->assertSame(2, $row['previous_week']['present_days']);
        $this->assertSame(2, $row['previous_week']['anomaly_days']);
        $this->assertSame(1, $row['previous_week']['alpha_days']);
        $this->assertSame(40.0, $row['previous_week']['rate']);
    }

    /**
     * @return array<string, mixed>
     */
    private function props(TestResponse $response): array
    {
        return $response->viewData('page')['props'];
    }

    /**
     * @return array<string, mixed>
     */
    private function development(TestResponse $response): array
    {
        $props = $this->props($response);
        foreach (['all', 'assigned', 'own'] as $scope) {
            if (isset($props[$scope]['development'])) {
                return $props[$scope]['development'];
            }
        }

        $this->fail('development payload tidak ditemukan pada props dashboard.');
    }

    private function analysisUrl(): string
    {
        return route('dashboard', ['analysis_start' => '2026-11-23', 'analysis_end' => '2026-12-04']);
    }

    private function userWithRole(string $role): User
    {
        $user = User::factory()->create();
        $user->assignRole($role);

        return $user;
    }

    /** @param array<string, mixed> $attributes */
    private function placement(array $attributes = [], string $studentName = 'Siswa', mixed $start = null): Placement
    {
        $student = Student::factory()->create(['name' => $studentName]);

        return $student->placements()->create(array_merge([
            'place_id' => Place::factory()->create()->id,
            'academic_year_id' => $student->academic_year_id,
            'status' => PlacementStatus::Aktif,
            'start_date' => Carbon::parse($start ?? today()->subDays(30))->toDateString(),
            'end_date' => today()->addDays(30)->toDateString(),
        ], $attributes));
    }

    private function pesertaPlacement(User $user, string $name): Placement
    {
        $student = Student::factory()->create(['user_id' => $user->id, 'name' => $name]);

        return $student->placements()->create([
            'place_id' => Place::factory()->create()->id,
            'academic_year_id' => $student->academic_year_id,
            'status' => PlacementStatus::Aktif,
            'start_date' => today()->toDateString(),
            'end_date' => today()->addDays(30)->toDateString(),
        ]);
    }

    /**
     * Hadir on the given Mon-Fri offsets (0=Senin … 4=Jumat) of the week
     * starting at $monday (Y-m-d). Offsets not listed are alpha days.
     *
     * @param  list<int>  $offsets
     */
    private function attendWeek(Placement $placement, string $monday, array $offsets): void
    {
        foreach ($offsets as $offset) {
            Attendance::factory()->create([
                'placement_id' => $placement->id,
                'date' => Carbon::parse($monday)->addDays($offset)->toDateString(),
                'check_in_status' => AttendanceStatus::Hadir,
            ]);
        }
    }

    private function attendOn(Placement $placement, string $date, AttendanceStatus $status = AttendanceStatus::Hadir): void
    {
        Attendance::factory()->create([
            'placement_id' => $placement->id,
            'date' => $date,
            'check_in_status' => $status,
        ]);
    }
}
