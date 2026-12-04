<?php

namespace App\Models;

use App\Enums\AttendanceStatus;
use Database\Factories\AttendanceFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

#[Fillable([
    'placement_id', 'date', 'check_in_at', 'check_in_lat', 'check_in_lng',
    'check_in_distance', 'check_in_accuracy', 'check_in_status', 'check_out_at',
    'check_out_lat', 'check_out_lng', 'check_out_distance', 'check_out_accuracy',
    'source', 'note',
])]
class Attendance extends Model
{
    /** @use HasFactory<AttendanceFactory> */
    use HasFactory;

    protected function casts(): array
    {
        return [
            'date' => 'date',
            'check_in_at' => 'datetime',
            'check_out_at' => 'datetime',
            'check_in_status' => AttendanceStatus::class,
            'check_in_distance' => 'integer',
            'check_in_accuracy' => 'integer',
            'check_out_distance' => 'integer',
            'check_out_accuracy' => 'integer',
        ];
    }

    /** @return BelongsTo<Placement, $this> */
    public function placement(): BelongsTo
    {
        return $this->belongsTo(Placement::class);
    }
}
