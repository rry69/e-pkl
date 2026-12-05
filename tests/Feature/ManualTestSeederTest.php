<?php

namespace Tests\Feature;

use App\Models\AcademicYear;
use App\Models\AcademicYearAudit;
use App\Models\Assessment;
use App\Models\Attendance;
use App\Models\Journal;
use App\Models\JournalTarget;
use App\Models\Leave;
use App\Models\Placement;
use App\Models\Setting;
use App\Models\Student;
use App\Models\User;
use Database\Seeders\ManualTestSeeder;
use Database\Seeders\RolePermissionSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

class ManualTestSeederTest extends TestCase
{
    use RefreshDatabase;

    public function test_seeds_the_fixed_manual_scenario_data_idempotently(): void
    {
        $this->seed(RolePermissionSeeder::class);
        $this->seed(ManualTestSeeder::class);
        $this->seed(ManualTestSeeder::class);

        $ujiUsers = User::where('username', 'like', 'uji.%')->pluck('id');
        $students = Student::whereIn('user_id', $ujiUsers)->pluck('id');
        $placements = Placement::whereIn('student_id', $students)->pluck('id');

        $this->assertCount(7, $ujiUsers);
        $this->assertCount(3, $students);
        $this->assertCount(3, $placements);
        $this->assertSame(8, Attendance::whereIn('placement_id', $placements)->count());
        $this->assertSame(7, Journal::whereIn('placement_id', $placements)->count());
        $this->assertSame(2, Leave::whereIn('placement_id', $placements)->count());
        $this->assertSame(2, JournalTarget::whereIn('placement_id', $placements)->count());
        $this->assertSame(4, Assessment::whereIn('placement_id', $placements)->count());

        $this->assertSame(1, AcademicYear::where('is_active', true)->count());
        $this->assertSame('2026/2027', AcademicYear::where('is_active', true)->value('name'));
        $this->assertSame(0, AcademicYearAudit::count());
        $this->assertSame(0, DB::table('notifications')->count());

        $this->assertSame('07:00', Setting::get('pkl_work_start'));
        $this->assertSame([], Setting::get('pkl_holidays'));
    }
}
