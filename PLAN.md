# Event sign-up with waitlist: build plan

Take-home for Debt Register. Laravel API plus an Expo (React Native, TypeScript) client that also runs in the browser.

> **This is the plan as written before the build, kept for reference.** The [README](README.md) and [DESIGN.md](DESIGN.md) describe what was built. The main differences:
>
> - An event's capacity can be changed, and its sign-ups closed or reopened. The plan left both out.
> - The result of cancelling is shown in the dialog, and messages appear beside the button, not at the top of the page.
> - The 8.9 second figure for 10,000 sign-ups did not hold up. See the measurements in `DESIGN.md`.
> - Browser tests, a load test, CI and the `./dev` script were added.

## 0. Read this first

The frontend layout in section 7 follows Expo's current default template (SDK 58) with a feature folder added. Do section 1 before you scaffold the frontend. The backend does not depend on it.

**What has been checked**

| Checked | Result |
|---|---|
| Lock and promotion logic, as raw SQL from parallel PHP processes on PostgreSQL 16 | 40 people racing for 1 place: exactly 1 confirmed, 10 runs out of 10 |
| Same race with the lock removed (20 processes) | Oversold in 10 runs out of 10 |
| 20 simultaneous cancels of one confirmed sign-up | 1 cancelled, exactly 1 promoted |
| TypeScript snippets in section 7 | Typecheck on the SDK 58 template; dialog and date helper pass a Jest test |
| PHP snippets in sections 4, 5 and 9 | Syntax only. **They have not been run inside Laravel**, so expect small fixes |

## 1. What the brief asks for

| # | Requirement | Where it is met |
|---|---|---|
| 1 | Event has a name, a date and a number of places | `events` table |
| 2 | One screen lists events with places left and lets an organiser create one | `/`, with the create form on the same screen |
| 3 | One screen shows an event, its confirmed sign-ups and waitlist; sign up with name and email; join the waitlist if full | `/events/[id]` |
| 4 | A person can cancel; the first on the waitlist gets a freed confirmed place | `CancelSignup` action |
| 5 | Seeded events, no login, no real emails, Laravel, React with TypeScript | Seeder, section 3 |
| 6 | Decide and explain everything else | `DESIGN.md` |
| 7 | GitHub repo with real commit history, README, tests on the logic that matters | Sections 8 to 10 |
| 8 | `DESIGN.md` and `AI_USAGE.md`, one page each, using their outlines | Section 10 |

**Out of scope:** login, email, editing or deleting events, changing capacity, payments, pagination, app store builds.

## 2. Stack

| Part | Choice | Why |
|---|---|---|
| API | Laravel 13, PHP 8.3+ | Required by the brief; current major version |
| Database | PostgreSQL in Docker | Real row locks, which the main design decision relies on |
| Client | Expo SDK 58, Expo Router, TypeScript | One codebase for web and phone |
| Server state | TanStack Query | Caching, refetching and mutation states without a store |
| Tests | PHPUnit; a few with jest-expo | Most effort goes on the backend rules |

**Expo is a choice you must justify.** The brief says "React with TypeScript", and a reviewer will probably expect a browser app. So the web build is the main target, the README opens with it, and `DESIGN.md` gives the reason in one line. Do not make the reviewer install a simulator.

**Why not SQLite?** Setup would be simpler, but Laravel's `lockForUpdate()` does nothing there. It would depend on SQLite's single-writer behaviour instead, which is harder to defend for this task.

## 3. Data model

```
events 1 ──── * signups

events    id, name, date, capacity, timestamps
signups   id, event_id, name, email, status, promoted_at, cancelled_at, timestamps
          status: confirmed | waitlisted | cancelled
```

One `signups` table, not a separate waitlist table. Promotion is then a single status change, and a person can never be in both lists.

