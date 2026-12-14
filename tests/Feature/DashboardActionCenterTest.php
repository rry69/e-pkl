<?php

namespace Tests\Feature;

use App\Enums\ApprovalStatus;
use App\Enums\AssessmentStatus;
use App\Enums\AttendanceStatus;
use App\Enums\JournalStatus;
use App\Enums\LeaveType;
use App\Enums\PlacementStatus;
use App\Models\Attendance;
use App\Models\AttendanceCorrection;
use App\Models\Journal;
use App\Models\Leave;
use App\Models\Place;
use App\Models\Placement;
use App\Models\Student;
use App\Models\User;
use Database\Seeders\RolePermissionSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use Illuminate\Testing\TestResponse;
use Tests\TestCase;

class DashboardActionCenterTest extends TestCase
{
    use RefreshDatabase;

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

    public function test_admin_action_center_menampilkan_semua_tindakan_dengan_jumlah_benar(): void
    {
        $admin = $this->userWithRole('admin');
        $placement = $this->placement([], 'Siswa Admin');

        Journal::factory()->count(2)->create(['placement_id' => $placement->id, 'status' => JournalStatus::Menunggu]);
        Journal::factory()->create(['placement_id' => $placement->id, 'status' => JournalStatus::Divalidasi]);
        Leave::factory()->create(['placement_id' => $placement->id, 'type' => LeaveType::Izin, 'status' => ApprovalStatus::Diajukan]);
        AttendanceCorrection::factory()->create(['placement_id' => $placement->id, 'status' => ApprovalStatus::Diajukan]);
        $this->placement(['status' => PlacementStatus::Diajukan], 'Siswa Baru');

        $items = collect($this->props($this->actingAs($admin)->get(route('dashboard')))['all']['action_center'])
            ->keyBy('key');

        $this->assertArrayNotHasKey('jurnal_menunggu', $items->all());
        $this->assertSame(1, $items['cuti_menunggu']['count']);
        $this->assertSame(1, $items['koreksi_menunggu']['count']);
        $this->assertSame('/attendance/review', $items['cuti_menunggu']['url']);
        $this->assertSame(1, $items['penempatan_menunggu']['count']);
        // The aktif placement has no assessments yet; the diajukan one is not assessable.
        $this->assertSame(1, $items['penilaian_belum_selesai']['count']);
        // No attendances over past workdays: the placement is bermasalah.
        $this->assertSame(1, $items['peserta_bermasalah']['count']);
        // selesai work never appears: the validated journal is not an item.
        // Admin also has no journal access, so no jurnal_menunggu item.
        $this->assertCount(5, $items);
    }

    public function test_action_center_dan_monitoring_kosong_saat_tidak_ada_data(): void
    {
        $admin = $this->userWithRole('admin');

        $props = $this->props($this->actingAs($admin)->get(route('dashboard')));

        $this->assertSame([], $props['all']['action_center']);
        $this->assertSame(0, $props['all']['participants']['total']);
        $this->assertSame([], $props['all']['participants']['data']);
    }

    public function test_action_center_guru_hanya_memuat_binaannya(): void
    {
        $guru = $this->userWithRole('guru');
        $guruLain = $this->userWithRole('guru');

        $mine = $this->placement(['teacher_id' => $guru->id], 'Binaan Guru');
        Journal::factory()->create(['placement_id' => $mine->id, 'status' => JournalStatus::Menunggu]);
        Leave::factory()->create(['placement_id' => $mine->id, 'type' => LeaveType::Izin, 'status' => ApprovalStatus::Diajukan]);

        $other = $this->placement(['teacher_id' => $guruLain->id], 'Binaan Lain');
        Journal::factory()->count(3)->create(['placement_id' => $other->id, 'status' => JournalStatus::Menunggu]);

        $props = $this->props($this->actingAs($guru)->get(route('dashboard')));
        $items = collect($props['assigned']['action_center'])->keyBy('key');

        $this->assertSame(1, $items['jurnal_menunggu']['count']);
        $this->assertSame(1, $items['cuti_menunggu']['count']);
        $this->assertSame(1, $props['assigned']['participants']['total']);
        $this->assertSame('Binaan Guru', $props['assigned']['participants']['data'][0]['student']['name']);
    }

