---
created_date: "2026-12-16"
document_status: final
closed_date: "2026-12-16"
---

# Research: 20261216175747-e4fb451b-forager-advanced-view-and-statistics

## Alternatives considered and rejected

- **Read `~/.config/hive/relay-activity.jsonl` directly for the event log.** Rejected: the design (decision 2) and core plan forbid Forager reading hive's files; `hivectl hives audit --json` already reads every row class of that file (`hive:src/pkg/hivectl/relay_audit.go:15-21`, `hive:src/pkg/hivectl/commands/hives_audit.go:22-115`).
- **Forager keeps its own copy of relay history.** Rejected: duplicates hive's record (keyed, de-duplicated and pruned by the relay, `hive:src/docs/contributor-relay.md:1386-1395`), and two histories would drift. Forager only keeps a small journal of its own control actions, which hive does not record.
- **Call `/api/contribute/me` for statistics.** Rejected: needs a dashboard session, not a contributor credential (design doc, "What hive offers today"); resolved server-side from a hub session (`hive:src/pkg/dashboard/api_contribute.go:1411-1416`).
- **Call `/api/v1/me` with the contributor's GitHub token from Forager.** Rejected: Forager would have to hold and send the GitHub token itself (core plan: tokens only ever go to hivectl over stdin), and the payload still lacks merged PRs, next-tier requirement and rank (`hive:src/pkg/dashboard/api_contribute.go:2073-2091`, `contribute_profiles.go:448-560`).
- **Compute statistics locally from `hivectl hives activity`.** Rejected: counts are local, retained 90 days / 1000 attempts and "success" means the local task finished, not a PR merged (`hive:src/docs/contributor-relay.md:1388-1392`); cannot "match what the hive reports" (acceptance criterion).
- **The window reads hivectl or hive itself for the Advanced View.** Rejected: core's plan makes the service the only part that talks to hive and the window a policy-free client (core plan, Architecture & Design Decisions); it would also duplicate the hive client in the interface.
- **Push full history inside `ForagerState`.** Rejected: the core snapshot is streamed on every change; history and statistics are large and change rarely, so they are fetched on request instead.

## Chosen approach — evidence

- Event log and recent tasks: `hivectl hives audit [--since] [--task] [--level] --json` returns terminal rows (`event: "terminal"`, `outcome`, `hub`, `repository`, `number`, `kind`, `task_id`, `ts`/`ended_at`, `backend`) and lifecycle rows (`assigned`, `declined`, `pr_opened` with URL, `blocked_on_human`, `revoked`, `token_renewed` …) (`hive:src/pkg/hivectl/relay_audit.go:98-134`; `hive:src/docs/contributor-relay.md:1397-1410`). Outcomes: `success`, `failure`, `cancelled`, `scope-refused`. Free text is redacted by the relay at every level and prompts/tokens are never written.
- Hives tab: `hivectl hives list -o json` (profile name, hub, disabled, backend, model, effort, relays; registration token is `json:"-"`) (`hive:src/pkg/hivectl/profiles.go:86-116`); core's hub listing and status calls for open work.
- Relays tab: `hivectl relay status -o json` (core hive change) mirrors `relay-status.json`: subscriptions with readiness per hive, current task, idle reason, container runtime (`hive:src/pkg/hivectl/relay_status.go:17-41,105-122`); AI tool, model and effort come from the profile.
- Statistics fallback without the hive change: public `GET /api/leaderboard` gives `rank`, `trust_tier`, `tasks_completed`, `tasks_failed` per GitHub username (`hive:src/pkg/dashboard/contribute_leaderboard.go:16-32,112`), no credentials needed. Missing publicly: PRs opened (`total_tasks_completed_with_pr` only in `/me`), PRs merged (no per-contributor counter in any self-scoped payload), next-tier requirement (`eligible_for_trusted` only in `/me`).
- Tier rules: newcomer → contributor automatic after 5 completed tasks with PRs; trusted, merger, advisor are grants (`hive:src/docs/contributor-trust-and-roles.md:16-19`). Next-tier requirement is therefore either a count (to contributor) or "granted by the hive's operators/owner" — hive should state it, Forager should not hard-code it.

## Files examined

