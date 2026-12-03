<?php

namespace Tests\Feature;

use App\Models\AcademicYear;
use App\Models\Classroom;
use App\Models\Major;
use App\Models\Student;
use App\Models\User;
use Database\Seeders\RolePermissionSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class AcademicMasterManagementTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();

        $this->seed(RolePermissionSeeder::class);
    }

    public function test_unauthorized_user_cannot_access_classrooms_or_majors(): void
    {
        $user = User::factory()->create();

        $this->actingAs($user)->get(route('classrooms.index'))->assertForbidden();
        $this->actingAs($user)->get(route('majors.index'))->assertForbidden();
    }

    public function test_admin_can_list_classrooms(): void
    {
        $admin = $this->admin();
        Classroom::create(['name' => 'XII RPL 1']);

        $this->actingAs($admin)
            ->get(route('classrooms.index'))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('classrooms/index')
                ->has('classrooms', 1)
            );
    }

    public function test_admin_can_create_and_update_classroom(): void
    {
        $admin = $this->admin();

        $this->actingAs($admin)
            ->post(route('classrooms.store'), [
                'name' => 'XII TKJ 1',
                'is_active' => true,
            ])
            ->assertRedirect(route('classrooms.index'));

        $classroom = Classroom::where('name', 'XII TKJ 1')->firstOrFail();
        $this->assertTrue($classroom->is_active);

        $this->actingAs($admin)
            ->patch(route('classrooms.update', $classroom), [
                'name' => 'XII TKJ 1 (Unggulan)',
                'is_active' => false,
            ])
            ->assertRedirect(route('classrooms.index'));

        $this->assertEquals('XII TKJ 1 (Unggulan)', $classroom->fresh()->name);
        $this->assertFalse($classroom->fresh()->is_active);
    }

    public function test_classroom_name_must_be_unique(): void
    {
        $admin = $this->admin();
        Classroom::create(['name' => 'XII RPL 1']);

        $this->actingAs($admin)
            ->post(route('classrooms.store'), [
                'name' => 'XII RPL 1',
                'is_active' => true,
            ])
            ->assertSessionHasErrors('name');
    }

    public function test_referenced_classroom_cannot_be_deleted(): void
    {
        $admin = $this->admin();
        $classroom = Classroom::create(['name' => 'XII RPL 1']);
        $year = AcademicYear::factory()->create();
        $major = Major::create(['name' => 'RPL']);
        $user = User::factory()->create();

        Student::create([
            'user_id' => $user->id,
            'academic_year_id' => $year->id,
            'classroom_id' => $classroom->id,
            'major_id' => $major->id,
            'nisn' => '0011223344',
            'name' => 'Siswa Satu',
            'gender' => 'L',
        ]);

        $this->actingAs($admin)
            ->delete(route('classrooms.destroy', $classroom))
            ->assertRedirect(route('classrooms.index'))
            ->assertSessionHas('error');

        $this->assertDatabaseHas('classrooms', ['id' => $classroom->id]);
    }

    public function test_unused_classroom_can_be_deleted(): void
    {
        $admin = $this->admin();
        $classroom = Classroom::create(['name' => 'XII RPL 1']);

        $this->actingAs($admin)
            ->delete(route('classrooms.destroy', $classroom))
            ->assertRedirect(route('classrooms.index'))
            ->assertSessionHas('success');

        $this->assertDatabaseMissing('classrooms', ['id' => $classroom->id]);
    }

    public function test_admin_can_list_majors(): void
    {
        $admin = $this->admin();
        Major::create(['name' => 'Rekayasa Perangkat Lunak']);

        $this->actingAs($admin)
            ->get(route('majors.index'))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('majors/index')
                ->has('majors', 1)
            );
    }

    public function test_admin_can_create_and_update_major(): void
    {
        $admin = $this->admin();

        $this->actingAs($admin)
            ->post(route('majors.store'), [
                'name' => 'Teknik Komputer dan Jaringan',
                'is_active' => true,
            ])
            ->assertRedirect(route('majors.index'));

        $major = Major::where('name', 'Teknik Komputer dan Jaringan')->firstOrFail();
        $this->assertTrue($major->is_active);

        $this->actingAs($admin)
            ->patch(route('majors.update', $major), [
                'name' => 'TKJ',
                'is_active' => false,
            ])
            ->assertRedirect(route('majors.index'));

        $this->assertEquals('TKJ', $major->fresh()->name);
        $this->assertFalse($major->fresh()->is_active);
    }

    public function test_referenced_major_cannot_be_deleted(): void
    {
        $admin = $this->admin();
        $classroom = Classroom::create(['name' => 'XII RPL 1']);
        $year = AcademicYear::factory()->create();
        $major = Major::create(['name' => 'RPL']);
        $user = User::factory()->create();

        Student::create([
            'user_id' => $user->id,
            'academic_year_id' => $year->id,
            'classroom_id' => $classroom->id,
            'major_id' => $major->id,
            'nisn' => '0011223344',
            'name' => 'Siswa Satu',
            'gender' => 'L',
        ]);

        $this->actingAs($admin)
            ->delete(route('majors.destroy', $major))
            ->assertRedirect(route('majors.index'))
            ->assertSessionHas('error');

        $this->assertDatabaseHas('majors', ['id' => $major->id]);
    }

    public function test_unused_major_can_be_deleted(): void
    {
        $admin = $this->admin();
        $major = Major::create(['name' => 'RPL']);

        $this->actingAs($admin)
            ->delete(route('majors.destroy', $major))
            ->assertRedirect(route('majors.index'))
            ->assertSessionHas('success');

        $this->assertDatabaseMissing('majors', ['id' => $major->id]);
    }

    private function admin(): User
    {
        $admin = User::factory()->create();
        $admin->assignRole('admin');

        return $admin;
    }
}
