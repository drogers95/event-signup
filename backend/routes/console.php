<?php

use App\Actions\CancelSignup;
use App\Actions\RaiseCapacity;
use App\Actions\SignUpForEvent;
use App\Models\Signup;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

// Used by tests/Concurrency/RaceTest.php, which starts many of these at once.
// Each process boots, connects, then waits for the same moment before acting.
if (app()->environment('testing')) {
    Artisan::command('test:race {action} {id} {runner} {startAt}', function () {
        $action = $this->argument('action');
        $signup = $action === 'cancel' ? Signup::findOrFail($this->argument('id')) : null;
        DB::select('SELECT 1');

        time_sleep_until(max((float) $this->argument('startAt'), microtime(true) + 0.001));

        if ($signup) {
            app(CancelSignup::class)->handle($signup);
        } elseif ($action === 'raise') {
            // Each runner asks for a different number, from 10 up.
            try {
                app(RaiseCapacity::class)->handle((int) $this->argument('id'), 10 + (int) $this->argument('runner'));
            } catch (ValidationException) {
                // Someone else had already raised it further, which is a correct outcome.
            }
        } else {
            $runner = $this->argument('runner');
            app(SignUpForEvent::class)->handle((int) $this->argument('id'), "Runner $runner", "runner$runner@example.com");
        }
    });
}
