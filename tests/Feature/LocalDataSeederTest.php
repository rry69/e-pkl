<?php

namespace Tests\Feature;

use App\Models\AcademicYear;
use App\Models\Classroom;
use App\Models\Major;
use App\Models\Place;
use App\Models\User;
use Database\Seeders\DatabaseSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class LocalDataSeederTest extends TestCase
{
    use RefreshDatabase;

    public function test_seeds_local_essentials_idempotently(): void
    {
        $this->seed(DatabaseSeeder::class);
        $this->seed(DatabaseSeeder::class);

        $admin = User::where('username', 'harry')->firstOrFail();

        $this->assertTrue($admin->hasRole('admin'));
        $this->assertSame(1, AcademicYear::where('is_active', true)->count());
        $this->assertSame(3, Major::count());
        $this->assertSame(9, Classroom::count());
        $this->assertSame(3, Place::count());
        $this->assertSame(1, User::where('username', 'harry')->count());
    }
}
