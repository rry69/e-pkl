<?php

namespace App\Http\Controllers;

use App\Http\Requests\Places\StorePlaceRequest;
use App\Http\Requests\Places\UpdatePlaceRequest;
use App\Models\Place;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class PlaceController extends Controller
{
    public function index(Request $request): Response
    {
        $user = $request->user();

        abort_if($user === null || (! $user->can('places.view') && ! $user->can('places.manage')), 403);

        $places = Place::query()
            ->orderByDesc('is_active')
            ->orderBy('name')
            ->get();

        return Inertia::render('places/index', [
            'places' => $places,
            'canManage' => $user->can('places.manage'),
        ]);
    }

    public function store(StorePlaceRequest $request): RedirectResponse
    {
        Place::create($request->validated());

        return redirect()->route('places.index')
            ->with('success', 'Tempat magang berhasil ditambahkan.');
    }

    public function update(UpdatePlaceRequest $request, Place $place): RedirectResponse
    {
        $place->update($request->validated());

        return redirect()->route('places.index')
            ->with('success', 'Tempat magang berhasil diperbarui.');
    }

    public function destroy(Request $request, Place $place): RedirectResponse
    {
        abort_unless($request->user()?->can('places.manage'), 403);

        if ($place->placements()->exists() || $place->supervisors()->exists()) {
            return back()->with('error', 'Tempat magang tidak dapat dihapus karena sudah dipakai.');
        }

        $place->delete();

        return redirect()->route('places.index')
            ->with('success', 'Tempat magang berhasil dihapus.');
    }
}
