<?php

namespace App\Enums;

enum ApprovalStatus: string
{
    case Diajukan = 'diajukan';
    case Disetujui = 'disetujui';
    case Ditolak = 'ditolak';

    public function label(): string
    {
        return match ($this) {
            self::Diajukan => 'Diajukan',
            self::Disetujui => 'Disetujui',
            self::Ditolak => 'Ditolak',
        };
    }

    public function badgeVariant(): string
    {
        return match ($this) {
            self::Diajukan => 'warning',
            self::Disetujui => 'active',
            self::Ditolak => 'inactive',
        };
    }
}
