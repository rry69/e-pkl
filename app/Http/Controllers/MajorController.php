<?php

namespace App\Http\Controllers;

use App\Http\Requests\Majors\StoreMajorRequest;
use App\Http\Requests\Majors\UpdateMajorRequest;
use App\Models\Major;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class MajorController extends Controller
{
    public function index(Request $request): Response
    {
        abort_unless($request->user()?->can('majors.manage'), 403);

        $majors = Major::query()
            ->withCount('students')
            ->orderBy('name')
            ->get();

        return Inertia::render('majors/index', [
            'majors' => $majors,
        ]);
    }

    public function store(StoreMajorRequest $request): RedirectResponse
    {
        Major::create($request->validated());

        return redirect()->route('majors.index')
            ->with('success', 'Jurusan berhasil ditambahkan.');
    }

    public function update(UpdateMajorRequest $request, Major $major): RedirectResponse
    {
        $major->update($request->validated());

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

        $major->delete();

        return redirect()->route('majors.index')
            ->with('success', 'Jurusan berhasil dihapus.');
    }
}
