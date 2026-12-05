<?php

namespace App\Models;

use App\Support\PklSettings;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Carbon;

/**
 * @property string $key
 * @property string|null $value
 * @property Carbon|null $created_at
 * @property Carbon|null $updated_at
 */
#[Fillable(['key', 'value'])]
class Setting extends Model
{
    protected $primaryKey = 'key';

    public $incrementing = false;

    protected $keyType = 'string';

    public static function get(string $key, mixed $default = null): mixed
    {
        $setting = static::find($key);

        if (! $setting) {
            // Default built-in settings
            if ($key === 'auto_deactivate_previous_academic_year') {
                return true;
            }

            return $default;
        }

        $decoded = json_decode((string) $setting->value, true);

        return $decoded !== null ? $decoded : $setting->value;
    }

    public static function set(string $key, mixed $value): void
    {
        $encoded = is_string($value) ? $value : json_encode($value);

        static::updateOrCreate(
            ['key' => $key],
            ['value' => $encoded]
        );

        PklSettings::forget();
    }
}
