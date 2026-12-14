<?php

namespace App\Http\Controllers;

use App\Enums\AttendanceStatus;
use App\Enums\JournalStatus;
use App\Enums\Permission as PermissionEnum;
use App\Exports\AttendanceExport;
use App\Exports\JournalExport;
use App\Exports\RecapWorkbookExport;
use App\Http\Requests\Exports\ExportRecapRequest;
use App\Models\AcademicYear;
use App\Models\Classroom;
use App\Models\Major;
use App\Models\Place;
use App\Models\Student;
use App\Support\RecapExportData;
use Dompdf\Dompdf;
use Dompdf\Options;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Support\Carbon;
use Inertia\Inertia;
use Maatwebsite\Excel\Facades\Excel;
use Symfony\Component\HttpFoundation\BinaryFileResponse;

final class ExportController extends Controller
{
    private const ATTENDANCE_HEADINGS = [
        'No', 'NISN', 'Nama', 'Kelas', 'Jurusan', 'Tempat PKL', 'Guru Pembimbing',
        'Pembimbing Lapangan', 'Tanggal', 'Jam Masuk', 'Jam Pulang', 'Status Kehadiran',
        'Jarak Masuk (m)', 'Akurasi Masuk (m)', 'Jarak Pulang (m)', 'Akurasi Pulang (m)',
        'Sumber', 'Catatan',
    ];

    private const JOURNAL_HEADINGS = [
        'No', 'NISN', 'Nama', 'Kelas', 'Jurusan', 'Tempat PKL', 'Tanggal',
        'Judul', 'Status Validasi', 'Catatan Review', 'Validator', 'Waktu Validasi',
    ];

    public function index(Request $request): RedirectResponse
    {
        $user = $request->user();
        abort_unless(
            $user?->can(PermissionEnum::ExportsView->value) || $user?->can(PermissionEnum::ReportsView->value),
            403,
        );

        return redirect()->route('reports.index', $request->query());
    }

    public function download(ExportRecapRequest $request): BinaryFileResponse|RedirectResponse
    {
        $user = $request->user();
        abort_unless($user !== null, 403);

        $filters = $request->validated();
        $types = $filters['types'] ?? ['attendance', 'journal'];
        $placements = RecapExportData::placements($user, $filters)->get();

        $attendance = in_array('attendance', $types, true) ? RecapExportData::attendance($placements, $filters) : null;
        $journals = in_array('journal', $types, true) ? RecapExportData::journals($placements, $filters) : null;

        if (($attendance['rows'] ?? []) === [] && ($journals['rows'] ?? []) === []) {
            return $this->emptyResultRedirect($filters);
        }

        $meta = [
            ['Rekap PKL'],
            ['Periode', $this->periodLabel($filters)],
            ['Filter', $this->filterLabel($filters)],
            ['Dicetak', Carbon::now('Asia/Jakarta')->format('d/m/Y H:i')],
            [],
        ];

        $sheets = [];

        if ($attendance !== null) {
            $rows = $meta;
            $rows[] = self::ATTENDANCE_HEADINGS;

            if ($attendance['rows'] === []) {
                $rows[] = ['Tidak ada data absensi pada filter ini.'];
            } else {
                array_push($rows, ...$attendance['rows']);
                $rows[] = [];
                $rows[] = ['Total baris', $attendance['totals']['total']];
                $rows[] = [
                    'Hadir', $attendance['totals'][AttendanceStatus::Hadir->value],
                    'Terlambat', $attendance['totals'][AttendanceStatus::Terlambat->value],
                    'Luar Radius', $attendance['totals'][AttendanceStatus::LuarRadius->value],
                    'Perlu Koreksi', $attendance['totals'][AttendanceStatus::PerluKoreksi->value],
                ];
            }

            $sheets[] = new AttendanceExport($rows, 'Absensi');
        }

        if ($journals !== null) {
            $rows = $meta;
            $rows[] = self::JOURNAL_HEADINGS;

            if ($journals['rows'] === []) {
                $rows[] = ['Tidak ada data jurnal pada filter ini.'];
            } else {
                array_push($rows, ...$journals['rows']);
                $rows[] = [];
                $rows[] = ['Total baris', $journals['totals']['total']];
                $rows[] = [
                    'Divalidasi', $journals['totals'][JournalStatus::Divalidasi->value],
                    'Menunggu', $journals['totals'][JournalStatus::Menunggu->value],
                    'Ditolak', $journals['totals'][JournalStatus::Ditolak->value],
                ];
            }

            $sheets[] = new JournalExport($rows, 'Jurnal');
        }

        $fileName = 'rekap-pkl-'.Carbon::now('Asia/Jakarta')->format('Ymd-His').'.xlsx';

        return Excel::download(new RecapWorkbookExport($sheets), $fileName);
    }

