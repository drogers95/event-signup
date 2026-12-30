# AI usage

## Tools

- **Claude** wrote the plan, [PLAN.md](PLAN.md), before the build.
- **Claude Code** (Claude Opus 5.6) wrote the code, tests and documents in this repository from that plan, and ran it locally.

## Workflow

The plan set the scope, rules, schema and build order. Claude Code followed it step by step, running the tests before each commit. The commits are the real, unsquashed history.

## Key prompts

> Can you create an in depth plan file to create this from scratch (use similar structure to current [name removed] react app using expo please?)

> I have a plan file I need you to implement as a project on my PC [...] can you advise how you would implement this and how to make it run locally on my machine for me to test it?

## Where the plan was wrong or changed

- **Benchmark.** The plan said 10,000 sign-ups took 8.9 seconds. Measured here it was about 36 seconds, so `DESIGN.md` uses that figure and a more cautious conclusion.
- **Lock test.** The plan's version passed on any database error. Ours checks for Postgres's own "lock not available" code, and cancelling has a lock test too.
- **Email matching.** Moved into the sign-up action, so it does not depend on the request class.
- **Offline.** TanStack Query pauses requests when the browser is offline, which would have hidden the error message. That is switched off.
- **Theme file.** Its CSS import broke Jest, so it moved to the root layout.

## Verification

- `lockForUpdate()` removed: all 4 concurrency tests failed, 3 runs out of 3. One race confirmed 17 people for 1 place.
- `refresh()` removed from cancelling: 2 tests failed.
- Both restored: all 15 tests written by then passed, 5 runs out of 5.
- Claude Code drove the full flow in a real browser: creating an event, two windows racing for the last place, cancelling and promotion, a closed event, unknown events, and an unreachable server.

## What I did myself

_To be completed._