    public function test_pembimbing_melihat_jurnal_tindak_lanjut_tanpa_item_keputusan(): void
    {
        $pembimbing = $this->userWithRole('pembimbing_lapangan');
        $placement = $this->placement(['supervisor_id' => $pembimbing->id], 'Binaan Lapangan');

        Journal::factory()->create(['placement_id' => $placement->id, 'status' => JournalStatus::Menunggu]);
        Leave::factory()->create(['placement_id' => $placement->id, 'type' => LeaveType::Izin, 'status' => ApprovalStatus::Diajukan]);

        $items = collect($this->props($this->actingAs($pembimbing)->get(route('dashboard')))['assigned']['action_center'])
            ->keyBy('key');

        // Pembimbing may comment but not validate/decide (see JournalController),
        // so no fake decision items may be promised.
        $this->assertSame('Jurnal menunggu tindak lanjut', $items['jurnal_menunggu']['label']);
        $this->assertArrayNotHasKey('cuti_menunggu', $items->all());
        $this->assertArrayNotHasKey('koreksi_menunggu', $items->all());
        $this->assertSame(1, $items['penilaian_belum_selesai']['count']);
    }

    public function test_action_center_peserta_menampilkan_kewajiban_sendiri(): void
    {
        $user = $this->userWithRole('peserta');
        $student = Student::factory()->create(['user_id' => $user->id]);
        $placement = $student->placements()->create([
            'place_id' => Place::factory()->create()->id,
            'academic_year_id' => $student->academic_year_id,
            'status' => PlacementStatus::Aktif,
            'start_date' => today()->subDays(3)->toDateString(), // Jumat
            'end_date' => today()->addDays(30)->toDateString(),
        ]);
        Journal::factory()->create([
            'placement_id' => $placement->id,
            'date' => today()->subDays(3)->toDateString(),
            'status' => JournalStatus::Ditolak,
        ]);

        $props = $this->props($this->actingAs($user)->get(route('dashboard')));
        $items = collect($props['own']['action_center'])->keyBy('key');

        $this->assertSame(1, $items['belum_checkin']['count']);
        $this->assertSame('/attendance', $items['belum_checkin']['url']);
        $this->assertSame(1, $items['jurnal_hari_ini']['count']);
        $this->assertSame(1, $items['jurnal_ditolak']['count']);
        // Jumat is a past workday without any record: one alpha day. Today
        // (BelumCheckIn) is not alpha.
        $this->assertSame(1, $items['hari_tanpa_presensi']['count']);
    }

    public function test_action_center_peserta_kosong_saat_kewajiban_hari_ini_terpenuhi(): void
    {
        $user = $this->userWithRole('peserta');
        $student = Student::factory()->create(['user_id' => $user->id]);
        $placement = $student->placements()->create([
            'place_id' => Place::factory()->create()->id,
            'academic_year_id' => $student->academic_year_id,
            'status' => PlacementStatus::Aktif,
            'start_date' => today()->toDateString(),
            'end_date' => today()->addDays(30)->toDateString(),
        ]);
        Attendance::factory()->create([
            'placement_id' => $placement->id,
            'date' => today()->toDateString(),
            'check_in_status' => AttendanceStatus::Hadir,
        ]);
        Journal::factory()->create([
            'placement_id' => $placement->id,
            'date' => today()->toDateString(),
            'status' => JournalStatus::Divalidasi,
        ]);

        $props = $this->props($this->actingAs($user)->get(route('dashboard')));

        $this->assertSame([], $props['own']['action_center']);
        $row = $props['own']['participants']['data'][0];
        $this->assertSame('normal', $row['condition']);
        $this->assertSame(100.0, $row['attendance']['rate']);
    }

    public function test_monitoring_mengurutkan_bermasalah_dan_perhatian_lebih_dulu(): void
    {
        $admin = $this->userWithRole('admin');

        $normal = $this->placement([], 'Andi Normal', today()->subDays(4));
        $perhatian = $this->placement([], 'Budi Perhatian', today()->subDays(4));
        $bermasalah = $this->placement([], 'Zaki Bermasalah', today()->subDays(4));

        foreach ([$normal, $perhatian] as $placement) {
            $this->attendWorkdays($placement);
        }
        Journal::factory()->create(['placement_id' => $perhatian->id, 'status' => JournalStatus::Menunggu]);

        // Thu+Fri present, today anomalous: recorded 3, present 2.
        $this->attendWorkdays($bermasalah, todayStatus: AttendanceStatus::LuarRadius);

        $rows = $this->props($this->actingAs($admin)->get(route('dashboard')))['all']['participants']['data'];

        $this->assertSame(
            ['bermasalah', 'perhatian', 'normal'],
            array_column($rows, 'condition'),
        );
        $this->assertSame('Zaki Bermasalah', $rows[0]['student']['name']);
        $this->assertSame(66.7, $rows[0]['attendance']['rate']);
        $this->assertSame(1, $rows[0]['attendance']['anomaly_days']);
        $this->assertSame(1, $rows[1]['journals']['pending']);
        $this->assertNotEmpty($rows[1]['reasons']);
        $this->assertSame([], $rows[2]['reasons']);
    }

