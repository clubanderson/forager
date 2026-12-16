---
created_date: "2026-12-16"
document_status: final
closed_date: "2026-12-16"
---

# Context: 20261216175747-e4fb451b-forager-advanced-view-and-statistics

## Current State Analysis

The forager repository holds no code yet: Forager core's plan `20261216171142-5c47cf1c-forager` creates the workspace (`crates/forager-core`, `src-tauri`, `ui/`, `tests/`), the service, local protocol, `ForagerState`, `Hive` trait with capability detection, Simple View, credential scan and the `docs/hive-changes/` proposals that this plan extends. Hive v6 already offers what the event log and the hives, relays and tasks tabs need: `hivectl hives audit --json` reads the relay's history of terminal and lifecycle rows (`hive:src/pkg/hivectl/relay_audit.go:15-134`, `hive:src/pkg/hivectl/commands/hives_audit.go:22-115`), `hivectl hives list -o json` the profiles with AI tool, model and effort (`hive:src/pkg/hivectl/profiles.go:86-116`), and relay status the readiness and current task (`hive:src/pkg/hivectl/relay_status.go:17-122`). For statistics, no payload a contributor credential can read has pull requests merged, the next tier's requirement and leaderboard rank: `/api/contribute/me` needs a dashboard session (`hive:src/pkg/dashboard/api_contribute.go:1411`), `/api/v1/me` takes a GitHub token and returns the profile without them (`:2073`), and the public `/api/leaderboard` has rank, tier and tasks completed only (`hive:src/pkg/dashboard/contribute_leaderboard.go:16-32,112`).

## Per-Task Technical Notes

All paths are in the `forager` repository. Files marked "(core)" are created by Forager core's plan `20261216171142-5c47cf1c-forager` and are extended here; the repository holds no code yet, so no line numbers exist. Reference repository (read-only): `hive` = hivecommons/hive branch v6.

### Task: Write the contributor statistics hive change proposal
- `docs/hive-changes/contributor-statistics.md` — new. Contract: `hivectl hives stats <hive> -o json` → `{tasks_completed, prs_opened, prs_merged, tier{name, allows[], next{name, requirement, progress{done, needed}}?}, standing{rank, of}, as_of}`; hive endpoint authenticated by the registration token hivectl holds, self-scoped like `hive:src/pkg/dashboard/api_contribute.go:1411` (`/api/contribute/me`, session-only today) and `:2073` (`/api/v1/me`, GitHub token, no merged/rank/next-tier). Evidence of gaps: `hive:src/pkg/dashboard/contribute_profiles.go:448-560`, `hive:src/pkg/dashboard/contribute_leaderboard.go:16-32`, tier rules `hive:src/docs/contributor-trust-and-roles.md:16-19`. Fallback: public `GET /api/leaderboard`.
- `docs/hive-changes/hivectl-json-and-capabilities.md` (core) — add `hivectl hives audit --json` (`hive:src/pkg/hivectl/commands/hives_audit.go:22-115`, rows `hive:src/pkg/hivectl/relay_audit.go:98-134`) to the versioned output, and the `contributor_stats` capability token.
- `docs/hive-changes/fake-hub-fixture.md` (core) — fake hub serves the statistics endpoint and leaderboard; relay under test writes audit history.
- `docs/hive-changes/README.md` (core) — index row for the new proposal, linked to the design table row "Statistics readable with contributor credentials".
- Complexity: Low. Token estimate: ~20k. Agent strategy: single agent, sequential.

### Task: File the contributor statistics proposal with hive
- Person files `docs/hive-changes/contributor-statistics.md` as an issue or RFC in hivecommons/hive (and comments the additions on the already-filed versioned-output and fake-hub issues), then adds the issue links at the top of each proposal.
- Checked by: the statistics proposal carries a hive issue link.

