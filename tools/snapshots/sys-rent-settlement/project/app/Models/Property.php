<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

/** 物件 */
class Property extends Model
{
    protected $fillable = ['name', 'address', 'built_year'];

    public function rooms(): HasMany
    {
        return $this->hasMany(Room::class);
    }
}
