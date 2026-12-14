<?php

namespace Tests\Feature;

use App\Enums\AttendanceStatus;
use App\Enums\JournalStatus;
use App\Exports\AttendanceExport;
use App\Exports\JournalExport;
use App\Exports\RecapWorkbookExport;
use App\Models\Attendance;
use App\Models\Journal;
use App\Models\Place;
use App\Models\Placement;
use App\Models\Student;
use App\Models\User;
use App\Support\RecapExportData;
use Database\Seeders\RolePermissionSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use Maatwebsite\Excel\Excel as ExcelWriter;
use Maatwebsite\Excel\Facades\Excel;
use Spatie\Permission\Models\Role;
use Tests\TestCase;

class ExportManagementTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();

        Carbon::setTestNow(Carbon::parse('2026-12-05 10:00:00', 'Asia/Jakarta'));
        $this->seed(RolePermissionSeeder::class);
    }

    protected function tearDown(): void
    {
        Carbon::setTestNow();

        parent::tearDown();
    }

    public function test_admin_export_page_redirects_to_merged_report_page_and_can_download_workbook(): void
    {
        $admin = User::factory()->create();
        $admin->assignRole('admin');

        $placement = $this->makePlacement();
        Attendance::factory()->create([
            'placement_id' => $placement->id,
            'date' => '2026-12-02',
            'check_in_status' => AttendanceStatus::Hadir,
        ]);
        Journal::factory()->create([
            'placement_id' => $placement->id,
            'date' => '2026-12-02',
            'status' => JournalStatus::Divalidasi,
        ]);

        $this->actingAs($admin)
            ->get('/exports?academic_year_id='.$placement->academic_year_id)
            ->assertRedirect(route('reports.index', ['academic_year_id' => $placement->academic_year_id]));

        $this->actingAs($admin)
            ->get('/exports/download')
            ->assertOk()
            ->assertDownload();
    }

    public function test_export_scope_follows_teacher_and_supervisor_assignments(): void
    {
        $teacher = User::factory()->create();
        $teacher->assignRole('guru');
        $otherTeacher = User::factory()->create();
        $otherTeacher->assignRole('guru');

        $owned = $this->makePlacement(['teacher_id' => $teacher->id]);
        $notOwned = $this->makePlacement(['teacher_id' => $otherTeacher->id]);

        $this->assertSame(
            [$owned->id],
            RecapExportData::placements($teacher, [])->pluck('id')->all(),
        );
        $this->assertNotContains(
            $notOwned->id,
            RecapExportData::placements($teacher, [])->pluck('id')->all(),
        );

        $supervisor = User::factory()->create();
        $supervisor->assignRole('pembimbing_lapangan');
        $supervised = $this->makePlacement(['supervisor_id' => $supervisor->id]);

        $this->assertSame(
            [$supervised->id],
            RecapExportData::placements($supervisor, [])->pluck('id')->all(),
        );
    }

    public function test_filters_apply_without_widening_scope_and_count_only_validated_journals(): void
    {
        $teacher = User::factory()->create();
        $teacher->assignRole('guru');

        $placement = $this->makePlacement(['teacher_id' => $teacher->id]);
        $other = $this->makePlacement();

        Attendance::factory()->create([
            'placement_id' => $placement->id,
            'date' => '2026-12-02',
            'check_in_status' => AttendanceStatus::Hadir,
        ]);
        Attendance::factory()->create([
            'placement_id' => $placement->id,
            'date' => '2026-12-03',
            'check_in_status' => AttendanceStatus::Terlambat,
        ]);
        Attendance::factory()->create([
            'placement_id' => $other->id,
            'date' => '2026-12-03',
            'check_in_status' => AttendanceStatus::Hadir,
        ]);

        Journal::factory()->create([
            'placement_id' => $placement->id,
            'date' => '2026-12-02',
            'status' => JournalStatus::Divalidasi,
        ]);
        Journal::factory()->create([
            'placement_id' => $placement->id,
            'date' => '2026-12-03',
            'status' => JournalStatus::Menunggu,
        ]);

        $placements = RecapExportData::placements($teacher, [
            'start_date' => '2026-12-03',
            'end_date' => '2026-12-03',
        ])->get();

        $attendance = RecapExportData::attendance($placements, [
            'start_date' => '2026-12-03',
            'end_date' => '2026-12-03',
            'attendance_status' => AttendanceStatus::Terlambat->value,
        ]);

        $this->assertSame(1, $attendance['totals']['total']);
        $this->assertSame(1, $attendance['totals']['terlambat']);
        $this->assertSame($placement->student->name, $attendance['rows'][0][2]);
        $this->assertSame($placement->place->name, $attendance['rows'][0][5]);

        $journals = RecapExportData::journals($placements, [
            'journal_status' => JournalStatus::Divalidasi->value,
        ]);

        $this->assertSame(1, $journals['totals']['total']);
        $this->assertSame(1, $journals['totals']['divalidasi']);
        $this->assertSame('Divalidasi', $journals['rows'][0][8]);
    }

    public function test_participant_cannot_open_or_download_exports(): void
    {
        $studentUser = Student::factory()->create()->user;
        $studentUser->assignRole('peserta');

        $this->actingAs($studentUser)->get('/exports')->assertForbidden();
        $this->actingAs($studentUser)->get('/exports/download')->assertForbidden();
    }

    public function test_empty_result_redirects_instead_of_downloading_blank_file(): void
    {
        $admin = User::factory()->create();
        $admin->assignRole('admin');

        $this->actingAs($admin)
            ->get('/exports/download')
            ->assertRedirect(route('reports.index'));
    }

    public function test_workbook_builder_produces_a_readable_xlsx_payload(): void
    {
        $payload = Excel::raw(
            new RecapWorkbookExport([
                new AttendanceExport([['Absensi'], ['No', 'Nama'], [1, 'Ahmad']], 'Absensi'),
                new JournalExport([['Jurnal'], ['No', 'Judul'], [1, 'Kegiatan']], 'Jurnal'),
            ]),
            ExcelWriter::XLSX,
        );

        $this->assertNotSame('', $payload);
        $this->assertStringStartsWith('PK', $payload);
    }

    public function test_admin_can_download_pdf_recap(): void
    {
        $admin = User::factory()->create();
        $admin->assignRole('admin');

        $placement = $this->makePlacement();
        Attendance::factory()->create([
            'placement_id' => $placement->id,
            'date' => '2026-12-02',
            'check_in_status' => AttendanceStatus::Hadir,
        ]);
        Journal::factory()->create([
            'placement_id' => $placement->id,
            'date' => '2026-12-02',
            'status' => JournalStatus::Divalidasi,
        ]);

        $response = $this->actingAs($admin)->get('/exports/download/pdf');

        $response->assertOk();
        $response->assertHeader('Content-Type', 'application/pdf');
        $this->assertStringStartsWith('%PDF', $response->getContent());
    }

    public function test_empty_pdf_result_redirects_instead_of_downloading_blank_file(): void
    {
        $admin = User::factory()->create();
        $admin->assignRole('admin');

        $this->actingAs($admin)
            ->get('/exports/download/pdf')
            ->assertRedirect(route('reports.index'));
    }

    public function test_report_only_user_cannot_download_pdf(): void
    {
        $teacher = User::factory()->create();
        $teacher->assignRole('guru');
        Role::findByName('guru')->revokePermissionTo('exports.view');

        $this->actingAs($teacher)->get('/exports/download/pdf')->assertForbidden();
    }

    /** @param array<string, mixed> $overrides */
    private function makePlacement(array $overrides = []): Placement
    {
        $student = Student::factory()->create();
        $student->user->assignRole('peserta');
        $place = Place::factory()->create();
        $teacher = User::factory()->create();
        $teacher->assignRole('guru');
        $supervisor = User::factory()->create(['place_id' => $place->id]);
        $supervisor->assignRole('pembimbing_lapangan');

        return $student->placements()->create([
            'place_id' => $place->id,
            'academic_year_id' => $student->academic_year_id,
            'teacher_id' => $teacher->id,
            'supervisor_id' => $supervisor->id,
            'status' => 'aktif',
            'start_date' => '2026-11-20',
            'end_date' => '2026-12-31',
            ...$overrides,
        ]);
    }
}
