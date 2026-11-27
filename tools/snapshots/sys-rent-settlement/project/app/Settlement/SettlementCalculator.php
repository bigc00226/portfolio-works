<?php

namespace App\Settlement;

use App\Models\MoveOut;

/**
 * 敷金の精算：敷金 + 退去月の家賃の返金 − 原状回復の借主負担 − 消費税
 * 家賃は前払い（退去月の 1 か月分は受け取り済み）なので、日割りとの差額を返す。
 * 住居の家賃・共益費は非課税、工事費は消費税 10%（1 円未満は切り捨て）
 */
final class SettlementCalculator
{
    public static function for(MoveOut $moveOut): Settlement
    {
        $lease = $moveOut->lease;
        $rent = DailyRent::forMonth($lease, $moveOut->moves_out_on);

        $lines = [];
        foreach ($moveOut->items as $item) {
            $from = $item->installed_on ?? $lease->starts_on;
            $lines[] = ['item' => $item] + RestorationShare::of($item, $from, $moveOut->moves_out_on);
        }
        $subtotal = array_sum(array_column($lines, 'amount'));
        $tax = intdiv($subtotal * config('settlement.tax_rate'), 100);
        $rentRefund = $lease->monthly() - $rent['amount'];

        return new Settlement(
            deposit: $lease->deposit,
            rent: $rent,
            rentRefund: $rentRefund,
            lines: $lines,
            subtotal: $subtotal,
            tax: $tax,
            balance: $lease->deposit + $rentRefund - $subtotal - $tax,
        );
    }
}
