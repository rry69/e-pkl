<?php

namespace App\Http\Controllers;

use App\Http\Requests\AcademicYears\StoreAcademicYearRequest;
use App\Http\Requests\AcademicYears\UpdateAcademicYearRequest;
use App\Models\AcademicYear;
use App\Models\AcademicYearAudit;
use App\Models\Setting;
use App\Models\User;
use App\Support\Notifier;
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
                'manage' => (bool) $request->user()->can('academic_years.manage'),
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
        if ($academicYear->isArchived()) {
            return redirect()->route('academic-years.index')
                ->with('error', 'Tahun ajaran yang diarsipkan bersifat read-only. Buka kembali arsip sebelum mengubah data.');
        }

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

        $wasActive = $academicYear->is_active;

        DB::transaction(function () use ($academicYear, $data, $isActive) {
            if ($isActive) {
                AcademicYear::where('id', '!=', $academicYear->id)
                    ->where('is_active', true)
                    ->update(['is_active' => false]);
            }

            $academicYear->update($data);
        });

        if (! $wasActive && $isActive) {
            $this->notifyYearParticipants(
                $academicYear,
                'academic_year_activated',
                "Tahun ajaran {$academicYear->name} diaktifkan",
                "Tahun ajaran {$academicYear->name} sekarang berstatus aktif.",
                "academic-year-activated:{$academicYear->id}:".now()->format('YmdHisu'),
                $request->user(),
            );
        }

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

    public function archive(Request $request, AcademicYear $academicYear): RedirectResponse
    {
        abort_unless($request->user()?->can('academic_years.manage'), 403);

        if ($academicYear->is_active) {
            return redirect()->route('academic-years.index')
                ->with('error', 'Nonaktifkan tahun ajaran sebelum mengarsipkannya.');
        }

        if ($academicYear->isArchived()) {
            return redirect()->route('academic-years.index')
                ->with('error', 'Tahun ajaran sudah diarsipkan.');
        }

        $academicYear->update([
            'archived_at' => now(),
            'archived_by' => $request->user()->id,
        ]);

        $audit = AcademicYearAudit::create([
            'academic_year_id' => $academicYear->id,
            'user_id' => $request->user()->id,
            'action' => 'archive',
        ]);

        $this->notifyYearParticipants(
            $academicYear,
            'academic_year_archived',
            "Tahun ajaran {$academicYear->name} diarsipkan",
            "Data pada tahun ajaran {$academicYear->name} sekarang bersifat read-only.",
            "academic-year-archived:{$audit->id}",
            $request->user(),
        );

        return redirect()->route('academic-years.index')
            ->with('success', 'Tahun ajaran diarsipkan. Data menjadi read-only.');
    }

    public function reopen(Request $request, AcademicYear $academicYear): RedirectResponse
    {
        abort_unless($request->user()?->can('academic_years.manage'), 403);

        if (! $academicYear->isArchived()) {
            return redirect()->route('academic-years.index')
                ->with('error', 'Tahun ajaran tidak sedang diarsipkan.');
        }

        $academicYear->update([
            'archived_at' => null,
            'archived_by' => null,
        ]);

        $audit = AcademicYearAudit::create([
            'academic_year_id' => $academicYear->id,
            'user_id' => $request->user()->id,
            'action' => 'reopen',
        ]);

        $this->notifyYearParticipants(
            $academicYear,
            'academic_year_reopened',
            "Arsip tahun ajaran {$academicYear->name} dibuka kembali",
            "Data pada tahun ajaran {$academicYear->name} dapat dikelola kembali.",
            "academic-year-reopened:{$audit->id}",
            $request->user(),
        );

        return redirect()->route('academic-years.index')
            ->with('success', 'Arsip tahun ajaran dibuka kembali.');
    }

    private function notifyYearParticipants(
        AcademicYear $academicYear,
        string $type,
        string $title,
        string $body,
        string $sourcePrefix,
        ?User $actor,
    ): void {
        $studentUsers = $academicYear->students()->with('user')->get()->pluck('user');
        $placements = $academicYear->placements()->with(['teacher', 'supervisor'])->get();
        $recipients = $studentUsers
            ->merge($placements->pluck('teacher'))
            ->merge($placements->pluck('supervisor'));

        Notifier::sendMany($recipients, $type, $title, $body, '/dashboard', $sourcePrefix, $academicYear->id, $actor);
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
