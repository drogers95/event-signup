# AI usage (running log)

- Plan (`PLAN.md`) written by Claude before the build.
- Scaffolding, template clean-up and the `./dev` script done by Claude Code.
- Lock tests checked by breaking the code. `lockForUpdate()` removed: all 4 concurrency tests failed, 3 runs of 3
  (one race confirmed 17 people for 1 place). `refresh()` removed: 2 tests failed. Restored: 15 of 15 pass, 5 runs of 5.
- Change to the plan: its lock test accepted any database error. Ours checks for Postgres code 55P03, lock not available.
- Change to the plan: email is normalised inside the action, not only in the request.
