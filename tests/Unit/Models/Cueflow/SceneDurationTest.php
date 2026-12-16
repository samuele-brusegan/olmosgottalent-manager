<?php

declare(strict_types=1);

namespace Tests\Unit\Models\Cueflow;

use App\Models\Cueflow\Scene;
use PHPUnit\Framework\TestCase;

class SceneDurationTest extends TestCase
{
    private function duration(array $items): ?float
    {
        return Scene::calcDuration($items);
    }

    public function testDurationIsMaxEndOfTimedItems(): void
    {
        $items = [
            ['tipo' => 'video', 'inizio_sec' => 0, 'durata_sec' => 40],
            ['tipo' => 'image', 'inizio_sec' => 15, 'durata_sec' => 10],
        ];
        $this->assertSame(40.0, $this->duration($items));
    }

    public function testGlobalDelayShiftsLaterItems(): void
    {
        $items = [
            ['tipo' => 'delay', 'inizio_sec' => 5, 'durata_sec' => 10, 'config' => ['scope' => 'global']],
            ['tipo' => 'video', 'inizio_sec' => 15, 'durata_sec' => 40, 'config' => []],
        ];
        // video inizia a 15, dopo il ritardo che inizia a 5 → inizio effettivo 25 → fine 65
        $this->assertSame(65.0, $this->duration($items));
    }

    public function testPermanentItemMakesDurationIndeterminate(): void
    {
        $items = [
            ['tipo' => 'video', 'inizio_sec' => 0, 'durata_sec' => 20, 'config' => []],
            ['tipo' => 'image', 'inizio_sec' => 5, 'durata_sec' => null, 'config' => []],
        ];
        $this->assertNull($this->duration($items));
    }

    public function testNoteAndDelayDoNotMakeDurationIndeterminate(): void
    {
        $items = [
            ['tipo' => 'video', 'inizio_sec' => 0, 'durata_sec' => 20, 'config' => []],
            ['tipo' => 'note', 'inizio_sec' => 5, 'durata_sec' => null, 'config' => []],
            ['tipo' => 'delay', 'inizio_sec' => 8, 'durata_sec' => 5, 'config' => ['scope' => 'lane']],
        ];
        $this->assertSame(20.0, $this->duration($items));
    }

    public function testOnlyPermanentResourcesRequireManualAdvance(): void
    {
        $this->assertFalse(Scene::isIndefinite([]));
        $this->assertFalse(Scene::isIndefinite([['tipo' => 'note', 'durata_sec' => null]]));
        $this->assertFalse(Scene::isIndefinite([['tipo' => 'gobbo', 'durata_sec' => 12]]));
        $this->assertTrue(Scene::isIndefinite([['tipo' => 'gobbo', 'durata_sec' => null]]));
    }

    public function testEmptySceneHasNoDuration(): void
    {
        $this->assertNull(Scene::calcDuration([]));
    }
}