- **Places left is calculated, not stored:** `capacity` minus the number of confirmed rows. Nothing can drift.
- **Waitlist order is `id` ascending.** Rows are inserted while the event is locked, so for any one event, id order is the order people got through. `created_at` can tie. A stored position would need renumbering on every cancellation.
- **Cancelled rows are kept.** Signing up again creates a new row, so the person goes to the back of the queue.
- **One active sign-up per email per event**, enforced by a partial unique index as well as by the action.

```php
<?php
// database/migrations/xxxx_create_signups_table.php (events is a plain table: name, date, unsigned capacity)

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('signups', function (Blueprint $table) {
            $table->id();
            $table->foreignId('event_id')->constrained()->cascadeOnDelete();
            $table->string('name');
            $table->string('email');
            $table->string('status', 20);
            $table->timestamp('promoted_at')->nullable();
            $table->timestamp('cancelled_at')->nullable();
            $table->timestamps();

            $table->index(['event_id', 'status', 'id']);
        });

        DB::statement("ALTER TABLE signups ADD CONSTRAINT signups_status_check
            CHECK (status IN ('confirmed', 'waitlisted', 'cancelled'))");
        DB::statement("CREATE UNIQUE INDEX signups_active_email_unique
            ON signups (event_id, email) WHERE status <> 'cancelled'");
    }

    public function down(): void
    {
        Schema::dropIfExists('signups');
    }
};
```

Add `CHECK (capacity > 0)` to `events` in the same way.

**Seed data**, so every state is visible on first load:

| Event | Date | Capacity | Sign-ups | Shows |
|---|---|---|---|---|
| Laravel Meetup | +7 days | 20 | 6 confirmed | Plenty of places |
| React Native Workshop | +14 days | 5 | 4 confirmed | Last place |
| Founders Breakfast | +21 days | 3 | 3 confirmed, 3 waitlisted | Full, with a queue |
| Winter Social | -7 days | 10 | 8 confirmed | Closed |

Create the past event's rows with factories, because the sign-up action will refuse them.

## 4. Rules and concurrency

### Where the brief is silent

| Question | Decision | Reason |
|---|---|---|
| Date or date and time? | Date only | It is what the brief says, and it avoids time zone handling |
| Past events? | Shown as closed; no sign-up or cancel | Changing the list afterwards has no use |
| Same email twice? | Rejected with a message on the email field | Stops one person taking several places |
| Email matching? | Trimmed and lowercased | `Ana@x.com` and `ana@x.com` are the same person |
| Who can cancel? | Anyone, after a confirmation step | There is no login. In production: a signed link sent by email |
| Show emails? | Masked, `a***@example.com` | The page is public |
| Someone waitlisted cancels? | They leave the queue; nobody is promoted | No place was freed |
| Cancel twice? | The second call succeeds and does nothing | A double tap must not promote two people |

### How two people are stopped from taking the last place

Every write that affects places runs in a transaction and **locks the event row first**. Requests for the same event queue up; other events are unaffected. The confirmed count is read after the lock, so it is always current. There is only one lock per transaction, so these actions cannot deadlock each other.

| Rejected | Why |
|---|---|
| Check the count, then insert, with no lock | Oversold in 10 of 10 test runs |
| Atomic counter, `UPDATE ... WHERE places_left > 0` | Safe for the last place, but adds a second source of truth and does not cover promotion |
| Optimistic version column with retries | Most retries happen exactly when an event is popular |
| Redis lock | Another service, and the database can already do this |

```php
<?php
// app/Actions/SignUpForEvent.php

namespace App\Actions;

use App\Enums\SignupStatus;
use App\Models\Event;
use App\Models\Signup;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;
use Symfony\Component\HttpKernel\Exception\ConflictHttpException;

final class SignUpForEvent
{
    public function handle(int $eventId, string $name, string $email): Signup
    {
        return DB::transaction(function () use ($eventId, $name, $email) {
            // Lock first. Everything read below is stable until commit.
            $event = Event::query()->lockForUpdate()->findOrFail($eventId);

            if (! $event->isOpen()) {
                throw new ConflictHttpException('This event has already taken place.');
            }

            $alreadySignedUp = $event->signups()
                ->where('email', $email)
                ->where('status', '!=', SignupStatus::Cancelled)
                ->exists();

            if ($alreadySignedUp) {
                throw ValidationException::withMessages([
                    'email' => 'This email is already signed up for this event.',
                ]);
            }

            $confirmed = $event->signups()->where('status', SignupStatus::Confirmed)->count();

            return $event->signups()->create([
                'name' => $name,
                'email' => $email,
                'status' => $confirmed < $event->capacity
                    ? SignupStatus::Confirmed
                    : SignupStatus::Waitlisted,
            ]);
        });
    }
}
```

