<?php

namespace App\Http\Resources;

use App\Models\Signup;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;
use Illuminate\Support\Str;

/** @mixin Signup */
class SignupResource extends JsonResource
{
    /** @return array<string, mixed> */
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'name' => $this->name,
            // The page is public, so the full address never leaves the server.
            'email_masked' => Str::substr($this->email, 0, 1).'***@'.Str::afterLast($this->email, '@'),
            'status' => $this->status->value,
        ];
    }
}
