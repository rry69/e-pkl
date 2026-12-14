<?php

namespace Tests\Feature;

use App\Models\SavedReportFilter;
use App\Models\Student;
use App\Models\User;
use Database\Seeders\RolePermissionSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class SavedReportFilterTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();

        $this->seed(RolePermissionSeeder::class);
    }

    public function test_user_can_save_filter_and_only_own_filters_are_listed(): void
    {
        $teacher = $this->makeTeacher();
        $other = $this->makeTeacher();

        SavedReportFilter::create([
            'user_id' => $other->id,
            'name' => 'Milik orang lain',
            'filters' => ['status' => 'aktif'],
        ]);

        $this->actingAs($teacher)
            ->post('/reports/saved-filters', [
                'name' => 'Aktif semester ini',
                'filters' => ['status' => 'aktif', 'types' => ['attendance', 'journal']],
            ])
            ->assertRedirect();

        $this->assertDatabaseHas('saved_report_filters', [
            'user_id' => $teacher->id,
            'name' => 'Aktif semester ini',
        ]);

        $this->actingAs($teacher)
            ->get('/reports')
            ->assertInertia(fn (Assert $page) => $page
                ->has('saved_filters', 1)
                ->where('saved_filters.0.name', 'Aktif semester ini')
                ->where('saved_filters.0.filters.status', 'aktif')
            );
    }

    public function test_user_cannot_delete_another_users_saved_filter(): void
    {
        $teacher = $this->makeTeacher();
        $other = $this->makeTeacher();

        $saved = SavedReportFilter::create([
            'user_id' => $other->id,
            'name' => 'Milik orang lain',
            'filters' => ['status' => 'aktif'],
        ]);

        $this->actingAs($teacher)
            ->delete("/reports/saved-filters/{$saved->id}")
            ->assertForbidden();

        $this->assertDatabaseHas('saved_report_filters', ['id' => $saved->id]);
    }

    public function test_owner_can_delete_own_saved_filter(): void
    {
        $teacher = $this->makeTeacher();

        $saved = SavedReportFilter::create([
            'user_id' => $teacher->id,
            'name' => 'Milik sendiri',
            'filters' => ['status' => 'aktif'],
        ]);

        $this->actingAs($teacher)
            ->delete("/reports/saved-filters/{$saved->id}")
            ->assertRedirect();

        $this->assertDatabaseMissing('saved_report_filters', ['id' => $saved->id]);
    }

    public function test_duplicate_name_and_invalid_filter_values_are_rejected(): void
    {
        $teacher = $this->makeTeacher();

        SavedReportFilter::create([
            'user_id' => $teacher->id,
            'name' => 'Sama',
            'filters' => ['status' => 'aktif'],
        ]);

        $this->actingAs($teacher)
            ->post('/reports/saved-filters', [
                'name' => 'Sama',
                'filters' => ['status' => 'aktif'],
            ])
            ->assertSessionHasErrors('name');

        $this->actingAs($teacher)
            ->post('/reports/saved-filters', [
                'name' => 'Baru',
                'filters' => ['student_id' => 999999, 'status' => 'tidak-valid'],
            ])
            ->assertSessionHasErrors(['filters.student_id', 'filters.status']);

        $this->assertSame(1, SavedReportFilter::where('user_id', $teacher->id)->count());
    }

    public function test_saved_filter_limit_is_ten_per_user(): void
    {
        $teacher = $this->makeTeacher();

        for ($i = 1; $i <= 10; $i++) {
            SavedReportFilter::create([
                'user_id' => $teacher->id,
                'name' => 'Filter '.$i,
                'filters' => ['status' => 'aktif'],
            ]);
        }

        $this->actingAs($teacher)
            ->post('/reports/saved-filters', [
                'name' => 'Filter kesebelas',
                'filters' => ['status' => 'aktif'],
            ])
            ->assertSessionHasErrors('name');

        $this->assertSame(10, SavedReportFilter::where('user_id', $teacher->id)->count());
    }

    public function test_participant_cannot_save_or_list_filters(): void
    {
        $participant = Student::factory()->create()->user;
        $participant->assignRole('peserta');

        $this->actingAs($participant)
            ->post('/reports/saved-filters', [
                'name' => 'Tidak boleh',
                'filters' => ['status' => 'aktif'],
            ])
            ->assertForbidden();

        $this->assertDatabaseCount('saved_report_filters', 0);
    }

    private function makeTeacher(): User
    {
        $teacher = User::factory()->create();
        $teacher->assignRole('guru');

        return $teacher;
    }
}
