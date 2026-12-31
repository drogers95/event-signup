<?php

namespace Tests\Concurrency;

use App\Enums\SignupStatus;
use App\Models\Event;
use App\Models\Signup;
use Illuminate\Foundation\Testing\DatabaseMigrations;
use Illuminate\Process\Pool;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Process;
use Tests\TestCase;

/** Real parallel PHP processes, each with its own database connection. */
class RaceTest extends TestCase
{
    use DatabaseMigrations;

    private const RUNNERS = 20;

    public function test_twenty_people_racing_for_one_place_confirm_exactly_one(): void
    {
        $event = Event::factory()->create(['capacity' => 1]);

        $this->race(array_fill(0, self::RUNNERS, 'sign-up'), $event->id);

        $this->assertSame(1, $event->confirmed()->count());
        $this->assertSame(self::RUNNERS - 1, $event->waitlist()->count());
    }

    public function test_twenty_cancels_of_one_sign_up_promote_exactly_one(): void
    {
        $event = Event::factory()->create(['capacity' => 1]);
        $signup = Signup::factory()->for($event)->create();
        $first = Signup::factory()->for($event)->waitlisted()->create();
        Signup::factory()->for($event)->waitlisted()->count(5)->create();

        $this->race(array_fill(0, self::RUNNERS, 'cancel'), $signup->id);

        $this->assertSame(SignupStatus::Cancelled, $signup->fresh()->status);
        $this->assertSame([$first->id], $event->confirmed()->pluck('id')->all());
        $this->assertSame(5, $event->waitlist()->count());
    }

    public function test_raising_the_capacity_during_a_rush_lets_nobody_jump_the_queue(): void
    {
        $event = Event::factory()->create(['capacity' => 1]);
        Signup::factory()->for($event)->create();
        Signup::factory()->for($event)->waitlisted()->count(5)->create();

        // Raised to 10 places while 19 more people sign up.
        $this->race(['capacity', ...array_fill(0, self::RUNNERS - 1, 'sign-up')], $event->id);

        $this->assertSame(10, $event->confirmed()->count());
        $this->assertSame(15, $event->waitlist()->count());
        $this->assertLessThan($event->waitlist()->min('id'), $event->confirmed()->max('id'));
    }

    public function test_changing_the_capacity_twenty_times_at_once_keeps_the_lists_right(): void
    {
        $event = Event::factory()->create(['capacity' => 40]);
        Signup::factory()->for($event)->count(40)->create();

        // They ask for 10, 11, 12 and so on, up to 29. Whichever comes last wins, moving
        // people back or promoting them again as the number goes down and up.
        $this->race(array_fill(0, self::RUNNERS, 'capacity'), $event->id);

        $this->assertSame($event->fresh()->capacity, $event->confirmed()->count());
        $this->assertSame(40, $event->confirmed()->count() + $event->waitlist()->count());
        $this->assertLessThan($event->waitlist()->min('id'), $event->confirmed()->max('id'));
    }

    /** @param list<string> $actions one for each process */
    private function race(array $actions, int $id): void
    {
        $startAt = microtime(true) + 3;

        $results = Process::pool(function (Pool $pool) use ($actions, $id, $startAt) {
            foreach ($actions as $runner => $action) {
                $pool->path(base_path())
                    // Without these the runners would write to the development database.
                    ->env(['APP_ENV' => 'testing', 'DB_DATABASE' => DB::getDatabaseName()])
                    ->command([PHP_BINARY, 'artisan', 'test:race', $action, $id, $runner, $startAt]);
            }
        })->start()->wait();

        foreach ($results as $result) {
            $this->assertTrue($result->successful(), $result->output().$result->errorOutput());
        }
    }
}
