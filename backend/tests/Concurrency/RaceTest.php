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

        $this->race('sign-up', $event->id);

        $this->assertSame(1, $event->confirmed()->count());
        $this->assertSame(self::RUNNERS - 1, $event->waitlist()->count());
    }

    public function test_twenty_cancels_of_one_sign_up_promote_exactly_one(): void
    {
        $event = Event::factory()->create(['capacity' => 1]);
        $signup = Signup::factory()->for($event)->create();
        $first = Signup::factory()->for($event)->waitlisted()->create();
        Signup::factory()->for($event)->waitlisted()->count(5)->create();

        $this->race('cancel', $signup->id);

        $this->assertSame(SignupStatus::Cancelled, $signup->fresh()->status);
        $this->assertSame([$first->id], $event->confirmed()->pluck('id')->all());
        $this->assertSame(5, $event->waitlist()->count());
    }

    private function race(string $action, int $id): void
    {
        $startAt = microtime(true) + 3;

        $results = Process::pool(function (Pool $pool) use ($action, $id, $startAt) {
            foreach (range(1, self::RUNNERS) as $runner) {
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
