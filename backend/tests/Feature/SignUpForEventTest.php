<?php

namespace Tests\Feature;

use App\Actions\SignUpForEvent;
use App\Enums\SignupStatus;
use App\Models\Event;
use App\Models\Signup;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Validation\ValidationException;
use Symfony\Component\HttpKernel\Exception\ConflictHttpException;
use Tests\TestCase;

class SignUpForEventTest extends TestCase
{
    use RefreshDatabase;

    private function signUp(Event $event, string $email): Signup
    {
        return app(SignUpForEvent::class)->handle($event->id, 'Someone', $email);
    }

    public function test_sign_ups_are_confirmed_while_places_remain_then_waitlisted(): void
    {
        $event = Event::factory()->create(['capacity' => 2]);

        $statuses = array_map(
            fn (string $email) => $this->signUp($event, $email)->status,
            ['a@example.com', 'b@example.com', 'c@example.com'],
        );

        $this->assertSame(
            [SignupStatus::Confirmed, SignupStatus::Confirmed, SignupStatus::Waitlisted],
            $statuses,
        );
    }

    public function test_an_active_email_cannot_sign_up_twice_whatever_its_case(): void
    {
        $event = Event::factory()->create();
        $this->signUp($event, 'ana@example.com');

        try {
            $this->signUp($event, '  ANA@Example.com ');
            $this->fail('The duplicate was accepted.');
        } catch (ValidationException $e) {
            $this->assertArrayHasKey('email', $e->errors());
        }

        $this->assertSame(1, $event->signups()->count());
    }

    public function test_the_same_email_can_join_another_event(): void
    {
        $this->signUp(Event::factory()->create(), 'ana@example.com');

        $this->assertSame(
            SignupStatus::Confirmed,
            $this->signUp(Event::factory()->create(), 'ana@example.com')->status,
        );
    }

    public function test_a_past_event_refuses_sign_ups(): void
    {
        $this->expectException(ConflictHttpException::class);

        $this->signUp(Event::factory()->past()->create(), 'ana@example.com');
    }

    public function test_an_event_is_still_open_on_its_own_day(): void
    {
        $event = Event::factory()->create(['date' => today()]);

        $this->assertSame(SignupStatus::Confirmed, $this->signUp($event, 'ana@example.com')->status);
    }
}
