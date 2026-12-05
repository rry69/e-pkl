<?php

namespace App\Enums;

enum AssessmentComponent: string
{
    case Lapangan = 'lapangan';
    case Sekolah = 'sekolah';

    public function label(): string
    {
        return match ($this) {
            self::Lapangan => 'Pembimbing Lapangan',
            self::Sekolah => 'Guru Pembimbing',
        };
    }

    public function defaultName(): string
    {
        return match ($this) {
            self::Lapangan => 'Nilai Lapangan',
            self::Sekolah => 'Nilai Sekolah',
        };
    }

    public function defaultWeight(): int
    {
        return match ($this) {
            self::Lapangan => 60,
            self::Sekolah => 40,
        };
    }
}
