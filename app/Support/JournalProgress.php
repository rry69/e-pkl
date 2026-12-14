<?php

namespace App\Support;

use App\Enums\JournalStatus;
use App\Models\Journal;
use App\Models\JournalTarget;
use App\Models\Placement;
use Illuminate\Database\Eloquent\Collection;

/**
 * Informational journal progress per placement. Only validated journals count;
 * a missing target returns 0 so the UI can say the target is not set yet.
 */
final class JournalProgress
{
    /**
     * @return array{target: int, validated_count: int, percentage: int, remaining: int}
     */
    public static function forPlacement(Placement $placement): array
    {
        $validated = $placement->journals()
            ->where('status', JournalStatus::Divalidasi)
            ->count();

        return self::make(self::effectiveTarget($placement->journalTarget?->target), $validated);
    }

    /**
     * Single grouped query for lists to avoid per-placement counts.
     *
     * @param  Collection<int, Placement>  $placements
     * @return array<int, array{target: int, validated_count: int, percentage: int, remaining: int}>
     */
    public static function forPlacements(Collection $placements): array
    {
        if ($placements->isEmpty()) {
            return [];
        }

        $ids = $placements->pluck('id');

        $targets = JournalTarget::whereIn('placement_id', $ids)->pluck('target', 'placement_id');
        $counts = Journal::whereIn('placement_id', $ids)
            ->where('status', JournalStatus::Divalidasi)
            ->selectRaw('placement_id, COUNT(*) as aggregate')
            ->groupBy('placement_id')
            ->pluck('aggregate', 'placement_id');

        return $placements
            ->mapWithKeys(fn (Placement $placement) => [
                $placement->id => self::make(
                    self::effectiveTarget($targets[$placement->id] ?? null),
                    (int) ($counts[$placement->id] ?? 0),
                ),
            ])
            ->all();
    }

    /**
     * @return array{target: int, validated_count: int, percentage: int, remaining: int}
     */
    private static function effectiveTarget(?int $target): int
    {
        $target = (int) $target;

        return $target > 0 ? $target : max(0, (int) config('pkl.journal_target_default', 0));
    }

    private static function make(int $target, int $validated): array
    {
        return [
            'target' => $target,
            'validated_count' => $validated,
            'percentage' => $target > 0 ? min(100, (int) floor($validated / $target * 100)) : 0,
            'remaining' => max(0, $target - $validated),
        ];
    }
}
