<?php

namespace Database\Factories;

use App\Enums\AttendanceStatus;
use App\Models\Attendance;
use App\Models\Placement;
use Illuminate\Database\Eloquent\Factories\Factory;

/** @extends Factory<Attendance> */
class AttendanceFactory extends Factory
{
    protected $model = Attendance::class;

    public function definition(): array
    {
        return [
            'placement_id' => Placement::factory(),
            'date' => today()->toDateString(),
            'check_in_at' => today()->setTime(7, 5),
            'check_in_lat' => -6.2,
            'check_in_lng' => 106.8,
            'check_in_distance' => 25,
            'check_in_accuracy' => 20,
            'check_in_status' => AttendanceStatus::Hadir,
            'source' => 'gps',
        ];
    }
}
