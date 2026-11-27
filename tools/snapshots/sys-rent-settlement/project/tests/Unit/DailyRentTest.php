<?php

use App\Models\Lease;
use App\Settlement\DailyRent;
use Carbon\CarbonImmutable;

// 家賃 80,000 円 + 共益費 4,000 円 = 1 か月 84,000 円
function lease(string $proration = 'actual'): Lease
{
    return new Lease(['rent' => 80000, 'common_fee' => 4000, 'proration' => $proration]);
}

function rentOn(string $date, string $proration = 'actual'): array
{
    return DailyRent::forMonth(lease($proration), CarbonImmutable::parse($date));
}

it('11 月 18 日退去：30 日の月の 18 日分', function () {
    expect(rentOn('2026-11-18'))->toBe(['days' => 18, 'base' => 30, 'amount' => 50400]);
});

it('2 月 14 日退去：28 日の月のちょうど半分', function () {
    expect(rentOn('2026-02-14'))->toBe(['days' => 14, 'base' => 28, 'amount' => 42000]);
});

it('1 月 31 日退去：31 日の月の 1 か月分（家賃を超えない）', function () {
    expect(rentOn('2026-01-31'))->toBe(['days' => 31, 'base' => 31, 'amount' => 84000]);
});

it('30 日で割る契約：1 月 31 日退去は 1 か月分', function () {
    expect(rentOn('2026-01-31', 'thirty'))->toBe(['days' => 30, 'base' => 30, 'amount' => 84000]);
});

it('30 日で割る契約：2 月 28 日退去は 28 日分', function () {
    expect(rentOn('2026-02-28', 'thirty'))->toBe(['days' => 28, 'base' => 30, 'amount' => 78400]);
});