    public function downloadPdf(ExportRecapRequest $request): Response|RedirectResponse
    {
        $user = $request->user();
        abort_unless($user !== null, 403);

        $filters = $request->validated();
        $types = $filters['types'] ?? ['attendance', 'journal'];
        $placements = RecapExportData::placements($user, $filters)->get();

        $attendance = in_array('attendance', $types, true) ? RecapExportData::attendance($placements, $filters) : null;
        $journals = in_array('journal', $types, true) ? RecapExportData::journals($placements, $filters) : null;

        if (($attendance['rows'] ?? []) === [] && ($journals['rows'] ?? []) === []) {
            return $this->emptyResultRedirect($filters);
        }

        $html = view('exports.recap-pdf', [
            'period' => $this->periodLabel($filters),
            'filter' => $this->filterLabel($filters),
            'printed_at' => Carbon::now('Asia/Jakarta')->format('d/m/Y H:i'),
            'attendance' => $attendance,
            'journals' => $journals,
            'attendance_headings' => self::ATTENDANCE_HEADINGS,
            'journal_headings' => self::JOURNAL_HEADINGS,
            'attendance_summary' => $attendance === null ? null : [
                'Total baris: '.$attendance['totals']['total'],
                'Hadir: '.$attendance['totals'][AttendanceStatus::Hadir->value]
                    .' · Terlambat: '.$attendance['totals'][AttendanceStatus::Terlambat->value]
                    .' · Luar Radius: '.$attendance['totals'][AttendanceStatus::LuarRadius->value]
                    .' · Perlu Koreksi: '.$attendance['totals'][AttendanceStatus::PerluKoreksi->value],
            ],
            'journal_summary' => $journals === null ? null : [
                'Total baris: '.$journals['totals']['total'],
                'Divalidasi: '.$journals['totals'][JournalStatus::Divalidasi->value]
                    .' · Menunggu: '.$journals['totals'][JournalStatus::Menunggu->value]
                    .' · Ditolak: '.$journals['totals'][JournalStatus::Ditolak->value],
            ],
        ])->render();

        $options = new Options;
        $options->set('defaultFont', 'DejaVu Sans');
        $options->set('isHtml5ParserEnabled', true);

        $dompdf = new Dompdf($options);
        $dompdf->loadHtml($html);
        $dompdf->setPaper('A4', 'landscape');
        $dompdf->render();

        $fileName = 'rekap-pkl-'.Carbon::now('Asia/Jakarta')->format('Ymd-His').'.pdf';

        return response($dompdf->output(), 200, [
            'Content-Type' => 'application/pdf',
            'Content-Disposition' => 'attachment; filename="'.$fileName.'"',
        ]);
    }

    /** @param  array<string, mixed>  $filters */
    private function emptyResultRedirect(array $filters): RedirectResponse
    {
        Inertia::flash('toast', [
            'type' => 'warning',
            'message' => 'Tidak ada data pada filter tersebut. File tidak dibuat.',
        ]);

        return to_route('reports.index', collect($filters)->except('types')->all());
    }

    /**
     * @param  array<string, mixed>  $filters
     */
    private function periodLabel(array $filters): string
    {
        $start = $filters['start_date'] ?? null;
        $end = $filters['end_date'] ?? null;

        if ($start === null && $end === null) {
            return 'Semua tanggal';
        }

        return ($start ?? 'awal').' s/d '.($end ?? 'akhir');
    }

    /**
     * @param  array<string, mixed>  $filters
     */
    private function filterLabel(array $filters): string
    {
        $parts = [];

        if (! empty($filters['academic_year_id'])) {
            $parts[] = 'Tahun ajaran: '.(AcademicYear::whereKey($filters['academic_year_id'])->value('name') ?? '-');
        }
        if (! empty($filters['classroom_id'])) {
            $parts[] = 'Kelas: '.(Classroom::whereKey($filters['classroom_id'])->value('name') ?? '-');
        }
        if (! empty($filters['major_id'])) {
            $parts[] = 'Jurusan: '.(Major::whereKey($filters['major_id'])->value('name') ?? '-');
        }
        if (! empty($filters['place_id'])) {
            $parts[] = 'Tempat: '.(Place::whereKey($filters['place_id'])->value('name') ?? '-');
        }
        if (! empty($filters['student_id'])) {
            $parts[] = 'Peserta: '.(Student::whereKey($filters['student_id'])->value('name') ?? '-');
        }
        if (! empty($filters['attendance_status'])) {
            $parts[] = 'Status absensi: '.AttendanceStatus::from($filters['attendance_status'])->label();
        }
        if (! empty($filters['journal_status'])) {
            $parts[] = 'Status jurnal: '.JournalStatus::from($filters['journal_status'])->label();
        }

        return $parts === [] ? 'Semua data dalam wewenang' : implode('; ', $parts);
    }
}
