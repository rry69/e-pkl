<?php

namespace App\Support;

use InvalidArgumentException;

/**
 * Rubrik aspek penilaian per komponen. Bobot aspek tetap (total 100) dan
 * hanya ada di server: klien mengirim skor aspek, server menghitung nilai
 * komponennya dan menolak nilai total yang tidak cocok.
 */
final class AssessmentRubric
{
    /** @var array<string, array{label: string, weight: int}> */
    public const ASPECTS = [
        'kedisiplinan' => ['label' => 'Kedisiplinan', 'weight' => 20],
        'keterampilan' => ['label' => 'Keterampilan', 'weight' => 40],
        'tanggung_jawab' => ['label' => 'Tanggung Jawab', 'weight' => 20],
        'sikap' => ['label' => 'Sikap', 'weight' => 20],
    ];

    /** @return list<string> */
    public static function keys(): array
    {
        return array_keys(self::ASPECTS);
    }

    /**
     * @param  array<string, mixed>  $aspects
     */
    public static function compute(array $aspects): float
    {
        foreach (self::keys() as $key) {
            if (! array_key_exists($key, $aspects)) {
                throw new InvalidArgumentException('Semua aspek rubrik wajib diisi: '.self::ASPECTS[$key]['label'].'.');
            }
        }

        return AssessmentCalculator::calculate(array_map(
            fn (string $key): array => ['score' => $aspects[$key], 'weight' => self::ASPECTS[$key]['weight']],
            self::keys(),
        ))['display'];
    }
}