### Task: Extend the state, protocol and hive client
- `crates/forager-core/src/state.rs` (core) — `hives: Vec<HiveView>`, `relays: Vec<RelayView>` with ai_tool, model, effort (from `hivectl hives list -o json`, `hive:src/pkg/hivectl/profiles.go:86-105`) and state/isolation (from relay status, `hive:src/pkg/hivectl/relay_status.go:17-41,105-122`).
- `crates/forager-core/src/history.rs` — new: `EventEntry`, `RecentTask`, kind mapping table from audit `event` values (`terminal`, `assigned`, `declined`, `pr_opened`, `blocked_on_human`, `revoked`, …; `hive:src/docs/contributor-relay.md:1397-1406`) with a generic fallback kind.
- `crates/forager-core/src/stats.rs` — new: `Statistics`, `TierView`, `NextTier`.
- `crates/forager-core/src/protocol.rs` (core) — `GetEventLog`, `GetRecentTasks`, `GetStatistics`, `SetView`; replies `EventLog`, `RecentTasks`, `Statistics`; protocol version +1.
- `crates/forager-core/src/reason.rs` (core) — `StatisticsUnavailable{figure}`, `HistoryUnavailable`.
- `crates/forager-core/src/hive/mod.rs` (core) — `relay_history`, `contributor_stats`, `public_leaderboard`; `Capabilities` gains `contributor_stats`, `audit_json_version`.
- `crates/forager-core/src/hive/hivectl.rs` (core) — run `hivectl hives audit --json --since <t> --level lifecycle` (omit command rows) and `hivectl hives stats <hive> -o json`.
- `crates/forager-core/src/hive/http.rs` (core) — `GET /api/leaderboard` (`hive:src/pkg/dashboard/contribute_leaderboard.go:112`), HTTPS, no redirects; match the contributor by GitHub username, case-insensitively.
- `crates/forager-core/src/hive/fake.rs` (core) and `crates/forager-core/tests/hive_fixtures/` (core) — recorded audit, stats and leaderboard outputs: current, older (no stats), newer (extra fields), unknown event kind.
- `crates/forager-core/tests/history_parse.rs`, `crates/forager-core/tests/stats_parse.rs` — new.
- Complexity: Medium. Token estimate: ~40k. Agent strategy: 2 parallel agents (types and protocol; hive client reads), then integrate capabilities.

### Task: Event log and action journal in the service
- `crates/forager-core/src/service/journal.rs` — new: one JSON line per action in Forager's data directory (`$XDG_DATA_HOME/forager/actions.jsonl` inside the Flatpak), capped at 1000 entries and 90 days (matching `hive:src/docs/contributor-relay.md:1392`), written atomically; no task content, usernames or tokens.
- `crates/forager-core/src/service/pause.rs`, `crates/forager-core/src/service/relay.rs`, `crates/forager-core/src/service/quit.rs` (core) — append journal entries at pause, resume, hand-back, "no new tasks" and quota hold start and end.
- `crates/forager-core/src/service/history.rs` — new: answer `GetEventLog`/`GetRecentTasks` by reading hive history for the window plus the journal, merging by time, paging by `since`/`before`/`limit`, redacting free text with core's redactor.
- `crates/forager-core/tests/journal.rs`, `crates/forager-core/tests/history.rs` — new.
- Complexity: Medium. Token estimate: ~35k. Agent strategy: single agent, sequential.

### Task: Advanced View with hives, relays and tasks tabs
- `ui/advanced-view.html`, `ui/advanced-view.ts` — new: view shell with the five tab panels; switch shared with `ui/simple-view.html` (core).
- `ui/components/tabs.ts` — new: WAI-ARIA tabs pattern (roving tabindex, arrow keys, Home/End, selected tab announced).
- `ui/components/table.ts` — new: labelled table with column headers and sortable columns, reused by tasks, relays, event log.
- `ui/tabs/hives.ts`, `ui/tabs/relays.ts`, `ui/tabs/tasks.ts` — new panels; tasks uses `GetRecentTasks`.
- `crates/forager-core/src/settings.rs` (core) — `view: Simple|Advanced`, handled by `SetView` in the service.
- `tests/ui/advanced-view.spec.ts` — new: switch, tab keyboard model, data/empty/error states, accessibility check per tab.
- Complexity: Medium. Token estimate: ~40k. Agent strategy: 2 parallel agents (shared components; three panels), then integrate.

### Task: Event log tab
- `ui/tabs/event-log.ts` — new: table of `EventEntry` (time in local time, hive, repository with issue or PR link opened in the browser, event, outcome), "Show older" button paging with `before`, `HistoryUnavailable` text.
- `tests/ui/event-log.spec.ts` — new.
- Complexity: Low. Token estimate: ~20k. Agent strategy: single agent, sequential.

