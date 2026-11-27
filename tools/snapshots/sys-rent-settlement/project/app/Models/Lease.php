<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasOne;

/** 契約 */
class Lease extends Model
{
    protected $fillable = ['code', 'room_id', 'tenant_id', 'starts_on', 'rent', 'common_fee', 'deposit', 'proration'];

    protected function casts(): array
    {
        return ['starts_on' => 'immutable_date'];
    }

    public function room(): BelongsTo
    {
        return $this->belongsTo(Room::class);
    }

    public function tenant(): BelongsTo
    {
        return $this->belongsTo(Tenant::class);
    }

    public function moveOut(): HasOne
    {
        return $this->hasOne(MoveOut::class);
    }

    /** 1 か月分（家賃 + 共益費。住居の家賃は非課税） */
    public function monthly(): int
    {
        return $this->rent + $this->common_fee;
    }
}
