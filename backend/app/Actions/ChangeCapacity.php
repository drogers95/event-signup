<?php

namespace App\Actions;

use App\Enums\SignupStatus;
use App\Models\Event;
use Illuminate\Support\Facades\DB;
use Symfony\Component\HttpKernel\Exception\ConflictHttpException;

final class ChangeCapacity
{
    public function __construct(private FillFreePlaces $fillFreePlaces) {}

    /** @return array{promoted: int, moved_back: int} how many people changed list */
    public function handle(int $eventId, int $capacity): array
    {
        return DB::transaction(function () use ($eventId, $capacity) {
            // The same lock as signing up and cancelling, so none of them can interleave.
            $event = Event::query()->lockForUpdate()->findOrFail($eventId);

            if ($event->isPast()) {
                throw new ConflictHttpException('This event has already taken place.');
            }

            // The waitlist is over, so there would be nobody to promote and nowhere to move people back to.
            if (! $event->isOpen()) {
                throw new ConflictHttpException('Sign-ups are closed. Reopen them to change the capacity.');
            }

            $event->update(['capacity' => $capacity]);
            $tooMany = $event->confirmed()->count() - $capacity;

            return [
                // New places belong to the people waiting. Left open, the next to sign up would jump the queue.
                'promoted' => $this->fillFreePlaces->handle($event),
                'moved_back' => $tooMany > 0 ? $this->moveBack($event, $tooMany) : 0,
            ];
        });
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
