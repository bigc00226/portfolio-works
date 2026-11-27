<?php

namespace Tests;

use Illuminate\Foundation\Testing\TestCase as BaseTestCase;

abstract class TestCase extends BaseTestCase
{
    // PHP は WebAssembly 版（php-wasm）：デストラクタで実行される artisan（PendingCommand）が動かないため、
    // RefreshDatabase・seed() の artisan はその場で直接呼ぶ
    public $mockConsoleOutput = false;
}
