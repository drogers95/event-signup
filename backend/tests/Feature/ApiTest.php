<?php

namespace Tests\Feature;

use App\Models\Event;
use App\Models\Signup;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use PHPUnit\Framework\Attributes\DataProvider;
use Tests\TestCase;

class ApiTest extends TestCase
{
    use RefreshDatabase;

    public function test_events_are_listed_upcoming_first_with_places_left(): void
    {
        Event::factory()->past()->create(['name' => 'Past']);
        Event::factory()->create(['name' => 'Later', 'date' => today()->addMonth()]);
        $soon = Event::factory()->create(['name' => 'Soon', 'date' => today()->addDay(), 'capacity' => 3]);
        Signup::factory()->for($soon)->count(2)->create();

        $this->getJson('/api/events')
            ->assertOk()
            ->assertJsonPath('data.*.name', ['Soon', 'Later', 'Past'])
            ->assertJsonPath('data.*.is_open', [true, true, false])
            ->assertJsonPath('data.0.places_left', 1)
            ->assertJsonMissingPath('data.0.confirmed');
    }

    public function test_an_event_can_be_created(): void
    {
        $date = today()->addWeek()->format('Y-m-d');

        $this->postJson('/api/events', ['name' => 'Launch', 'date' => $date, 'capacity' => 5])
            ->assertCreated()
            ->assertJsonPath('data.date', $date)
            ->assertJsonPath('data.places_left', 5)
            ->assertJsonPath('data.waitlist_count', 0);
    }

    /** @return array<string, array{array<string, mixed>, string}> */
    public static function invalidEvents(): array
    {
        return [
            'no name' => [['name' => ' '], 'name'],
            'past date' => [['date' => '2020-01-01'], 'date'],
            'wrong date format' => [['date' => '01/02/2099'], 'date'],
            'no places' => [['capacity' => 0], 'capacity'],
            'too many places' => [['capacity' => 10001], 'capacity'],
            'part of a place' => [['capacity' => 1.5], 'capacity'],
        ];
    }

    /** @param array<string, mixed> $change */
    #[DataProvider('invalidEvents')]
    public function test_an_invalid_event_is_rejected(array $change, string $field): void
    {
        $this->postJson('/api/events', [...['name' => 'Launch', 'date' => '2099-01-01', 'capacity' => 5], ...$change])
            ->assertUnprocessable()
            ->assertOnlyJsonValidationErrors($field);
    }

    public function test_an_event_is_shown_with_both_lists_and_no_full_email(): void
    {
        $event = Event::factory()->create(['capacity' => 1]);
        Signup::factory()->for($event)->create(['name' => 'Ana', 'email' => 'ana@example.com']);
        Signup::factory()->for($event)->waitlisted()->create(['name' => 'Ben', 'email' => 'ben@example.com']);

        $this->getJson("/api/events/{$event->id}")
            ->assertOk()
            ->assertJsonPath('data.places_left', 0)
            ->assertJsonPath('data.waitlist_count', 1)
            ->assertJsonPath('data.confirmed.0.email_masked', 'a***@example.com')
            ->assertJsonPath('data.waitlist.0.name', 'Ben')
            ->assertDontSee('ana@example.com')
            ->assertDontSee('ben@example.com');
    }

    public function test_an_event_reads_both_lists_in_one_query(): void
    {
        $event = Event::factory()->create();
        DB::enableQueryLog();

        $this->getJson("/api/events/{$event->id}")->assertOk()->assertJsonPath('data.confirmed', []);

        $onSignups = array_filter(DB::getQueryLog(), fn (array $q) => str_contains($q['query'], 'from "signups"'));
        $this->assertCount(1, $onSignups);
    }

    public function test_signing_up_says_which_list_the_person_is_on(): void
    {
        $event = Event::factory()->create(['capacity' => 1]);
        $url = "/api/events/{$event->id}/signups";

        $this->postJson($url, ['name' => 'Ana', 'email' => 'ana@example.com'])
            ->assertCreated()
            ->assertJsonPath('data.status', 'confirmed')
            ->assertDontSee('ana@example.com');
        $this->postJson($url, ['name' => 'Ben', 'email' => 'ben@example.com'])
            ->assertCreated()
            ->assertJsonPath('data.status', 'waitlisted');
        $this->postJson($url, ['name' => 'Ana', 'email' => 'ANA@example.com'])
            ->assertUnprocessable()
            ->assertOnlyJsonValidationErrors('email');
        $this->postJson($url, ['name' => 'Cy', 'email' => 'nonsense'])
            ->assertUnprocessable()
            ->assertOnlyJsonValidationErrors('email');
    }

    public function test_cancelling_reports_who_was_promoted_and_can_be_repeated(): void
    {
        $event = Event::factory()->create(['capacity' => 1]);
        $ana = Signup::factory()->for($event)->create();
        Signup::factory()->for($event)->waitlisted()->create(['name' => 'Ben', 'email' => 'ben@example.com']);

        $this->postJson("/api/signups/{$ana->id}/cancel")
            ->assertOk()
            ->assertJsonPath('data.cancelled.status', 'cancelled')
            ->assertJsonPath('data.promoted.name', 'Ben')
            ->assertDontSee('ben@example.com');
        $this->postJson("/api/signups/{$ana->id}/cancel")
            ->assertOk()
            ->assertJsonPath('data.promoted', null);
    }

    public function test_changing_the_capacity_reports_how_many_people_moved(): void
    {
        $event = Event::factory()->create(['capacity' => 1]);
        Signup::factory()->for($event)->create();
        Signup::factory()->for($event)->waitlisted()->create();
        $url = "/api/events/{$event->id}/capacity";

        $this->putJson($url, ['capacity' => 5])
            ->assertOk()
            ->assertJsonPath('data.promoted_count', 1)
            ->assertJsonPath('data.moved_back_count', 0)
            ->assertJsonPath('data.event.capacity', 5)
            ->assertJsonPath('data.event.places_left', 3);
        $this->putJson($url, ['capacity' => 1])
            ->assertOk()
            ->assertJsonPath('data.promoted_count', 0)
            ->assertJsonPath('data.moved_back_count', 1)
            ->assertJsonPath('data.event.waitlist_count', 1);

        foreach ([null, 0, 10001, 'lots'] as $invalid) {
            $this->putJson($url, ['capacity' => $invalid])
                ->assertUnprocessable()
                ->assertOnlyJsonValidationErrors('capacity');
        }
        $this->putJson('/api/events/999/capacity', ['capacity' => 5])->assertNotFound();
    }

    public function test_a_closed_event_answers_409(): void
    {
        $event = Event::factory()->past()->create();
        $signup = Signup::factory()->for($event)->create();

        $this->postJson("/api/events/{$event->id}/signups", ['name' => 'Ana', 'email' => 'ana@example.com'])
            ->assertConflict()
            ->assertJsonPath('message', 'This event has already taken place.');
        $this->postJson("/api/signups/{$signup->id}/cancel")->assertConflict();
    }

    public function test_unknown_ids_answer_404(): void
    {
        $this->getJson('/api/events/999')->assertNotFound();
        $this->getJson('/api/events/abc')->assertNotFound();
        $this->getJson('/api/events/99999999999999999999999')->assertNotFound();
        $this->postJson('/api/events/999/signups', ['name' => 'Ana', 'email' => 'ana@example.com'])->assertNotFound();
        $this->postJson('/api/signups/999/cancel')->assertNotFound();
    }
}
