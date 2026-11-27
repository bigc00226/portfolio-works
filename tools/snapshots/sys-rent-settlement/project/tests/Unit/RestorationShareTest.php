<?php

use App\Models\RestorationItem;
use App\Settlement\RestorationShare;
use Carbon\CarbonImmutable;

function share(string $part, string $cause, int $cost, string $from, string $to): array
{
    $item = new RestorationItem(['part' => $part, 'cause' => $cause, 'cost' => $cost]);

    return RestorationShare::of($item, CarbonImmutable::parse($from), CarbonImmutable::parse($to));
}

it('経年劣化・通常損耗は借主の負担なし', function () {
    expect(share('cushion_floor', 'wear', 32000, '2023-01-10', '2026-10-31')['amount'])->toBe(0);
});

it('クロス：3 年 9 か月と 21 日 → 46 か月が過ぎて残りは 26 / 72', function () {
    expect(share('wallpaper', 'negligence', 48000, '2023-01-10', '2026-10-31'))
        ->toMatchArray(['months' => 46, 'amount' => 17333]);
});

it('クロス：耐用年数の 6 年を過ぎたら残存価値 1 円', function () {
    expect(share('wallpaper', 'negligence', 52000, '2020-04-01', '2026-10-24')['amount'])->toBe(1);
});

it('襖紙・フローリングの部分補修は経過年数を考慮しない', function () {
    expect(share('fusuma', 'negligence', 16000, '2020-04-01', '2026-10-24')['amount'])->toBe(16000)
        ->and(share('flooring', 'negligence', 45000, '2020-04-01', '2026-10-24')['amount'])->toBe(45000);
});

it('特約のハウスクリーニングは合意した額', function () {
    expect(share('cleaning', 'agreement', 33000, '2023-01-10', '2026-10-31')['amount'])->toBe(33000);
});
