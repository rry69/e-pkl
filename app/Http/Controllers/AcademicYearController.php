<?php

namespace App\Http\Controllers;

use App\Http\Requests\AcademicYears\StoreAcademicYearRequest;
use App\Http\Requests\AcademicYears\UpdateAcademicYearRequest;
use App\Models\AcademicYear;
use App\Models\Setting;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Inertia\Inertia;
use Inertia\Response;

class AcademicYearController extends Controller
{
    public function index(Request $request): Response
    {
        abort_unless($request->user()?->can('academic_years.view'), 403);

        $academicYears = AcademicYear::query()
            ->withCount('students')
            ->orderByDesc('start_date')
            ->get();

        $autoDeactivate = (bool) Setting::get('auto_deactivate_previous_academic_year', true);

        return Inertia::render('academic-years/index', [
            'academicYears' => $academicYears,
            'settings' => [
                'auto_deactivate' => $autoDeactivate,
            ],
            'can' => [
                'manage' => $request->user()?->can('academic_years.manage') ?? false,
            ],
        ]);
    }

    public function store(StoreAcademicYearRequest $request): RedirectResponse
    {
        $data = $request->validated();
        $isActive = (bool) ($data['is_active'] ?? false);

        DB::transaction(function () use ($data, $isActive) {
            if ($isActive) {
                AcademicYear::where('is_active', true)->update(['is_active' => false]);
            }

            AcademicYear::create($data);
        });

        return redirect()->route('academic-years.index')
            ->with('success', 'Tahun ajaran berhasil ditambahkan.');
    }

    public function update(UpdateAcademicYearRequest $request, AcademicYear $academicYear): RedirectResponse
    {
        $data = $request->validated();
        $isActive = (bool) ($data['is_active'] ?? false);

        if ($academicYear->students()->exists()) {
            $formattedStart = $academicYear->start_date->format('Y-m-d');
            $formattedEnd = $academicYear->end_date->format('Y-m-d');

            if ($academicYear->name !== $data['name'] || $formattedStart !== $data['start_date'] || $formattedEnd !== $data['end_date']) {
                return redirect()->route('academic-years.index')
                    ->with('error', 'Tahun ajaran yang sudah memiliki data peserta tidak dapat diubah nama atau tanggalnya.');
            }
        }

        DB::transaction(function () use ($academicYear, $data, $isActive) {
            if ($isActive) {
                AcademicYear::where('id', '!=', $academicYear->id)
                    ->where('is_active', true)
                    ->update(['is_active' => false]);
            }

            $academicYear->update($data);
        });

        return redirect()->route('academic-years.index')
            ->with('success', 'Tahun ajaran berhasil diperbarui.');
    }

    public function destroy(Request $request, AcademicYear $academicYear): RedirectResponse
    {
        abort_unless($request->user()?->can('academic_years.manage'), 403);

        if ($academicYear->students()->exists()) {
            return redirect()->route('academic-years.index')
                ->with('error', 'Tahun ajaran tidak dapat dihapus karena sudah memiliki data peserta.');
        }

        $academicYear->delete();

        return redirect()->route('academic-years.index')
            ->with('success', 'Tahun ajaran berhasil dihapus.');
    }

    public function updateSettings(Request $request): RedirectResponse
    {
        abort_unless($request->user()?->can('academic_years.manage'), 403);

        $validated = $request->validate([
            'auto_deactivate' => ['required', 'boolean'],
        ]);

        Setting::set('auto_deactivate_previous_academic_year', (bool) $validated['auto_deactivate']);

        return redirect()->route('academic-years.index')
            ->with('success', 'Pengaturan tahun ajaran berhasil disimpan.');
    }
}
