<?php

namespace App\Http\Controllers;

use App\Enums\PlacementStatus;
use App\Http\Requests\Placements\UpdateJournalTargetRequest;
use App\Models\JournalTarget;
use App\Models\Placement;
use App\Support\ArchiveGuard;
use Illuminate\Http\RedirectResponse;

final class JournalTargetController extends Controller
{
    public function update(UpdateJournalTargetRequest $request, Placement $placement): RedirectResponse
    {
        abort_unless(
            $placement->status === PlacementStatus::Aktif,
            422,
            'Target jurnal hanya dapat diubah pada penempatan aktif.',
        );
        ArchiveGuard::ensureOpen($placement);

        JournalTarget::updateOrCreate(
            ['placement_id' => $placement->id],
            ['target' => (int) $request->validated('target')],
        );

        return back()->with('success', 'Target jurnal diperbarui.');
    }
}
