<?php

namespace App\Http\Controllers;

use App\Enums\PlacementStatus;
use App\Http\Requests\AcademicYears\StoreAcademicYearRequest;
use App\Http\Requests\AcademicYears\UpdateAcademicYearRequest;
use App\Models\AcademicYear;
use App\Models\AcademicYearAudit;
use App\Models\MasterDataAudit;
use App\Models\Setting;
use App\Models\User;
use App\Support\Notifier;
use Illuminate\Database\QueryException;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;

class AcademicYearController extends Controller
{
    public function index(Request $request): Response
    {
        abort_unless($request->user()?->can('academic_years.view'), 403);

        $academicYears = AcademicYear::query()
            ->withCount([
                'students',
                'placements as active_placements_count' => fn ($query) => $query->whereIn('status', [PlacementStatus::Diajukan->value, PlacementStatus::Aktif->value]),
            ])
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

        $academicYear = DB::transaction(function () use ($data, $isActive) {
            $this->lockAllAcademicYears();
            $this->assertCanActivate(null, $isActive);

            if ($isActive) {
                AcademicYear::where('is_active', true)->update(['is_active' => false]);
            }

            return AcademicYear::create($data);
        });

        MasterDataAudit::record('academic_year', $academicYear->id, $request->user()?->id, 'create', [], $this->auditValues($academicYear));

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
        $old = $this->auditValues($academicYear);

        DB::transaction(function () use ($academicYear, $data, $isActive) {
            $this->lockAllAcademicYears();
            $this->assertCanActivate($academicYear->id, $isActive);

            if ($isActive) {
                AcademicYear::where('id', '!=', $academicYear->id)
                    ->where('is_active', true)
                    ->update(['is_active' => false]);
            }

            $academicYear->update($data);
        });

        MasterDataAudit::record('academic_year', $academicYear->id, $request->user()?->id, 'update', $old, $this->auditValues($academicYear->fresh()));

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

        if ($academicYear->isArchived()) {
            return redirect()->route('academic-years.index')
                ->with('error', 'Tahun ajaran yang diarsipkan tidak dapat dihapus. Buka kembali arsip terlebih dahulu.');
        }

        if ($academicYear->students()->exists() || $academicYear->placements()->exists()) {
            return redirect()->route('academic-years.index')
                ->with('error', 'Tahun ajaran tidak dapat dihapus karena sudah memiliki data peserta atau penempatan.');
        }

        $old = $this->auditValues($academicYear);

        try {
            $academicYear->delete();
        } catch (QueryException) {
            return redirect()->route('academic-years.index')
                ->with('error', 'Tahun ajaran tidak dapat dihapus karena masih direferensikan data lain.');
        }

        MasterDataAudit::record('academic_year', $academicYear->id, $request->user()?->id, 'delete', $old, []);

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

        $validated = $request->validate([
            'reason' => ['nullable', 'string', 'max:255'],
        ]);

        $academicYear->update([
            'archived_at' => now(),
            'archived_by' => $request->user()->id,
        ]);

        $audit = AcademicYearAudit::create([
            'academic_year_id' => $academicYear->id,
            'user_id' => $request->user()->id,
            'action' => 'archive',
        ]);

        MasterDataAudit::record('academic_year', $academicYear->id, $request->user()->id, 'archive', ['archived_at' => null], ['archived_at' => $academicYear->archived_at?->toDateTimeString()], $validated['reason'] ?? null);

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

        $validated = $request->validate([
            'reason' => ['required', 'string', 'max:255'],
        ], [
            'reason.required' => 'Alasan membuka arsip wajib diisi.',
        ]);

        $oldArchivedAt = $academicYear->archived_at?->toDateTimeString();

        $academicYear->update([
            'archived_at' => null,
            'archived_by' => null,
        ]);

        $audit = AcademicYearAudit::create([
            'academic_year_id' => $academicYear->id,
            'user_id' => $request->user()->id,
            'action' => 'reopen',
        ]);

        MasterDataAudit::record('academic_year', $academicYear->id, $request->user()->id, 'reopen', ['archived_at' => $oldArchivedAt], ['archived_at' => null], $validated['reason']);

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

    private function lockAllAcademicYears(): void
    {
        AcademicYear::query()->orderBy('id')->lockForUpdate()->pluck('id');
    }

    /**
     * @return array<string, mixed>
     */
    private function auditValues(AcademicYear $academicYear): array
    {
        return [
            'name' => $academicYear->name,
            'start_date' => $academicYear->start_date->format('Y-m-d'),
            'end_date' => $academicYear->end_date->format('Y-m-d'),
            'is_active' => (bool) $academicYear->is_active,
        ];
    }

    private function assertCanActivate(?int $exceptId, bool $isActive): void
    {
        if (! $isActive) {
            return;
        }

        $autoDeactivate = (bool) Setting::get('auto_deactivate_previous_academic_year', true);

        $hasOtherActive = AcademicYear::query()
            ->when($exceptId !== null, fn ($query) => $query->whereKeyNot($exceptId))
            ->where('is_active', true)
            ->exists();

        if (! $autoDeactivate && $hasOtherActive) {
            throw ValidationException::withMessages([
                'is_active' => 'Tahun ajaran lain masih aktif. Nonaktifkan tahun ajaran yang sedang aktif terlebih dahulu.',
            ]);
        }
    }

    public function updateSettings(Request $request): RedirectResponse
    {
        abort_unless($request->user()?->can('academic_years.manage'), 403);

        $validated = $request->validate([
            'auto_deactivate' => ['required', 'boolean'],
        ]);

        $old = (bool) Setting::get('auto_deactivate_previous_academic_year', true);

        Setting::set('auto_deactivate_previous_academic_year', (bool) $validated['auto_deactivate']);

        MasterDataAudit::record('academic_year', null, $request->user()?->id, 'settings.update', ['auto_deactivate' => $old], ['auto_deactivate' => (bool) $validated['auto_deactivate']]);

        return redirect()->route('academic-years.index')
            ->with('success', 'Pengaturan tahun ajaran berhasil disimpan.');
    }
}