```php
<?php
// app/Actions/CancelSignup.php

namespace App\Actions;

use App\Enums\SignupStatus;
use App\Models\Event;
use App\Models\Signup;
use Illuminate\Support\Facades\DB;
use Symfony\Component\HttpKernel\Exception\ConflictHttpException;

final class CancelSignup
{
    /** @return Signup|null the person promoted from the waitlist, if any */
    public function handle(Signup $signup): ?Signup
    {
        return DB::transaction(function () use ($signup) {
            $event = Event::query()->lockForUpdate()->findOrFail($signup->event_id);

            // The copy we were given was read before the lock. Another request may
            // have cancelled or promoted this person since.
            $signup->refresh();

            if ($signup->status === SignupStatus::Cancelled) {
                return null;
            }

            if (! $event->isOpen()) {
                throw new ConflictHttpException('This event has already taken place.');
            }

            $freedAPlace = $signup->status === SignupStatus::Confirmed;
            $signup->update(['status' => SignupStatus::Cancelled, 'cancelled_at' => now()]);

            if (! $freedAPlace) {
                return null;
            }

            $next = $event->signups()
                ->where('status', SignupStatus::Waitlisted)
                ->orderBy('id')
                ->first();

            $next?->update(['status' => SignupStatus::Confirmed, 'promoted_at' => now()]);

            return $next;
        });
    }
}
```

The `refresh()` after the lock is easy to miss, and without it two simultaneous cancels promote two people.

## 5. API

All responses are JSON. Successful bodies are wrapped in `data`, Laravel's resource default.

| Method and path | Body | Success | Errors |
|---|---|---|---|
| `GET /api/events` | | 200, summaries; upcoming first, soonest first | |
| `POST /api/events` | `name`, `date`, `capacity` | 201, summary | 422 |
| `GET /api/events/{id}` | | 200, summary plus `confirmed[]` and `waitlist[]` | 404 |
| `POST /api/events/{id}/signups` | `name`, `email` | 201, sign-up; `status` says which list | 404, 409 closed, 422 |
| `POST /api/signups/{id}/cancel` | | 200, `{ cancelled, promoted }` | 404, 409 closed |

- Joining the waitlist is a 201, not an error. The person did get something.
- Cancel is a `POST` action, not `DELETE`, because the row stays and someone else may change too.
- Validation: name required, max 120; date `Y-m-d`, today or later; capacity a whole number from 1 to 10,000; email valid, max 255.

```json
{
  "data": {
    "id": 3, "name": "Founders Breakfast", "date": "2027-01-20", "capacity": 3,
    "places_left": 0, "waitlist_count": 1, "is_open": true,
    "confirmed": [{ "id": 11, "name": "Ana", "email_masked": "a***@example.com", "status": "confirmed" }],
    "waitlist": [{ "id": 14, "name": "Ben", "email_masked": "b***@example.com", "status": "waitlisted" }]
  }
}
```

(Lists shortened.)

## 6. Repository and frontend

