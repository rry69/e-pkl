<?php

namespace App\Enums;

enum LeaveType: string
{
    case Izin = 'izin';
    case Sakit = 'sakit';

    public function label(): string
    {
        return match ($this) {
            self::Izin => 'Izin',
            self::Sakit => 'Sakit',
        };
    }

    public function badgeVariant(): string
    {
        return match ($this) {
            self::Izin, self::Sakit => 'active',
        };
    }
}
