<?php

namespace App\Http\Controllers;

use App\Actions\Students\CreateStudent;
use App\Actions\Students\UpdateStudent;
use App\Http\Requests\Students\StoreStudentRequest;
use App\Http\Requests\Students\UpdateStudentRequest;
use App\Models\AcademicYear;
use App\Models\Classroom;
use App\Models\Major;
use App\Models\Student;
use App\Support\Notifier;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;
use Inertia\Inertia;
use Inertia\Response;

class StudentController extends Controller
{
    public function index(Request $request): Response
    {
        abort_unless($request->user()?->can('students.view'), 403);

        $query = Student::query()
            ->with(['academicYear:id,name,is_active', 'classroom:id,name', 'major:id,name', 'user:id,username,email,is_active,must_change_password'])
            ->latest('id');

        if ($search = $request->input('search')) {
            $query->where(function ($q) use ($search) {
                $q->where('name', 'like', "%{$search}%")
                    ->orWhere('nisn', 'like', "%{$search}%")
                    ->orWhere('nis', 'like', "%{$search}%");
            });
        }

        if ($academicYearId = $request->input('academic_year_id')) {
            $query->where('academic_year_id', $academicYearId);
        }

        if ($classroomId = $request->input('classroom_id')) {
            $query->where('classroom_id', $classroomId);
        }

        if ($majorId = $request->input('major_id')) {
            $query->where('major_id', $majorId);
        }

        $students = $query->paginate(15)->withQueryString();

        return Inertia::render('students/index', [
            'students' => $students,
            'filters' => [
                'search' => $request->input('search', ''),
                'academic_year_id' => $request->input('academic_year_id', ''),
                'classroom_id' => $request->input('classroom_id', ''),
                'major_id' => $request->input('major_id', ''),
            ],
            'academicYears' => AcademicYear::select('id', 'name', 'is_active')->orderBy('name')->get(),
            'classrooms' => Classroom::select('id', 'name', 'is_active')->orderBy('name')->get(),
            'majors' => Major::select('id', 'name', 'is_active')->orderBy('name')->get(),
            'defaultAcademicYearId' => $academicYearId ?: AcademicYear::where('is_active', true)->value('id'),
            'importResult' => $request->session()->get('import_result'),
            'can' => [
                'manage' => (bool) $request->user()->can('students.manage'),
            ],
        ]);
    }

    public function create(Request $request): Response
    {
        abort_unless($request->user()?->can('students.manage'), 403);

        $activeYear = AcademicYear::where('is_active', true)->first();

        return Inertia::render('students/create', [
            'academicYears' => AcademicYear::orderBy('name')->get(['id', 'name', 'is_active']),
            'classrooms' => Classroom::where('is_active', true)->orderBy('name')->get(['id', 'name']),
            'majors' => Major::where('is_active', true)->orderBy('name')->get(['id', 'name']),
            'defaultAcademicYearId' => $activeYear?->id,
        ]);
    }

    public function store(StoreStudentRequest $request, CreateStudent $action): RedirectResponse
    {
        $result = $action->handle($request->validated());

        $request->session()->flash('generated_password', [
            'username' => $result['student']->nisn,
            'password' => $result['password'],
        ]);

        Inertia::flash('generated_password', [
            'username' => $result['student']->nisn,
            'password' => $result['password'],
        ]);

        Inertia::flash('toast', [
            'type' => 'success',
            'message' => 'Peserta berhasil ditambahkan. Kredensial akun telah dibuat.',
        ]);

        return to_route('students.index');
    }

    public function edit(Request $request, Student $student): Response
    {
        abort_unless($request->user()?->can('students.manage'), 403);

        $student->load(['user:id,username,is_active']);

        return Inertia::render('students/edit', [
            'student' => [
                'id' => $student->id,
                'name' => $student->name,
                'nisn' => $student->nisn,
                'nis' => $student->nis,
                'gender' => $student->gender,
                'phone' => $student->phone,
                'academic_year_id' => $student->academic_year_id,
                'classroom_id' => $student->classroom_id,
                'major_id' => $student->major_id,
                'is_active' => (bool) $student->user->is_active,
            ],
            'academicYears' => AcademicYear::orderBy('name')->get(['id', 'name', 'is_active']),
            'classrooms' => Classroom::orderBy('name')->get(['id', 'name', 'is_active']),
            'majors' => Major::orderBy('name')->get(['id', 'name', 'is_active']),
        ]);
    }

    public function update(UpdateStudentRequest $request, Student $student, UpdateStudent $action): RedirectResponse
    {
        $action->handle($student, $request->validated());

        Inertia::flash('toast', [
            'type' => 'success',
            'message' => 'Data peserta berhasil diperbarui.',
        ]);

        return to_route('students.index');
    }

    public function destroy(Request $request, Student $student): RedirectResponse
    {
        abort_unless($request->user()?->can('students.manage'), 403);

        DB::transaction(function () use ($student) {
            $user = $student->user;
            $student->delete();
            $user->delete();
        });

        Inertia::flash('toast', [
            'type' => 'success',
            'message' => 'Peserta dan akun login terkait berhasil dihapus.',
        ]);

        return to_route('students.index');
    }

    public function resetPassword(Request $request, Student $student): RedirectResponse
    {
        abort_unless($request->user()?->can('students.manage'), 403);

        $plainPassword = Str::password(10, letters: true, numbers: true, symbols: false);

        $user = $student->user;

        $user->forceFill([
            'password' => Hash::make($plainPassword),
            'must_change_password' => true,
            'remember_token' => null,
        ])->save();

        DB::table(config('session.table', 'sessions'))
            ->where('user_id', $user->id)
            ->delete();

        if ($user->is_active) {
            Notifier::send(
                $user,
                'password_reset',
                'Password akun direset admin',
                'Password akun Anda telah direset oleh admin. Segera perbarui password setelah login.',
                '/settings/security',
                "password-reset:{$user->id}:".now()->format('YmdHisu'),
                $user->id,
            );
        }

        $request->session()->flash('generated_password', [
            'username' => $user->username,
            'password' => $plainPassword,
        ]);

        Inertia::flash('generated_password', [
            'username' => $user->username,
            'password' => $plainPassword,
        ]);

        Inertia::flash('toast', [
            'type' => 'success',
            'message' => 'Password peserta berhasil direset.',
        ]);

        return back(fallback: route('students.index'));
    }
}
