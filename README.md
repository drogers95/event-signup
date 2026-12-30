# Event sign-up with a waitlist

Create events with a limited number of places. People sign up with a name and email. When an event is full they join a waitlist, and the first in line gets the place when someone cancels.

Laravel 13 API, PostgreSQL 17, and an Expo (React Native, TypeScript) client. **The browser is the main target; no simulator is needed.**

## Run it

### With PHP and Node installed

You need PHP 8.3+ with `pdo_pgsql`, Composer, Node 24 and Docker.

```bash
docker compose up -d              # PostgreSQL on port 5433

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
3. Open **Winter Social** to see a closed event.

## Tests

```bash
./dev test                                        # everything
cd backend && php artisan test                    # or natively: API, rules and concurrency
cd mobile && npm run typecheck && npm test        # client
```

Backend tests use the separate `events_test` database. `tests/Concurrency` starts 20 real PHP processes at the same moment.

## On a phone

On the same Wi-Fi, run `./dev up --lan` and open the address it prints. Natively, use `php artisan serve --host=0.0.0.0` and start Expo with `EXPO_PUBLIC_API_URL=http://<your computer's IP>:8000/api`.

## Not included

- Login, real emails, editing or deleting events, changing capacity, and pagination were left out on purpose.
- The app has been tested in a browser, including at phone width. It has not been run as a native iOS or Android app.
- With no login, anyone can cancel anyone, after a confirmation step.

See [DESIGN.md](DESIGN.md) for the decisions, [AI_USAGE.md](AI_USAGE.md) for how AI was used, and [PLAN.md](PLAN.md) for the original plan.
