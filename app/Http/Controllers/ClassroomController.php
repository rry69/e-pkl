<?php

namespace App\Http\Controllers;

use App\Http\Requests\Classrooms\StoreClassroomRequest;
use App\Http\Requests\Classrooms\UpdateClassroomRequest;
use App\Models\Classroom;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class ClassroomController extends Controller
{
    public function index(Request $request): Response
    {
        abort_unless($request->user()?->can('classes.manage'), 403);

        $classrooms = Classroom::query()
            ->withCount('students')
            ->orderBy('name')
            ->get();

        return Inertia::render('classrooms/index', [
            'classrooms' => $classrooms,
        ]);
    }

    public function store(StoreClassroomRequest $request): RedirectResponse
    {
        Classroom::create($request->validated());

        return redirect()->route('classrooms.index')
            ->with('success', 'Kelas berhasil ditambahkan.');
    }

    public function update(UpdateClassroomRequest $request, Classroom $classroom): RedirectResponse
    {
        $classroom->update($request->validated());

        return redirect()->route('classrooms.index')
            ->with('success', 'Kelas berhasil diperbarui.');
    }

    public function destroy(Request $request, Classroom $classroom): RedirectResponse
    {
        abort_unless($request->user()?->can('classes.manage'), 403);

        if ($classroom->students()->exists()) {
            return redirect()->route('classrooms.index')
                ->with('error', 'Kelas tidak dapat dihapus karena sudah memiliki data peserta.');
        }

        $classroom->delete();

        return redirect()->route('classrooms.index')
            ->with('success', 'Kelas berhasil dihapus.');
    }
}
