# Event sign-up with a waitlist

Create events with a limited number of places. People sign up with a name and email. When an event is full they join a waitlist, and the first in line gets a place when someone cancels or the organiser adds more places.

Laravel 13 API, PostgreSQL 17, and an Expo (React Native, TypeScript) client. **The browser is the main target; no simulator is needed.**

## Run it

### With PHP and Node installed

You need PHP 8.3+ with `pdo_pgsql`, Composer, Node 22.13+ or 24.3+, and Docker.

```bash
docker compose up -d --wait       # PostgreSQL on port 5433

cd backend
composer install
cp .env.example .env
php artisan key:generate
php artisan migrate --seed
php artisan serve                 # http://localhost:8000
```

In a second terminal:

```bash
cd mobile
npm ci
npx expo start --web --port 8082
```

Open **http://localhost:8082**.

### With only Podman (Linux)

```bash
./dev setup      # first time only: takes a few minutes
./dev up
```

Open **http://localhost:8082**. Stop with `./dev down`, and put the demo data back with `./dev reset`. `./dev` on its own lists every command.

## Try this

1. Open **React Native Workshop**, which has one place left, in two windows. Sign up in both: one is confirmed, the other is waitlisted.
2. Cancel the confirmed person. The first person waiting is promoted, and the other window catches up within 10 seconds.
3. Open **Founders Breakfast**, which has three people waiting. Choose **Change capacity** and enter 5: the first two waiting are confirmed. Change it back to 3, and the same two return to the front of the waitlist.
4. Choose **Close sign-ups** on the same event. Its waitlist ends, and **Reopen sign-ups** brings it back. **Set closing time** does the same at a time you choose.
5. Open **Winter Social** to see an event that has already happened.

## How it is organised, and why

| Where | What | Why |
|---|---|---|
| `backend/app/Actions` | Signing up, cancelling, changing the capacity and closing, one class each | The rules that must never break sit in a few short files, and can be tested without HTTP |
| `backend/app/Http` | Requests, controllers, resources | Laravel's standard split: validate, act, shape the JSON. Resources are also where emails are masked |
| `mobile/src/app` | Routes only | Expo Router turns every file here into a screen, so other code stays out |
| `mobile/src/features/events` | Components, types and API hooks | Everything about events is in one place |
| `mobile/src/components/ui` | Buttons, fields, dialog | Know nothing about events, so they can be reused |
| `e2e` | Browser tests | They need the whole app, so they belong to neither half |
| `load` | The load test | Kept apart because it takes a minute and is not run in CI |
| `dev` | One script for every task | Runs it all in containers, so PHP and Node need not be installed |

The client does not repeat the server's validation. It sends what was typed and shows what comes back, so there is one set of rules.

An open event page refreshes every 10 seconds. That is enough to see the waitlist move, without running a WebSocket server.

### API

| Request | Body | Success | Refused |
|---|---|---|---|
| `GET /api/events` | | 200, upcoming first | |
| `POST /api/events` | `name`, `date`, `capacity`, optional `closes_at` | 201 | 422 |
| `GET /api/events/{id}` | | 200, with `confirmed` and `waitlist` | 404 |
| `PUT /api/events/{id}/capacity` | `capacity`, the new total | 200, with `promoted_count` and `moved_back_count` | 404, 409, 422 |
| `POST /api/events/{id}/close` | optional `closes_at`; without it, now | 200 | 404, 409, 422 |
| `POST /api/events/{id}/reopen` | | 200 | 404, 409 |
| `POST /api/events/{id}/signups` | `name`, `email` | 201, and `status` says which list | 404, 409, 422 |
| `POST /api/signups/{id}/cancel` | | 200, with who was `promoted` | 404, 409 |

409 means sign-ups are closed or the event has already taken place. Joining the waitlist is a 201, because the person did get something. Cancelling is a `POST`, not a `DELETE`, because the row is kept and someone else may be promoted.

### Smaller decisions

- **An event's date has no time**, as the brief says only "a date". Its day ends at midnight UTC, or at its closing time if that is later: 9pm in New York is already the next day in UTC.
- **Closing times are typed and shown in the reader's own time zone**, and sent and stored in UTC. The API refuses a time with no time zone.
- **A blank closing time is refused** when changing one, so it cannot be mistaken for "close now".
- **Lowering the capacity asks first** if anyone would lose a confirmed place. The page works out how many, but the server decides who moves.
- **Emails are masked**, because the page is public.
- **Cancelling twice succeeds and does nothing**, so a double tap cannot promote two people.
- **PostgreSQL, not SQLite**, where `lockForUpdate()` has no effect.
- **Postgres's `synchronous_commit` stays on.** Turning it off is faster, but a crash could lose confirmed places.

## Tests

```bash
./dev test                                        # backend and client
```

Or natively:

```bash
cd backend && php artisan test                    # rules, API and concurrency
cd mobile && npm run typecheck && npm run lint && npm test
```

Most tests are on the backend, because that is where a mistake would oversell an event.

- `tests/Feature` covers the rules and every endpoint.
- `tests/Concurrency` starts 20 real PHP processes at the same moment to sign up, cancel or change the capacity. A single-process test cannot show a race. These tests fail if the lock is removed.
- The client tests check that messages follow the server's answer, not what the page showed before.

Backend tests use the separate `events_test` database.

### In a browser

With the app running, `./dev e2e` has two people race for the last place in separate windows, then the winner cancels. It also changes an event's capacity up and down, follows one person as they move between the lists, waits for an open page to close by itself, and sets a closing time in New York that is read in Mumbai. It uses a short window and checks that each message is on screen, because an earlier version showed one where nobody would see it. Natively: `cd e2e && npm ci && npx playwright install chromium && npx playwright test`.

### Under load

`./dev load` sends 10,000 sign-ups to one event with 500 places, through the whole API, and checks that exactly 500 are confirmed. It uses its own database, so the demo data is not touched. Results are in [DESIGN.md](DESIGN.md#how-it-would-grow).

It runs with the settings to use in production: `php artisan config:cache`, `php artisan route:cache`, `APP_DEBUG=false` and `DB_PERSISTENT=true`. With persistent connections, Postgres needs room for one per PHP worker.

### In CI

[CI](.github/workflows/ci.yml) follows this README on a clean machine, using PHP 8.3, the oldest version supported, and runs everything except the load test.

## On a phone

On the same Wi-Fi, run `./dev up --lan` and open the address it prints. Natively, use `php artisan serve --host=0.0.0.0` and start Expo with `EXPO_PUBLIC_API_URL=http://<your computer's IP>:8000/api`.

## Not included

- Login, real emails, editing an event's name or date, deleting events, and pagination were left out on purpose.
- The app has been tested in a browser, including at phone width. It has not been run as a native iOS or Android app.
- The brief says no login, so anyone can create events, change their capacity and cancel a sign-up. [DESIGN.md](DESIGN.md#how-it-would-grow) explains how organiser and attendee roles would work.

See [DESIGN.md](DESIGN.md) for the main decisions, [AI_USAGE.md](AI_USAGE.md) for how AI was used, and [PLAN.md](PLAN.md) for the original plan. Where they differ, the code and `DESIGN.md` are right.
