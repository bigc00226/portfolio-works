<?php

namespace App\Settlement;

use App\Models\Lease;
use Carbon\CarbonImmutable;

/**
 * 退去月の家賃の日割り：1 日から退去日まで（退去日を含む）
 * 契約で「月の実日数」（28〜31 日）か「30 日」で割る。1 円未満は切り捨て
 */
final class DailyRent
{
    /** @return array{days: int, base: int, amount: int} */
    public static function forMonth(Lease $lease, CarbonImmutable $moveOut): array
    {
        if ($lease->proration === 'thirty') {
            $base = 30;
            $days = min($moveOut->day, 30); // 31 日は数えない
        } else {
            $base = $moveOut->daysInMonth;
            $days = $moveOut->day;
        }

        return ['days' => $days, 'base' => $base, 'amount' => intdiv($lease->monthly() * $days, $base)];
    }
}
