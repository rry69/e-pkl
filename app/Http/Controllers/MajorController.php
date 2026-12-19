<?php

namespace App\Http\Controllers;

use App\Http\Requests\Majors\StoreMajorRequest;
use App\Http\Requests\Majors\UpdateMajorRequest;
use App\Models\Major;
use App\Models\MasterDataAudit;
use Illuminate\Database\QueryException;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class MajorController extends Controller
{
    public function index(Request $request): Response
    {
        abort_unless($request->user()?->can('majors.view') || $request->user()?->can('majors.manage'), 403);

        $majors = Major::query()
            ->withCount('students')
            ->orderBy('name')
            ->get();

        return Inertia::render('majors/index', [
            'majors' => $majors,
            'can' => [
                'manage' => (bool) $request->user()->can('majors.manage'),
            ],
        ]);
    }

    public function store(StoreMajorRequest $request): RedirectResponse
    {
        $major = Major::create($request->validated());

        MasterDataAudit::record('major', $major->id, $request->user()?->id, 'create', [], $major->only(['name', 'is_active']));

        return redirect()->route('majors.index')
            ->with('success', 'Jurusan berhasil ditambahkan.');
    }

    public function update(UpdateMajorRequest $request, Major $major): RedirectResponse
    {
        $old = $major->only(['name', 'is_active']);

        $major->update($request->validated());

        MasterDataAudit::record('major', $major->id, $request->user()?->id, 'update', $old, $major->only(['name', 'is_active']));

        return redirect()->route('majors.index')
            ->with('success', 'Jurusan berhasil diperbarui.');
    }

    public function destroy(Request $request, Major $major): RedirectResponse
    {
        abort_unless($request->user()?->can('majors.manage'), 403);

        if ($major->students()->exists()) {
            return redirect()->route('majors.index')
                ->with('error', 'Jurusan tidak dapat dihapus karena sudah memiliki data peserta.');
        }

        $old = $major->only(['name', 'is_active']);

        try {
            $major->delete();
        } catch (QueryException) {
            return redirect()->route('majors.index')
                ->with('error', 'Jurusan tidak dapat dihapus karena masih direferensikan data lain.');
        }

        MasterDataAudit::record('major', $major->id, $request->user()?->id, 'delete', $old, []);

        return redirect()->route('majors.index')
            ->with('success', 'Jurusan berhasil dihapus.');
    }
}
