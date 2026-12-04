<?php

namespace App\Enums;

enum DailyStatus: string
{
    case Hadir = 'hadir';
    case Terlambat = 'terlambat';
    case Izin = 'izin';
    case Sakit = 'sakit';
    case LuarRadius = 'luar_radius';
    case PerluKoreksi = 'perlu_koreksi';
    case Alpha = 'alpha';
    case BelumCheckIn = 'belum_checkin';
    case Libur = 'libur';
    case DiLuarPeriode = 'di_luar_periode';

    public function label(): string
    {
        return match ($this) {
            self::Hadir => 'Hadir',
            self::Terlambat => 'Terlambat',
            self::Izin => 'Izin',
            self::Sakit => 'Sakit',
            self::LuarRadius => 'Luar Radius',
            self::PerluKoreksi => 'Perlu Koreksi',
            self::Alpha => 'Alpha',
            self::BelumCheckIn => 'Belum Check-in',
            self::Libur => 'Libur',
            self::DiLuarPeriode => 'Di Luar Periode',
        };
    }

    public function badgeVariant(): string
    {
        return match ($this) {
            self::Hadir, self::Izin, self::Sakit, self::Libur => 'active',
            self::Terlambat, self::BelumCheckIn => 'warning',
            self::LuarRadius, self::PerluKoreksi, self::Alpha, self::DiLuarPeriode => 'inactive',
        };
    }

    public function countsAsPresent(): bool
    {
        return in_array($this, [self::Hadir, self::Terlambat, self::Izin, self::Sakit], true);
    }

    public function countsAsAlpha(): bool
    {
        return in_array($this, [self::Alpha, self::LuarRadius, self::PerluKoreksi], true);
    }
}
