<?php

namespace App\Actions;

use App\Enums\SignupStatus;
use App\Models\Event;
use App\Models\Signup;
use Illuminate\Support\Facades\DB;
use Symfony\Component\HttpKernel\Exception\ConflictHttpException;

final class CancelSignup
{
    /** @return Signup|null the person promoted from the waitlist, if any */
    public function handle(Signup $signup): ?Signup
    {
        return DB::transaction(function () use ($signup) {
            $event = Event::query()->lockForUpdate()->findOrFail($signup->event_id);

            // The copy we were given was read before the lock. Another request may
            // have cancelled or promoted this person since.
            $signup->refresh();

            if ($signup->status === SignupStatus::Cancelled) {
                return null;
            }

            if ($event->isPast()) {
                throw new ConflictHttpException('This event has already taken place.');
            }

            $freedAPlace = $signup->status === SignupStatus::Confirmed;
            $signup->update(['status' => SignupStatus::Cancelled, 'cancelled_at' => now()]);

            // Once sign-ups close the waitlist is over, so nobody is promoted.
            if (! $freedAPlace || ! $event->isOpen()) {
                return null;
            }

            $next = $event->signups()
                ->where('status', SignupStatus::Waitlisted)
                ->orderBy('id')
                ->first();

            $next?->update(['status' => SignupStatus::Confirmed, 'promoted_at' => now()]);

            return $next;
        });
    }
}
