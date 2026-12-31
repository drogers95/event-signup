<?php

namespace App\Actions;

use App\Enums\SignupStatus;
use App\Models\Event;
use App\Models\Signup;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;
use Symfony\Component\HttpKernel\Exception\ConflictHttpException;

final class SignUpForEvent
{
    public function handle(int $eventId, string $name, string $email): Signup
    {
        // Here, not only in the request, so the duplicate rule holds for every caller.
        $email = Str::lower(trim($email));

        return DB::transaction(function () use ($eventId, $name, $email) {
            // Lock first. Everything read below is stable until commit.
            $event = Event::query()->lockForUpdate()->findOrFail($eventId);

            if (! $event->isOpen()) {
                throw new ConflictHttpException($event->isPast()
                    ? 'This event has already taken place.'
                    : 'Sign-ups for this event are closed.');
            }

            $alreadySignedUp = $event->signups()
                ->where('email', $email)
                ->where('status', '!=', SignupStatus::Cancelled)
                ->exists();

            if ($alreadySignedUp) {
                throw ValidationException::withMessages([
                    'email' => 'This email is already signed up for this event.',
                ]);
            }

            $confirmed = $event->signups()->where('status', SignupStatus::Confirmed)->count();

            return $event->signups()->create([
                'name' => $name,
                'email' => $email,
                'status' => $confirmed < $event->capacity
                    ? SignupStatus::Confirmed
                    : SignupStatus::Waitlisted,
            ]);
        });
    }
}
