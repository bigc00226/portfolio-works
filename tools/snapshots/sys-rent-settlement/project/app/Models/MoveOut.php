<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

/** 退去 */
class MoveOut extends Model
{
    protected $fillable = ['lease_id', 'moves_out_on', 'inspected_on'];

    protected function casts(): array
    {
        return ['moves_out_on' => 'immutable_date', 'inspected_on' => 'immutable_date'];
    }

    public function lease(): BelongsTo
    {
        return $this->belongsTo(Lease::class);
    }

    public function items(): HasMany
    {
        return $this->hasMany(RestorationItem::class);
    }
}
