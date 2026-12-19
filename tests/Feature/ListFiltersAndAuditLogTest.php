<?php

namespace Tests\Feature;

use App\Models\AcademicYear;
use App\Models\MasterDataAudit;
use App\Models\Place;
use App\Models\Role;
use App\Models\Student;
use App\Models\User;
use Database\Seeders\RolePermissionSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class ListFiltersAndAuditLogTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();

        $this->seed(RolePermissionSeeder::class);
    }

    public function test_places_can_be_searched_and_filtered_by_status(): void
    {
        $admin = $this->userWithRole('admin');
        Place::factory()->create(['name' => 'Alpha Terbit', 'is_active' => true]);
        Place::factory()->create(['name' => 'Beta Terbit', 'is_active' => true]);
        Place::factory()->create(['name' => 'Gamma Mati', 'is_active' => false]);

        $this->actingAs($admin)
            ->get(route('places.index', ['search' => 'alpha']))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('places/index')
                ->has('places.data', 1)
                ->where('places.data.0.name', 'Alpha Terbit')
                ->where('filters.search', 'alpha')
            );

        $this->actingAs($admin)
            ->get(route('places.index', ['status' => 'nonaktif']))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->has('places.data', 1)
                ->where('places.data.0.name', 'Gamma Mati')
            );

        $this->actingAs($admin)
            ->get(route('places.index', ['status' => 'aktif']))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->has('places.data', 2)
                ->where('filters.status', 'aktif')
            );
    }

    public function test_placements_can_be_searched_and_filtered(): void
    {
        $admin = $this->userWithRole('admin');
        $year = AcademicYear::factory()->active()->create();
        $otherYear = AcademicYear::factory()->create();
        $place = Place::factory()->create(['name' => 'Tempat Cari', 'quota' => 10, 'is_active' => true]);
        $student = Student::factory()->create(['name' => 'Siswa Cari', 'academic_year_id' => $year->id]);
        $otherStudent = Student::factory()->create(['name' => 'Siswa Lain', 'academic_year_id' => $year->id]);

        $student->placements()->create([
            'place_id' => $place->id, 'academic_year_id' => $year->id, 'status' => 'diajukan',
            'start_date' => $year->start_date, 'end_date' => $year->end_date,
        ]);
        $otherStudent->placements()->create([
            'place_id' => $place->id, 'academic_year_id' => $year->id, 'status' => 'aktif',
            'start_date' => $year->start_date, 'end_date' => $year->end_date,
        ]);

        $this->actingAs($admin)
            ->get(route('placements.index', ['search' => 'Siswa Cari']))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('placements/index')
                ->has('placements.data', 1)
                ->where('placements.data.0.student.name', 'Siswa Cari')
            );

        $this->actingAs($admin)
            ->get(route('placements.index', ['status' => 'aktif']))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->has('placements.data', 1)
                ->where('placements.data.0.status', 'aktif')
            );

        $this->actingAs($admin)
            ->get(route('placements.index', ['academic_year_id' => $otherYear->id]))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->has('placements.data', 0)
            );
    }

    public function test_audit_log_page_shows_records_for_admin_only(): void
    {
        $admin = $this->userWithRole('admin');
        $guru = $this->userWithRole('guru');

        $this->actingAs($admin)
            ->withServerVariables(['REMOTE_ADDR' => '192.168.1.100', 'HTTP_USER_AGENT' => 'AuditAgent/1.0'])
            ->post(route('places.store'), [
                'name' => 'PT Log Audit',
                'address' => 'Jl. Log No. 1',
                'contact_name' => 'Budi',
                'phone' => '0211234567',
                'quota' => 5,
                'latitude' => -6.2,
                'longitude' => 106.8,
                'radius_m' => 100,
                'is_active' => true,
            ])
            ->assertRedirect(route('places.index'));

        $this->actingAs($admin)
            ->get(route('audit-logs.index'))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('audit-logs/index')
                ->has('auditLogs.data', 1)
                ->where('auditLogs.data.0.entity_type', 'place')
                ->where('auditLogs.data.0.action', 'create')
                ->where('auditLogs.data.0.ip_address', '192.168.1.100')
                ->where('auditLogs.data.0.user_agent', 'AuditAgent/1.0')
                ->where('auditLogs.data.0.user.name', $admin->name)
                ->has('entityTypes')
                ->has('actions')
            );

        $this->actingAs($admin)
            ->get(route('audit-logs.index', ['entity_type' => 'placement']))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->has('auditLogs.data', 0)
            );

        $this->actingAs($guru)
            ->get(route('audit-logs.index'))
            ->assertForbidden();
    }

    public function test_user_mutations_are_recorded_in_audit_logs(): void
    {
        $admin = $this->userWithRole('admin');

        // 1. Create user
        $this->actingAs($admin)
            ->withServerVariables(['REMOTE_ADDR' => '10.0.0.1', 'HTTP_USER_AGENT' => 'TestBrowser/1.0'])
            ->post(route('users.store'), [
                'name' => 'Guru Baru',
                'username' => 'gurubaru',
                'email' => 'gurubaru@test.com',
                'role' => 'guru',
                'password_mode' => 'manual',
                'password' => 'password123',
                'password_confirmation' => 'password123',
                'is_active' => true,
            ])
            ->assertRedirect(route('users.index'));

        $createdUser = User::where('username', 'gurubaru')->firstOrFail();

        $createAudit = MasterDataAudit::where('entity_type', 'user')
            ->where('entity_id', $createdUser->id)
            ->where('action', 'create')
            ->first();

        $this->assertNotNull($createAudit);
        $this->assertEquals($admin->id, $createAudit->user_id);
        $this->assertEquals('10.0.0.1', $createAudit->ip_address);
        $this->assertEquals('TestBrowser/1.0', $createAudit->user_agent);
        $this->assertEquals('gurubaru', $createAudit->new_values['username'] ?? null);

        // 2. Update user
        $this->actingAs($admin)
            ->withServerVariables(['REMOTE_ADDR' => '10.0.0.2', 'HTTP_USER_AGENT' => 'TestBrowser/2.0'])
            ->patch(route('users.update', $createdUser), [
                'name' => 'Guru Diperbarui',
                'username' => 'gurubaru',
                'email' => 'gurubaru_updated@test.com',
                'role' => 'guru',
                'is_active' => true,
            ])
            ->assertRedirect(route('users.index'));

        $updateAudit = MasterDataAudit::where('entity_type', 'user')
            ->where('entity_id', $createdUser->id)
            ->where('action', 'update')
            ->first();

        $this->assertNotNull($updateAudit);
        $this->assertEquals('10.0.0.2', $updateAudit->ip_address);
        $this->assertEquals('Guru Baru', $updateAudit->old_values['name'] ?? null);
        $this->assertEquals('Guru Diperbarui', $updateAudit->new_values['name'] ?? null);

        // 3. Reset password
        $this->actingAs($admin)
            ->withServerVariables(['REMOTE_ADDR' => '10.0.0.3', 'HTTP_USER_AGENT' => 'TestBrowser/3.0'])
            ->post(route('users.reset-password', $createdUser))
            ->assertRedirect();

        $resetAudit = MasterDataAudit::where('entity_type', 'user')
            ->where('entity_id', $createdUser->id)
            ->where('action', 'password_reset')
            ->first();

        $this->assertNotNull($resetAudit);
        $this->assertEquals('10.0.0.3', $resetAudit->ip_address);
        $this->assertEquals('Password direset oleh admin', $resetAudit->reason);
        $this->assertTrue($resetAudit->new_values['must_change_password'] ?? false);

        // 4. Delete user
        $this->actingAs($admin)
            ->withServerVariables(['REMOTE_ADDR' => '10.0.0.4', 'HTTP_USER_AGENT' => 'TestBrowser/4.0'])
            ->delete(route('users.destroy', $createdUser))
            ->assertRedirect(route('users.index'));

        $deleteAudit = MasterDataAudit::where('entity_type', 'user')
            ->where('entity_id', $createdUser->id)
            ->where('action', 'delete')
            ->first();

        $this->assertNotNull($deleteAudit);
        $this->assertEquals('10.0.0.4', $deleteAudit->ip_address);
        $this->assertEquals('gurubaru', $deleteAudit->old_values['username'] ?? null);
    }

    public function test_role_mutations_are_recorded_in_audit_logs(): void
    {
        $admin = $this->userWithRole('admin');

        // 1. Create role
        $this->actingAs($admin)
            ->withServerVariables(['REMOTE_ADDR' => '192.168.10.1', 'HTTP_USER_AGENT' => 'RoleTest/1.0'])
            ->post(route('roles.store'), [
                'name' => 'auditor',
                'label' => 'Auditor Internal',
                'permissions' => ['audit_logs.view'],
            ])
            ->assertRedirect(route('roles.index'));

        $createdRole = Role::where('name', 'auditor')->firstOrFail();

        $createAudit = MasterDataAudit::where('entity_type', 'role')
            ->where('entity_id', $createdRole->id)
            ->where('action', 'create')
            ->first();

        $this->assertNotNull($createAudit);
        $this->assertEquals('192.168.10.1', $createAudit->ip_address);
        $this->assertEquals('Auditor Internal', $createAudit->new_values['label'] ?? null);

        // 2. Update role
        $this->actingAs($admin)
            ->withServerVariables(['REMOTE_ADDR' => '192.168.10.2', 'HTTP_USER_AGENT' => 'RoleTest/2.0'])
            ->patch(route('roles.update', $createdRole), [
                'label' => 'Auditor Utama',
                'permissions' => ['audit_logs.view'],
            ])
            ->assertRedirect(route('roles.index'));

        $updateAudit = MasterDataAudit::where('entity_type', 'role')
            ->where('entity_id', $createdRole->id)
            ->where('action', 'update')
            ->first();

        $this->assertNotNull($updateAudit);
        $this->assertEquals('192.168.10.2', $updateAudit->ip_address);
        $this->assertEquals('Auditor Internal', $updateAudit->old_values['label'] ?? null);
        $this->assertEquals('Auditor Utama', $updateAudit->new_values['label'] ?? null);

        // 3. Delete role
        $this->actingAs($admin)
            ->withServerVariables(['REMOTE_ADDR' => '192.168.10.3', 'HTTP_USER_AGENT' => 'RoleTest/3.0'])
            ->delete(route('roles.destroy', $createdRole))
            ->assertRedirect(route('roles.index'));

        $deleteAudit = MasterDataAudit::where('entity_type', 'role')
            ->where('entity_id', $createdRole->id)
            ->where('action', 'delete')
            ->first();

        $this->assertNotNull($deleteAudit);
        $this->assertEquals('192.168.10.3', $deleteAudit->ip_address);
        $this->assertEquals('Auditor Utama', $deleteAudit->old_values['label'] ?? null);
    }

    public function test_audit_logs_can_be_filtered_by_action(): void
    {
        $admin = $this->userWithRole('admin');

        MasterDataAudit::record('user', 1, $admin->id, 'create', [], ['name' => 'User 1']);
        MasterDataAudit::record('user', 1, $admin->id, 'password_reset', [], ['must_change_password' => true]);

        $this->actingAs($admin)
            ->get(route('audit-logs.index', ['action' => 'password_reset']))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('audit-logs/index')
                ->has('auditLogs.data', 1)
                ->where('auditLogs.data.0.action', 'password_reset')
                ->where('filters.action', 'password_reset')
            );
    }

    private function userWithRole(string $role): User
    {
        $user = User::factory()->create();
        $user->assignRole($role);

        return $user;
    }
}