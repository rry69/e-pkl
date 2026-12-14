<?php

namespace Tests\Feature;

use App\Enums\AttendanceStatus;
use App\Enums\JournalStatus;
use App\Models\Attendance;
use App\Models\Journal;
use App\Models\Place;
use App\Models\Placement;
use App\Models\Student;
use App\Models\User;
use App\Support\ParticipantProgress;
use Database\Seeders\RolePermissionSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Testing\TestResponse;
use Tests\TestCase;

class ParticipantProgressSummaryTest extends TestCase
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

    public function test_summary_menghitung_seluruh_hasil_filter_multi_halaman(): void
    {
        $admin = $this->userWithRole('admin');

        // 6 bermasalah: tanpa presensi Thu+Fri -> alpha 2 masing-masing.
        for ($i = 1; $i <= 6; $i++) {
            $placement = $this->placement("Bermasalah {$i}");
            $placement->journalTarget()->create(['target' => 4]);
            Journal::factory()->create(['placement_id' => $placement->id, 'status' => JournalStatus::Divalidasi]);
        }

        // 4 perhatian: hadir penuh + 1 jurnal menunggu.
        for ($i = 1; $i <= 4; $i++) {
            $placement = $this->placement("Perhatian {$i}");
            $this->attendWorkdays($placement);
            $placement->journalTarget()->create(['target' => 2]);
            Journal::factory()->count(2)->create(['placement_id' => $placement->id, 'status' => JournalStatus::Divalidasi]);
            Journal::factory()->create(['placement_id' => $placement->id, 'status' => JournalStatus::Menunggu]);
        }

        // 3 normal: hadir penuh, jurnal sesuai target.
        for ($i = 1; $i <= 3; $i++) {
            $placement = $this->placement("Normal {$i}");
            $this->attendWorkdays($placement);
            $placement->journalTarget()->create(['target' => 3]);
            Journal::factory()->count(3)->create(['placement_id' => $placement->id, 'status' => JournalStatus::Divalidasi]);
        }

        $participants = $this->props($this->actingAs($admin)->get(route('dashboard')))['all']['participants'];

        // Payload membawa seluruh hasil filter agar pagination client instan
        // tanpa request ulang; ringkasan mencakup ketigabelasnya.
        $this->assertCount(13, $participants['data']);
        $this->assertSame(13, $participants['total']);
        $this->assertSame(3, $participants['last_page']);

        $summary = $participants['summary'];
        $this->assertSame(13, $summary['total']);
        $this->assertSame(12, $summary['alpha_days_total']);
        $this->assertSame(23, $summary['journals_validated_total']);
        $this->assertSame(41, $summary['journals_target_total']);

        $this->assertSame(
            ['condition' => 'bermasalah', 'label' => 'Bermasalah', 'count' => 6, 'alpha_days' => 12, 'journals_validated' => 6, 'journals_target' => 24],
            $summary['by_condition']['bermasalah'],
        );
        $this->assertSame(
            ['condition' => 'perhatian', 'label' => 'Perlu perhatian', 'count' => 4, 'alpha_days' => 0, 'journals_validated' => 8, 'journals_target' => 8],
            $summary['by_condition']['perhatian'],
        );
        $this->assertSame(
            ['condition' => 'normal', 'label' => 'Normal', 'count' => 3, 'alpha_days' => 0, 'journals_validated' => 9, 'journals_target' => 9],
            $summary['by_condition']['normal'],
        );

        $byConditionTotal = array_sum(array_column($summary['by_condition'], 'count'));
        $this->assertSame($summary['total'], $byConditionTotal);
    }

    public function test_filter_aktif_mempersempit_ringkasan(): void
    {
        $admin = $this->userWithRole('admin');

        $this->placement('Bermasalah Satu'); // alpha, bermasalah
        $normal = $this->placement('Normal Satu');
        $this->attendWorkdays($normal);

        $participants = $this->props($this->actingAs($admin)->get(route('dashboard', ['participant_condition' => 'bermasalah'])))['all']['participants'];

        $this->assertSame(1, $participants['summary']['total']);
        $this->assertSame(2, $participants['summary']['alpha_days_total']);
        $this->assertSame(0, $participants['summary']['journals_validated_total']);
        $this->assertSame(
            ['condition' => 'bermasalah', 'label' => 'Bermasalah', 'count' => 1, 'alpha_days' => 2, 'journals_validated' => 0, 'journals_target' => 0],
            $participants['summary']['by_condition']['bermasalah'],
        );
        $this->assertSame(0, $participants['summary']['by_condition']['normal']['count']);
        $this->assertSame(0, $participants['summary']['by_condition']['perhatian']['count']);
    }

    public function test_hasil_kosong_ringkasan_total_nol(): void
    {
        $admin = $this->userWithRole('admin');

        $participants = $this->props($this->actingAs($admin)->get(route('dashboard', ['participant_search' => 'TidakAda'])))['all']['participants'];

        $this->assertSame(0, $participants['summary']['total']);
        $this->assertSame(0, $participants['summary']['alpha_days_total']);
        $this->assertSame(0, $participants['summary']['journals_validated_total']);
        $this->assertSame(0, $participants['summary']['journals_target_total']);
        $this->assertSame(['bermasalah', 'perhatian', 'normal'], array_keys($participants['summary']['by_condition']));
        foreach ($participants['summary']['by_condition'] as $entry) {
            $this->assertSame(0, $entry['count']);
        }

        $this->assertSame(0, ParticipantProgress::summary([])['total']);
    }

    public function test_rows_tetap_sejumlah_query_konstan_tanpa_query_per_baris(): void
    {
        for ($i = 1; $i <= 8; $i++) {
            $placement = $this->placement("Peserta {$i}");
            $this->attendWorkdays($placement);
        }

        DB::enableQueryLog();
        $rows = ParticipantProgress::rows(Placement::query(), Carbon::parse('2026-12-07 09:00:00'));
        $queryCount = count(DB::getQueryLog());
        DB::disableQueryLog();

        $this->assertCount(8, $rows);
        // Guard: rows() must stay a fixed handful of grouped queries
        // (placements + relations + grouped aggregates + memoized
        // settings), never one query per placement or per attendance date.
        $this->assertLessThanOrEqual(15, $queryCount);
    }

    public function test_scope_own_tanpa_summary(): void
    {
        $user = $this->userWithRole('peserta');
        $student = Student::factory()->create(['user_id' => $user->id]);
        $student->placements()->create([
            'place_id' => Place::factory()->create()->id,
            'academic_year_id' => $student->academic_year_id,
            'status' => 'aktif',
            'start_date' => today()->toDateString(),
            'end_date' => today()->addDays(30)->toDateString(),
        ]);
        $props = $this->props($this->actingAs($user)->get(route('dashboard')));

        if (($props['own']['participants']['summary'] ?? null) !== null) {
            $this->fail('Scope own tidak boleh membawa summary.');
        }
        $this->assertArrayNotHasKey('summary', $props['own']['participants']);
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

    private function placement(string $studentName): Placement
    {
        $student = Student::factory()->create(['name' => $studentName]);

        return $student->placements()->create([
            'place_id' => Place::factory()->create()->id,
            'academic_year_id' => $student->academic_year_id,
            'status' => 'aktif',
            'start_date' => today()->subDays(4)->toDateString(), // Kamis
            'end_date' => today()->addDays(30)->toDateString(),
        ]);
    }

    private function attendWorkdays(Placement $placement): void
    {
        Attendance::factory()->create(['placement_id' => $placement->id, 'date' => today()->subDays(4)->toDateString(), 'check_in_status' => AttendanceStatus::Hadir]);
        Attendance::factory()->create(['placement_id' => $placement->id, 'date' => today()->subDays(3)->toDateString(), 'check_in_status' => AttendanceStatus::Hadir]);
        Attendance::factory()->create(['placement_id' => $placement->id, 'date' => today()->toDateString(), 'check_in_status' => AttendanceStatus::Hadir]);
    }
}
