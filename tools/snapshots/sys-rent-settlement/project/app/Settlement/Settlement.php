<?php

namespace App\Settlement;

/** 精算の結果（円） */
final readonly class Settlement
{
    public function __construct(
        public int $deposit,    // 敷金
        public array $rent,     // 退去月の日割り（days・base・amount）
        public int $rentRefund, // 前払いの家賃との差額（返金）
        public array $lines,    // 原状回復の項目ごとの借主負担
        public int $subtotal,   // 借主負担の合計（税抜）
        public int $tax,        // 消費税（工事費だけ）
        public int $balance,    // 敷金 + 返金 − 借主負担 − 消費税
    ) {}

    /** 返還額（敷金で足りないときは 0） */
    public function refund(): int
    {
        return max(0, $this->balance);
    }

    /** 追加請求額（敷金で足りない分） */
    public function charge(): int
    {
        return max(0, -$this->balance);
    }
}
