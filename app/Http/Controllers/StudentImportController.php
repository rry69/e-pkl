<?php

namespace App\Http\Controllers;

use App\Actions\Students\CreateStudent;
use App\Exports\StudentTemplateExport;
use App\Http\Requests\Students\ImportStudentRequest;
use App\Imports\StudentsImport;
use App\Models\AcademicYear;
use App\Models\Classroom;
use App\Models\Major;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;
use Maatwebsite\Excel\Facades\Excel;
use Symfony\Component\HttpFoundation\BinaryFileResponse;

class StudentImportController extends Controller
{
    public function show(Request $request): Response
    {
        abort_unless($request->user()?->can('students.manage'), 403);

        $activeYear = AcademicYear::where('is_active', true)->first();

        return Inertia::render('students/import', [
            'academicYears' => AcademicYear::orderBy('name')->get(['id', 'name', 'is_active']),
            'classrooms' => Classroom::where('is_active', true)->orderBy('name')->get(['id', 'name']),
            'majors' => Major::where('is_active', true)->orderBy('name')->get(['id', 'name']),
            'defaultAcademicYearId' => $activeYear?->id,
            'importResult' => $request->session()->get('import_result'),
        ]);
    }

    public function store(ImportStudentRequest $request, CreateStudent $createStudentAction): RedirectResponse
    {
        $academicYearId = (int) $request->input('academic_year_id');
        $file = $request->file('file');

        abort_unless($file !== null, 422, 'File tidak valid.');

        $import = new StudentsImport($academicYearId, $createStudentAction);
        Excel::import($import, $file);

        $result = $import->getResult();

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

        return to_route('students.import');
    }

    public function downloadTemplate(Request $request): BinaryFileResponse
    {
        abort_unless($request->user()?->can('students.manage'), 403);

        return Excel::download(new StudentTemplateExport, 'template-peserta.xlsx');
    }
}
