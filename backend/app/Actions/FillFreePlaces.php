<?php

namespace App\Actions;

use App\Enums\SignupStatus;
use App\Models\Event;

/** Gives free places to the front of the waitlist. Call it only while holding the event's lock. */
final class FillFreePlaces
{
    /** @return int how many people were promoted */
    public function handle(Event $event): int
    {
        $freePlaces = $event->capacity - $event->confirmed()->count();

        if ($freePlaces <= 0) {
            return 0;
        }

        $next = $event->waitlist()->limit($freePlaces)->pluck('id');

        return $event->signups()->whereKey($next)->update([
            'status' => SignupStatus::Confirmed,
            'promoted_at' => now(),
        ]);
    }
}
