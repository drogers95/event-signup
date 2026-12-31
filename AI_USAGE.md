# AI usage and methodology

## Tools

- **Claude**, in a separate session, drafted and refined the plan with me: [PLAN.md](PLAN.md).
- **Claude Code** (Claude Opus 5.6) wrote the code, tests and documents, ran everything locally, and tested it in Chrome.

## Workflow

1. I gave the brief to Claude, which drafted a first plan. I reviewed it and asked for two main changes: Expo instead of Vite, and a way to stop two people taking the last place at the same moment. Claude wrote a second plan, which I approved before any code was written.
2. Claude Code built it one step at a time, running tests before committing. The commits are unsquashed. Some private notes and a project name were later removed from earlier commits.
3. I tried the app, reported bugs and asked for changes. Changing the capacity and closing sign-ups both came from this, and are not in the plan.
4. The app was checked against the brief, from a fresh clone, in a real browser, and under load.

## Key prompts

Copied exactly, apart from one project name. The planning session has since been deleted, so the first prompt is as recorded in `PLAN.md`, and the rest of that session is described, not quoted.

**1. Asking for the second plan.** The first used Vite and had no locking mechanism in it, so after reviewing it I asked for a new one, with Expo and based on a project I had led, which already had a locking mechanism:

> Can you create an in depth plan file to create this from scratch (use similar structure to current [name removed] react app using expo please?)

Result: `PLAN.md`, the version that was built.

**2. Correcting the capacity rule**, after trying the app. Sent as two messages:

> For these events, you should be able to reduce capacity too and move the last 4 users that signed up back to the waiting list no?

> As someone might have made a typo in the capacity

Result: the AI had only let capacity go up. Now it goes both ways, warns before anyone loses a place, and correcting a typo puts everyone back where they were.

**3. Correcting what happens on closing**, and asking for tests of each case:

> Ensure tests test each use case. i.e. ensure an event does become closed after a certain date time (ensuring diff timezones are taken into account), any users stuck in waiting after closing an event are removed and not stuck in waiting for an event that has closed etc

Result: this overruled the AI's design, which kept the waitlist going after closing. The waitlist now ends, and tests cover the exact second, six time zones and reopening.

## What I did myself

- **Chose Expo over Vite.** I have led a project with it, and treated this as a real product: one codebase can go to web, mobile or both.
- **Pushed for protection against two people signing up at once.** The first plan had no lock, so I pointed Claude to a project I led that did. The whole design now rests on it.
- **Designed the client's structure**, based on that project: each feature in one folder, thin screens, shared parts that know nothing about events, and one file that talks to the server.
- **Decided the rules for capacity and closing**: the last to sign up move back first, and nobody is left waiting on a closed event.
- **Reviewed the code** as I would another developer's, comparing it with how I built projects like this before AI.
- **Tested it by hand**, which found the "You're in" bug below, and asked for clearer wording.

I did not write the code by hand.

## Verification

**How it was checked**

- With the lock removed, all 4 concurrency tests at that point failed, 3 runs out of 3. One race confirmed 17 people for 1 place. With it restored, they passed 5 runs out of 5.
- There are 106 automated tests: feature, concurrency, component, unit and browser. CI runs them all on a clean machine. A load test is run by hand.

**What the AI got wrong**

- **The race for the last place.** The first plan did not handle it. I caught that in review.
- **Messages.** The page kept saying "You're in" to someone who had been removed, and the tests passed. Using the app by hand found it, and a test now covers it.
- **Tests that proved nothing.** The first tests for changing the capacity still passed with its lock removed. The test now checks that it is the lock itself that waits.
