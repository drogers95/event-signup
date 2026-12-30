# Design

## Data model

- `events`: name, date, capacity.
- `signups`: belongs to one event, which has many. Holds name, email, status (`confirmed`, `waitlisted` or `cancelled`), `promoted_at`, `cancelled_at`.

Places left is calculated as capacity minus confirmed rows, never stored, so it cannot drift. The waitlist is ordered by `id`: rows are inserted while the event is locked, so id order is queue order, whereas `created_at` can tie.

## Key decisions

**1. Lock the event row.** Signing up, cancelling and raising the capacity each run in a transaction that first locks the event with Laravel's `lockForUpdate()`. Requests for one event queue up; other events are unaffected.
*Rejected:* counting then inserting without a lock, which oversold in my tests; a stored counter, which is a second source of truth and does not cover promotion; Redis, another service for something the database already does.
Cancelling also re-reads the sign-up after taking the lock. Otherwise two simultaneous cancels would promote two people.

**2. One table with a status.** Promotion is a single update, and nobody can be on both lists.
*Rejected:* a separate waitlist table, where promotion means moving a row; a stored position, which needs renumbering on each cancellation.

**3. Keep cancelled rows.** History survives, and signing up again creates a new row at the back of the queue. A partial unique index allows one active sign-up per email per event, even if the application code is wrong.
*Rejected:* deleting rows; a plain unique index, which would stop people rejoining.

**4. Expo, web first.** It is React with TypeScript, and one codebase covers browser and phone. The structure follows Expo's default template: thin routes in `src/app`, with the feature in its own folder. TanStack Query handles server state.
*Rejected:* a Vite single-page app, which is simpler but browser only. The cost here is a larger toolchain.

**Where the brief was silent**

- *Dates have no time*, as the brief says only "a date". "Today" is decided in UTC.
- *Capacity can be raised, not lowered.* New places go to the waitlist first, or the next stranger would jump the queue. Lowering it could take a place from someone confirmed.
- *Past events are closed*, because changing the lists afterwards has no use.
- *Anyone can create events, add places and cancel a sign-up*, because the brief says no login. Roles are covered below.
- *Emails are masked*, because the page is public.
- *Cancelling twice succeeds and does nothing*, so a double tap cannot promote two people.
- *PostgreSQL, not SQLite*, where `lockForUpdate()` has no effect.

## How it would grow

**10,000 sign-ups in the first minute.** I measured it, found that opening a database connection for every request was the biggest cost, and fixed that. The next limit is reading the event page, then the lock.

| On one handheld PC | Per second | 10,000 take |
|---|---|---|
| Whole API (`./dev load`), first version | 140 | 72 s |
| Whole API (`./dev load`), tuned | 216 to 237 | 42 to 46 s |
| The lock alone (separate `pgbench` run) | 275 | 36 s |

Every run confirmed exactly 500 of 500 places and lost nobody. A sharp opening peak would still queue. To improve it further, in this order:

1. *Make the event page smaller.* With 10,000 people it is 829 KB, and each open page reloads it every 10 seconds. Send the counts and one page of names, and cache the event list.
2. *Add web servers*, with a connection pooler and rate limiting.
3. *Queue sign-ups per event* and answer "pending", once the lock is the limit. This comes last because people would no longer get an instant answer.

I rejected turning off Postgres's `synchronous_commit`. It is faster, but a crash could lose confirmed places.

**Paid tickets.** Add a `pending_payment` status that holds a place until it expires, and confirm it from an idempotent payment webhook. Offer a freed place for a limited time rather than confirming it automatically.

**Promotion emails.** Send from a queued job dispatched after commit, so a rollback never sends one. Use an outbox table if none may be lost.

**Organisers and attendees.** Organisers would sign in, and the server would check their role before they create, edit or cancel an event, or add places. Hiding the buttons is not enough, because the API can be called directly. Attendees would still need no account: a signed link, sent by email, would let them cancel only their own place. Editing a date should notify everyone signed up. Deleting would mean cancelling the event: it closes, and its sign-ups are kept so that people can be told.
