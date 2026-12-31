<?php

namespace App\Actions;

use App\Models\Event;
use Carbon\CarbonImmutable;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;
use Symfony\Component\HttpKernel\Exception\ConflictHttpException;

final class SetClosingTime
{
    public function __construct(private FillFreePlaces $fillFreePlaces) {}

    /** @param CarbonImmutable|null $closesAt null reopens sign-ups */
    public function handle(int $eventId, ?CarbonImmutable $closesAt): void
    {
        DB::transaction(function () use ($eventId, $closesAt) {
            // The same lock as signing up, so once this returns nobody else can get in.
            $event = Event::query()->lockForUpdate()->findOrFail($eventId);

            if ($event->isPast()) {
                throw new ConflictHttpException('This event has already taken place.');
            }

            // The event's day ends last at UTC-12, twelve hours after it ends in UTC.
            if ($closesAt?->greaterThan($event->date->endOfDay()->addHours(12))) {
                throw ValidationException::withMessages([
                    'closes_at' => 'Sign-ups must close on or before the day of the event.',
                ]);
            }

            $event->update(['closes_at' => $closesAt]);

            // Places may have been given up while sign-ups were closed. If this reopens them, those
            // go to the people who were waiting, before anyone new can sign up.
            if ($event->isOpen()) {
                $this->fillFreePlaces->handle($event);
            }
        });
    }
}
