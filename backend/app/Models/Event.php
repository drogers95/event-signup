<?php

namespace App\Models;

use App\Enums\SignupStatus;
use Database\Factories\EventFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

#[Fillable(['name', 'date', 'capacity', 'closes_at'])]
class Event extends Model
{
    /** @use HasFactory<EventFactory> */
    use HasFactory;

    /** @return array<string, string> */
    protected function casts(): array
    {
        return ['date' => 'immutable_date', 'capacity' => 'integer', 'closes_at' => 'immutable_datetime'];
    }

    /** @return HasMany<Signup, $this> */
    public function signups(): HasMany
    {
        return $this->hasMany(Signup::class);
    }

    /** @return HasMany<Signup, $this> */
    public function confirmed(): HasMany
    {
        return $this->signups()->where('status', SignupStatus::Confirmed)->orderBy('id');
    }

    /** @return HasMany<Signup, $this> In queue order: the first row is next in line. */
    public function waitlist(): HasMany
    {
        return $this->signups()->where('status', SignupStatus::Waitlisted)->orderBy('id');
    }

    /**
     * Once its day is over, nothing about an event can change. The day ends at midnight UTC, or at the
     * closing time if that is later: 9pm in New York is already the next day in UTC.
     */
    public function isPast(): bool
    {
        return $this->date->lessThan(today()) && ! $this->closes_at?->isFuture();
    }

    /**
     * Whether people can still sign up. When this ends, so does the waitlist: it is worked out from
     * the time, so it is exact, and needs no background job. Cancelling is allowed until the event is past.
     */
    public function isOpen(): bool
    {
        return ! $this->isPast() && ($this->closes_at === null || $this->closes_at->isFuture());
    }
}