- hive:src/docs/api-reference/contribute.md:8-108 — every contribute endpoint and its auth; `/api/v1/me` is GitHub-token self-scoped, `/api/contribute/me` session-only.
- hive:src/pkg/dashboard/api_contribute.go:1411-1500 — `/api/contribute/me` fields: trust_tier, eligible_for_trusted, totals, 24h figures with coverage flags.
- hive:src/pkg/dashboard/api_contribute.go:2046-2095 — `/api/v1/me` returns the stored profile minus tokens.
- hive:src/pkg/dashboard/contribute_profiles.go:448-560 — ContributorProfile: no merged-PR count, no rank.
- hive:src/pkg/dashboard/contribute_leaderboard.go:16-135 — public leaderboard entries with rank and tier.
- hive:src/docs/contributor-trust-and-roles.md:16-37 — tiers and promotion rule.
- hive:src/docs/contributor-relay.md:1384-1412 — activity history and audit levels, redaction, retention.
- hive:src/docs/hivectl.md:1414-1435 — `hives activity` and `hives audit` CLI contract, `-o json`.
- hive:src/pkg/hivectl/relay_audit.go:15-140 — row classes and JSON shape of audit rows.
- hive:src/pkg/hivectl/profiles.go:86-116 — profile JSON (backend, model, effort, relays; token hidden).
- hive:src/pkg/hivectl/relay_status.go:17-122 — relay status JSON.

## External references

- BOINC wiki, Advanced-view and Event Log (via the design document) — the tab set (Projects, Tasks, Statistics, Event Log) this view mirrors.
- WAI-ARIA Authoring Practices, Tabs pattern — keyboard model (arrow keys between tabs, Tab into panel) for the tab list; the accessibility gate from core applies.

## Prior plans / specs consulted

- Plan `20261216171142-5c47cf1c-forager` (Forager core, final): architecture (one binary, service + window, local socket protocol, `ForagerState`, `Hive` trait, `Reason` catalogue, `Capabilities` with fallbacks), repo layout (`crates/forager-core`, `src-tauri`, `ui/`, `tests/ui`, `tests/e2e`, `docs/hive-changes/`), credential scan and diagnostics. This plan extends those, it does not redesign them.
- Spec `20261216175747-e4fb451b-forager-advanced-view-and-statistics` — scope.
- Design `design:forager/decisions-and-research.md` — BOINC mapping (Advanced View; credit and statistics → tasks, PRs merged, trust tier, leaderboard; event log → relay log and audit history), hive-change row "Statistics readable with contributor credentials".

## Open assumptions

- `hivectl hives audit --json` output is stable enough to parse; it is not yet listed among the "versioned machine-readable output" in core's hive change — this plan adds it to that proposal. If hive declines to version it, STOP and ask.
- Hive accepts a statistics endpoint authenticated by the contributor's registration token, exposed through a hivectl command; if hive offers a different credential path that still keeps tokens out of Forager, adapt the hive client.
- Several hives arrive with spec `20261216175747-d26dc98f-forager-several-hives`; the hives tab and statistics are written per hive from the start, so they work with one hive now and many later.
- The contributor's GitHub username is known to Forager (from hivectl's profile or sign-in state) for the public leaderboard fallback.

## Drafting assumptions

### Event log source (discovery)
- **Decision**: The event log reads hive's relay history through `hivectl hives audit --json` (terminal and lifecycle rows), merged with a small bounded journal of Forager's own control actions (pause, resume, hand-back, no new tasks, quota holds).
- **Rationale**: hivectl already exposes the relay's redacted, de-duplicated history; Forager's own actions are not in it and explain why a relay stopped.
- **Rejected**: reading relay-activity.jsonl directly (forbidden by design decision 2); Forager keeping its own copy of relay history (drift, duplication).

### Statistics through hivectl, with a public-leaderboard fallback (discovery)
- **Decision**: Statistics come from a proposed `hivectl hives stats <hive> -o json` backed by a hive endpoint authenticated with the contributor's registration token; until hive offers it, Forager shows tier, tasks completed and standing from the public `/api/leaderboard` and marks PRs opened/merged and next-tier requirement as not available from this hive.
- **Rationale**: keeps every credential inside hivectl (core rule), and follows core's capability-and-fallback pattern.
- **Rejected**: `/api/contribute/me` (dashboard session only); `/api/v1/me` with the GitHub token held by Forager (Forager would handle a token, and the payload lacks merged PRs, rank and next tier); local counts from `hives activity` (cannot match the hive).