```
event-signup/
├── README.md  DESIGN.md  AI_USAGE.md  PLAN.md
├── docker-compose.yml            Postgres only, on host port 5433
├── docker/init.sql               creates the test database
├── backend/                      Laravel
│   ├── app/
│   │   ├── Actions/              SignUpForEvent, CancelSignup
│   │   ├── Enums/SignupStatus.php
│   │   ├── Http/Controllers/     EventController, SignupController
│   │   ├── Http/Requests/        StoreEventRequest, StoreSignupRequest
│   │   ├── Http/Resources/       EventResource, SignupResource
│   │   └── Models/               Event, Signup
│   ├── database/                 migrations, factories, seeders
│   ├── routes/api.php
│   └── tests/                    Feature/, Concurrency/
└── mobile/                       Expo
    └── src/
        ├── app/                  routes only, kept thin
        │   ├── _layout.tsx       QueryClientProvider + Stack
        │   ├── index.tsx         event list + create form
        │   └── events/[id].tsx   event detail
        ├── features/events/
        │   ├── types.ts          mirrors the API
        │   ├── queries.ts        all hooks and query keys
        │   └── components/       event-card, create-event-form, sign-up-form, signup-list
        ├── components/ui/        button, text-field, date-field(.web), confirm-dialog, notice
        ├── constants/theme.ts    from the template
        └── lib/                  api-client.ts, format-date.ts
```

### Screens

**Events (`/`)**: a "New event" button opens the form at the top of the same screen, because the brief puts both on one screen. Each card shows name, date, and one of "4 places left", "Full, 3 waiting" or "Closed".

**Event (`/events/[id]`)**: name, date and places left, then the sign-up form, confirmed list and numbered waitlist. The button reads "Sign up", or "Join waitlist" when full. After submitting, show the status **the server returned**, since the last place may have gone while the person was typing: "You're in" or "You're number 3 on the waitlist". After a cancel, say who was promoted.

| State | Behaviour |
|---|---|
| Loading | Spinner on first load only; keep old data during refetches |
| Load failed | Message and a Retry button |
| No events, or empty list | One line saying so |
| Submitting | Button disabled |
| 422 | Message under the field |
| 409 or offline | Notice at the top of the form; keep what was typed |
| Unknown or non-numeric id | "Event not found" with a link back |

Label every input, use `accessibilityRole="button"`, never show status by colour alone, and cap content width on web with `MaxContentWidth` from the theme file.

### Core files

```ts
// src/lib/api-client.ts
const BASE_URL = process.env.EXPO_PUBLIC_API_URL ?? 'http://localhost:8000/api';

export class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
    readonly fieldErrors: Record<string, string[]> = {},
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

type RequestOptions = { method?: 'GET' | 'POST'; body?: unknown };

export async function apiRequest<T>(path: string, options: RequestOptions = {}): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`${BASE_URL}${path}`, {
      method: options.method ?? 'GET',
      headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
      body: options.body === undefined ? undefined : JSON.stringify(options.body),
    });
  } catch {
    throw new ApiError(0, 'Could not reach the server. Check your connection and try again.');
  }

  const json = await response.json().catch(() => null);
  if (!response.ok) {
    throw new ApiError(response.status, json?.message ?? 'Something went wrong.', json?.errors);
  }
  return json.data as T;
}
```

```ts
// src/features/events/types.ts
export type SignupStatus = 'confirmed' | 'waitlisted' | 'cancelled';

export type EventSummary = {
  id: number;
  name: string;
  date: string; // 'YYYY-MM-DD'
  capacity: number;
  places_left: number;
  waitlist_count: number;
  is_open: boolean;
};

export type Signup = {
  id: number;
  name: string;
  email_masked: string;
  status: SignupStatus;
};

export type EventDetail = EventSummary & { confirmed: Signup[]; waitlist: Signup[] };

export type CreateEventInput = { name: string; date: string; capacity: number };
export type SignUpInput = { name: string; email: string };
export type CancelResult = { cancelled: Signup; promoted: Signup | null };
```

