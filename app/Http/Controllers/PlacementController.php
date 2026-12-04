<?php

namespace App\Http\Controllers;

use App\Models\AcademicYear;
use App\Models\Place;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class PlacementController extends Controller
{
    public function index(Request $request): Response
    {
        $user = $request->user();
        abort_unless($user?->can('placements.view') || $user?->can('placements.approve'), 403);

        $placements = $user->can('placements.manage')
            ? \App\Models\Placement::query()
            : \App\Models\Placement::query()->where(fn ($query) => $query
                ->where('status', 'diajukan')->orWhere('teacher_id', $user->id));

        return Inertia::render('placements/index', [
            'placements' => $placements->with(['student', 'place', 'teacher', 'supervisor', 'academicYear'])->latest()->get(),
            'canApprove' => (bool) $user->can('placements.approve'),
            'canManage' => (bool) $user->can('placements.manage'),
        ]);
    }

    public function mine(Request $request): Response
    {
        $student = $request->user()?->student;
        abort_unless($student !== null, 404);

        $placements = $student->placements()->with(['place', 'teacher', 'supervisor', 'academicYear'])->latest()->get();
        $year = $student->academicYear;

        return Inertia::render('placements/my', [
            'placement' => $placements->first(),
            'history' => $placements,
            'places' => Place::where('is_active', true)->get(),
            'academicYear' => $year,
            'canSubmit' => $year?->is_active && ! $placements->contains(fn ($placement) => in_array($placement->status->value, ['diajukan', 'aktif', 'selesai'], true)),
        ]);
    }
}
