<?php

namespace App\Http\Resources;

use App\Models\Event;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * Expects confirmed_count and waitlist_count. Adds the two lists when they are loaded.
 *
 * @mixin Event
 */
class EventResource extends JsonResource
{
    /** @return array<string, mixed> */
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'name' => $this->name,
            'date' => $this->date->format('Y-m-d'),
            'capacity' => $this->capacity,
            'places_left' => max(0, $this->capacity - $this->confirmed_count),
            'waitlist_count' => $this->waitlist_count,
            'is_open' => $this->isOpen(),
            'confirmed' => SignupResource::collection($this->whenLoaded('confirmed')),
            'waitlist' => SignupResource::collection($this->whenLoaded('waitlist')),
        ];
    }
}