```ts
// src/features/events/queries.ts
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { apiRequest } from '@/lib/api-client';

import type {
  CancelResult,
  CreateEventInput,
  EventDetail,
  EventSummary,
  Signup,
  SignUpInput,
} from './types';

export const eventKeys = {
  all: ['events'] as const,
  detail: (id: number) => ['events', id] as const,
};

export function useEvents() {
  return useQuery({
    queryKey: eventKeys.all,
    queryFn: () => apiRequest<EventSummary[]>('/events'),
  });
}

export function useEvent(id: number) {
  return useQuery({
    queryKey: eventKeys.detail(id),
    queryFn: () => apiRequest<EventDetail>(`/events/${id}`),
    refetchInterval: 10_000,
  });
}

// ['events'] is a prefix of ['events', id], so this refreshes the list and any open detail.
function useRefreshEvents() {
  const client = useQueryClient();
  return () => client.invalidateQueries({ queryKey: eventKeys.all });
}

export function useCreateEvent() {
  return useMutation({
    mutationFn: (body: CreateEventInput) =>
      apiRequest<EventSummary>('/events', { method: 'POST', body }),
    onSettled: useRefreshEvents(),
  });
}

export function useSignUp(eventId: number) {
  return useMutation({
    mutationFn: (body: SignUpInput) =>
      apiRequest<Signup>(`/events/${eventId}/signups`, { method: 'POST', body }),
    onSettled: useRefreshEvents(),
  });
}

export function useCancelSignup() {
  return useMutation({
    mutationFn: (signupId: number) =>
      apiRequest<CancelResult>(`/signups/${signupId}/cancel`, { method: 'POST' }),
    onSettled: useRefreshEvents(),
  });
}
```

```ts
// src/lib/format-date.ts
// 'YYYY-MM-DD' parses as midnight UTC. Without timeZone: 'UTC' anyone west of
// Greenwich would see the day before.
export function formatEventDate(date: string): string {
  return new Intl.DateTimeFormat('en-GB', { dateStyle: 'full', timeZone: 'UTC' }).format(
    new Date(date),
  );
}
```

```tsx
// src/components/ui/date-field.web.tsx (date-field.tsx is a YYYY-MM-DD TextInput with the same props)
import type { DateFieldProps } from './date-field.types';

export function DateField({ value, onChange }: DateFieldProps) {
  return (
    <input
      type="date"
      aria-label="Date"
      value={value}
      onChange={(event) => onChange(event.target.value)}
    />
  );
}
```

```tsx
// src/components/ui/confirm-dialog.tsx (behaviour only; add your styles)
import { Modal, Pressable, Text, View } from 'react-native';

type ConfirmDialogProps = {
  visible: boolean;
  title: string;
  message: string;
  confirmLabel: string;
  busy?: boolean;
  onConfirm: () => void;
  onClose: () => void;
};

export function ConfirmDialog(props: ConfirmDialogProps) {
  return (
    <Modal visible={props.visible} transparent animationType="fade" onRequestClose={props.onClose}>
      <View>
        <Text accessibilityRole="header">{props.title}</Text>
        <Text>{props.message}</Text>
        <Pressable accessibilityRole="button" onPress={props.onClose}>
          <Text>Go back</Text>
        </Pressable>
        <Pressable accessibilityRole="button" disabled={props.busy} onPress={props.onConfirm}>
          <Text>{props.confirmLabel}</Text>
        </Pressable>
      </View>
    </Modal>
  );
}
```

### Known traps

| Trap | What to do |
|---|---|
| `Alert.alert()` does nothing on web: its body is empty in react-native-web 0.21 | Build `confirm-dialog.tsx` on `Modal` for the cancel step |
| `localhost` on a phone or Android emulator is the device itself | Set `EXPO_PUBLIC_API_URL` to your LAN IP, or `10.0.2.2` for the emulator, and serve with `--host=0.0.0.0` |
| `create-expo-app` starts its own git repo | Run `git init` at the root first, then check there is no `mobile/.git` |
| The template ships with tabs, a splash animation and sample screens | Delete them by hand before the first frontend commit. `npm run reset-project` clears all of `src/`, including the theme file |
| `web.output` is `server` in the template | Set it to `single`; there is no server rendering here |
| TypeScript cannot find `test` or `expect` | Add `"types": ["jest"]` to `compilerOptions` |
| `render` and `fireEvent` in Testing Library 14 | `await` them |
| `php artisan install:api` adds Sanctum and its table | There is no login, so create `routes/api.php` by hand and add `api:` to `withRouting()` in `bootstrap/app.php` |
| Laravel's `phpunit.xml` points tests at in-memory SQLite | Point it at the Postgres test database |

