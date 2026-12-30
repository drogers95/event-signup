<?php

namespace App\Http\Controllers;

use App\Http\Requests\StoreEventRequest;
use App\Http\Resources\EventResource;
use App\Models\Event;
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
        $event->load(['confirmed', 'waitlist']);
        // Counted from the loaded rows, so the numbers always match the lists.
        $event->confirmed_count = $event->confirmed->count();
        $event->waitlist_count = $event->waitlist->count();

        return new EventResource($event);
    }
}
