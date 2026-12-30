# Design

## Data model

- `events`: name, date, capacity.
- `signups`: belongs to one event, which has many. Holds name, email, status (`confirmed`, `waitlisted` or `cancelled`), `promoted_at`, `cancelled_at`.

Places left is calculated as capacity minus confirmed rows, never stored, so it cannot drift. The waitlist is ordered by `id`: rows are inserted while the event is locked, so id order is queue order, whereas `created_at` can tie.

## Key decisions

**1. Lock the event row.** Signing up and cancelling each run in a transaction that first locks the event with Laravel's `lockForUpdate()`. Requests for one event queue up; other events are unaffected.
*Rejected:* counting then inserting without a lock, which oversold in our tests; a stored counter, which is a second source of truth and does not cover promotion; Redis, another service for something the database already does.
Cancelling also re-reads the sign-up after taking the lock. Otherwise two simultaneous cancels would promote two people.

**2. One table with a status.** Promotion is a single update, and nobody can be on both lists.
*Rejected:* a separate waitlist table, where promotion means moving a row; a stored position, which needs renumbering on each cancellation.

**3. Keep cancelled rows.** History survives, and signing up again creates a new row at the back of the queue. A partial unique index allows one active sign-up per email per event, even if the application code is wrong.
*Rejected:* deleting rows; a plain unique index, which would stop people rejoining.

**4. Expo, web first.** It is React with TypeScript, and one codebase covers browser and phone. The structure follows Expo's default template: thin routes in `src/app`, with the feature in its own folder. TanStack Query handles server state.
*Rejected:* a Vite single-page app, which is simpler but browser only. The cost here is a larger toolchain.

**Where the brief was silent**

- *Dates have no time*, as the brief says only "a date". "Today" is decided in UTC.
- *Past events are closed*, because changing the lists afterwards has no use.
- *Anyone can cancel anyone*, after a confirmation step, because there is no login. In production this would be a signed link sent by email.
- *Emails are masked*, because the page is public.
- *Cancelling twice succeeds and does nothing*, so a double tap cannot promote two people.
- *PostgreSQL, not SQLite*, where `lockForUpdate()` has no effect.

## How it would grow

**10,000 sign-ups in the first minute.** That averages 170 a second, with a sharper peak. We tested it with `./dev load`, on one handheld PC running everything:

| | Per second | 10,000 take |
|---|---|---|
| Whole API, 8 PHP workers | 140 | 72 s |
| The lock alone, in raw SQL | 275 | 36 s |

Exactly 500 of 500 places were confirmed and nobody was lost, but it was too slow. One worker managed 32 a second and 16 did no better than 8, so the first limit is probably this machine's processor, not the lock. First: more web servers, a connection pooler, rate limiting and a cached list. The lock is the next ceiling for a single event. Past that: accept requests into a queue per event and answer "pending".

**Paid tickets.** Add a `pending_payment` status that holds a place until it expires, and confirm it from an idempotent payment webhook. Offer a freed place for a limited time rather than confirming it automatically.

**Promotion emails.** Send from a queued job dispatched after commit, so a rollback never sends one. Use an outbox table if none may be lost.
