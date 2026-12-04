<?php

namespace App\Models;

use App\Enums\AttendanceStatus;
use Database\Factories\AttendanceFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Carbon;

/**
 * @property int $id
 * @property int $placement_id
 * @property Carbon $date
 * @property Carbon|null $check_in_at
 * @property float|null $check_in_lat
 * @property float|null $check_in_lng
 * @property int|null $check_in_distance
 * @property int|null $check_in_accuracy
 * @property AttendanceStatus $check_in_status
 * @property Carbon|null $check_out_at
 * @property float|null $check_out_lat
 * @property float|null $check_out_lng
 * @property int|null $check_out_distance
 * @property int|null $check_out_accuracy
 * @property string $source
 * @property string|null $note
 * @property Carbon|null $created_at
 * @property Carbon|null $updated_at
 * @property-read Placement $placement
 */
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

    public function setDateAttribute(mixed $value): void
    {
        $this->attributes['date'] = Carbon::parse($value)->format('Y-m-d');
    }

    /** @return BelongsTo<Placement, $this> */
    public function placement(): BelongsTo
    {
        return $this->belongsTo(Placement::class);
    }
}
