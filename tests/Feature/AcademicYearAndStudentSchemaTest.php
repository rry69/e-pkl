<?php

namespace Tests\Feature;

use App\Models\AcademicYear;
use App\Models\Classroom;
use App\Models\Major;
use App\Models\Student;
use App\Models\User;
use Database\Seeders\RolePermissionSeeder;
use Illuminate\Database\QueryException;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Schema;
use Tests\TestCase;

class AcademicYearAndStudentSchemaTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();

        $this->seed(RolePermissionSeeder::class);
    }

    public function test_schema_has_required_tables_and_columns(): void
    {
        $this->assertTrue(Schema::hasTable('academic_years'));
        $this->assertTrue(Schema::hasColumns('academic_years', [
            'id', 'name', 'start_date', 'end_date', 'is_active', 'created_at', 'updated_at',
        ]));

        $this->assertTrue(Schema::hasTable('classrooms'));
        $this->assertTrue(Schema::hasColumns('classrooms', [
            'id', 'name', 'is_active', 'created_at', 'updated_at',
        ]));

        $this->assertTrue(Schema::hasTable('majors'));
        $this->assertTrue(Schema::hasColumns('majors', [
            'id', 'name', 'is_active', 'created_at', 'updated_at',
        ]));

        $this->assertTrue(Schema::hasTable('students'));
        $this->assertTrue(Schema::hasColumns('students', [
            'id', 'user_id', 'academic_year_id', 'classroom_id', 'major_id',
            'nisn', 'nis', 'name', 'gender', 'phone', 'created_at', 'updated_at',
        ]));
    }

    public function test_models_have_correct_relationships(): void
    {
        $user = User::factory()->create();
        $academicYear = AcademicYear::create([
            'name' => '2026/2027',
            'start_date' => '2026-07-01',
            'end_date' => '2027-06-30',
            'is_active' => true,
        ]);
        $classroom = Classroom::create([
            'name' => 'XII RPL 1',
            'is_active' => true,
        ]);
        $major = Major::create([
            'name' => 'Rekayasa Perangkat Lunak',
            'is_active' => true,
        ]);

        $student = Student::create([
            'user_id' => $user->id,
            'academic_year_id' => $academicYear->id,
            'classroom_id' => $classroom->id,
            'major_id' => $major->id,
            'nisn' => '1234567890',
            'nis' => '212210001',
            'name' => 'Budi Santoso',
            'gender' => 'L',
            'phone' => '081234567890',
        ]);

        $this->assertEquals($user->id, $student->user->id);
        $this->assertEquals($classroom->id, $student->classroom->id);
        $this->assertEquals($major->id, $student->major->id);
        $this->assertEquals($academicYear->id, $student->academicYear->id);

        $this->assertEquals($student->id, $user->student->id);
        $this->assertTrue($academicYear->students->contains($student));
        $this->assertTrue($classroom->students->contains($student));
        $this->assertTrue($major->students->contains($student));
    }

    public function test_nisn_must_be_unique(): void
    {
        $user1 = User::factory()->create();
        $user2 = User::factory()->create();
        $academicYear = AcademicYear::create([
            'name' => '2026/2027',
            'start_date' => '2026-07-01',
            'end_date' => '2027-06-30',
            'is_active' => true,
        ]);
        $classroom = Classroom::create(['name' => 'XII RPL 1']);
        $major = Major::create(['name' => 'RPL']);

        Student::create([
            'user_id' => $user1->id,
            'academic_year_id' => $academicYear->id,
            'classroom_id' => $classroom->id,
            'major_id' => $major->id,
            'nisn' => '0011223344',
            'name' => 'Siswa Satu',
            'gender' => 'L',
        ]);

        $this->expectException(QueryException::class);

        Student::create([
            'user_id' => $user2->id,
            'academic_year_id' => $academicYear->id,
            'classroom_id' => $classroom->id,
            'major_id' => $major->id,
            'nisn' => '0011223344',
            'name' => 'Siswa Dua',
            'gender' => 'P',
        ]);
    }

    public function test_relations_restrict_deletion_when_referenced_by_students(): void
    {
        $user = User::factory()->create();
        $academicYear = AcademicYear::create([
            'name' => '2026/2027',
            'start_date' => '2026-07-01',
            'end_date' => '2027-06-30',
            'is_active' => true,
        ]);
        $classroom = Classroom::create(['name' => 'XII RPL 1']);
        $major = Major::create(['name' => 'RPL']);

        Student::create([
            'user_id' => $user->id,
            'academic_year_id' => $academicYear->id,
            'classroom_id' => $classroom->id,
            'major_id' => $major->id,
            'nisn' => '0011223355',
            'name' => 'Siswa Tiga',
            'gender' => 'L',
        ]);

        $this->expectException(QueryException::class);
        $academicYear->delete();
    }
}
