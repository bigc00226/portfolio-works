<?php

// 退去精算の設定
// 部位の耐用年数は、国土交通省「原状回復をめぐるトラブルとガイドライン（再改訂版）」の考え方による。
// life が null の部位は経過年数を考慮しない（畳表・襖紙などの消耗品、フローリングの部分補修）。
return [
    'parts' => [
        'wallpaper' => ['label' => 'クロス（壁・天井）', 'life' => 6],
        'cushion_floor' => ['label' => 'クッションフロア', 'life' => 6],
        'carpet' => ['label' => 'カーペット', 'life' => 6],
        'aircon' => ['label' => 'エアコン', 'life' => 6],
        'flooring' => ['label' => 'フローリング（部分補修）', 'life' => null],
        'tatami' => ['label' => '畳表', 'life' => null],
        'fusuma' => ['label' => '襖紙・障子紙', 'life' => null],
        'cleaning' => ['label' => 'ハウスクリーニング', 'life' => null],
    ],

    // 工事費の消費税（%）。住居の家賃・共益費は非課税
    'tax_rate' => 10,

    // 精算書の発行日（開発用に .env の APP_TODAY で固定できる）
    'today' => env('APP_TODAY'),
];
