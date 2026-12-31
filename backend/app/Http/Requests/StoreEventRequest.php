<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

class StoreEventRequest extends FormRequest
{
    /** @return array<string, list<string>> */
    public function rules(): array
    {
        return [
            'name' => ['required', 'string', 'max:120'],
            'date' => ['required', 'date_format:Y-m-d', 'after_or_equal:today'],
            'capacity' => ['required', 'integer', 'between:1,10000'],
            'closes_at' => CloseSignupsRequest::CLOSES_AT_RULES,
        ];
    }

    /** @return array<string, string> */
    public function messages(): array
    {
        return [
            ...CloseSignupsRequest::CLOSES_AT_MESSAGES,
            'date.date_format' => 'Enter the date as YYYY-MM-DD.',
            'date.after_or_equal' => 'The date must be today or later.',
        ];
    }

    /** @return array<string, string> */
    public function attributes(): array
    {
        return ['capacity' => 'number of places'];
    }
}
