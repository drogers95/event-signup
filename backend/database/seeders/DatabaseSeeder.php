<?php

namespace Database\Seeders;

use App\Enums\SignupStatus;
use App\Models\Event;
use DateTimeInterface;
use Illuminate\Database\Seeder;

/** Four events that between them show every state on first load. */
class DatabaseSeeder extends Seeder
{
    private const PEOPLE = ['Ana', 'Ben', 'Chloe', 'Dev', 'Elif', 'Farah', 'George', 'Hana'];

    public function run(): void
    {
        $this->event('Laravel Meetup', 7, 20, confirmed: 6, closesAt: today()->addDays(6)->setTime(17, 0));
        $this->event('React Native Workshop', 14, 5, confirmed: 4);
        $this->event('Founders Breakfast', 21, 3, confirmed: 3, waitlisted: 3);
        $this->event('Winter Social', -7, 10, confirmed: 8);
    }

    // Rows are written directly: the sign-up action refuses past events.
    private function event(string $name, int $daysAway, int $capacity, int $confirmed, int $waitlisted = 0, ?DateTimeInterface $closesAt = null): void
    {
        $event = Event::create([
            'name' => $name,
            'date' => today()->addDays($daysAway),
            'capacity' => $capacity,
            'closes_at' => $closesAt,
        ]);

        foreach (array_slice(self::PEOPLE, 0, $confirmed + $waitlisted) as $i => $person) {
            $event->signups()->create([
                'name' => $person,
                'email' => strtolower($person).'@example.com',
                'status' => $i < $confirmed ? SignupStatus::Confirmed : SignupStatus::Waitlisted,
            ]);
        }
    }
}
