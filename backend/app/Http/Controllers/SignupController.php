<?php

namespace App\Http\Controllers;

use App\Actions\CancelSignup;
use App\Actions\SignUpForEvent;
use App\Http\Requests\StoreSignupRequest;
use App\Http\Resources\SignupResource;
use App\Models\Signup;
use Illuminate\Http\JsonResponse;

class SignupController extends Controller
{
    // The event id goes to the action as is: the action loads the event itself, under the lock.
    public function store(StoreSignupRequest $request, int $event, SignUpForEvent $signUp): SignupResource
    {
        return new SignupResource(
            $signUp->handle($event, $request->validated('name'), $request->validated('email')),
        );
    }

    public function cancel(Signup $signup, CancelSignup $cancel): JsonResponse
    {
        $promoted = $cancel->handle($signup);

        return response()->json(['data' => [
            'cancelled' => new SignupResource($signup),
            'promoted' => $promoted ? new SignupResource($promoted) : null,
        ]]);
    }
}
