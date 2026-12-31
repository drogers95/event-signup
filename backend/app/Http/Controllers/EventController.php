<?php

namespace App\Http\Controllers;

use App\Actions\ChangeCapacity;
use App\Enums\SignupStatus;
use App\Http\Requests\ChangeCapacityRequest;
use App\Http\Requests\StoreEventRequest;
use App\Http\Resources\EventResource;
use App\Models\Event;
use App\Models\Signup;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;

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
            ->partition(fn (Event $event) => $event->isOpen());

        return EventResource::collection($upcoming->concat($past->reverse()));
    }

    public function store(StoreEventRequest $request): EventResource
    {
        $event = Event::create($request->validated());

        return new EventResource($event->loadCount(['confirmed', 'waitlist']));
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
            'event' => new EventResource(Event::withCount(['confirmed', 'waitlist'])->findOrFail($event)),
            'promoted_count' => $moved['promoted'],
            'moved_back_count' => $moved['moved_back'],
        ]]);
    }
}
