<?php

namespace App\Exports;

use Maatwebsite\Excel\Concerns\Export;
use Maatwebsite\Excel\Concerns\WithMultipleSheets;

class RecapWorkbookExport implements Export, WithMultipleSheets
{
    /**
     * @param  array<int, object>  $sheets
     */
    public function __construct(private readonly array $sheets) {}

    /**
     * @return array<int, object>
     */
    public function sheets(): array
    {
        return $this->sheets;
    }
}
