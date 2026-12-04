<?php

namespace App\Http\Controllers;

use App\Actions\Students\CreateStudent;
use App\Exports\StudentTemplateExport;
use App\Http\Requests\Students\ImportStudentRequest;
use App\Http\Requests\Students\ManualImportStudentRequest;
use App\Imports\StudentsImport;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Maatwebsite\Excel\Facades\Excel;
use Symfony\Component\HttpFoundation\BinaryFileResponse;

class StudentImportController extends Controller
{
    /**
     * Import now lives in a modal on the students index page.
     */
    public function show(Request $request): RedirectResponse
    {
        abort_unless($request->user()?->can('students.manage'), 403);

        return to_route('students.index');
    }

    public function store(ImportStudentRequest $request, CreateStudent $createStudentAction): RedirectResponse
    {
        $academicYearId = (int) $request->input('academic_year_id');
        $file = $request->file('file');

        abort_unless($file !== null, 422, 'File tidak valid.');

        $import = new StudentsImport($academicYearId, $createStudentAction);
        Excel::import($import, $file);

        return $this->finishImport($request, $import->getResult());
    }

    public function storeManual(ManualImportStudentRequest $request, CreateStudent $createStudentAction): RedirectResponse
    {
        $import = new StudentsImport(
            (int) $request->input('academic_year_id'),
            $createStudentAction
        );

        $import->collection(
            collect($request->rows())->map(fn (array $row) => collect($row))
        );

        return $this->finishImport($request, $import->getResult());
    }

    public function downloadTemplate(Request $request): BinaryFileResponse
    {
        abort_unless($request->user()?->can('students.manage'), 403);

        return Excel::download(new StudentTemplateExport, 'template-peserta.xlsx');
    }

    /**
     * @param  array{total_processed: int, success_count: int, failed_count: int, failures: array<int, array{row: int, nisn: ?string, name: ?string, errors: array<int, string>}>}  $result
     */
    private function finishImport(Request $request, array $result): RedirectResponse
    {
        $request->session()->flash('import_result', $result);
        Inertia::flash('import_result', $result);

        if ($result['failed_count'] === 0) {
            Inertia::flash('toast', [
                'type' => 'success',
                'message' => "Berhasil mengimpor {$result['success_count']} peserta.",
            ]);
        } else {
            Inertia::flash('toast', [
                'type' => 'warning',
                'message' => "Import selesai: {$result['success_count']} berhasil, {$result['failed_count']} gagal.",
            ]);
        }

        return back(fallback: route('students.index'));
    }
}