## 7. Build order

Commit at each step at least, and do not squash: they asked for the real history. Start `AI_USAGE.md` at step 1 and add to it as you go.

| # | Step | Minutes | Done when | Commit |
|---|---|---|---|---|
| 1 | Root repo, Postgres, Laravel and Expo scaffolds | 20 | Both apps start | `chore: scaffold Laravel API and Expo app` |
| 2 | Migrations, models, enum, factories, seeder | 20 | `migrate:fresh --seed` gives the 4 events | `feat: events and signups schema with seed data` |
| 3 | `SignUpForEvent` with tests | 20 | Rule tests pass | `feat: sign up with waitlist when full` |
| 4 | `CancelSignup` with tests | 15 | Promotion tests pass | `feat: cancel and promote from waitlist` |
| 5 | Lock and race tests | 15 | They fail without the lock and pass with it | `test: prove the last place cannot be oversold` |
| 6 | Requests, resources, controllers, routes | 20 | Every endpoint answers with `curl` | `feat: events and signups API` |
| 7 | API client, query hooks, UI basics, layout | 20 | List loads in the browser | `feat: API client and query hooks` |
| 8 | List screen and create form | 20 | A new event appears in the list | `feat: event list and creation` |
| 9 | Event screen: lists, sign up, cancel | 35 | Full flow works in the browser | `feat: event detail, sign up and cancel` |
| 10 | README, DESIGN, AI_USAGE, fresh clone test | 25 | A fresh clone runs from the README alone | `docs: README, design and AI usage` |

Total: 3 h 30 min, leaving 30 minutes before the hard stop.

**If you run late, cut in this order:** 10-second polling, frontend tests, the dark theme, native testing, the date picker (a text field will do). **Never cut:** steps 3 to 5, or the documents. List anything unfinished in the README; the brief accepts that.

### Setup commands

```bash
git init event-signup && cd event-signup
composer create-project laravel/laravel backend
npx create-expo-app@latest mobile          # choose SDK 58
cd mobile
npx expo install @tanstack/react-query
npx expo install jest-expo jest @types/jest @testing-library/react-native --dev
```

```yaml
# docker-compose.yml
services:
  db:
    image: postgres:17
    environment:
      POSTGRES_USER: events
      POSTGRES_PASSWORD: events
      POSTGRES_DB: events
    ports: ["5433:5432"]
    volumes:
      - ./docker/init.sql:/docker-entrypoint-initdb.d/init.sql   # CREATE DATABASE events_test;
```

## 8. Tests

**Rules** (feature tests, `RefreshDatabase`)

1. A sign-up is confirmed while places remain, and waitlisted once full.
2. Cancelling a confirmed place promotes the first person waiting, and nobody else.
3. Cancelling a waitlisted sign-up promotes nobody, and the rest keep their order.
4. Cancelling the same sign-up twice promotes one person only.
5. Cancelling with an empty waitlist frees the place for the next sign-up.
6. An active duplicate email is rejected, whatever its letter case. The same email works for another event, or after cancelling.
7. Someone who cancels and rejoins goes to the back of the queue.
8. A past event refuses sign-ups and cancellations with 409.

**HTTP:** one happy path per endpoint, the 422 shape, and a check that full emails never appear in a response.

**Concurrency** (`tests/Concurrency`, using `DatabaseMigrations`; `RefreshDatabase` hides rows from other connections)

*Lock test.* Quick and repeatable. The holder must use `FOR NO KEY UPDATE`. With `FOR UPDATE`, the test passes even when the action has no lock, because inserting a sign-up also has to wait on the event row through its foreign key. This was confirmed on PostgreSQL 16.

