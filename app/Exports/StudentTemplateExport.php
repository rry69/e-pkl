<?php

namespace App\Exports;

use Maatwebsite\Excel\Concerns\FromArray;
use Maatwebsite\Excel\Concerns\WithHeadings;
use Maatwebsite\Excel\Concerns\WithStyles;
use PhpOffice\PhpSpreadsheet\Worksheet\Worksheet;

class StudentTemplateExport implements FromArray, WithHeadings, WithStyles
{
    /**
     * @return array<int, string>
     */
    public function headings(): array
    {
        return [
            'nisn',
            'nis',
            'nama',
            'jenis_kelamin',
            'kelas',
            'jurusan',
            'no_hp',
        ];
    }

    /**
     * @return array<int, array<int, string>>
     */
    public function array(): array
    {
        return [
            [
                '0051234501',
                '21221001',
                'Ahmad Fauzi',
                'L',
                'XII RPL 1',
                'Rekayasa Perangkat Lunak',
                '081234567801',
            ],
            [
                '0051234502',
                '21221002',
                'Nur Aini',
                'P',
                'XII RPL 1',
                'Rekayasa Perangkat Lunak',
                '081234567802',
            ],
        ];
    }

    public function styles(Worksheet $sheet): array
    {
        return [
            1 => ['font' => ['bold' => true]],
        ];
    }
}
