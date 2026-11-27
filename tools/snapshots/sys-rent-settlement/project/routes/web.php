<?php

use App\Http\Controllers\MoveOutController;
use Illuminate\Support\Facades\Route;

Route::redirect('/', '/move-outs');
Route::get('/move-outs', [MoveOutController::class, 'index'])->name('move-outs.index');
Route::get('/move-outs/{moveOut}', [MoveOutController::class, 'show'])->name('move-outs.show');
Route::post('/move-outs/{moveOut}/items', [MoveOutController::class, 'storeItem'])->name('move-outs.items.store');
Route::get('/move-outs/{moveOut}/pdf', [MoveOutController::class, 'pdf'])->name('move-outs.pdf');
