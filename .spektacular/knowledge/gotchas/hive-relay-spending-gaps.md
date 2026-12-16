---
tags: [hive, relay, cost, spending, rework]
---

# Hive's relay reports tokens but not cost, and its new-task cap does not count rework (hive v6)

Three facts that trip any per-task limit Forager enforces on a hive relay (hive v6, release v6.242.1):

- **The relay never sees a task's cost.** It sends only token counts per role (`executor`, `prewalk`, `advisor`) with each result. The hub works out cost from its own price tables and shows it only in aggregate (`cost_per_merged_pr_usd`, `rank_by=cost`) (`src/docs/contributor-relay.md`, the usage object). A run with no usage reader is stored as *unknown*, never as zero. Forager must not price tasks itself, because that copies hive logic. Per-task cost for the contributor is the hive change "Hive showing the contributor each task's cost", and an unknown cost means stop.
- **The relay asks for its next task as soon as one ends.** A limit checked only after a task's cost or effect is known therefore races the next assignment. Close the gate while a task runs (a one-task permit, or "no new tasks" set on assignment), and open it only after the check.
- **`HIVE_MAX_NEW_TASKS` (bounded batches) does not count rework.** Once the cap is used, the relay still accepts `fix-pr` rework the hub pushes for its own pull requests (`src/docs/contributor-relay.md`, "Bounded batches"). Rework spends quota and money like any task, so a spending or count limit built on this cap alone leaks. Any limit Forager enforces must also stop rework.
