<?php

namespace Database\Seeders;

use App\Models\Lease;
use App\Models\MoveOut;
use App\Models\Property;
use App\Models\Tenant;
use Illuminate\Database\Seeder;

/** 開発用データ（すべて架空：サンプル住宅管理が管理する 2 棟） */
class DatabaseSeeder extends Seeder
{
    public function run(): void
    {
        $heights = Property::create(['name' => 'サンプルハイツ北町', 'address' => 'サンプル市北町 3-12', 'built_year' => 2014]);
        $corpo = Property::create(['name' => 'みほん台コーポ', 'address' => 'みほん町 2-4-8', 'built_year' => 1998]);
        $r203 = $heights->rooms()->create(['number' => '203', 'layout' => '1K', 'area' => 24.5]);
        $r302 = $heights->rooms()->create(['number' => '302', 'layout' => '1LDK', 'area' => 38.2]);
        $r105 = $corpo->rooms()->create(['number' => '105', 'layout' => '2DK', 'area' => 41.0]);

        // 1. 3 年 10 か月：クロスのヤニ（故意・過失）、床の日焼け（経年劣化）、特約のクリーニング
        $lease = Lease::create(['code' => 'C-2023-004', 'room_id' => $r203->id, 'tenant_id' => Tenant::create(['name' => '北村 遥', 'phone' => '090-0000-1234'])->id,
            'starts_on' => '2023-01-10', 'rent' => 68000, 'common_fee' => 4000, 'deposit' => 136000, 'proration' => 'actual']);
        MoveOut::create(['lease_id' => $lease->id, 'moves_out_on' => '2026-10-31', 'inspected_on' => '2026-10-31'])->items()->createMany([
            ['part' => 'wallpaper', 'detail' => '洋室 北面 タバコのヤニ', 'cause' => 'negligence', 'cost' => 48000],
            ['part' => 'cushion_floor', 'detail' => '台所 日焼けによる変色', 'cause' => 'wear', 'cost' => 32000],
            ['part' => 'cleaning', 'detail' => '室内全体（特約）', 'cause' => 'agreement', 'cost' => 33000],
        ]);

        // 2. 6 年 7 か月・ペットの傷（日割りは 30 日の契約）
        $lease = Lease::create(['code' => 'C-2020-011', 'room_id' => $r105->id, 'tenant_id' => Tenant::create(['name' => '森田 健一', 'phone' => '090-0000-5678'])->id,
            'starts_on' => '2020-04-01', 'rent' => 54000, 'common_fee' => 2000, 'deposit' => 54000, 'proration' => 'thirty']);
        MoveOut::create(['lease_id' => $lease->id, 'moves_out_on' => '2026-10-24', 'inspected_on' => '2026-10-26'])->items()->createMany([
            ['part' => 'fusuma', 'detail' => '和室 襖 4 枚 ペットのひっかき傷', 'cause' => 'negligence', 'cost' => 16000],
            ['part' => 'wallpaper', 'detail' => '洋室 腰の高さ ペットのひっかき傷', 'cause' => 'negligence', 'cost' => 52000],
            ['part' => 'flooring', 'detail' => '洋室 ペットの爪の傷', 'cause' => 'negligence', 'cost' => 45000],
            ['part' => 'cleaning', 'detail' => '室内全体（特約）', 'cause' => 'agreement', 'cost' => 38500],
        ]);

        // 3. 今日の立会い（項目は立会いのあとに入力）
        $lease = Lease::create(['code' => 'C-2024-021', 'room_id' => $r302->id, 'tenant_id' => Tenant::create(['name' => '石井 千尋', 'phone' => '090-0000-9012'])->id,
            'starts_on' => '2024-08-01', 'rent' => 85000, 'common_fee' => 5000, 'deposit' => 170000, 'proration' => 'actual']);
        MoveOut::create(['lease_id' => $lease->id, 'moves_out_on' => '2026-11-02', 'inspected_on' => '2026-11-02'])->items()->createMany([
            ['part' => 'cleaning', 'detail' => '室内全体（特約）', 'cause' => 'agreement', 'cost' => 44000],
        ]);
    }
}
