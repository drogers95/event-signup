<?php

namespace Database\Factories;

use App\Models\Event;
use Illuminate\Database\Eloquent\Factories\Factory;

/** @extends Factory<Event> */
class EventFactory extends Factory
{
    /** @return array<string, mixed> */
    public function definition(): array
    {
        return [
            'name' => fake()->words(3, true),
            'date' => today()->addWeek(),
            'capacity' => 10,
        ];
    }

    public function past(): static
    {
        return $this->state(['date' => today()->subWeek()]);
    }
}
