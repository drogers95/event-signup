<?php

namespace Tests\Concurrency;

use App\Actions\CancelSignup;
use App\Actions\ChangeCapacity;
use App\Actions\SetClosingTime;
use App\Actions\SignUpForEvent;
use App\Models\Event;
use App\Models\Signup;
use Closure;
use Illuminate\Database\QueryException;
use Illuminate\Foundation\Testing\DatabaseMigrations;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

/** Every action that affects places must wait while another connection holds the event row. */
class EventLockTest extends TestCase
{
    use DatabaseMigrations; // RefreshDatabase would hide our rows from the second connection.

    private const LOCK_NOT_AVAILABLE = '55P03';

    public function test_signing_up_waits_for_the_event_lock(): void
    {
        $event = Event::factory()->create(['capacity' => 5]);

        $this->assertWaitsForEventLock(
            $event,
            fn () => app(SignUpForEvent::class)->handle($event->id, 'Ana', 'ana@example.com'),
        );
    }

    public function test_cancelling_waits_for_the_event_lock(): void
    {
        $signup = Signup::factory()->create();

        $this->assertWaitsForEventLock(
            $signup->event,
            fn () => app(CancelSignup::class)->handle($signup),
        );
    }

    public function test_changing_the_capacity_waits_for_the_event_lock(): void
    {
        $event = Event::factory()->create(['capacity' => 5]);

        $this->assertWaitsForEventLock(
            $event,
            fn () => app(ChangeCapacity::class)->handle($event->id, 6),
        );
    }

    public function test_closing_sign_ups_waits_for_the_event_lock(): void
    {
        $event = Event::factory()->create();

        $this->assertWaitsForEventLock(
            $event,
            fn () => app(SetClosingTime::class)->handle($event->id, now()->toImmutable()),
        );
    }

    private function assertWaitsForEventLock(Event $event, Closure $action): void
    {
        config(['database.connections.holder' => config('database.connections.pgsql')]);
        $holder = DB::connection('holder');
        $holder->beginTransaction();

        // Not FOR UPDATE: that also blocks the foreign key check on insert, so the
        // sign-up test would pass even if the action took no lock of its own.
        $holder->select('SELECT 1 FROM events WHERE id = ? FOR NO KEY UPDATE', [$event->id]);

        DB::statement("SET lock_timeout = '200ms'");

        try {
            $action();
            $this->fail('The action did not wait for the event lock.');
        } catch (QueryException $e) {
            $this->assertSame(self::LOCK_NOT_AVAILABLE, $e->getCode());
            // It must be the lock that waited, before anything was read. A later UPDATE of
            // the event would wait too, but by then the decision is already made.
            $this->assertStringContainsString('for update', $e->getSql());
        } finally {
            $holder->rollBack();
            DB::purge('holder');
            DB::statement('SET lock_timeout = 0');
        }
    }
}
