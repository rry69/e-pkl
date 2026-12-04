<?php

namespace Database\Factories;

use App\Enums\JournalStatus;
use App\Models\Journal;
use App\Models\Placement;
use Illuminate\Database\Eloquent\Factories\Factory;

/** @extends Factory<Journal> */
class JournalFactory extends Factory
{
    protected $model = Journal::class;

    public function definition(): array
    {
        return [
            'placement_id' => Placement::factory(),
            'date' => today()->toDateString(),
            'title' => 'Aktivitas harian',
            'description' => 'Membantu tugas harian di tempat magang.',
            'status' => JournalStatus::Menunggu,
        ];
    }
}
