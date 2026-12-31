<?php

namespace App\Http\Controllers;

use App\Actions\ChangeCapacity;
use App\Actions\SetClosingTime;
use App\Enums\SignupStatus;
use App\Http\Requests\ChangeCapacityRequest;
use App\Http\Requests\CloseSignupsRequest;
use App\Http\Requests\StoreEventRequest;
use App\Http\Resources\EventResource;
use App\Models\Event;
use App\Models\Signup;
use Carbon\CarbonImmutable;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Support\Facades\DB;

class EventController extends Controller
{
    /** Upcoming events first, soonest first, then past events, latest first. */
    public function index(): AnonymousResourceCollection
    {
        [$upcoming, $past] = Event::query()
            ->withCount(['confirmed', 'waitlist'])
            ->orderBy('date')
            ->orderBy('id')
            ->get()
            ->partition(fn (Event $event) => ! $event->isPast());

        return EventResource::collection($upcoming->concat($past->reverse()));
    }

    public function store(StoreEventRequest $request, SetClosingTime $setClosingTime): EventResource
    {
        $event = DB::transaction(function () use ($request, $setClosingTime) {
            $event = Event::create($request->safe()->except('closes_at'));

            if ($request->validated('closes_at') !== null) {
                $setClosingTime->handle($event->id, CarbonImmutable::parse($request->validated('closes_at'))->utc());
            }

            return $event;
        });

        // The summary is read afresh, so mark it as new again: that is what makes the answer a 201.
        return tap($this->summary($event->id), fn (EventResource $summary) => $summary->resource->wasRecentlyCreated = true);
    }

    public function show(Event $event): EventResource
    {
        // One query for both lists. With two, someone promoted in between could be in neither.
        $active = $event->signups()
            ->where('status', '!=', SignupStatus::Cancelled)
            ->orderBy('id')
            ->get()
            ->groupBy(fn (Signup $signup) => $signup->status->value);

        $confirmed = $active->get(SignupStatus::Confirmed->value, new Collection);
        $waitlist = $active->get(SignupStatus::Waitlisted->value, new Collection);

        $event->setRelation('confirmed', $confirmed)->setRelation('waitlist', $waitlist);
        $event->confirmed_count = $confirmed->count();
        $event->waitlist_count = $waitlist->count();

        return new EventResource($event);
    }

    // As with signing up, the action loads the event itself, under the lock.
    public function changeCapacity(ChangeCapacityRequest $request, int $event, ChangeCapacity $change): JsonResponse
    {
        $moved = $change->handle($event, $request->integer('capacity'));

        return response()->json(['data' => [
            'event' => $this->summary($event),
            'promoted_count' => $moved['promoted'],
            'moved_back_count' => $moved['moved_back'],
        ]]);
    }

    public function close(CloseSignupsRequest $request, int $event, SetClosingTime $setClosingTime): EventResource
    {
        $setClosingTime->handle($event, $request->closesAt());

        return $this->summary($event);
    }

    public function reopen(int $event, SetClosingTime $setClosingTime): EventResource
    {
        $setClosingTime->handle($event, null);

        return $this->summary($event);
    }

    private function summary(int $eventId): EventResource
    {
        return new EventResource(Event::withCount(['confirmed', 'waitlist'])->findOrFail($eventId));
    }
}
