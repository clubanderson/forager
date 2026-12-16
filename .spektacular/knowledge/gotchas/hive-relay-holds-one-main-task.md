---
tags: [hive, relay, hivectl, rework, concurrency]
---

# A hive relay runs one main task but can hold several, and freezing one blocks its other hives (hive v6)

Facts that shape any Forager control aimed at "one task" or "one hive" rather than the whole relay (hive v6, release v6.242.1, read 2026-12-16):

- **One main task per relay, across all its hives.** A relay subscribed to several hives keeps one CLI session and works one task at a time, rotating to another hive only when the current one has no work (`src/docs/contributor-relay.md:1104`, `:2934`). Freezing that task in place therefore stops the relay for every hive it serves, not only the task's hive.
- **A relay can still hold more than one task.** `fix-pr` rework can arrive mid-task and run in a parallel headless session beside the main task (`mode: spawn`, `HIVE_MAX_PARALLEL_FIXES`, default 1; `src/docs/contributor-relay.md:2455-2492`, `bin/contributor-relay.js:2006`), or preempt it. So "this task" and "this relay" are not the same thing.
- **hivectl's relay status shows only the main task.** `relay-status.json` carries one `current_task` (`hive`, `task_id`, `draining`) and nothing about parallel fix sessions (`src/pkg/hivectl/relay_status.go:17-42`); the full `in_flight[]` list exists only on the hub's side.
- **Tier slots are per hive.** A frozen task keeps its slot on its own hive only (`src/docs/contributor-relay.md:899-920`), so other hives' slots are unaffected; what blocks them is the shared relay's single session.

What to do: treat per-task control as a hive change (verbs and status addressed by task id, covering parallel fix sessions) and fall back to acting on the whole relay running the task; treat "pause one hive while the shared relay keeps serving the others" as a hive change too, and until it lands hold the whole shared relay with a reason naming the paused hive. Never stop or restart a relay to emulate either, which kills the agent and leaves the task held until its lease expires (plan `20261216175747-27f203a2-forager-snooze-and-fine-grained-controls`).