    public function test_monitoring_alpha_hari_ini_hanya_setelah_jam_kerja_selesai(): void
    {
        $admin = $this->userWithRole('admin');
        $placement = $this->placement([], 'Alpha Hari Ini', today()->subDays(4)); // Kamis
        Attendance::factory()->create(['placement_id' => $placement->id, 'date' => today()->subDays(4)->toDateString(), 'check_in_status' => AttendanceStatus::Hadir]);
        Attendance::factory()->create(['placement_id' => $placement->id, 'date' => today()->subDays(3)->toDateString(), 'check_in_status' => AttendanceStatus::Hadir]);

        // Senin 09:00 (setUp): hari ini masih pending, bukan alpha.
        $row = $this->props($this->actingAs($admin)->get(route('dashboard')))['all']['participants']['data'][0];
        $this->assertSame(0, $row['attendance']['alpha_days']);
        $this->assertSame('normal', $row['condition']);

        // Senin lewat work_end: hari ini jatuh tempo dan menjadi alpha.
        Carbon::setTestNow(Carbon::parse('2026-12-07 16:00:00'));
        $row = $this->props($this->actingAs($admin)->get(route('dashboard')))['all']['participants']['data'][0];
        $this->assertSame(1, $row['attendance']['alpha_days']);
        $this->assertSame('bermasalah', $row['condition']);
    }

    public function test_monitoring_bisa_dicari_dan_difilter(): void
    {
        $admin = $this->userWithRole('admin');
        $guru = $this->userWithRole('guru');
        $placeA = Place::factory()->create(['name' => 'DUDI Alpha']);
        $placeB = Place::factory()->create(['name' => 'DUDI Beta']);

        $alpha = $this->placement(['teacher_id' => $guru->id, 'place_id' => $placeA->id], 'Alpha Siswa', today()->subDays(4));
        $beta = $this->placement(['place_id' => $placeB->id], 'Beta Siswa', today()->subDays(4));
        $this->attendWorkdays($alpha);
        $this->attendWorkdays($beta);
        Journal::factory()->create(['placement_id' => $beta->id, 'status' => JournalStatus::Menunggu]);

        $search = $this->props($this->actingAs($admin)->get(route('dashboard', ['participant_search' => 'Beta'])));
        $this->assertSame(1, $search['all']['participants']['total']);
        $this->assertSame('Beta Siswa', $search['all']['participants']['data'][0]['student']['name']);

        $byCondition = $this->props($this->actingAs($admin)->get(route('dashboard', ['participant_condition' => 'perhatian'])));
        $this->assertSame(1, $byCondition['all']['participants']['total']);
        $this->assertSame('Beta Siswa', $byCondition['all']['participants']['data'][0]['student']['name']);

        $byTeacher = $this->props($this->actingAs($admin)->get(route('dashboard', ['participant_teacher_id' => $guru->id])));
        $this->assertSame(1, $byTeacher['all']['participants']['total']);
        $this->assertSame('Alpha Siswa', $byTeacher['all']['participants']['data'][0]['student']['name']);

        $byPlace = $this->props($this->actingAs($admin)->get(route('dashboard', ['participant_place_id' => $placeB->id])));
        $this->assertSame(1, $byPlace['all']['participants']['total']);
        $this->assertSame('Beta Siswa', $byPlace['all']['participants']['data'][0]['student']['name']);

        // Unknown condition values are ignored, never widen the scope.
        $invalid = $this->props($this->actingAs($admin)->get(route('dashboard', ['participant_condition' => 'semua'])));
        $this->assertSame(2, $invalid['all']['participants']['total']);
    }

    public function test_monitoring_bisa_dicari_berdasarkan_sebagian_nis(): void
    {
        $admin = $this->userWithRole('admin');
        $this->placement([], 'Tanpa NIS Cocok');
        $target = $this->placement([], 'Siswa Target');
        $target->student->update(['nis' => '99887766']);

        $props = $this->props($this->actingAs($admin)->get(route('dashboard', ['participant_search' => '9988'])));
        $this->assertSame(1, $props['all']['participants']['total']);
        $this->assertSame('Siswa Target', $props['all']['participants']['data'][0]['student']['name']);
    }

    public function test_monitoring_peserta_hanya_melihat_progresnya_sendiri(): void
    {
        $userA = $this->userWithRole('peserta');
        $userB = $this->userWithRole('peserta');
        $this->pesertaPlacement($userA, 'Peserta A');
        $this->pesertaPlacement($userB, 'Peserta B');

        $props = $this->props($this->actingAs($userA)->get(route('dashboard')));

        $this->assertSame(1, $props['own']['participants']['total']);
        $this->assertSame('Peserta A', $props['own']['participants']['data'][0]['student']['name']);
        $this->assertSame('/my-placement', $props['own']['participants']['data'][0]['detail_url']);
    }

