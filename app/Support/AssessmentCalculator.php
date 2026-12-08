<?php

namespace App\Support;

use App\Enums\AssessmentStatus;
use App\Models\Assessment;
use App\Models\Placement;
use Illuminate\Support\Facades\Log;
use InvalidArgumentException;

/**
 * Weighted assessment calculation. Scores are stored as raw weighted values;
 * rounding only happens for the display value.
 */
final class AssessmentCalculator
{
    /**
     * @param  array<int, array{score: mixed, weight: mixed}>  $components
     * @return array{raw: float, display: float}
     */
    public static function calculate(array $components): array
    {
        if ($components === []) {
            throw new InvalidArgumentException('Komponen penilaian belum lengkap.');
        }

        $totalWeight = 0.0;
        $weighted = 0.0;

        foreach ($components as $component) {
            $score = $component['score'] ?? null;
            $weight = $component['weight'] ?? null;

            if ($score === null || $score === '' || ! is_numeric($score)) {
                throw new InvalidArgumentException('Nilai komponen belum diisi.');
            }

            if (! is_numeric($weight)) {
                throw new InvalidArgumentException('Bobot komponen tidak valid.');
            }

            $score = (float) $score;
            $weight = (float) $weight;

            if ($score < 0 || $score > 100) {
                throw new InvalidArgumentException('Nilai komponen harus berada di antara 0 dan 100.');
            }

            if ($weight < 0 || $weight > 100) {
                throw new InvalidArgumentException('Bobot komponen harus berada di antara 0 dan 100.');
            }

            $totalWeight += $weight;
            $weighted += $score * $weight;
        }

        if (abs($totalWeight - 100) > 0.001) {
            throw new InvalidArgumentException('Total bobot komponen harus 100.');
        }

        $raw = $weighted / 100;

        return ['raw' => $raw, 'display' => round($raw, 2)];
    }

    /**
     * Final result is only available when both components are final and scored.
     *
     * @return array{raw: float, display: float}|null
     */
    public static function forPlacement(Placement $placement): ?array
    {
        return self::forAssessments($placement->assessments()->get());
    }

    /**
     * Same rule as forPlacement(), but works on already-loaded rows so reports
     * can eager load assessments instead of querying per placement.
     *
     * @param  iterable<Assessment>  $assessments
     * @return array{raw: float, display: float}|null
     */
    public static function forAssessments(iterable $assessments): ?array
    {
        $items = collect($assessments)->values();

        if ($items->count() !== 2) {
            return null;
        }

        if ($items->contains(fn (Assessment $assessment) => $assessment->status !== AssessmentStatus::Final || $assessment->score === null)) {
            return null;
        }

        try {
            return self::calculate($items->map(fn (Assessment $assessment) => [
                'score' => $assessment->score,
                'weight' => $assessment->weight,
            ])->all());
        } catch (InvalidArgumentException $e) {
            // Inconsistent legacy/imported rows must not 500 every reader
            // (dashboard, reports, documents) — treat as "no final result".
            Log::warning('Assessment final tidak valid, hasil akhir disembunyikan.', [
                'placement_id' => $items->first()?->placement_id,
                'error' => $e->getMessage(),
            ]);

            return null;
        }
    }
}
