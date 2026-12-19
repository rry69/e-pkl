<?php

namespace App\Http\Controllers;

use App\Http\Requests\Classrooms\StoreClassroomRequest;
use App\Http\Requests\Classrooms\UpdateClassroomRequest;
use App\Models\Classroom;
use App\Models\MasterDataAudit;
use Illuminate\Database\QueryException;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class ClassroomController extends Controller
{
    public function index(Request $request): Response
    {
        abort_unless($request->user()?->can('classes.view') || $request->user()?->can('classes.manage'), 403);

        $classrooms = Classroom::query()
            ->withCount('students')
            ->orderBy('name')
            ->get();

        return Inertia::render('classrooms/index', [
            'classrooms' => $classrooms,
            'can' => [
                'manage' => (bool) $request->user()->can('classes.manage'),
            ],
        ]);
    }

    public function store(StoreClassroomRequest $request): RedirectResponse
    {
        $classroom = Classroom::create($request->validated());

        MasterDataAudit::record('classroom', $classroom->id, $request->user()?->id, 'create', [], $classroom->only(['name', 'is_active']));

        return redirect()->route('classrooms.index')
            ->with('success', 'Kelas berhasil ditambahkan.');
    }

    public function update(UpdateClassroomRequest $request, Classroom $classroom): RedirectResponse
    {
        $old = $classroom->only(['name', 'is_active']);

        $classroom->update($request->validated());

        MasterDataAudit::record('classroom', $classroom->id, $request->user()?->id, 'update', $old, $classroom->only(['name', 'is_active']));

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

        $old = $classroom->only(['name', 'is_active']);

        try {
            $classroom->delete();
        } catch (QueryException) {
            return redirect()->route('classrooms.index')
                ->with('error', 'Kelas tidak dapat dihapus karena masih direferensikan data lain.');
        }

        MasterDataAudit::record('classroom', $classroom->id, $request->user()?->id, 'delete', $old, []);

        return redirect()->route('classrooms.index')
            ->with('success', 'Kelas berhasil dihapus.');
    }
}