    public function test_monitoring_penilaian_selesai_tidak_lengkap_saat_pkl_selesai_adalah_bermasalah(): void
    {
        $admin = $this->userWithRole('admin');

        $belumNilai = $this->placement([
            'status' => PlacementStatus::Selesai,
            'end_date' => today()->subDays(1)->toDateString(),
        ], 'Selesai Tanpa Nilai', today()->subDays(4));
        $sudahNilai = $this->placement([
            'status' => PlacementStatus::Selesai,
            'end_date' => today()->subDays(1)->toDateString(),
        ], 'Selesai Dengan Nilai', today()->subDays(4));

        foreach ([$belumNilai, $sudahNilai] as $placement) {
            Attendance::factory()->create(['placement_id' => $placement->id, 'date' => today()->subDays(4)->toDateString(), 'check_in_status' => AttendanceStatus::Hadir]);
            Attendance::factory()->create(['placement_id' => $placement->id, 'date' => today()->subDays(3)->toDateString(), 'check_in_status' => AttendanceStatus::Hadir]);
        }

        $sudahNilai->assessments()->create(['component' => 'lapangan', 'name' => 'Nilai Lapangan', 'weight' => 60, 'score' => 80, 'status' => AssessmentStatus::Final, 'finalized_at' => now()]);
        $sudahNilai->assessments()->create(['component' => 'sekolah', 'name' => 'Nilai Sekolah', 'weight' => 40, 'score' => 90, 'status' => AssessmentStatus::Final, 'finalized_at' => now()]);

        $rows = collect($this->props($this->actingAs($admin)->get(route('dashboard')))['all']['participants']['data'])
            ->keyBy('placement_id');

        $this->assertSame('none', $rows[$belumNilai->id]['assessment_status']);
        $this->assertSame('bermasalah', $rows[$belumNilai->id]['condition']);
        $this->assertSame('completed', $rows[$sudahNilai->id]['assessment_status']);
        $this->assertSame('normal', $rows[$sudahNilai->id]['condition']);
        $this->assertSame('/monitoring/'.$sudahNilai->id, $rows[$sudahNilai->id]['detail_url']);
    }

    public function test_monitoring_jurnal_tertinggal_dari_proporsi_periode_adalah_perhatian(): void
    {
        $admin = $this->userWithRole('admin');
        $placement = $this->placement([], 'Tertinggal Jurnal', today()->subDays(4));
        $this->attendWorkdays($placement);
        $placement->journalTarget()->create(['target' => 10]);

        $row = $this->props($this->actingAs($admin)->get(route('dashboard')))['all']['participants']['data'][0];

        $this->assertSame('perhatian', $row['condition']);
        $this->assertSame(10, $row['journals']['target']);
    }

    public function test_action_center_terupdate_setelah_jurnal_divalidasi(): void
    {
        $guru = $this->userWithRole('guru');
        $placement = $this->placement(['teacher_id' => $guru->id], 'Siswa Live');
        $journal = Journal::factory()->create([
            'placement_id' => $placement->id,
            'status' => JournalStatus::Menunggu,
        ]);

        $before = collect($this->props($this->actingAs($guru)->get(route('dashboard')))['assigned']['action_center'])->keyBy('key');
        $this->assertSame(1, $before['jurnal_menunggu']['count']);

        $journal->update(['status' => JournalStatus::Divalidasi]);

        $after = collect($this->props($this->actingAs($guru)->get(route('dashboard')))['assigned']['action_center'])->keyBy('key');
        $this->assertArrayNotHasKey('jurnal_menunggu', $after->all());
    }

    /**
     * @return array<string, mixed>
     */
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
     * Attendance for Thu/Fri/Mon when the placement starts 4 days before
     * Monday 2026-12-07 (Thu -4, Fri -3, today Mon).
     */
    private function attendWorkdays(Placement $placement, ?AttendanceStatus $todayStatus = null): void
    {
        Attendance::factory()->create(['placement_id' => $placement->id, 'date' => today()->subDays(4)->toDateString(), 'check_in_status' => AttendanceStatus::Hadir]);
        Attendance::factory()->create(['placement_id' => $placement->id, 'date' => today()->subDays(3)->toDateString(), 'check_in_status' => AttendanceStatus::Hadir]);
        Attendance::factory()->create(['placement_id' => $placement->id, 'date' => today()->toDateString(), 'check_in_status' => $todayStatus ?? AttendanceStatus::Hadir]);
    }
}