### Command rows hidden from the event log (discovery)
- **Decision**: The event log shows terminal and lifecycle rows only; command rows (at `commands`/`reasoning` audit levels) are not shown.
- **Rationale**: the spec asks for a history of what relays did, with hive, repository, outcome and time; command text is the riskiest content for secrets even after hive's redaction.
- **Rejected**: showing command rows (more surface for leaked secrets, noisy for non-terminal users).

### Chosen direction: service-side fetch on request, window renders (architecture)
- **Decision**: Hives, relays and current task ride core's streamed `ForagerState` (extended per hive and per relay); event log, recent tasks and statistics are request/response messages served and cached by the service. The window switches Simple/Advanced, the choice remembered in Forager's settings.
- **Rationale**: keeps core's single hive boundary and "window holds no policy"; avoids pushing large, slow-changing data on every state change.
- **Rejected**: window calling hivectl/HTTP directly (breaks core's boundary); full history in `ForagerState` (heavy); local statistics (cannot match the hive).

### Statistics freshness (architecture)
- **Decision**: The service caches statistics per hive and refreshes them when asked if older than 5 minutes, and after a task finishes; figures show their age.
- **Rationale**: hive's leaderboard and profile totals change only when tasks finish; a short cache keeps the hive from being polled by every window open.
- **Rejected**: live polling on a timer (load on hive for no visible gain).

### What a tier allows comes from the hive (architecture)
- **Decision**: The statistics proposal asks hive to return the tier, what it allows, the next tier and its requirement (count or "granted by operators") and progress; Forager hard-codes none of it.
- **Rationale**: tier rules are hive policy and configurable per hive (`hive:src/docs/contributor-trust-and-roles.md`).
- **Rejected**: hard-coding "5 tasks with PRs" in Forager (drifts from hive).

### Action journal as the only new component (components)
- **Decision**: A bounded local journal of Forager's own control actions, owned by the service, is the one new component; everything else extends core's components.
- **Rationale**: hive records relay outcomes but not why Forager paused or held work; without it the event log cannot explain Forager's own effect on the relay.
- **Rejected**: reusing the diagnostics log (it is for troubleshooting, free-form and not meant as user history).

### Event log paging and retention (data structures)
- **Decision**: The event log is paged by time (`since`/`before`, `limit`); its depth is whatever hive's relay keeps (default 90 days / 1000 attempts) plus Forager's journal capped at the same 90 days and 1000 actions.
- **Rationale**: matches hive's retention so both halves of the log cover the same period.
- **Rejected**: unbounded journal (grows forever); loading the whole history at once (slow window).

### Two milestones, history before statistics (milestones)
- **Decision**: Milestone 1 delivers the view, tabs and event log (no hive change needed); milestone 2 delivers statistics (hive change with fallback).
- **Rationale**: the first milestone is useful on today's hive; the second depends on a hive change and its fallback, so it lands separately.
- **Rejected**: one milestone (hides the hive dependency); a milestone per tab (too fine for one view).

### Core plan tasks are an upstream dependency, not task dependencies (tasks)
- **Decision**: Tasks that extend core's files declare `Depends on: none` within this plan, and the Dependencies section states that Forager core must land first.
- **Rationale**: a task's dependencies must be tasks in this plan; core's tasks live in another plan.
- **Rejected**: copying core tasks into this plan (re-plans core's work).

### Event log reads lifecycle level only (tasks)
- **Decision**: The hive client asks for audit rows at `lifecycle` level and below, so command rows never reach Forager.
- **Rationale**: matches the discovery decision to hide command rows, and filters at the source.
- **Rejected**: fetching all rows and filtering in Forager.

## Rehydration cues

- `spektacular spec file read 20261216175747-e4fb451b-forager-advanced-view-and-statistics`
- `spektacular plan file read 20261216171142-5c47cf1c-forager plan` and `... context`
- `spektacular design read --data '{"source":"design","path":"forager/decisions-and-research.md"}'`
- Reference hive clone (read-only): `src/hive/src/docs/hivectl.md` around "hives activity", `src/pkg/hivectl/relay_audit.go`, `src/pkg/dashboard/contribute_leaderboard.go`, `src/pkg/dashboard/api_contribute.go:1411`.
