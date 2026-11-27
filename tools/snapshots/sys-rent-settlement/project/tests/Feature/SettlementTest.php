<?php

use App\Models\MoveOut;
use App\Settlement\SettlementCalculator;

beforeEach(fn () => $this->seed());

it('敷金から差し引いて返還額を出す（消費税は工事費だけ）', function () {
    $s = SettlementCalculator::for(MoveOut::find(1));

    expect($s->rentRefund)->toBe(0)       // 10/31 退去：31 / 31 日分で前払いと同じ
        ->and($s->subtotal)->toBe(50333)  // 17,333 + 0 + 33,000
        ->and($s->tax)->toBe(5033)
        ->and($s->balance)->toBe(80634);
});

it('敷金で足りないときは追加請求（返還額をマイナスにしない）', function () {
    $this->get('/move-outs/2')
        ->assertOk()
        ->assertSee('追加請求額')
        ->assertSee('44,251 円')
        ->assertDontSee('-44,251');
});
