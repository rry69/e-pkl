<?php

namespace App\Enums;

enum DocumentType: string
{
    case SuratPengantar = 'surat_pengantar';
    case SuratSelesai = 'surat_selesai';
    case Sertifikat = 'sertifikat';

    public function label(): string
    {
        return match ($this) {
            self::SuratPengantar => 'Surat Pengantar PKL',
            self::SuratSelesai => 'Surat Keterangan Selesai PKL',
            self::Sertifikat => 'Sertifikat PKL',
        };
    }

    /** Segment used in the document number, e.g. PKL-SP. */
    public function code(): string
    {
        return match ($this) {
            self::SuratPengantar => 'SP',
            self::SuratSelesai => 'SK',
            self::Sertifikat => 'SERT',
        };
    }
}
