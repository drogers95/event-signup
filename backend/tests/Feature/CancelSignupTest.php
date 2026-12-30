<?php

namespace Tests\Feature;

use App\Actions\CancelSignup;
use App\Actions\SignUpForEvent;
use App\Enums\SignupStatus;
use App\Models\Event;
use App\Models\Signup;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Symfony\Component\HttpKernel\Exception\ConflictHttpException;
use Tests\TestCase;

class CancelSignupTest extends TestCase
{
    use RefreshDatabase;

    private Event $event;

    protected function setUp(): void
    {
        parent::setUp();
        $this->event = Event::factory()->create(['capacity' => 1]);
    }

    private function signUp(string $name): Signup
    {
        return app(SignUpForEvent::class)->handle($this->event->id, $name, "$name@example.com");
    }

    private function cancel(Signup $signup): ?Signup
    {
        return app(CancelSignup::class)->handle($signup);
    }

    /** @return list<string> */
    private function confirmed(): array
    {
        return $this->event->confirmed()->pluck('name')->all();
    }

    /** @return list<string> */
    private function waitlist(): array
    {
        return $this->event->waitlist()->pluck('name')->all();
    }

    public function test_cancelling_a_confirmed_place_promotes_only_the_first_in_line(): void
    {
        $ana = $this->signUp('ana');
        $this->signUp('ben');
        $this->signUp('chloe');

        $promoted = $this->cancel($ana);

        $this->assertSame('ben', $promoted?->name);
        $this->assertNotNull($promoted->promoted_at);
        $this->assertSame(['ben'], $this->confirmed());
        $this->assertSame(['chloe'], $this->waitlist());
        $this->assertSame(SignupStatus::Cancelled, $ana->fresh()->status);
        $this->assertNotNull($ana->fresh()->cancelled_at);
    }

    public function test_leaving_the_waitlist_promotes_nobody_and_keeps_the_order(): void
    {
        $this->signUp('ana');
        $this->signUp('ben');
        $chloe = $this->signUp('chloe');
        $this->signUp('dev');

        $this->assertNull($this->cancel($chloe));

        $this->assertSame(['ana'], $this->confirmed());
        $this->assertSame(['ben', 'dev'], $this->waitlist());
    }

    public function test_cancelling_twice_promotes_one_person_only(): void
    {
        $ana = $this->signUp('ana');
        $this->signUp('ben');
        $this->signUp('chloe');

        // Two requests that both loaded Ana while she was still confirmed.
        $staleCopy = Signup::findOrFail($ana->id);
        $this->cancel($ana);

        $this->assertNull($this->cancel($staleCopy));
        $this->assertSame(['ben'], $this->confirmed());
        $this->assertSame(['chloe'], $this->waitlist());
    }

    public function test_cancelling_with_no_waitlist_frees_the_place(): void
    {
        $this->assertNull($this->cancel($this->signUp('ana')));

        $this->assertSame(SignupStatus::Confirmed, $this->signUp('ben')->status);
    }

    public function test_someone_who_cancels_and_rejoins_goes_to_the_back(): void
    {
        $ana = $this->signUp('ana');
        $this->signUp('ben');
        $this->signUp('chloe');
        $this->cancel($ana);

        $this->signUp('ana');

        $this->assertSame(['ben'], $this->confirmed());
        $this->assertSame(['chloe', 'ana'], $this->waitlist());
    }

    public function test_a_past_event_refuses_cancellations(): void
    {
        $signup = Signup::factory()->for(Event::factory()->past())->create();

        $this->expectException(ConflictHttpException::class);

        $this->cancel($signup);
    }
}
