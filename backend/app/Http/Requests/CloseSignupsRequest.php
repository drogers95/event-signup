<?php

namespace App\Http\Requests;

use Carbon\CarbonImmutable;
use Illuminate\Foundation\Http\FormRequest;

class CloseSignupsRequest extends FormRequest
{
    /** A time must say its time zone, or "17:00" would mean something different to everyone. */
    public const CLOSES_AT_RULES = ['bail', 'nullable', 'string', 'date', 'regex:/T.*(Z|[+-]\d{2}:\d{2})$/', 'after:now'];

    public const CLOSES_AT_MESSAGES = [
        'closes_at.required' => 'Enter a closing date and time.',
        'closes_at.date' => 'Enter a valid closing date and time.',
        'closes_at.regex' => 'Enter a valid closing date and time.',
        'closes_at.after' => 'The closing time must be in the future.',
    ];

    /** @return array<string, list<string>> */
    public function rules(): array
    {
        // Leaving it out closes sign-ups now. Sending it blank is a mistake, and must not do the same.
        return ['closes_at' => ['sometimes', 'required', ...self::CLOSES_AT_RULES]];
    }

    /** @return array<string, string> */
    public function messages(): array
    {
        return self::CLOSES_AT_MESSAGES;
    }

    /** The time asked for, or now, by the server's clock. */
    public function closesAt(): CarbonImmutable
    {
        return CarbonImmutable::parse($this->validated('closes_at') ?? 'now')->utc();
    }
}
