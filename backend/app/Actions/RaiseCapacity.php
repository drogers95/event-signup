<?php

namespace App\Actions;

use App\Enums\SignupStatus;
use App\Models\Event;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;
use Symfony\Component\HttpKernel\Exception\ConflictHttpException;

final class RaiseCapacity
{
    /** @return int how many people moved off the waitlist */
    public function handle(int $eventId, int $capacity): int
    {
        return DB::transaction(function () use ($eventId, $capacity) {
            // The same lock as signing up and cancelling, so none of them can interleave.
            $event = Event::query()->lockForUpdate()->findOrFail($eventId);

            if (! $event->isOpen()) {
                throw new ConflictHttpException('This event has already taken place.');
            }

            // Lowering it could mean taking a place away from someone already confirmed.
            if ($capacity <= $event->capacity) {
                throw ValidationException::withMessages([
                    'capacity' => "This event already has {$event->capacity} places. Enter a higher number.",
                ]);
            }

            $event->update(['capacity' => $capacity]);

            // The new places belong to the people already waiting. Left open, the next
            // person to sign up would jump the queue.
            $freePlaces = $capacity - $event->confirmed()->count();
            $next = $event->waitlist()->limit($freePlaces)->pluck('id');

            return $event->signups()->whereKey($next)->update([
                'status' => SignupStatus::Confirmed,
                'promoted_at' => now(),
            ]);
        });
    }
}
