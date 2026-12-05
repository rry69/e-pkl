<?php

namespace Database\Factories;

use App\Models\Classroom;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<Classroom>
 */
class ClassroomFactory extends Factory
{
    /**
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        return [
            'name' => fake()->randomElement(['X', 'XI', 'XII']).' '.fake()->unique()->word().' '.fake()->unique()->numerify('##'),
            'is_active' => true,
        ];
    }
}
