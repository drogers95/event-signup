<?php

namespace Tests\Feature;

use App\Models\Event;
use App\Models\Signup;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Testing\TestResponse;
use PHPUnit\Framework\Attributes\DataProvider;
use Tests\TestCase;

class ClosingTest extends TestCase
{
    use RefreshDatabase;

    private function signUp(Event $event, string $name): TestResponse
    {
        return $this->postJson("/api/events/{$event->id}/signups", ['name' => $name, 'email' => "$name@example.com"]);
    }

    public function test_closing_now_stops_sign_ups_and_reopening_allows_them_again(): void
    {
        $event = Event::factory()->create();

        $this->postJson("/api/events/{$event->id}/close")->assertOk()->assertJsonPath('data.is_open', false);
        $this->signUp($event, 'ana')
            ->assertConflict()
            ->assertJsonPath('message', 'Sign-ups for this event are closed.');

        $this->postJson("/api/events/{$event->id}/reopen")
            ->assertOk()
            ->assertJsonPath('data.is_open', true)
            ->assertJsonPath('data.closes_at', null);
        $this->signUp($event, 'ana')->assertCreated();
    }

    /** @return array<string, array{string}> the same moment, as written in different places */
    public static function sameMoment(): array
    {
        return [
            'UTC' => ['2027-03-05T15:00:00Z'],
            'as a browser sends it' => ['2027-03-05T15:00:00.000Z'],
            'New York' => ['2027-03-05T10:00:00-05:00'],
            'Helsinki' => ['2027-03-05T17:00:00+02:00'],
            'Mumbai, a half hour zone' => ['2027-03-05T20:30:00+05:30'],
            'Auckland, already the next day' => ['2027-03-06T04:00:00+13:00'],
        ];
    }

    #[DataProvider('sameMoment')]
    public function test_sign_ups_close_at_the_same_moment_whatever_the_time_zone(string $closesAt): void
    {
        $this->travelTo('2027-03-01 09:00:00');
        $event = Event::factory()->create(['date' => '2027-03-10']);

        $this->postJson("/api/events/{$event->id}/close", ['closes_at' => $closesAt])
            ->assertOk()
            ->assertJsonPath('data.closes_at', '2027-03-05T15:00:00Z')
            ->assertJsonPath('data.is_open', true);

        $this->travelTo('2027-03-05 14:59:59');
        $this->signUp($event, 'ana')->assertCreated();

        $this->travelTo('2027-03-05 15:00:00');
        $this->signUp($event, 'ben')->assertConflict();
        $this->getJson("/api/events/{$event->id}")
            ->assertJsonPath('data.is_open', false)
            ->assertJsonPath('data.is_past', false);
    }

    public function test_the_event_itself_ends_sign_ups_when_no_closing_time_is_set(): void
    {
        $event = Event::factory()->create(['date' => '2027-03-10']);

        $this->travelTo('2027-03-10 23:59:59');
        $this->signUp($event, 'ana')->assertCreated();

        $this->travelTo('2027-03-11 00:00:00');
        $this->signUp($event, 'ben')->assertConflict()->assertJsonPath('message', 'This event has already taken place.');
    }

    public function test_an_evening_closing_time_works_where_it_is_already_tomorrow_in_utc(): void
    {
        $this->travelTo('2027-03-01 09:00:00');
        $event = Event::factory()->create(['date' => '2027-03-10']);
        $this->postJson("/api/events/{$event->id}/close", ['closes_at' => '2027-03-10T21:00:00-05:00'])->assertOk();

        $this->travelTo('2027-03-11 01:59:59');
        $this->signUp($event, 'ana')->assertCreated();

        $this->travelTo('2027-03-11 02:00:00');
        $this->signUp($event, 'ben')->assertConflict();
        $this->getJson("/api/events/{$event->id}")->assertJsonPath('data.is_past', true);
    }

    /** One place, taken by Ana. Ben and Chloe are waiting. Sign-ups close in an hour. */
    private function fullEventClosingSoon(): Event
    {
        $event = Event::factory()->create(['capacity' => 1, 'closes_at' => now()->addHour()]);
        Signup::factory()->for($event)->create(['name' => 'Ana']);
        Signup::factory()->for($event)->waitlisted()->create(['name' => 'Ben']);
        Signup::factory()->for($event)->waitlisted()->create(['name' => 'Chloe']);

        return $event;
    }

    public function test_nobody_is_left_waiting_once_sign_ups_close(): void
    {
        $event = $this->fullEventClosingSoon();
        $this->getJson("/api/events/{$event->id}")
            ->assertJsonPath('data.waitlist.*.name', ['Ben', 'Chloe'])
            ->assertJsonPath('data.not_placed_count', 0);

        $this->travel(61)->minutes(); // Nothing else happens: time alone closes it.

        $this->getJson("/api/events/{$event->id}")
            ->assertJsonPath('data.confirmed.*.name', ['Ana'])
            ->assertJsonPath('data.waitlist', [])
            ->assertJsonPath('data.waitlist_count', 0)
            ->assertJsonPath('data.not_placed_count', 2);
        $this->getJson('/api/events')
            ->assertJsonPath('data.0.waitlist_count', 0)
            ->assertJsonPath('data.0.not_placed_count', 2);
    }

