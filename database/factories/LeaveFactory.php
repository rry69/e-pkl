<?php

namespace Database\Factories;

use App\Enums\ApprovalStatus;
use App\Enums\LeaveType;
use App\Models\Leave;
use App\Models\Placement;
use Illuminate\Database\Eloquent\Factories\Factory;

/** @extends Factory<Leave> */
class LeaveFactory extends Factory
{
    protected $model = Leave::class;

    public function definition(): array
    {
        return [
            'placement_id' => Placement::factory(),
            'type' => LeaveType::Izin,
            'start_date' => today()->toDateString(),
            'end_date' => today()->toDateString(),
            'reason' => 'Keperluan keluarga.',
            'status' => ApprovalStatus::Diajukan,
        ];
    }
}
