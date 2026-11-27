<?php

namespace App\Settlement;

use App\Models\RestorationItem;
use Carbon\CarbonImmutable;

/**
 * 原状回復の借主負担（国交省「原状回復をめぐるトラブルとガイドライン」の考え方）
 *  - 経年劣化・通常損耗は貸主の負担（借主は 0 円）
 *  - 故意・過失は借主の負担。耐用年数のある部位は経過年数で減らし、過ぎたら残存価値 1 円
 *  - 特約（ハウスクリーニングなど）は契約で合意した額
 */
final class RestorationShare
{
    /** @return array{months: ?int, life: ?int, ratio: float, amount: int} */
    public static function of(RestorationItem $item, CarbonImmutable $from, CarbonImmutable $moveOut): array
    {
        $life = config("settlement.parts.{$item->part}.life"); // 耐用年数（年）
        if ($item->cause === 'wear') {
            return ['months' => null, 'life' => $life, 'ratio' => 0.0, 'amount' => 0];
        }
        if ($item->cause === 'agreement' || $life === null) {
            return ['months' => null, 'life' => $life, 'ratio' => 1.0, 'amount' => $item->cost];
        }

        // 経過月数（1 か月に満たない端数は切り上げ＝借主に有利な側）
        $months = ($moveOut->year - $from->year) * 12 + $moveOut->month - $from->month;
        if ($moveOut->day > $from->day) {
            $months++;
        }
        $left = max(0, $life * 12 - $months); // 耐用年数の残りの月数

        return [
            'months' => $months,
            'life' => $life,
            'ratio' => $left / ($life * 12),
            'amount' => max(1, intdiv($item->cost * $left, $life * 12)), // 残存価値は 1 円まで
        ];
    }
}
