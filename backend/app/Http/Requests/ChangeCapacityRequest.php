<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

class ChangeCapacityRequest extends FormRequest
{
    /** @return array<string, list<string>> */
    public function rules(): array
    {
        return ['capacity' => ['required', 'integer', 'between:1,10000']];
    }

    /** @return array<string, string> */
    public function attributes(): array
    {
        return ['capacity' => 'number of places'];
    }
}
