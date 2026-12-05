<?php

namespace Tests\Unit;

use App\Support\AssessmentCalculator;
use InvalidArgumentException;
use PHPUnit\Framework\TestCase;

class AssessmentCalculatorTest extends TestCase
{
    public function test_exact_sixty_forty_calculation(): void
    {
        $result = AssessmentCalculator::calculate([
            ['score' => 80, 'weight' => 60],
            ['score' => 90, 'weight' => 40],
        ]);

        $this->assertSame(84.0, $result['raw']);
        $this->assertSame(84.0, $result['display']);
    }

    public function test_rounding_only_applies_to_display_value(): void
    {
        $result = AssessmentCalculator::calculate([
            ['score' => 80.55, 'weight' => 60],
            ['score' => 70.44, 'weight' => 40],
        ]);

        $this->assertEqualsWithDelta(76.506, $result['raw'], 0.000001);
        $this->assertSame(76.51, $result['display']);
        $this->assertNotSame($result['raw'], $result['display']);
    }

    public function test_zero_and_maximum_scores(): void
    {
        $zero = AssessmentCalculator::calculate([
            ['score' => 0, 'weight' => 60],
            ['score' => 0, 'weight' => 40],
        ]);
        $maximum = AssessmentCalculator::calculate([
            ['score' => 100, 'weight' => 60],
            ['score' => 100, 'weight' => 40],
        ]);

        $this->assertSame(0.0, $zero['display']);
        $this->assertSame(100.0, $maximum['display']);
    }

    public function test_scores_must_stay_within_bounds(): void
    {
        $this->expectException(InvalidArgumentException::class);

        AssessmentCalculator::calculate([
            ['score' => 100.01, 'weight' => 60],
            ['score' => 80, 'weight' => 40],
        ]);
    }

    public function test_negative_score_is_rejected(): void
    {
        $this->expectException(InvalidArgumentException::class);

        AssessmentCalculator::calculate([
            ['score' => -1, 'weight' => 60],
            ['score' => 80, 'weight' => 40],
        ]);
    }

    public function test_missing_component_score_is_rejected(): void
    {
        $this->expectException(InvalidArgumentException::class);

        AssessmentCalculator::calculate([
            ['score' => null, 'weight' => 60],
            ['score' => 80, 'weight' => 40],
        ]);
    }

    public function test_weights_must_total_one_hundred(): void
    {
        $this->expectException(InvalidArgumentException::class);

        AssessmentCalculator::calculate([
            ['score' => 80, 'weight' => 60],
            ['score' => 90, 'weight' => 30],
        ]);
    }
}
