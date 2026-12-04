<?php

namespace Database\Factories;

use App\Enums\ApprovalStatus;
use App\Models\AttendanceCorrection;
use App\Models\Placement;
use Illuminate\Database\Eloquent\Factories\Factory;

/** @extends Factory<AttendanceCorrection> */
class AttendanceCorrectionFactory extends Factory
{
    protected $model = AttendanceCorrection::class;

    public function definition(): array
    {
        return [
            'placement_id' => Placement::factory(),
            'date' => today()->toDateString(),
            'reason' => 'Lokasi tercatat di luar radius.',
            'status' => ApprovalStatus::Diajukan,
        ];
    }
}
