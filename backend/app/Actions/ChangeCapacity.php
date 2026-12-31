<?php

namespace App\Actions;

use App\Enums\SignupStatus;
use App\Models\Event;
use Illuminate\Support\Facades\DB;
use Symfony\Component\HttpKernel\Exception\ConflictHttpException;

final class ChangeCapacity
{
    /** @return array{promoted: int, moved_back: int} how many people changed list */
    public function handle(int $eventId, int $capacity): array
    {
        return DB::transaction(function () use ($eventId, $capacity) {
            // The same lock as signing up and cancelling, so none of them can interleave.
            $event = Event::query()->lockForUpdate()->findOrFail($eventId);

            if (! $event->isOpen()) {
                throw new ConflictHttpException('This event has already taken place.');
            }

            $event->update(['capacity' => $capacity]);
            $freePlaces = $capacity - $event->confirmed()->count();

            return [
                'promoted' => $freePlaces > 0 ? $this->promote($event, $freePlaces) : 0,
                'moved_back' => $freePlaces < 0 ? $this->moveBack($event, -$freePlaces) : 0,
            ];
        });
    }

    /** New places belong to the people waiting. Left open, the next to sign up would jump the queue. */
    private function promote(Event $event, int $count): int
    {
        $next = $event->waitlist()->limit($count)->pluck('id');

        return $event->signups()->whereKey($next)->update([
            'status' => SignupStatus::Confirmed,
            'promoted_at' => now(),
        ]);
    }

    /**
     * The last to sign up lose their place first. Everyone confirmed signed up before everyone
     * waiting, and the waitlist is in id order, so they land at the front of it.
     */
    private function moveBack(Event $event, int $count): int
    {
        $last = $event->confirmed()->reorder('id', 'desc')->limit($count)->pluck('id');

        return $event->signups()->whereKey($last)->update([
            'status' => SignupStatus::Waitlisted,
            'promoted_at' => null,
        ]);
    }
}
