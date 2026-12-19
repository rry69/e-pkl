<?php

namespace App\Http\Controllers;

use App\Http\Requests\Places\StorePlaceRequest;
use App\Http\Requests\Places\UpdatePlaceRequest;
use App\Models\AcademicYear;
use App\Models\MasterDataAudit;
use App\Models\Place;
use App\Models\Placement;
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

        $activeYear = AcademicYear::query()->where('is_active', true)->first();

        $query = Place::query()
            ->select(['id', 'name', 'address', 'contact_name', 'phone', 'quota', 'latitude', 'longitude', 'radius_m', 'is_active'])
            ->withCount([
                'placements as active_placements_count' => fn ($q) => $q
                    ->when($activeYear, fn ($sub) => $sub->where('academic_year_id', $activeYear->id))
                    ->whereIn('status', ['aktif', 'selesai']),
                'supervisors as supervisors_count',
            ])
            ->with(['supervisors:id,name,place_id'])
            ->orderByDesc('is_active')
            ->orderBy('name');

        if ($search = $request->input('search')) {
            $query->where(function ($q) use ($search) {
                $q->where('name', 'like', "%{$search}%")
                    ->orWhere('address', 'like', "%{$search}%")
                    ->orWhere('contact_name', 'like', "%{$search}%");
            });
        }

        if (($status = $request->input('status')) === 'aktif' || $status === 'nonaktif') {
            $query->where('is_active', $status === 'aktif');
        }

        return Inertia::render('places/index', [
            'places' => $query->paginate(15)->withQueryString(),
            'stats' => function () use ($activeYear) {
                $counts = Place::query()
                    ->selectRaw('is_active, COUNT(*) as aggregate')
                    ->groupBy('is_active')
                    ->pluck('aggregate', 'is_active');

                $activeCount = (int) ($counts[1] ?? 0);
                $inactiveCount = (int) ($counts[0] ?? 0);
                $totalQuota = (int) Place::where('is_active', true)->sum('quota');

                $placedCount = (int) Placement::query()
                    ->when($activeYear, fn ($q) => $q->where('academic_year_id', $activeYear->id))
                    ->whereIn('status', ['aktif', 'selesai'])
                    ->count();

                $months = collect(range(0, 5))->map(fn ($i) => now()->subMonths(5 - $i)->format('Y-m'));

                $recentPlaces = Place::query()
                    ->where('created_at', '>=', now()->subMonths(5)->startOfMonth())
                    ->get(['is_active', 'quota', 'created_at']);

                $recentPlacements = Placement::query()
                    ->when($activeYear, fn ($q) => $q->where('academic_year_id', $activeYear->id))
                    ->whereIn('status', ['aktif', 'selesai'])
                    ->where('created_at', '>=', now()->subMonths(5)->startOfMonth())
                    ->get(['created_at']);

                $trendPlaces = fn (bool $isActive) => $months
                    ->map(fn ($m) => $recentPlaces
                        ->where('is_active', $isActive)
                        ->filter(fn ($row) => $row->created_at?->format('Y-m') === $m)
                        ->count())
                    ->all();

                $trendPlacements = $months
                    ->map(fn ($m) => $recentPlacements
                        ->filter(fn ($row) => $row->created_at?->format('Y-m') === $m)
                        ->count())
                    ->all();

                $trendQuota = $months
                    ->map(fn ($m) => (int) $recentPlaces
                        ->where('is_active', true)
                        ->filter(fn ($row) => $row->created_at?->format('Y-m') === $m)
                        ->sum('quota'))
                    ->all();

                return [
                    'aktif' => $activeCount,
                    'nonaktif' => $inactiveCount,
                    'total_quota' => $totalQuota,
                    'terisi' => $placedCount,
                    'trends' => [
                        'aktif' => $trendPlaces(true),
                        'nonaktif' => $trendPlaces(false),
                        'total_quota' => $trendQuota,
                        'terisi' => $trendPlacements,
                    ],
                ];
            },
            'filters' => [
                'search' => $request->input('search', ''),
                'status' => $request->input('status', ''),
            ],
            'canManage' => $user->can('places.manage'),
        ]);
    }

    public function store(StorePlaceRequest $request): RedirectResponse
    {
        $place = Place::create($request->validated());
        MasterDataAudit::record('place', $place->id, $request->user()?->id, 'create', [], $this->auditValues($place));

        return redirect()->route('places.index')
            ->with('success', 'Tempat magang berhasil ditambahkan.');
    }

    public function update(UpdatePlaceRequest $request, Place $place): RedirectResponse
    {
        if ($request->has('is_active') && ! $request->boolean('is_active') && $place->is_active) {
            if ($place->placements()->where('status', 'aktif')->exists()) {
                return back()->with('error', 'Tidak dapat menonaktifkan tempat magang yang masih memiliki penempatan siswa aktif.');
            }
        }

        $old = $this->auditValues($place);
        $place->update($request->validated());
        MasterDataAudit::record('place', $place->id, $request->user()?->id, 'update', $old, $this->auditValues($place->refresh()));

        return redirect()->route('places.index')
            ->with('success', 'Tempat magang berhasil diperbarui.');
    }

    public function destroy(Request $request, Place $place): RedirectResponse
    {
        abort_unless($request->user()?->can('places.manage'), 403);

        if ($place->placements()->exists() || $place->supervisors()->exists()) {
            return back()->with('error', 'Tempat magang tidak dapat dihapus karena sudah dipakai.');
        }

        MasterDataAudit::record('place', $place->id, $request->user()?->id, 'delete', $this->auditValues($place), []);
        $place->delete();

        return redirect()->route('places.index')
            ->with('success', 'Tempat magang berhasil dihapus.');
    }

    /** @return array<string, mixed> */
    private function auditValues(Place $place): array
    {
        return $place->only(['name', 'address', 'contact_name', 'phone', 'quota', 'latitude', 'longitude', 'radius_m', 'is_active']);
    }
}
