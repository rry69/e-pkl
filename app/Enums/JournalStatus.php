<?php

namespace App\Enums;

enum JournalStatus: string
{
    case Menunggu = 'menunggu';
    case Divalidasi = 'divalidasi';
    case Ditolak = 'ditolak';

    public function label(): string
    {
        return match ($this) {
            self::Menunggu => 'Menunggu',
            self::Divalidasi => 'Divalidasi',
            self::Ditolak => 'Ditolak',
        };
    }

    public function badgeVariant(): string
    {
        return match ($this) {
            self::Menunggu => 'warning',
            self::Divalidasi => 'active',
            self::Ditolak => 'inactive',
        };
    }
}
