<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/** 部屋 */
class Room extends Model
{
    protected $fillable = ['property_id', 'number', 'layout', 'area'];

    public function property(): BelongsTo
    {
        return $this->belongsTo(Property::class);
    }
}
