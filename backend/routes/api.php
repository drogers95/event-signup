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
Route::post('/events/{event}/raise-capacity', [EventController::class, 'raiseCapacity']);
Route::post('/events/{event}/signups', [SignupController::class, 'store']);
Route::post('/signups/{signup}/cancel', [SignupController::class, 'cancel']);
