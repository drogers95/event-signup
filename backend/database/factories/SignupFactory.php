<?php

namespace Database\Factories;

use App\Enums\SignupStatus;
use App\Models\Event;
use App\Models\Signup;
use Illuminate\Database\Eloquent\Factories\Factory;

/** @extends Factory<Signup> */
class SignupFactory extends Factory
{
    /** @return array<string, mixed> */
    public function definition(): array
    {
        return [
            'event_id' => Event::factory(),
            'name' => fake()->firstName(),
            'email' => fake()->unique()->safeEmail(),
            'status' => SignupStatus::Confirmed,
        ];
    }

    public function waitlisted(): static
    {
        return $this->state(['status' => SignupStatus::Waitlisted]);
    }
}