    public function test_after_closing_people_can_cancel_but_nobody_is_promoted(): void
    {
        $event = $this->fullEventClosingSoon();
        $this->travel(61)->minutes();

        $this->postJson("/api/signups/{$event->confirmed()->first()->id}/cancel")
            ->assertOk()
            ->assertJsonPath('data.cancelled.status', 'cancelled')
            ->assertJsonPath('data.promoted', null);

        $this->assertSame(0, $event->confirmed()->count());
    }

    public function test_the_capacity_cannot_change_while_sign_ups_are_closed(): void
    {
        $event = $this->fullEventClosingSoon();
        $this->travel(61)->minutes();

        $this->putJson("/api/events/{$event->id}/capacity", ['capacity' => 5])->assertConflict();

        $this->assertSame(1, $event->fresh()->capacity);
        $this->assertSame(1, $event->confirmed()->count());
    }

    public function test_reopening_brings_the_waitlist_back_in_order(): void
    {
        $event = $this->fullEventClosingSoon();
        $this->postJson("/api/events/{$event->id}/close")->assertJsonPath('data.waitlist_count', 0);

        $this->postJson("/api/events/{$event->id}/reopen")->assertOk();

        $this->getJson("/api/events/{$event->id}")
            ->assertJsonPath('data.confirmed.*.name', ['Ana'])
            ->assertJsonPath('data.waitlist.*.name', ['Ben', 'Chloe']);
    }

    /** @return array<string, array{string, array<string, string>}> */
    public static function waysToReopen(): array
    {
        return [
            'reopening' => ['reopen', []],
            'moving the closing time later' => ['close', ['closes_at' => '2099-01-01T12:00:00Z']],
        ];
    }

    /** @param array<string, string> $body */
    #[DataProvider('waysToReopen')]
    public function test_a_place_given_up_while_closed_goes_to_the_first_in_line_on_reopening(string $path, array $body): void
    {
        $event = $this->fullEventClosingSoon();
        $event->update(['date' => '2099-01-10']);
        $this->postJson("/api/events/{$event->id}/close")->assertOk();
        $this->postJson("/api/signups/{$event->confirmed()->first()->id}/cancel")->assertOk();

        $this->postJson("/api/events/{$event->id}/$path", $body)->assertOk();
        $this->signUp($event, 'stranger')->assertCreated()->assertJsonPath('data.status', 'waitlisted');

        $this->getJson("/api/events/{$event->id}")
            ->assertJsonPath('data.confirmed.*.name', ['Ben'])
            ->assertJsonPath('data.waitlist.*.name', ['Chloe', 'stranger']);
    }

    public function test_an_event_can_be_created_with_a_closing_time(): void
    {
        $event = ['name' => 'Launch', 'date' => '2099-01-10', 'capacity' => 5];

        $this->postJson('/api/events', [...$event, 'closes_at' => '2099-01-09T12:00:00.000Z'])
            ->assertCreated()
            ->assertJsonPath('data.closes_at', '2099-01-09T12:00:00Z');
        $this->postJson('/api/events', [...$event, 'closes_at' => null])
            ->assertCreated()
            ->assertJsonPath('data.closes_at', null);

        // Refused after the event itself has been written, so check nothing is left behind.
        $this->postJson('/api/events', [...$event, 'closes_at' => '2099-01-11T12:00:00Z'])
            ->assertUnprocessable()
            ->assertOnlyJsonValidationErrors('closes_at');
        $this->assertSame(2, Event::count());
    }

    /** @return array<string, array{mixed}> */
    public static function invalidTimes(): array
    {
        return [
            'in the past' => ['2020-01-01T12:00:00Z'],
            'after the event, everywhere' => ['2099-01-11T12:00:00Z'],
            'no time zone' => ['2099-01-09T12:00:00'],
            'no time' => ['2099-01-09'],
            'blank' => [''],
            'null' => [null],
            'not a time' => ['soon'],
            'not text' => [['2099-01-09T12:00:00Z']],
        ];
    }

    #[DataProvider('invalidTimes')]
    public function test_an_invalid_closing_time_is_rejected(mixed $closesAt): void
    {
        $event = Event::factory()->create(['date' => '2099-01-10']);

        $this->postJson("/api/events/{$event->id}/close", ['closes_at' => $closesAt])
            ->assertUnprocessable()
            ->assertOnlyJsonValidationErrors('closes_at');
        $this->assertNull($event->fresh()->closes_at);
    }

    public function test_a_past_event_cannot_be_closed_or_reopened(): void
    {
        $event = Event::factory()->past()->create();

        $this->postJson("/api/events/{$event->id}/close")->assertConflict();
        $this->postJson("/api/events/{$event->id}/reopen")->assertConflict();
        $this->postJson('/api/events/999/close')->assertNotFound();
    }

    public function test_an_event_closed_early_is_still_listed_with_the_upcoming_ones(): void
    {
        Event::factory()->past()->create(['name' => 'Past']);
        Event::factory()->create(['name' => 'Later', 'date' => today()->addMonth()]);
        Event::factory()->create(['name' => 'Closed early', 'closes_at' => now()->subHour()]);

        $this->getJson('/api/events')
            ->assertJsonPath('data.*.name', ['Closed early', 'Later', 'Past'])
            ->assertJsonPath('data.*.is_open', [false, true, false]);
    }
}
