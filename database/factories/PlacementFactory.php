<?php

namespace Database\Factories;

use App\Models\AcademicYear;
use App\Models\Place;
use App\Models\Placement;
use App\Models\Student;
use Illuminate\Database\Eloquent\Factories\Factory;

/** @extends Factory<Placement> */
class PlacementFactory extends Factory
{
    protected $model = Placement::class;

    public function definition(): array
    {
        $year = AcademicYear::factory()->create();

        return [
            'student_id' => Student::factory()->create(['academic_year_id' => $year->id]),
            'place_id' => Place::factory(),
            'academic_year_id' => $year->id,
            'status' => 'diajukan',
            'start_date' => $year->start_date,
            'end_date' => $year->end_date,
        ];
    }
}
