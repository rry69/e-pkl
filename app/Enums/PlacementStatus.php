<?php

namespace App\Enums;

enum PlacementStatus: string
{
    case Diajukan = 'diajukan';
    case Aktif = 'aktif';
    case Ditolak = 'ditolak';
    case Ditarik = 'ditarik';
    case Selesai = 'selesai';

    public function label(): string
    {
        return match ($this) {
            self::Diajukan => 'Diajukan',
            self::Aktif => 'Aktif',
            self::Ditolak => 'Ditolak',
            self::Ditarik => 'Ditarik',
            self::Selesai => 'Selesai',
        };
    }

    public function badgeVariant(): string
    {
        return match ($this) {
            self::Aktif, self::Selesai => 'active',
            self::Diajukan => 'warning',
            self::Ditolak, self::Ditarik => 'inactive',
        };
    }
}
