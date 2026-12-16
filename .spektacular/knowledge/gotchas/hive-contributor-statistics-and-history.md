---
tags: [hive, hivectl, relay, statistics, history]
---

# Hive's contributor statistics need a dashboard session; relay history is already in hivectl (hive v6)

Two traps when Forager shows a contributor's history or statistics (hive v6, release v6.242.1):

- **No contributor credential reads full statistics.** `/api/contribute/me` (tier, `eligible_for_trusted`, tasks completed, tasks with PR, failures) answers only a dashboard/hub session, not the registration token (`src/pkg/dashboard/api_contribute.go`, `handleContributeMe`). `/api/v1/me` takes a GitHub token and returns the stored profile, but Forager must not hold that token itself, and no self-scoped payload carries pull requests **merged**, the **next tier's requirement** or leaderboard **rank**. Only the public `GET /api/leaderboard` has rank, tier and tasks completed, by GitHub username, with no credentials. Anything more needs the hive change "statistics readable with contributor credentials" (proposed as `hivectl hives stats`, so the credential stays in hivectl). Never fill a missing figure with zero.
- **Relay history needs no hive change.** `hivectl hives audit --json` already returns the relay's local history from `relay-activity.jsonl`: one `terminal` row per finished attempt (hub, repository, issue, outcome `success|failure|cancelled|scope-refused`, time, backend) plus lifecycle rows (`assigned`, `declined`, `pr_opened`, `blocked_on_human`, `revoked`, …), redacted by the relay. `hivectl hives activity -o json` is only a per-repository rollup. History is local and pruned (default 1000 attempts, 90 days), so it cannot stand in for hive's own statistics. Its JSON is not yet declared versioned output; Forager's versioned-output proposal covers it.

Read these through hivectl; never read `~/.config/hive/relay-activity.jsonl` directly.
