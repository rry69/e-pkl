<?php

namespace App\Support;

use App\Models\AcademicYear;
use App\Models\Placement;

/**
 * Archived academic years are read-only for attendance, journal, and assessment writes.
 * Admin must reopen the year through the protected archive action first.
 */
final class ArchiveGuard
{
    public static function ensureOpen(Placement $placement): void
    {
        abort_if(
            $placement->academicYear?->isArchived() === true,
            422,
            'Tahun ajaran sudah diarsipkan. Data absensi, jurnal, dan penilaian bersifat read-only.',
        );
    }

    public static function ensureYearOpen(AcademicYear $academicYear): void
    {
        abort_if(
            $academicYear->isArchived(),
            422,
            'Tahun ajaran sudah diarsipkan. Data absensi, jurnal, dan penilaian bersifat read-only.',
        );
    }
}
