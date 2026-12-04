<?php

namespace Database\Factories;

use App\Models\Place;
use Illuminate\Database\Eloquent\Factories\Factory;

/** @extends Factory<Place> */
class PlaceFactory extends Factory
{
    protected $model = Place::class;

    public function definition(): array
    {
        return [
            'name' => fake()->unique()->company(),
            'address' => fake()->address(),
            'contact_name' => fake()->name(),
            'phone' => fake()->phoneNumber(),
            'quota' => fake()->numberBetween(1, 20),
            'latitude' => fake()->latitude(),
            'longitude' => fake()->longitude(),
            'radius_m' => 100,
            'is_active' => true,
        ];
    }
}
