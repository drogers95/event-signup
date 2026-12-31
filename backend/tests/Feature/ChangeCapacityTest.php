<?php

namespace Tests\Feature;

use App\Actions\ChangeCapacity;
use App\Models\Event;
use App\Models\Signup;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Symfony\Component\HttpKernel\Exception\ConflictHttpException;
use Tests\TestCase;

class ChangeCapacityTest extends TestCase
{
    use RefreshDatabase;

    /** One place, taken by Ana. Ben, Chloe and Dev are waiting, in that order. */
    private function fullEvent(): Event
    {
        $event = Event::factory()->create(['capacity' => 1]);
        Signup::factory()->for($event)->create(['name' => 'Ana']);
        foreach (['Ben', 'Chloe', 'Dev'] as $name) {
            Signup::factory()->for($event)->waitlisted()->create(['name' => $name]);
        }

        return $event;
    }

    /** @return array{promoted: int, moved_back: int} */
    private function change(Event $event, int $capacity): array
    {
        return app(ChangeCapacity::class)->handle($event->id, $capacity);
    }

    public function test_new_places_go_to_the_front_of_the_waitlist_in_order(): void
    {
        $event = $this->fullEvent();

        $this->assertSame(['promoted' => 2, 'moved_back' => 0], $this->change($event, 3));

        $this->assertSame(['Ana', 'Ben', 'Chloe'], $event->confirmed()->pluck('name')->all());
        $this->assertSame(['Dev'], $event->waitlist()->pluck('name')->all());
        $this->assertNotNull($event->signups()->firstWhere('name', 'Ben')->promoted_at);
        $this->assertNull($event->signups()->firstWhere('name', 'Dev')->promoted_at);
    }

    public function test_places_left_over_stay_open(): void
    {
        $event = $this->fullEvent();

        $this->assertSame(['promoted' => 3, 'moved_back' => 0], $this->change($event, 10));

        $this->assertSame(4, $event->confirmed()->count());
        $this->assertSame(0, $event->waitlist()->count());
        $this->assertSame(10, $event->fresh()->capacity);
    }

    public function test_cancelled_people_and_other_events_are_left_alone(): void
    {
        $event = $this->fullEvent();
        $event->signups()->firstWhere('name', 'Ben')->update(['status' => 'cancelled']);
        $other = $this->fullEvent();

        $this->assertSame(['promoted' => 1, 'moved_back' => 0], $this->change($event, 2));

        $this->assertSame(['Ana', 'Chloe'], $event->confirmed()->pluck('name')->all());
        $this->assertSame(['Ana'], $other->confirmed()->pluck('name')->all());
    }

    public function test_lowering_it_moves_the_last_to_sign_up_to_the_front_of_the_waitlist(): void
    {
        $event = $this->fullEvent();
        $this->change($event, 3); // Ana, Ben and Chloe are in. Dev is waiting.

        $this->assertSame(['promoted' => 0, 'moved_back' => 2], $this->change($event, 1));

        $this->assertSame(['Ana'], $event->confirmed()->pluck('name')->all());
        $this->assertSame(['Ben', 'Chloe', 'Dev'], $event->waitlist()->pluck('name')->all());
        $this->assertNull($event->signups()->firstWhere('name', 'Ben')->promoted_at);
    }

    public function test_correcting_a_typo_puts_everyone_back_where_they_were(): void
    {
        $event = Event::factory()->create(['capacity' => 4]);
        Signup::factory()->for($event)->count(4)->create();
        Signup::factory()->for($event)->waitlisted()->count(2)->create();
        $before = $event->signups()->orderBy('id')->pluck('status', 'id')->all();

        $this->change($event, 1);
        $this->change($event, 4);
        $this->assertSame($before, $event->signups()->orderBy('id')->pluck('status', 'id')->all());

        $this->change($event, 40);
        $this->change($event, 4);
        $this->assertSame($before, $event->signups()->orderBy('id')->pluck('status', 'id')->all());
    }

    public function test_lowering_it_to_spare_places_moves_nobody(): void
    {
        $event = Event::factory()->create(['capacity' => 10]);
        Signup::factory()->for($event)->count(3)->create();

        $this->assertSame(['promoted' => 0, 'moved_back' => 0], $this->change($event, 3));

        $this->assertSame(3, $event->confirmed()->count());
        $this->assertSame(3, $event->fresh()->capacity);
    }

    public function test_a_past_event_cannot_be_changed(): void
    {
        $this->expectException(ConflictHttpException::class);

        $this->change(Event::factory()->past()->create(['capacity' => 5]), 6);
    }
}
