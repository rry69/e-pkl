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
use App\Models\Role;
use App\Models\Student;
use App\Models\User;
use App\Support\DashboardCacheVersion;
use Database\Seeders\RolePermissionSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class DashboardTest extends TestCase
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

    public function test_guests_are_redirected_to_the_login_page()
    {
        $this->get(route('dashboard'))->assertRedirect(route('login'));
    }

    public function test_dashboard_scope_follows_the_assigned_role()
    {
        $this->seed(RolePermissionSeeder::class);

        $admin = User::factory()->create();
        $admin->assignRole('admin');

        $guru = User::factory()->create();
        $guru->assignRole('guru');

        $peserta = User::factory()->create();
        $peserta->assignRole('peserta');

        $this->actingAs($admin)
            ->get(route('dashboard'))
            ->assertInertia(fn (Assert $page) => $page->where('scope', 'all'));

        $this->actingAs($guru)
            ->get(route('dashboard'))
            ->assertInertia(fn (Assert $page) => $page->where('scope', 'assigned'));

        $this->actingAs($peserta)
            ->get(route('dashboard'))
            ->assertInertia(fn (Assert $page) => $page->where('scope', 'own'));
    }

    public function test_dashboard_without_permissions_shows_an_empty_scope()
    {
        $user = User::factory()->create();

        $this->actingAs($user)
            ->get(route('dashboard'))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page->where('scope', null));
    }

    public function test_disabled_accounts_are_logged_out_on_their_next_request()
    {
        $user = User::factory()->inactive()->create();

        $this->actingAs($user)
            ->get(route('dashboard'))
            ->assertRedirect(route('login'));

        $this->assertGuest();
    }

    public function test_dashboard_assigned_menampilkan_ringkasan_dan_maksimal_lima_binaan(): void
    {
        $guru = User::factory()->create();
        $guru->assignRole('guru');

        for ($i = 0; $i < 6; $i++) {
            $placement = $this->placement(['teacher_id' => $guru->id]);
            if ($i < 2) {
                Attendance::factory()->create([
                    'placement_id' => $placement->id,
                    'date' => today()->toDateString(),
                    'check_in_status' => $i === 0 ? AttendanceStatus::Hadir : AttendanceStatus::Terlambat,
                ]);
            }
        }
        $this->placement(['teacher_id' => User::factory()->create()->id]);

        $this->actingAs($guru)
            ->get(route('dashboard'))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->where('scope', 'assigned')
                ->where('date', today()->toDateString())
                ->has('assigned.students', 5)
                ->where('assigned.summary.hadir', 1)
                ->where('assigned.summary.terlambat', 1)
                ->where('assigned.summary.present', 2)
                ->where('assigned.summary.total', 6));
    }

    public function test_dashboard_own_menampilkan_status_absensi_dan_jumlah_jurnal_hari_ini(): void
    {
        $user = User::factory()->create();
        $user->assignRole('peserta');
        $student = Student::factory()->create(['user_id' => $user->id]);
        $placement = $student->placements()->create([
            'place_id' => Place::factory()->create()->id,
            'academic_year_id' => $student->academic_year_id,
            'status' => PlacementStatus::Aktif,
            'start_date' => today()->subDays(30)->toDateString(),
            'end_date' => today()->addDays(30)->toDateString(),
        ]);
        Attendance::factory()->create([
            'placement_id' => $placement->id,
            'date' => today()->toDateString(),
            'check_in_status' => AttendanceStatus::Terlambat,
        ]);
        Journal::factory()->count(2)->create([
            'placement_id' => $placement->id,
            'date' => today()->toDateString(),
            'status' => JournalStatus::Menunggu,
        ]);
        Journal::factory()->create([
            'placement_id' => $placement->id,
            'date' => today()->subDays(1)->toDateString(),
            'status' => JournalStatus::Divalidasi,
        ]);

        $this->actingAs($user)
            ->get(route('dashboard'))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->where('scope', 'own')
                ->where('own.status', 'terlambat')
                ->where('own.journal_count', 2)
                ->where('own.placement.id', $placement->id)
                ->where('own.placement.status', 'aktif')
                ->where('own.isReadOnly', false));
    }

    public function test_dashboard_peserta_dengan_penempatan_selesai_menampilkan_histori_read_only(): void
    {
        $user = User::factory()->create();
        $user->assignRole('peserta');
        $student = Student::factory()->create(['user_id' => $user->id]);
        $placement = $student->placements()->create([
            'place_id' => Place::factory()->create()->id,
            'academic_year_id' => $student->academic_year_id,
            'status' => PlacementStatus::Selesai,
            'start_date' => today()->subDays(60)->toDateString(),
            'end_date' => today()->subDays(5)->toDateString(),
        ]);

        $this->actingAs($user)
            ->get(route('dashboard'))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->where('scope', 'own')
                ->where('own.isReadOnly', true)
                ->where('own.placement.status', 'selesai')
                ->where('own.status', 'di_luar_periode'));
    }

    public function test_dashboard_all_menampilkan_ringkasan_seluruh_sekolah(): void
    {
        $admin = User::factory()->create();
        $admin->assignRole('admin');

        $hadir = $this->placement(['teacher_id' => User::factory()->create()->id]);
        $izin = $this->placement(['teacher_id' => User::factory()->create()->id]);

        Attendance::factory()->create([
            'placement_id' => $hadir->id,
            'date' => today()->toDateString(),
            'check_in_status' => AttendanceStatus::Hadir,
        ]);
        Leave::factory()->create([
            'placement_id' => $izin->id,
            'type' => LeaveType::Izin,
            'start_date' => today()->toDateString(),
            'end_date' => today()->toDateString(),
            'status' => ApprovalStatus::Disetujui,
        ]);

        $this->actingAs($admin)
            ->get(route('dashboard'))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->where('scope', 'all')
                ->where('all.summary.hadir', 1)
                ->where('all.summary.izin', 1)
                ->where('all.summary.present', 2)
                ->where('all.summary.total', 2)
                ->has('all.cumulative')
                ->has('all.activities')
                ->has('all.placement_distribution')
                ->has('all.attendance_trend')
                ->has('all.dudi_compliance'));
    }

    public function test_dashboard_analytics_terkonsolidasi_menghitung_seluruh_status_dengan_benar(): void
    {
        $admin = User::factory()->create();
        $admin->assignRole('admin');

        $aktif = $this->placement();
        $selesai = $this->placement(['status' => PlacementStatus::Selesai]);
        $this->placement(['status' => PlacementStatus::Diajukan]);
        $this->placement(['status' => PlacementStatus::Ditolak]);

        Attendance::factory()->create(['placement_id' => $aktif->id, 'date' => today()->toDateString(), 'check_in_status' => AttendanceStatus::Hadir]);
        Attendance::factory()->create(['placement_id' => $selesai->id, 'date' => today()->toDateString(), 'check_in_status' => AttendanceStatus::Hadir]);
        Attendance::factory()->create(['placement_id' => $aktif->id, 'date' => today()->subDays(1)->toDateString(), 'check_in_status' => AttendanceStatus::Terlambat]);
        Attendance::factory()->create(['placement_id' => $aktif->id, 'date' => today()->subDays(2)->toDateString(), 'check_in_status' => AttendanceStatus::LuarRadius]);
        Attendance::factory()->create(['placement_id' => $aktif->id, 'date' => today()->subDays(3)->toDateString(), 'check_in_status' => AttendanceStatus::PerluKoreksi]);

        Leave::factory()->create(['placement_id' => $aktif->id, 'type' => LeaveType::Izin, 'start_date' => today()->subDays(5)->toDateString(), 'end_date' => today()->subDays(5)->toDateString(), 'status' => ApprovalStatus::Disetujui]);
        Leave::factory()->create(['placement_id' => $aktif->id, 'type' => LeaveType::Sakit, 'start_date' => today()->subDays(4)->toDateString(), 'end_date' => today()->subDays(4)->toDateString(), 'status' => ApprovalStatus::Disetujui]);
        Leave::factory()->create(['placement_id' => $aktif->id, 'type' => LeaveType::Izin, 'start_date' => today()->subDays(3)->toDateString(), 'end_date' => today()->subDays(3)->toDateString(), 'status' => ApprovalStatus::Diajukan]);

        Journal::factory()->create(['placement_id' => $aktif->id, 'date' => today()->toDateString(), 'status' => JournalStatus::Divalidasi]);
        Journal::factory()->create(['placement_id' => $aktif->id, 'date' => today()->subDays(1)->toDateString(), 'status' => JournalStatus::Menunggu]);
        Journal::factory()->create(['placement_id' => $aktif->id, 'date' => today()->subDays(2)->toDateString(), 'status' => JournalStatus::Ditolak]);

        $aktif->assessments()->create(['component' => 'lapangan', 'name' => 'Nilai Lapangan', 'weight' => 100, 'score' => 80, 'status' => AssessmentStatus::Final, 'finalized_at' => now()]);
        $aktif->assessments()->create(['component' => 'sekolah', 'name' => 'Nilai Sekolah', 'weight' => 0, 'score' => 90, 'status' => AssessmentStatus::Final, 'finalized_at' => now()]);

        $this->actingAs($admin)
            ->get(route('dashboard'))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->where('all.cumulative.hadir', 2)
                ->where('all.cumulative.terlambat', 1)
                ->where('all.cumulative.luar_radius', 1)
                ->where('all.cumulative.perlu_koreksi', 1)
                ->where('all.cumulative.izin', 1)
                ->where('all.cumulative.sakit', 1)
                ->where('all.cumulative.present', 5)
                ->where('all.cumulative.total_presensi', 7)
                ->where('all.cumulative.attendance_rate', 71.4)
                ->where('all.cumulative.total_placements', 4)
                ->where('all.cumulative.active_placements', 1)
                ->where('all.cumulative.total_journals', 3)
                ->where('all.cumulative.validated_journals', 1)
                ->where('all.cumulative.pending_journals', 1)
                ->where('all.cumulative.finalized_assessments', 2)
                ->where('all.attendance_trend.59.parts', [2, 0, 0])
                ->where('all.attendance_trend.58.parts', [0, 1, 0])
                // luar_radius & perlu_koreksi are anomalies, not "Hadir"/"Izin & Sakit" segments.
                ->where('all.attendance_trend.57.parts', [0, 0, 0])
                ->where('all.attendance_trend.56.parts', [0, 0, 0])
                ->where('all.attendance_trend.55.parts', [0, 0, 1])
                ->where('all.attendance_trend.54.parts', [0, 0, 1])
                ->where('all.activities.0.current', 5)
                ->where('all.activities.0.target', 48)
                ->where('all.activities.2.current', 1)
                ->where('all.activities.2.target', 2)
                ->has('all.dudi_compliance.services', 4));
    }

    public function test_dashboard_cache_assigned_tidak_tertukar_antar_guru(): void
    {
        $guruA = User::factory()->create();
        $guruA->assignRole('guru');
        $guruB = User::factory()->create();
        $guruB->assignRole('guru');

        $placementA = $this->placement(['teacher_id' => $guruA->id]);
        $this->placement(['teacher_id' => $guruA->id]);
        $placementB = $this->placement(['teacher_id' => $guruB->id]);

        Attendance::factory()->create(['placement_id' => $placementA->id, 'date' => today()->toDateString(), 'check_in_status' => AttendanceStatus::Hadir]);
        Attendance::factory()->create(['placement_id' => $placementB->id, 'date' => today()->toDateString(), 'check_in_status' => AttendanceStatus::Terlambat]);

        $this->actingAs($guruA)
            ->get(route('dashboard'))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->where('assigned.cumulative.total_placements', 2)
                ->where('assigned.cumulative.hadir', 1)
                ->where('assigned.cumulative.terlambat', 0));

        $this->actingAs($guruB)
            ->get(route('dashboard'))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->where('assigned.cumulative.total_placements', 1)
                ->where('assigned.cumulative.hadir', 0)
                ->where('assigned.cumulative.terlambat', 1));

        $this->actingAs($guruA)
            ->get(route('dashboard'))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->where('assigned.cumulative.total_placements', 2)
                ->where('assigned.cumulative.hadir', 1));
    }

    public function test_dashboard_cache_own_tidak_tertukar_antar_peserta(): void
    {
        $userA = User::factory()->create();
        $userA->assignRole('peserta');
        $userB = User::factory()->create();
        $userB->assignRole('peserta');

        $placementA = $this->pesertaPlacement($userA);
        $placementB = $this->pesertaPlacement($userB);

        Attendance::factory()->create(['placement_id' => $placementA->id, 'date' => today()->toDateString(), 'check_in_status' => AttendanceStatus::Hadir]);
        Attendance::factory()->create(['placement_id' => $placementB->id, 'date' => today()->toDateString(), 'check_in_status' => AttendanceStatus::Terlambat]);

        $this->actingAs($userA)
            ->get(route('dashboard'))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->where('own.cumulative.hadir', 1)
                ->where('own.cumulative.terlambat', 0));

        $this->actingAs($userB)
            ->get(route('dashboard'))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->where('own.cumulative.hadir', 0)
                ->where('own.cumulative.terlambat', 1));
    }

    public function test_dashboard_cache_menyajikan_snapshot_selama_ttl_dan_data_stale_sesudahnya(): void
    {
        $admin = User::factory()->create();
        $admin->assignRole('admin');

        $placement = $this->placement();
        Attendance::factory()->create(['placement_id' => $placement->id, 'date' => today()->toDateString(), 'check_in_status' => AttendanceStatus::Hadir]);

        $this->actingAs($admin)
            ->get(route('dashboard'))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page->where('all.cumulative.hadir', 1));

        // Insert via query builder bypasses model events (no cache-version
        // bump), simulating an external write: TTL snapshot must still serve.
        DB::table('attendances')->insert([
            'placement_id' => $placement->id,
            'date' => today()->subDays(1)->toDateString(),
            'check_in_status' => AttendanceStatus::Hadir->value,
            'source' => 'gps',
            'created_at' => now(),
            'updated_at' => now(),
        ]);

        // Masih dalam masa fresh (60 detik): snapshot dari cache disajikan.
        $this->actingAs($admin)
            ->get(route('dashboard'))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page->where('all.cumulative.hadir', 1));

        // Jendela stale (60-120 detik): data lama disajikan, refresh berjalan di background.
        Carbon::setTestNow(Carbon::parse('2026-12-07 09:01:30'));

        $this->actingAs($admin)
            ->get(route('dashboard'))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page->where('all.cumulative.hadir', 1));
    }

    public function test_dashboard_cache_menghitung_ulang_setelah_masa_stale_berakhir(): void
    {
        $admin = User::factory()->create();
        $admin->assignRole('admin');

        $placement = $this->placement();
        Attendance::factory()->create(['placement_id' => $placement->id, 'date' => today()->toDateString(), 'check_in_status' => AttendanceStatus::Hadir]);

        $this->actingAs($admin)
            ->get(route('dashboard'))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page->where('all.cumulative.hadir', 1));

        // Melewati masa stale (120 detik): analytics dihitung ulang.
        Carbon::setTestNow(Carbon::parse('2026-12-07 09:02:30'));

        $placement2 = $this->placement();
        Attendance::factory()->create(['placement_id' => $placement2->id, 'date' => today()->toDateString(), 'check_in_status' => AttendanceStatus::Hadir]);

        $this->actingAs($admin)
            ->get(route('dashboard'))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page->where('all.cumulative.hadir', 2));
    }

    public function test_dashboard_cuti_multi_hari_dihitung_per_hari_kerja(): void
    {
        $admin = User::factory()->create();
        $admin->assignRole('admin');

        $placement = $this->placement();

        // Jumat 2026-12-04 s.d. Senin 2026-12-07: hanya Jumat & Senin hari kerja.
        Leave::factory()->create([
            'placement_id' => $placement->id,
            'type' => LeaveType::Izin,
            'start_date' => today()->subDays(3)->toDateString(),
            'end_date' => today()->toDateString(),
            'status' => ApprovalStatus::Disetujui,
        ]);

        $this->actingAs($admin)
            ->get(route('dashboard'))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->where('all.cumulative.izin', 2)
                ->where('all.cumulative.present', 2)
                ->where('all.cumulative.total_presensi', 2)
                ->where('all.attendance_trend.59.parts', [0, 0, 1])
                ->where('all.attendance_trend.58.parts', [0, 0, 0])
                ->where('all.attendance_trend.57.parts', [0, 0, 0])
                ->where('all.attendance_trend.56.parts', [0, 0, 1]));
    }

    public function test_dashboard_cache_terinvalidasi_saat_data_operasional_berubah(): void
    {
        $admin = User::factory()->create();
        $admin->assignRole('admin');

        $placement = $this->placement();
        Attendance::factory()->create(['placement_id' => $placement->id, 'date' => today()->toDateString(), 'check_in_status' => AttendanceStatus::Hadir]);

        $this->actingAs($admin)
            ->get(route('dashboard'))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page->where('all.cumulative.hadir', 1));

        // Model write bumps the cache version: next read is fresh, no TTL wait.
        Attendance::factory()->create(['placement_id' => $placement->id, 'date' => today()->subDays(1)->toDateString(), 'check_in_status' => AttendanceStatus::Terlambat]);

        $this->actingAs($admin)
            ->get(route('dashboard'))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page->where('all.cumulative.terlambat', 1));
    }

    public function test_dashboard_ringkasan_akhir_pekan_tidak_menghitung_kehadiran(): void
    {
        Carbon::setTestNow(Carbon::parse('2026-12-12 09:00:00')); // Sabtu

        $admin = User::factory()->create();
        $admin->assignRole('admin');

        $placement = $this->placement();
        Attendance::factory()->create(['placement_id' => $placement->id, 'date' => today()->toDateString(), 'check_in_status' => AttendanceStatus::Hadir]);

        $this->actingAs($admin)
            ->get(route('dashboard'))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->where('all.summary.hadir', 0)
                ->where('all.summary.present', 0)
                ->where('all.summary.total', 1));
    }

    public function test_dashboard_own_tidak_error_saat_data_penilaian_final_tidak_valid(): void
    {
        $user = User::factory()->create();
        $user->assignRole('peserta');

        $placement = $this->pesertaPlacement($user);
        $placement->assessments()->create(['component' => 'lapangan', 'name' => 'Nilai Lapangan', 'weight' => 60, 'score' => 80, 'status' => AssessmentStatus::Final, 'finalized_at' => now()]);
        $placement->assessments()->create(['component' => 'sekolah', 'name' => 'Nilai Sekolah', 'weight' => 60, 'score' => 90, 'status' => AssessmentStatus::Final, 'finalized_at' => now()]);

        $this->actingAs($user)
            ->get(route('dashboard'))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->where('own.assessment', null));
    }

    public function test_dashboard_scope_berubah_segera_saat_role_dinodeaktifkan(): void
    {
        $guru = User::factory()->create();
        $guru->assignRole('guru');

        $this->actingAs($guru)
            ->get(route('dashboard'))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page->where('scope', 'assigned'));

        $guru->syncRoles([]);

        $this->actingAs($guru)
            ->get(route('dashboard'))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page->where('scope', null));
    }

    public function test_dashboard_scope_berubah_segera_saat_permission_dashboard_dicabut_dari_role(): void
    {
        $guru = User::factory()->create();
        $guru->assignRole('guru');

        $this->actingAs($guru)
            ->get(route('dashboard'))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page->where('scope', 'assigned'));

        $role = Role::where('name', 'guru')->firstOrFail();
        $role->syncPermissions(
            $role->permissions()->where('name', '!=', 'dashboard.view_assigned')->pluck('name')->all()
        );

        $this->actingAs($guru->refresh())
            ->get(route('dashboard'))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page->where('scope', null));
    }

    public function test_dashboard_pembimbing_hanya_melihat_binaan_sendiri(): void
    {
        $pembimbing = User::factory()->create();
        $pembimbing->assignRole('pembimbing_lapangan');

        $this->placement(['supervisor_id' => $pembimbing->id]);

        $guru = User::factory()->create();
        $guru->assignRole('guru');
        $this->placement(['teacher_id' => $guru->id]);

        $this->actingAs($pembimbing)
            ->get(route('dashboard'))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->where('assigned.cumulative.total_placements', 1)
                ->where('assigned.summary.total', 1)
                ->has('assigned.dudi_compliance.services', 1));
    }

    public function test_dashboard_cache_assigned_tidak_stale_saat_role_berpindah_dari_guru_ke_pembimbing(): void
    {
        $user = User::factory()->create();
        $user->assignRole('guru');

        $teacherPlacement = $this->placement(['teacher_id' => $user->id]);
        Attendance::factory()->create(['placement_id' => $teacherPlacement->id, 'date' => today()->toDateString(), 'check_in_status' => AttendanceStatus::Hadir]);

        $supervisorPlacement = $this->placement(['supervisor_id' => $user->id]);
        Attendance::factory()->create(['placement_id' => $supervisorPlacement->id, 'date' => today()->toDateString(), 'check_in_status' => AttendanceStatus::Terlambat]);

        $this->actingAs($user)
            ->get(route('dashboard'))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->where('assigned.cumulative.total_placements', 1)
                ->where('assigned.cumulative.hadir', 1)
                ->where('assigned.cumulative.terlambat', 0));

        $user->syncRoles(['pembimbing_lapangan']);

        $this->actingAs($user->fresh())
            ->get(route('dashboard'))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->where('assigned.cumulative.total_placements', 1)
                ->where('assigned.cumulative.hadir', 0)
                ->where('assigned.cumulative.terlambat', 1));
    }

    public function test_dashboard_assigned_guru_tetap_terbatas_meski_memiliki_permission_manage(): void
    {
        $user = User::factory()->create();
        $user->assignRole('guru');
        $user->givePermissionTo('placements.manage');

        $own = $this->placement(['teacher_id' => $user->id]);
        Attendance::factory()->create(['placement_id' => $own->id, 'date' => today()->toDateString(), 'check_in_status' => AttendanceStatus::Hadir]);

        $other = $this->placement();
        Attendance::factory()->create(['placement_id' => $other->id, 'date' => today()->toDateString(), 'check_in_status' => AttendanceStatus::Terlambat]);

        // placements.manage must not widen the assigned scope: without
        // dashboard.view_all a guru only ever sees their own placements,
        // with or without the permission (so revoking it changes nothing).
        $this->actingAs($user)
            ->get(route('dashboard'))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->where('assigned.cumulative.total_placements', 1));

        $user->syncPermissions([]);

        $this->actingAs($user->fresh())
            ->get(route('dashboard'))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->where('assigned.cumulative.total_placements', 1)
                ->where('assigned.cumulative.hadir', 1)
                ->where('assigned.cumulative.terlambat', 0));
    }

    public function test_dashboard_dudi_compliance_mengikuti_rename_tempat(): void
    {
        $admin = User::factory()->create();
        $admin->assignRole('admin');

        $place = Place::factory()->create(['name' => 'DUDI Lama']);
        $this->placement(['place_id' => $place->id]);

        $this->actingAs($admin)
            ->get(route('dashboard'))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->where('all.dudi_compliance.services.0.name', 'DUDI Lama'));

        $place->update(['name' => 'DUDI Baru']);

        $this->actingAs($admin)
            ->get(route('dashboard'))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->where('all.dudi_compliance.services.0.name', 'DUDI Baru'));
    }

    public function test_dashboard_penilaian_selesai_tidak_menghitung_data_final_yang_tidak_valid(): void
    {
        $admin = User::factory()->create();
        $admin->assignRole('admin');

        // Both components final, but weights do not sum to 100: the calculator
        // (and the report's "finalized") treat this placement as unfinished.
        $invalidWeights = $this->placement();
        $invalidWeights->assessments()->create(['component' => 'lapangan', 'name' => 'Nilai Lapangan', 'weight' => 60, 'score' => 80, 'status' => AssessmentStatus::Final, 'finalized_at' => now()]);
        $invalidWeights->assessments()->create(['component' => 'sekolah', 'name' => 'Nilai Sekolah', 'weight' => 60, 'score' => 90, 'status' => AssessmentStatus::Final, 'finalized_at' => now()]);

        // Both components final and weights sum to 100, but one score is null.
        $missingScore = $this->placement();
        $missingScore->assessments()->create(['component' => 'lapangan', 'name' => 'Nilai Lapangan', 'weight' => 50, 'score' => null, 'status' => AssessmentStatus::Final, 'finalized_at' => now()]);
        $missingScore->assessments()->create(['component' => 'sekolah', 'name' => 'Nilai Sekolah', 'weight' => 50, 'score' => 90, 'status' => AssessmentStatus::Final, 'finalized_at' => now()]);

        $this->actingAs($admin)
            ->get(route('dashboard'))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->where('all.activities.2.current', 0)
                ->where('all.activities.2.target', 2)
                ->where('all.cumulative.finalized_assessments', 4));
    }

    public function test_dashboard_cache_version_bump_ulang_saat_transaksi_commit(): void
    {
        $placement = $this->placement();

        $before = DashboardCacheVersion::version();

        // The model event fires before commit (immediate bump); the
        // after-commit bump orphans any snapshot built from the
        // pre-commit version while the transaction was still open.
        DB::transaction(function () use ($placement) {
            Attendance::factory()->create([
                'placement_id' => $placement->id,
                'date' => today()->toDateString(),
                'check_in_status' => AttendanceStatus::Hadir,
            ]);
        });

        $this->assertSame($before + 2, DashboardCacheVersion::version());
    }

    private function pesertaPlacement(User $user): Placement
    {
        $student = Student::factory()->create(['user_id' => $user->id]);

        return $student->placements()->create([
            'place_id' => Place::factory()->create()->id,
            'academic_year_id' => $student->academic_year_id,
            'status' => PlacementStatus::Aktif,
            'start_date' => today()->subDays(30)->toDateString(),
            'end_date' => today()->addDays(30)->toDateString(),
        ]);
    }

    /** @param array<string, mixed> $attributes */
    private function placement(array $attributes = []): Placement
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
