<?php

namespace App\Http\Controllers;

use App\Actions\Students\CreateStudent;
use App\Actions\Students\UpdateStudent;
use App\Http\Requests\Students\StoreStudentRequest;
use App\Http\Requests\Students\UpdateStudentRequest;
use App\Models\AcademicYear;
use App\Models\Classroom;
use App\Models\Major;
use App\Models\Placement;
use App\Models\Student;
use App\Support\Notifier;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Inertia\Inertia;
use Inertia\Response;

class StudentController extends Controller
{
    public function index(Request $request): Response
    {
        abort_unless($request->user()?->can('students.view'), 403);

        $query = Student::query()
            ->select(['id', 'user_id', 'academic_year_id', 'classroom_id', 'major_id', 'nisn', 'nis', 'name', 'gender', 'phone'])
            ->with([
                'academicYear:id,name,is_active',
                'classroom:id,name',
                'major:id,name',
                'user:id,username,email,is_active,must_change_password,profile_photo_path',
                'placements' => fn ($q) => $q->select('id', 'student_id', 'place_id', 'teacher_id', 'supervisor_id', 'status', 'start_date', 'end_date')
                    ->with(['place:id,name', 'teacher:id,name', 'supervisor:id,name'])
                    ->latest('id'),
            ])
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

        if ($placementStatus = $request->input('placement_status')) {
            if ($placementStatus === 'belum_ditempatkan') {
                $query->whereDoesntHave('placements', fn ($q) => $q->whereIn('status', ['diajukan', 'aktif', 'selesai']));
            } elseif (in_array($placementStatus, ['aktif', 'diajukan', 'selesai'], true)) {
                $query->whereHas('placements', fn ($q) => $q->where('status', $placementStatus));
            } elseif ($placementStatus === 'ditolak') {
                $query->whereHas('placements', fn ($q) => $q->whereIn('status', ['ditolak', 'ditarik']));
            }
        }

        $students = $query->paginate(15)->withQueryString();

        $students->through(function ($student) {
            $student->setAttribute('avatar', $student->user?->profile_photo_path ? Storage::disk('public')->url($student->user->profile_photo_path) : null);

            return $student;
        });

        $activeYearId = AcademicYear::where('is_active', true)->value('id');
        $targetYearId = $academicYearId ?: $activeYearId;

        return Inertia::render('students/index', [
            'students' => $students,
            'stats' => function () use ($targetYearId) {
                $counts = [
                    'diajukan' => Student::query()
                        ->when($targetYearId, fn ($q) => $q->where('academic_year_id', $targetYearId))
                        ->whereHas('placements', fn ($q) => $q->where('status', 'diajukan'))
                        ->count(),
                    'aktif' => Student::query()
                        ->when($targetYearId, fn ($q) => $q->where('academic_year_id', $targetYearId))
                        ->whereHas('placements', fn ($q) => $q->where('status', 'aktif'))
                        ->count(),
                    'selesai' => Student::query()
                        ->when($targetYearId, fn ($q) => $q->where('academic_year_id', $targetYearId))
                        ->whereHas('placements', fn ($q) => $q->where('status', 'selesai'))
                        ->count(),
                    'belum_ditempatkan' => Student::query()
                        ->when($targetYearId, fn ($q) => $q->where('academic_year_id', $targetYearId))
                        ->whereDoesntHave('placements', fn ($q) => $q->whereIn('status', ['diajukan', 'aktif', 'selesai']))
                        ->count(),
                ];

                $months = collect(range(0, 5))->map(fn ($i) => now()->subMonths(5 - $i)->format('Y-m'));

                $recentPlacements = Placement::query()
                    ->when($targetYearId, fn ($q) => $q->where('academic_year_id', $targetYearId))
                    ->where('created_at', '>=', now()->subMonths(5)->startOfMonth())
                    ->get(['status', 'created_at']);

                $trendPlacement = fn (string $status) => $months
                    ->map(fn ($month) => $recentPlacements
                        ->filter(fn ($row) => ($row->status instanceof \BackedEnum ? $row->status->value : (string) $row->status) === $status && $row->created_at?->format('Y-m') === $month)
                        ->count())
                    ->all();

                $recentStudents = Student::query()
                    ->when($targetYearId, fn ($q) => $q->where('academic_year_id', $targetYearId))
                    ->where('created_at', '>=', now()->subMonths(5)->startOfMonth())
                    ->get(['created_at']);

                $trendBelum = $months
                    ->map(fn ($month) => $recentStudents
                        ->filter(fn ($row) => $row->created_at?->format('Y-m') === $month)
                        ->count())
                    ->all();

                return [
                    'belum_ditempatkan' => (int) $counts['belum_ditempatkan'],
                    'diajukan' => (int) $counts['diajukan'],
                    'aktif' => (int) $counts['aktif'],
                    'selesai' => (int) $counts['selesai'],
                    'trends' => [
                        'belum_ditempatkan' => $trendBelum,
                        'diajukan' => $trendPlacement('diajukan'),
                        'aktif' => $trendPlacement('aktif'),
                        'selesai' => $trendPlacement('selesai'),
                    ],
                ];
            },
            'filters' => [
                'search' => $request->input('search', ''),
                'academic_year_id' => $request->input('academic_year_id', ''),
                'classroom_id' => $request->input('classroom_id', ''),
                'major_id' => $request->input('major_id', ''),
                'placement_status' => $request->input('placement_status', ''),
            ],
            // Filter option lists are closures: partial reloads skip them (the client
            // keeps the copies from the initial load) instead of re-querying per keystroke.
            'academicYears' => fn () => AcademicYear::select('id', 'name', 'is_active')->orderBy('name')->get(),
            'classrooms' => fn () => Classroom::select('id', 'name', 'is_active')->orderBy('name')->get(),
            'majors' => fn () => Major::select('id', 'name', 'is_active')->orderBy('name')->get(),
            'defaultAcademicYearId' => fn () => $academicYearId ?: AcademicYear::where('is_active', true)->value('id'),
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