### Task: Statistics in the service with a leaderboard fallback
- `crates/forager-core/src/service/stats.rs` — new: per-hive cache with `read_at`; refresh when older than 5 minutes or on `refresh: true`, and after a terminal relay event; capability present → `contributor_stats`; absent → `public_leaderboard` for tier, tasks completed, standing, others listed in `missing`; unreachable → cached with `stale: true` or `StatisticsUnavailable`.
- `crates/forager-core/tests/stats.rs` — new: both capability paths, unreachable hive, no zero for missing figures.
- Complexity: Medium. Token estimate: ~30k. Agent strategy: single agent, sequential.

### Task: Statistics tab
- `ui/tabs/statistics.ts` — new: per-hive figures (one tile per figure, label plus value in one accessible name), tier panel with `allows` and next-tier requirement and progress, "updated N minutes ago", unavailable figures as sentences; refresh control sending `GetStatistics{refresh: true}`.
- `tests/ui/statistics.spec.ts` — new: hive source, leaderboard-fallback source, stale, unavailable.
- Complexity: Low. Token estimate: ~20k. Agent strategy: single agent, sequential.

### Task: End-to-end and credential checks for the Advanced View
- `tests/e2e/advanced_view.rs` (or the suite's format, core) — new scenarios: complete one task and fail another, then check event log and tasks tab; pause and resume appear as Forager actions; statistics equal the fake hub's with and without the statistics capability; hives and relays tabs show the joined hive and relay.
- `scripts/credential-scan.sh` (core) — add interface snapshots of all five tabs and plant token-shaped strings in the fake hub's history and leaderboard names.
- `.github/workflows/ci.yml` (core) — no new job; the scenarios join the existing end-to-end job.
- Complexity: Medium. Token estimate: ~35k. Agent strategy: parallel scenario authoring, sequential CI integration.

## Testing Strategy

- Core library tasks (state, protocol, hive client reads, journal, history merge, statistics cache and fallback): Rust tests in `crates/forager-core/tests/` against the fake hive client and recorded hivectl and HTTP fixtures (current, older without the statistics capability, newer, unknown event kind), with planted token-shaped strings to check redaction.
- Window tasks (switch, tabs, hives, relays, tasks, event log, statistics): interface tests in `tests/ui/` against a scripted service, with the automated accessibility check per tab and keyboard-only traversal of the tab list and tables; data, empty, error, stale and unavailable states.
- End-to-end task: scenarios in `tests/e2e/` against hive's fake hub with the real hivectl and relay (one task completes and one fails; pause and resume; statistics with and without the capability; hives and relays tabs), in core's pull-request job.
- Credential scan: core's `scripts/credential-scan.sh` extended to all five tabs' snapshots and to planted tokens in the fake hub's history.
- Manual items (Orca and keyboard pass over the switch and tabs, wording review, real-hive statistics comparison) go to the implementation test plan, as plan.md's Testing Approach lists.

## Project References

- Spec: `20261216175747-e4fb451b-forager-advanced-view-and-statistics`, in epic `20261216171142-5c47cf1c-forager`.
- Upstream plan: `20261216171142-5c47cf1c-forager` (Forager core, final).
- Design: `forager/decisions-and-research.md` from the `design` design source (`docs/design/` in the forager repo).
- Knowledge: no conventions or glossary entries; one unrelated gotcha (`gotchas/epic-and-first-spec-share-a-name.md`, about `spektacular publish`).
- Repo roots: `forager` at the project root (only registered repo). Reference repository read via shallow clone: hivecommons/hive branch v6.

## Token Management Strategy

| Tier | Token Budget | Agent Strategy |
|------|-------------|----------------|
| Low | ~10k | Single agent, sequential |
| Medium | ~25k | 2-3 parallel agents |
| High | ~50k+ | Parallel analysis, sequential integration |

## Migration Notes

None for contributors: the action journal starts empty and Forager's settings gain one optional field (the last view, defaulting to Simple). The local protocol version rises by one; window and service ship in one binary, so they always match.

## Performance Considerations

Opening the Advanced View must not wait on hive: history and statistics are served from the service's cache and refreshed in the background. Statistics are read from the hive at most once per 5 minutes per hive unless the contributor asks, plus once after each finished task. The event log pages by time so a 1000-entry history never loads at once.
