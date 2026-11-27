<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

/** 入居者 */
class Tenant extends Model
{
    protected $fillable = ['name', 'phone'];
}
