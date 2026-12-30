<?php

namespace Tests\Feature;

use App\Actions\RaiseCapacity;
use App\Models\Event;
use App\Models\Signup;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Validation\ValidationException;
use PHPUnit\Framework\Attributes\DataProvider;
use Symfony\Component\HttpKernel\Exception\ConflictHttpException;
use Tests\TestCase;

class RaiseCapacityTest extends TestCase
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

    private function raise(Event $event, int $capacity): int
    {
        return app(RaiseCapacity::class)->handle($event->id, $capacity);
    }

    public function test_new_places_go_to_the_front_of_the_waitlist_in_order(): void
    {
        $event = $this->fullEvent();

        $this->assertSame(2, $this->raise($event, 3));

        $this->assertSame(['Ana', 'Ben', 'Chloe'], $event->confirmed()->pluck('name')->all());
        $this->assertSame(['Dev'], $event->waitlist()->pluck('name')->all());
        $this->assertNotNull($event->signups()->firstWhere('name', 'Ben')->promoted_at);
        $this->assertNull($event->signups()->firstWhere('name', 'Dev')->promoted_at);
    }

    public function test_places_left_over_stay_open(): void
    {
        $event = $this->fullEvent();

        $this->assertSame(3, $this->raise($event, 10));

        $this->assertSame(4, $event->confirmed()->count());
        $this->assertSame(0, $event->waitlist()->count());
        $this->assertSame(10, $event->fresh()->capacity);
    }

    public function test_cancelled_people_and_other_events_are_left_alone(): void
    {
        $event = $this->fullEvent();
        $event->signups()->firstWhere('name', 'Ben')->update(['status' => 'cancelled']);
        $other = $this->fullEvent();

        $this->assertSame(1, $this->raise($event, 2));

        $this->assertSame(['Ana', 'Chloe'], $event->confirmed()->pluck('name')->all());
        $this->assertSame(['Ana'], $other->confirmed()->pluck('name')->all());
    }

    /** @return array<string, array{int}> */
    public static function notHigher(): array
    {
        return ['the same' => [5], 'lower' => [4]];
    }

    #[DataProvider('notHigher')]
    public function test_the_capacity_can_only_go_up(int $capacity): void
    {
        $event = Event::factory()->create(['capacity' => 5]);

        try {
            $this->raise($event, $capacity);
            $this->fail('The capacity was accepted.');
        } catch (ValidationException $e) {
            $this->assertArrayHasKey('capacity', $e->errors());
        }

        $this->assertSame(5, $event->fresh()->capacity);
    }

    public function test_a_past_event_cannot_be_changed(): void
    {
        $this->expectException(ConflictHttpException::class);

        $this->raise(Event::factory()->past()->create(['capacity' => 5]), 6);
    }
}
