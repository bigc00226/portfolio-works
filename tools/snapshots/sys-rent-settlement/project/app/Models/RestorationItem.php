<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/** 原状回復の項目（部位ごとの工事費・税抜） */
class RestorationItem extends Model
{
    public const CAUSES = ['negligence' => '故意・過失', 'wear' => '経年劣化・通常損耗', 'agreement' => '特約'];

    protected $fillable = ['move_out_id', 'part', 'detail', 'cause', 'cost', 'installed_on'];

    protected function casts(): array
    {
        return ['installed_on' => 'immutable_date'];
    }

    public function moveOut(): BelongsTo
    {
        return $this->belongsTo(MoveOut::class);
    }

    /** 部位の名前と耐用年数（config/settlement.php） */
    public function partLabel(): string
    {
        return config("settlement.parts.{$this->part}.label");
    }

    public function causeLabel(): string
    {
        return self::CAUSES[$this->cause];
    }
}
