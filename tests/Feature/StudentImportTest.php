<?php

namespace Tests\Feature;

use App\Models\AcademicYear;
use App\Models\Classroom;
use App\Models\Major;
use App\Models\Student;
use App\Models\User;
use Database\Seeders\RolePermissionSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Maatwebsite\Excel\Concerns\FromArray;
use Maatwebsite\Excel\Facades\Excel;
use Tests\TestCase;

class StudentImportTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();

        $this->seed(RolePermissionSeeder::class);
    }

    public function test_guests_cannot_access_import_page(): void
    {
        $this->get(route('students.import'))->assertRedirect(route('login'));
    }

    public function test_users_without_permission_cannot_access_import(): void
    {
        $user = User::factory()->create();

        $this->actingAs($user)
            ->get(route('students.import'))
            ->assertForbidden();
    }

    public function test_admin_can_download_import_template(): void
    {
        $admin = $this->admin();

        $response = $this->actingAs($admin)
            ->get(route('students.import.template'))
            ->assertOk();

        $this->assertTrue(
            str_contains($response->headers->get('content-disposition') ?? '', 'template-peserta.xlsx')
        );
    }

    public function test_admin_can_import_valid_excel(): void
    {
        $admin = $this->admin();
        $year = AcademicYear::factory()->active()->create();
        Classroom::create(['name' => 'XII RPL 1', 'is_active' => true]);
        Major::create(['name' => 'Rekayasa Perangkat Lunak', 'is_active' => true]);

        $file = $this->createExcelFile([
            ['nisn', 'nis', 'nama', 'jenis_kelamin', 'kelas', 'jurusan', 'no_hp'],
            ['0051110001', '21001', 'Farhan Ramadhan', 'L', 'XII RPL 1', 'Rekayasa Perangkat Lunak', '08123456789'],
            ['0051110002', '21002', 'Siti Nurhaliza', 'P', 'XII RPL 1', 'Rekayasa Perangkat Lunak', '08123456780'],
        ]);

        $response = $this->actingAs($admin)
            ->post(route('students.import.store'), [
                'academic_year_id' => $year->id,
                'file' => $file,
            ])
            ->assertRedirect(route('students.index'))
            ->assertSessionHas('import_result');

        $result = session('import_result');
        $this->assertEquals(2, $result['success_count']);
        $this->assertEquals(0, $result['failed_count']);

        $this->assertDatabaseHas('students', ['nisn' => '0051110001', 'name' => 'Farhan Ramadhan']);
        $this->assertDatabaseHas('students', ['nisn' => '0051110002', 'name' => 'Siti Nurhaliza']);
        $this->assertDatabaseHas('users', ['username' => '0051110001']);
        $this->assertDatabaseHas('users', ['username' => '0051110002']);
    }

    public function test_import_reports_errors_for_invalid_rows_and_creates_valid_ones(): void
    {
        $admin = $this->admin();
        $year = AcademicYear::factory()->active()->create();
        Classroom::create(['name' => 'XII RPL 1', 'is_active' => true]);
        Major::create(['name' => 'Rekayasa Perangkat Lunak', 'is_active' => true]);

        // Pre-existing student with NISN 0051110001
        $existingUser = User::factory()->create(['username' => '0051110001']);
        Student::create([
            'user_id' => $existingUser->id,
            'academic_year_id' => $year->id,
            'classroom_id' => Classroom::first()->id,
            'major_id' => Major::first()->id,
            'nisn' => '0051110001',
            'name' => 'Siswa Lama',
            'gender' => 'L',
        ]);

        $file = $this->createExcelFile([
            ['nisn', 'nis', 'nama', 'jenis_kelamin', 'kelas', 'jurusan', 'no_hp'],
            ['0051110001', '21001', 'Duplikat NISN DB', 'L', 'XII RPL 1', 'Rekayasa Perangkat Lunak', ''], // Fail (already exists)
            ['0051110003', '21003', 'Kelas Tidak Ada', 'P', 'XII TITL 2', 'Rekayasa Perangkat Lunak', ''], // Fail (class not found)
            ['0051110004', '21004', 'Valid Siswa', 'L', 'XII RPL 1', 'Rekayasa Perangkat Lunak', ''], // Success
            ['0051110004', '21005', 'Duplikat NISN File', 'P', 'XII RPL 1', 'Rekayasa Perangkat Lunak', ''], // Fail (duplicate in file)
        ]);

        $this->actingAs($admin)
            ->post(route('students.import.store'), [
                'academic_year_id' => $year->id,
                'file' => $file,
            ])
            ->assertRedirect(route('students.index'))
            ->assertSessionHas('import_result');

        $result = session('import_result');
        $this->assertEquals(1, $result['success_count']);
        $this->assertEquals(3, $result['failed_count']);

        $this->assertDatabaseHas('students', ['nisn' => '0051110004']);
        $this->assertDatabaseMissing('students', ['name' => 'Kelas Tidak Ada']);
    }

    public function test_admin_can_import_manual_sheet_rows(): void
    {
        $admin = $this->admin();
        $year = AcademicYear::factory()->active()->create();
        Classroom::create(['name' => 'XII RPL 1', 'is_active' => true]);
        Major::create(['name' => 'Rekayasa Perangkat Lunak', 'is_active' => true]);

        $this->actingAs($admin)
            ->post(route('students.import.manual'), [
                'academic_year_id' => $year->id,
                'rows' => [
                    ['nisn' => '0051110010', 'nis' => '', 'nama' => 'Manual Valid', 'jenis_kelamin' => 'L', 'kelas' => 'XII RPL 1', 'jurusan' => 'Rekayasa Perangkat Lunak', 'no_hp' => ''],
                    ['nisn' => '0051110011', 'nis' => '', 'nama' => 'Kelas Salah', 'jenis_kelamin' => 'P', 'kelas' => 'Tidak Ada', 'jurusan' => 'Rekayasa Perangkat Lunak', 'no_hp' => ''],
                ],
            ])
            ->assertRedirect(route('students.index'))
            ->assertSessionHas('import_result');

        $result = session('import_result');
        $this->assertEquals(1, $result['success_count']);
        $this->assertEquals(1, $result['failed_count']);
        $this->assertDatabaseHas('students', ['nisn' => '0051110010']);
        $this->assertDatabaseMissing('students', ['nisn' => '0051110011']);
    }

    public function test_import_fails_validation_if_file_not_excel_or_empty(): void
    {
        $admin = $this->admin();
        $year = AcademicYear::factory()->active()->create();

        $textPdf = UploadedFile::fake()->create('document.pdf', 100, 'application/pdf');

        $this->actingAs($admin)
            ->post(route('students.import.store'), [
                'academic_year_id' => $year->id,
                'file' => $textPdf,
            ])
            ->assertSessionHasErrors('file');
    }

    private function admin(): User
    {
        $admin = User::factory()->create();
        $admin->assignRole('admin');

        return $admin;
    }

    /**
     * @param  array<int, array<int, string>>  $rows
     */
    private function createExcelFile(array $rows): UploadedFile
    {
        $export = new class($rows) implements FromArray
        {
            public function __construct(private array $rows) {}

            public function array(): array
            {
                return $this->rows;
            }
        };

        $tempPath = tempnam(sys_get_temp_dir(), 'test_import_').'.xlsx';
        Excel::store($export, basename($tempPath), 'local');

        $fullPath = storage_path('app/private/'.basename($tempPath));
        if (! file_exists($fullPath)) {
            $fullPath = storage_path('app/'.basename($tempPath));
        }

        return new UploadedFile(
            $fullPath,
            'import.xlsx',
            'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
            null,
            true
        );
    }
}
