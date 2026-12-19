<?php

namespace Tests\Feature;

use App\Models\AcademicYear;
use App\Models\Classroom;
use App\Models\Major;
use App\Models\Student;
use App\Models\User;
use Database\Seeders\RolePermissionSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class StudentManagementTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();

        $this->seed(RolePermissionSeeder::class);
    }

    public function test_guests_cannot_access_students_list(): void
    {
        $this->get(route('students.index'))->assertRedirect(route('login'));
    }

    public function test_users_without_permission_cannot_access_students_list(): void
    {
        $user = User::factory()->create();

        $this->actingAs($user)
            ->get(route('students.index'))
            ->assertForbidden();
    }

    public function test_guru_with_students_view_can_access_students_list(): void
    {
        $guru = User::factory()->create();
        $guru->assignRole('guru');

        $this->actingAs($guru)
            ->get(route('students.index'))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('students/index')
                ->where('can.manage', false)
            );
    }

    public function test_admin_can_create_student_and_auto_generate_user_account(): void
    {
        $admin = $this->admin();
        $year = AcademicYear::factory()->active()->create(['name' => '2026/2027']);
        $classroom = Classroom::create(['name' => 'XII RPL 1', 'is_active' => true]);
        $major = Major::create(['name' => 'Rekayasa Perangkat Lunak', 'is_active' => true]);

        $response = $this->actingAs($admin)
            ->post(route('students.store'), [
                'name' => 'Ahmad Dahlan',
                'nisn' => '0051234567',
                'nis' => '21221001',
                'academic_year_id' => $year->id,
                'classroom_id' => $classroom->id,
                'major_id' => $major->id,
                'gender' => 'L',
                'phone' => '081234567890',
            ])
            ->assertRedirect(route('students.index'))
            ->assertSessionHas('generated_password');

        $student = Student::where('nisn', '0051234567')->firstOrFail();
        $this->assertEquals('Ahmad Dahlan', $student->name);
        $this->assertEquals($classroom->id, $student->classroom_id);
        $this->assertEquals($major->id, $student->major_id);

        $user = User::where('username', '0051234567')->firstOrFail();
        $this->assertEquals('Ahmad Dahlan', $user->name);
        $this->assertTrue($user->hasRole('peserta'));
        $this->assertTrue($user->must_change_password);
        $this->assertTrue($user->is_active);

        $flash = session('generated_password');
        $this->assertEquals('0051234567', $flash['username']);
        $this->assertTrue(Hash::check($flash['password'], $user->password));
    }

    public function test_nisn_must_be_unique_when_creating_student(): void
    {
        $admin = $this->admin();
        $year = AcademicYear::factory()->active()->create();
        $classroom = Classroom::create(['name' => 'XII RPL 1']);
        $major = Major::create(['name' => 'RPL']);

        $existingUser = User::factory()->create(['username' => '0051234567']);
        Student::create([
            'user_id' => $existingUser->id,
            'academic_year_id' => $year->id,
            'classroom_id' => $classroom->id,
            'major_id' => $major->id,
            'nisn' => '0051234567',
            'name' => 'Siswa Lama',
            'gender' => 'L',
        ]);

        $this->actingAs($admin)
            ->post(route('students.store'), [
                'name' => 'Siswa Baru',
                'nisn' => '0051234567',
                'academic_year_id' => $year->id,
                'classroom_id' => $classroom->id,
                'major_id' => $major->id,
                'gender' => 'P',
            ])
            ->assertSessionHasErrors('nisn');
    }

    public function test_cannot_assign_inactive_classroom_or_major_on_create(): void
    {
        $admin = $this->admin();
        $year = AcademicYear::factory()->active()->create();
        $inactiveClassroom = Classroom::create(['name' => 'XII RPL 1', 'is_active' => false]);
        $inactiveMajor = Major::create(['name' => 'RPL', 'is_active' => false]);

        $this->actingAs($admin)
            ->post(route('students.store'), [
                'name' => 'Siswa Baru',
                'nisn' => '0059998888',
                'academic_year_id' => $year->id,
                'classroom_id' => $inactiveClassroom->id,
                'major_id' => $inactiveMajor->id,
                'gender' => 'L',
            ])
            ->assertSessionHasErrors(['classroom_id', 'major_id']);
    }

    public function test_admin_can_update_student_and_sync_user_name_and_username(): void
    {
        $admin = $this->admin();
        $year = AcademicYear::factory()->active()->create();
        $classroom = Classroom::create(['name' => 'XII RPL 1']);
        $major = Major::create(['name' => 'RPL']);
        $user = User::factory()->create([
            'username' => '0051112222',
            'name' => 'Nama Awal',
        ]);
        $student = Student::create([
            'user_id' => $user->id,
            'academic_year_id' => $year->id,
            'classroom_id' => $classroom->id,
            'major_id' => $major->id,
            'nisn' => '0051112222',
            'name' => 'Nama Awal',
            'gender' => 'L',
        ]);

        $this->actingAs($admin)
            ->patch(route('students.update', $student), [
                'name' => 'Nama Baru',
                'nisn' => '0051113333',
                'academic_year_id' => $year->id,
                'classroom_id' => $classroom->id,
                'major_id' => $major->id,
                'gender' => 'L',
                'is_active' => false,
            ])
            ->assertRedirect(route('students.index'));

        $this->assertEquals('Nama Baru', $student->fresh()->name);
        $this->assertEquals('0051113333', $student->fresh()->nisn);
        $this->assertEquals('Nama Baru', $user->fresh()->name);
        $this->assertEquals('0051113333', $user->fresh()->username);
        $this->assertFalse($user->fresh()->is_active);
    }

    public function test_admin_can_reset_student_password(): void
    {
        $admin = $this->admin();
        $year = AcademicYear::factory()->active()->create();
        $classroom = Classroom::create(['name' => 'XII RPL 1']);
        $major = Major::create(['name' => 'RPL']);
        $user = User::factory()->create([
            'username' => '0051112222',
            'password' => Hash::make('password-lama'),
            'must_change_password' => false,
            'remember_token' => 'old-token',
        ]);

        DB::table('sessions')->insert([
            'id' => 'other-session',
            'user_id' => $user->id,
            'payload' => '',
            'last_activity' => time(),
        ]);
        $student = Student::create([
            'user_id' => $user->id,
            'academic_year_id' => $year->id,
            'classroom_id' => $classroom->id,
            'major_id' => $major->id,
            'nisn' => '0051112222',
            'name' => 'Nama Siswa',
            'gender' => 'L',
        ]);

        $this->actingAs($admin)
            ->post(route('students.reset-password', $student))
            ->assertRedirect(route('students.index'))
            ->assertSessionHas('generated_password');

        $flash = session('generated_password');
        $this->assertEquals('0051112222', $flash['username']);
        $this->assertTrue(Hash::check($flash['password'], $user->fresh()->password));
        $this->assertTrue($user->fresh()->must_change_password);
        $this->assertNull($user->fresh()->remember_token);
        $this->assertDatabaseMissing('sessions', ['id' => 'other-session']);
    }

    public function test_admin_can_delete_student_and_user_account(): void
    {
        $admin = $this->admin();
        $year = AcademicYear::factory()->active()->create();
        $classroom = Classroom::create(['name' => 'XII RPL 1']);
        $major = Major::create(['name' => 'RPL']);
        $user = User::factory()->create(['username' => '0051112222']);
        $student = Student::create([
            'user_id' => $user->id,
            'academic_year_id' => $year->id,
            'classroom_id' => $classroom->id,
            'major_id' => $major->id,
            'nisn' => '0051112222',
            'name' => 'Siswa Dihapus',
            'gender' => 'L',
        ]);

        $this->actingAs($admin)
            ->delete(route('students.destroy', $student))
            ->assertRedirect(route('students.index'));

        $this->assertDatabaseMissing('students', ['id' => $student->id]);
        $this->assertDatabaseMissing('users', ['id' => $user->id]);
    }

    public function test_students_can_be_filtered_by_search_and_relations(): void
    {
        $admin = $this->admin();
        $year1 = AcademicYear::factory()->create(['name' => '2025/2026']);
        $year2 = AcademicYear::factory()->create(['name' => '2026/2027']);
        $class1 = Classroom::create(['name' => 'XII RPL 1']);
        $class2 = Classroom::create(['name' => 'XII TKJ 1']);
        $major1 = Major::create(['name' => 'RPL']);
        $major2 = Major::create(['name' => 'TKJ']);

        $u1 = User::factory()->create(['username' => '001', 'name' => 'Budi Santoso']);
        Student::create([
            'user_id' => $u1->id,
            'academic_year_id' => $year1->id,
            'classroom_id' => $class1->id,
            'major_id' => $major1->id,
            'nisn' => '001',
            'name' => 'Budi Santoso',
            'gender' => 'L',
        ]);

        $u2 = User::factory()->create(['username' => '002', 'name' => 'Siti Aminah']);
        Student::create([
            'user_id' => $u2->id,
            'academic_year_id' => $year2->id,
            'classroom_id' => $class2->id,
            'major_id' => $major2->id,
            'nisn' => '002',
            'name' => 'Siti Aminah',
            'gender' => 'P',
        ]);

        $this->actingAs($admin)
            ->get(route('students.index', ['search' => 'Budi']))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('students/index')
                ->has('students.data', 1)
                ->where('students.data.0.nisn', '001')
            );

        $this->actingAs($admin)
            ->get(route('students.index', ['classroom_id' => $class2->id]))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('students/index')
                ->has('students.data', 1)
                ->where('students.data.0.nisn', '002')
            );
    }

    public function test_students_can_be_filtered_by_placement_status(): void
    {
        $admin = $this->admin();
        $year = AcademicYear::factory()->create(['name' => '2026/2027', 'is_active' => true]);
        $class = Classroom::create(['name' => 'XII RPL 1']);
        $major = Major::create(['name' => 'RPL']);

        $u1 = User::factory()->create(['username' => '101', 'name' => 'Siswa Unplaced']);
        $s1 = Student::create([
            'user_id' => $u1->id,
            'academic_year_id' => $year->id,
            'classroom_id' => $class->id,
            'major_id' => $major->id,
            'nisn' => '101',
            'name' => 'Siswa Unplaced',
            'gender' => 'L',
        ]);

        $u2 = User::factory()->create(['username' => '102', 'name' => 'Siswa Placed']);
        $s2 = Student::create([
            'user_id' => $u2->id,
            'academic_year_id' => $year->id,
            'classroom_id' => $class->id,
            'major_id' => $major->id,
            'nisn' => '102',
            'name' => 'Siswa Placed',
            'gender' => 'P',
        ]);

        $place = \App\Models\Place::create([
            'name' => 'PT Mitra Sejahtera',
            'address' => 'Jl. Mitra',
            'quota' => 5,
            'latitude' => -6.2,
            'longitude' => 106.8,
            'radius_m' => 100,
            'is_active' => true,
        ]);

        \App\Models\Placement::create([
            'student_id' => $s2->id,
            'place_id' => $place->id,
            'academic_year_id' => $year->id,
            'status' => 'aktif',
            'start_date' => '2026-07-01',
            'end_date' => '2026-12-31',
        ]);

        $this->actingAs($admin)
            ->get(route('students.index', ['placement_status' => 'belum_ditempatkan']))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('students/index')
                ->has('students.data', 1)
                ->where('students.data.0.nisn', '101')
            );

        $this->actingAs($admin)
            ->get(route('students.index', ['placement_status' => 'aktif']))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('students/index')
                ->has('students.data', 1)
                ->where('students.data.0.nisn', '102')
            );
    }

    private function admin(): User
    {
        $admin = User::factory()->create();
        $admin->assignRole('admin');

        return $admin;
    }
}
