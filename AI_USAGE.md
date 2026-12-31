# AI usage and methodology

## Tools

- **Claude** turned the brief into a plan, [PLAN.md](PLAN.md).
- **Claude Code** (Claude Opus 5.6) wrote the code, tests and documents from that plan, ran everything locally, and tested it in Chrome through the Claude extension.

## Workflow

1. The brief went to Claude, which wrote the plan: scope, rules, schema, API and build order.
2. Claude Code built it one step at a time, running tests before committing. The commits are the real ones, unsquashed. Some private notes and a project name were later removed from the documents in earlier commits.
3. A fresh clone was set up from the README and tested from an empty database.
4. Claude Code tested the app by hand in Chrome, then checked it against the original brief. Both led to fixes.
5. A final review of the code and documents found the PHP version problem below, and added the CI check. A browser test and a load test followed.
6. Changing an event's capacity was added last. It is not in the plan.

## Key prompts

> Can you create an in depth plan file to create this from scratch (use similar structure to current [name removed] react app using expo please?)

Result: `PLAN.md`, which set the design. The places where it was wrong are listed below.

> I have a plan file I need you to implement as a project on my PC, see file: /home/deck/Downloads/orca_share_media1798620540554_7543961327728319349.md can you advise how you would implement this and how to make it run locally on my machine for me to test it? I've created a new folder: /home/deck/Documents/Projects please create it here

Result: the application, and the `./dev` script that runs it without PHP or Node installed.

> please ensure all functionality is working as expected, if not fix it. This is the original spec from the company, ensure the project hits its criteria please!

Result: a check against the brief, clearer sign-up and cancel messages, and these documents matched to your outlines.

## What I did myself

- **Designed the client's structure**, based on a project I led. I chose it because:
  - *Everything about a feature is in one folder* (`features/events`): its components, types and API calls. A change stays in one place, and a new feature is a new folder.
  - *Screens are kept thin* (`app`). They choose what to show, and the feature decides how it works, so navigation can change without touching the rules.
  - *Shared parts know nothing about events* (`components/ui`), so buttons, fields and dialogs look and behave the same everywhere.
  - *Only one file talks to the server* (`lib/api-client.ts`), so errors are handled the same way on every screen.
- **Chose Expo**, for one codebase across browser and phone.
- Had the plan written before any code, then directed the build from it.
- Decided that a fixed capacity was a gap worth closing. The AI first allowed it only to go up. I had that changed, because a typo could not be undone, and chose who moves back: the last to sign up.
- Asked for testing in a real browser, a check against the original brief, and a final review, rather than relying on automated tests.

## Verification

**How it was checked**

- With `lockForUpdate()` removed, all 4 concurrency tests at that point failed, 3 runs out of 3. One race confirmed 17 people for 1 place. With it restored, they passed 5 runs out of 5.
- With `refresh()` removed from cancelling, 2 tests failed.
- The full flow was run in a browser, including two windows racing for the last place. That is now an automated test.
- CI follows the README on a clean machine with PHP 8.3 and Docker, then runs every test except the load test.

**What the AI got wrong**

- **A benchmark.** The plan said 10,000 sign-ups took 8.9 seconds. Measured on this machine it was about 36, and 72 through the whole API. That led to tuning, which brought it under 50.
- **Messages nobody would see.** After a cancellation, the news of who was promoted appeared off screen at the top of the page. Automated tests passed because the text existed. Testing by hand caught it. A browser test now checks that messages are on screen, and it fails on the old code.
- **Tests that proved nothing.** The first tests for changing the capacity still passed with its lock removed. The test now checks that it is the lock itself that waits, and fails without it.
- **The wrong PHP version.** The README promised PHP 8.3, but the packages were locked on 8.4 and would not install on 8.3. The final review caught it, and CI now runs on 8.3.
