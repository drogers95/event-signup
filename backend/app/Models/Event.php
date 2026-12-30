<?php

namespace App\Models;

use App\Enums\SignupStatus;
use Database\Factories\EventFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

#[Fillable(['name', 'date', 'capacity'])]
class Event extends Model
{
    /** @use HasFactory<EventFactory> */
    use HasFactory;

    /** @return array<string, string> */
    protected function casts(): array
    {
        return ['date' => 'immutable_date', 'capacity' => 'integer'];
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

    /** An event stays open until the end of its day. */
    public function isOpen(): bool
    {
        return $this->date->greaterThanOrEqualTo(today());
    }
}
