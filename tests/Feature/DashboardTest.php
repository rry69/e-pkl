<?php

namespace Tests\Feature;

use App\Enums\ApprovalStatus;
use App\Enums\AttendanceStatus;
use App\Enums\JournalStatus;
use App\Enums\LeaveType;
use App\Enums\PlacementStatus;
use App\Models\Attendance;
use App\Models\Journal;
use App\Models\Leave;
use App\Models\Place;
use App\Models\Placement;
use App\Models\Student;
use App\Models\User;
use Database\Seeders\RolePermissionSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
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