```php
<?php
// tests/Concurrency/EventLockTest.php

namespace Tests\Concurrency;

use App\Actions\SignUpForEvent;
use App\Models\Event;
use Illuminate\Database\QueryException;
use Illuminate\Foundation\Testing\DatabaseMigrations;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

class EventLockTest extends TestCase
{
    use DatabaseMigrations;

    public function test_sign_up_waits_for_the_event_lock(): void
    {
        $event = Event::factory()->create(['capacity' => 5]);

        config(['database.connections.holder' => config('database.connections.pgsql')]);
        $holder = DB::connection('holder');
        $holder->beginTransaction();
        $holder->select('SELECT 1 FROM events WHERE id = ? FOR NO KEY UPDATE', [$event->id]);

        DB::statement("SET lock_timeout = '200ms'");

        try {
            $this->expectException(QueryException::class);
            app(SignUpForEvent::class)->handle($event->id, 'Ana', 'ana@example.com');
        } finally {
            $holder->rollBack();
            DB::statement('SET lock_timeout = 0');
        }
    }
}
```

*Race test.* Start 20 `php artisan` processes with `Process::pool()`, each running a testing-only command that waits until a shared start time and then calls `SignUpForEvent` on an event with 1 place. Assert 1 confirmed and 19 waitlisted. Pass `APP_ENV=testing` and the test database name to each process, or they will write to your development data.

**Prove both tests work:** remove `lockForUpdate()`, watch them fail, put it back. Write that down for the Verification section of `AI_USAGE.md`.

**Frontend, if time allows:** the button reads "Join waitlist" when full, a 422 appears under the email field, and the success message follows the server's status.

**By hand:** open the same nearly full event in two browser windows and sign up in both. Cancel a confirmed person and watch the waitlist move. Stop the API and check the error state. Run once on a phone if you will claim it works there.

## 9. Documents

Write these documents and explain why you chose to do it a certain way, i.e. following the recommended docs etc. 

**README:** what it is; requirements (PHP 8.3+, Composer, Node, Docker); copy-paste setup; the browser URL; how to run on a phone; how to run tests; what is missing.

**DESIGN.md** (one page, their outline)

- *Data model:* the two tables and the points in section 4.
- *Key decisions:* (1) lock the event row; (2) one table, with status and id order; (3) keep cancelled rows, with a partial unique index; (4) Expo, with web first. Give what you chose, rejected and why for each.
- *How it would grow:*
  - **10,000 in the first minute:** about 170 a second on average, with a sharper peak at the start. In a raw SQL test on a 2-core machine, 10,000 sign-ups to one event through this lock took 8.9 seconds, so PHP workers and database connections are likely to run out before the lock does. First steps: more workers, a connection pooler, rate limiting, caching the list. Next: accept requests into a per-event queue and answer "pending".
  - **Paid tickets:** add a `pending_payment` status that holds a place until it expires; confirm from an idempotent payment webhook; offer a freed place for a limited time instead of confirming it automatically.
  - **Promotion emails:** a queued job dispatched after commit, so a rollback never sends one; an outbox table if none may be lost.

**AI_USAGE.md** (one page, their outline)

- *Tools, Workflow:* include this plan. Say that Claude wrote it, and whether planning happened before the 3 hours started.
- *Key prompts:* they want 2 or 3 copied exactly. The one behind this plan was: "Can you create an in depth plan file to create this from scratch (use similar structure to current [name removed] react app using expo please?)"
- *What I did myself, Verification:* only true entries. Note real AI mistakes as you hit them, since they are hard to reconstruct later.

## 10. Before you send it

- [ ] A fresh clone runs using only the README
- [ ] All tests pass, and the lock tests fail without the lock
- [ ] No `.env`, keys, or client code in the repo **or its history**
- [ ] Template leftovers are gone, and commits tell the story
- [ ] `DESIGN.md` and `AI_USAGE.md` are one page each and use the given headings
- [ ] Missing work is listed

## 11. Ensure this is working locally
So I can demo it to the company!
