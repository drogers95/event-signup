# AI usage and methodology

## Tools

- **Claude**, in a separate session, drafted and refined the plan with me: [PLAN.md](PLAN.md).
- **Claude Code** (Claude Opus 5.6) wrote the code, tests and documents from that plan, ran everything locally, and tested it in Chrome through the Claude extension.

## Workflow

1. I gave the brief to Claude in a separate session, which drafted a plan. I reviewed it and sent it back with two main changes: Expo instead of Vite, and a way to stop two people taking the last place at the same moment. Claude returned a new version, which I reviewed, approved and gave to Claude Code.
2. Claude Code built it one step at a time, running tests before committing. The commits are the real ones, unsquashed. Some private notes and a project name were later removed from the documents in earlier commits.
3. The README was tested on a fresh clone, and the app was tested by hand in Chrome and checked against the brief. Each led to fixes.
4. CI, a browser test and a load test were added, then changing an event's capacity and closing sign-ups, which are not in the plan.

## Key prompts

> Can you create an in depth plan file to create this from scratch (use similar structure to current [name removed] react app using expo please?)

Result: `PLAN.md`, which set the design. The places where it was wrong are listed below.

> I have a plan file I need you to implement as a project on my PC, see file: /home/deck/Downloads/orca_share_media1798620540554_7543961327728319349.md can you advise how you would implement this and how to make it run locally on my machine for me to test it? I've created a new folder: /home/deck/Documents/Projects please create it here

Result: the application, and the `./dev` script that runs it without PHP or Node installed.

> please ensure all functionality is working as expected, if not fix it. This is the original spec from the company, ensure the project hits its criteria please!

Result: a check against the brief, clearer sign-up and cancel messages, and these documents matched to your outlines.

## What I did myself

- **Designed the client's structure**, based on a project I led:
  - *Everything about a feature is in one folder* (`features/events`), so a change stays in one place and a new feature is a new folder.
  - *Screens are kept thin* (`app`), so navigation can change without touching the rules.
  - *Shared parts know nothing about events* (`components/ui`), so they look and behave the same everywhere.
  - *Only one file talks to the server* (`lib/api-client.ts`), so errors are handled the same way on every screen.
- **Chose Expo over Vite.** The AI suggested Vite, as the app is small. I had led a project with Expo, and treated this as a real product: one codebase can go to web, mobile or both, and that is cheaper to decide now than to change later.
- **Pushed for protection against two people signing up at once.** The first plan had none. The lock on the event, which the whole design now rests on, came from that.
- **Decided how capacity should work.** The AI suggested letting it go up, and I chose to include it. I then had it go down too, because a typo could not be undone, and chose who moves back: the last to sign up.
- **Asked for events to be closable**, now or at a set time, and decided that nobody should be left waiting on a closed event. The AI's first version kept the waitlist going.
- **Tested it by hand**, which found the "You're in" bug below.
- **Asked for more checking**: in a real browser, against the original brief, and a final review.

## Verification

**How it was checked**

- With `lockForUpdate()` removed, all 4 concurrency tests at that point failed, 3 runs out of 3. One race confirmed 17 people for 1 place. With it restored, they passed 5 runs out of 5.
- Browser tests race two people for the last place, follow one person as the capacity goes up and down, and watch a page close by itself.
- Closing times are tested with the same moment written in six time zones.
- CI follows the README on a clean machine with PHP 8.3 and Docker, then runs every test except the load test.

**What the AI got wrong**

- **The race for the last place.** The first plan did not handle it. I caught that in review, before any code was written.
- **Messages.** The news of who was promoted appeared off screen, and the page kept saying "You're in" to someone who had been removed. The tests passed both times. Using the app by hand found them, and tests now cover both.
- **Tests that proved nothing.** The first tests for changing the capacity still passed with its lock removed. The test now checks that it is the lock itself that waits.
- **Time zones.** The first version refused a 9pm closing time in New York, because that is the next day in UTC. It was fixed while adding the time to the form, and is now tested.
- **A benchmark.** The plan said 10,000 sign-ups took 8.9 seconds. Measured, it was 72 through the whole API. Tuning brought it under 50.
- **The wrong PHP version.** The README promised 8.3, but the packages would not install on it. CI now runs on 8.3.
