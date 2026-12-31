# Design

## Data model

- `events`: name, date, capacity, `closes_at` (optional, in UTC).
- `signups`: belongs to one event. Holds name, email, status (`confirmed`, `waitlisted` or `cancelled`), `promoted_at`, `cancelled_at`.

Places left is calculated, never stored, so it cannot drift. The waitlist is ordered by `id`: rows are inserted while the event is locked, so id order is queue order, whereas `created_at` can tie.

## Key decisions

**1. Lock the event row.** Signing up, cancelling, changing the capacity and closing each lock the event first, with Laravel's `lockForUpdate()`. Requests for one event queue up; other events are unaffected. Cancelling re-reads the sign-up after locking, or two simultaneous cancels would promote two people.
*Rejected:* counting then inserting with no lock, which oversold in my tests; a stored counter, which does not cover promotion; Redis, another service for something the database already does.

**2. One table with a status.** Promotion is a single update, and nobody can be on both lists.
*Rejected:* a separate waitlist table; a stored position, which needs renumbering on each cancellation.

**3. Keep cancelled rows.** Signing up again creates a new row at the back of the queue. A partial unique index allows one active sign-up per email per event, even if the code is wrong.
*Rejected:* deleting rows, which loses the history.

**4. Expo, web first.** It is React with TypeScript, and one codebase can go to web, mobile or both. I treated this as a real product, where that choice is cheap now and costly later. I have also led a project with it.
*Rejected:* a Vite app, which is simpler and enough for a small app, but browser only.

**Where the brief was silent.** Capacity can be changed, because people make typos. New places go to the waitlist first. If it drops below the number confirmed, the last to sign up move back to the front of the waitlist, after a warning. Correcting the number puts everyone back where they were. Smaller choices are in the [README](README.md#smaller-decisions).

**Closing sign-ups.** An organiser can close them now or at a set time. The waitlist ends then too, so nobody is left waiting. This is worked out from the time on each request, so it is exact and no background job can run late. Confirmed people can still cancel, but nobody is promoted. Reopening brings the waitlist back in order.

## How it would grow

**10,000 sign-ups in the first minute.** I measured it, found that opening a database connection for every request was the biggest cost, and fixed that. The next limit is reading the event page, then the lock.

| On one handheld PC | Per second | 10,000 take |
|---|---|---|
| Whole API (`./dev load`), first version | 140 | 72 s |
| Whole API (`./dev load`), tuned | 216 to 237 | 42 to 46 s |
| The lock alone (separate `pgbench` run) | 275 | 36 s |

Every run confirmed exactly 500 of 500 places. Next, in order:

1. *Shrink the event page.* With 10,000 people it is 829 KB, reloaded every 10 seconds. Send counts and one page of names.
2. *Add web servers*, with a connection pooler and rate limiting.
3. *Queue sign-ups per event* and answer "pending". This is last because people lose the instant answer.

**Paid tickets.** A `pending_payment` status holds a place until it expires, and an idempotent payment webhook confirms it. A freed place is offered for a limited time, not confirmed automatically.

**Promotion emails.** A queued job sent after commit, so a rollback never sends one. Lowering the capacity and closing would need them too, for anyone who loses out. An outbox table if none may be lost.

**Organisers and attendees.** The brief says no login, so today anyone can do anything. Organisers would sign in, with their role checked on the server. Attendees would cancel through a signed link sent by email. Deleting an event would close it and keep its sign-ups, so people can be told.
