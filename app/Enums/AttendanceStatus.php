<?php

namespace App\Enums;

enum AttendanceStatus: string
{
    case Hadir = 'hadir';
    case Terlambat = 'terlambat';
    case LuarRadius = 'luar_radius';
    case PerluKoreksi = 'perlu_koreksi';

    public function label(): string
    {
        return match ($this) {
            self::Hadir => 'Hadir',
            self::Terlambat => 'Terlambat',
            self::LuarRadius => 'Luar Radius',
            self::PerluKoreksi => 'Perlu Koreksi',
        };
    }

    public function badgeVariant(): string
    {
        return match ($this) {
            self::Hadir => 'active',
            self::Terlambat => 'warning',
            self::LuarRadius, self::PerluKoreksi => 'inactive',
        };
    }
}
