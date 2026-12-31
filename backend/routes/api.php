<?php

use App\Http\Controllers\EventController;
use App\Http\Controllers\SignupController;
use Illuminate\Support\Facades\Route;

// Up to 18 digits, so an id always fits a Postgres bigint. Anything else is a 404.
Route::pattern('event', '[0-9]{1,18}');
Route::pattern('signup', '[0-9]{1,18}');

Route::get('/events', [EventController::class, 'index']);
Route::post('/events', [EventController::class, 'store']);
Route::get('/events/{event}', [EventController::class, 'show']);
Route::put('/events/{event}/capacity', [EventController::class, 'changeCapacity']);
Route::post('/events/{event}/close', [EventController::class, 'close']);
Route::post('/events/{event}/reopen', [EventController::class, 'reopen']);
Route::post('/events/{event}/signups', [SignupController::class, 'store']);
Route::post('/signups/{signup}/cancel', [SignupController::class, 'cancel']);
