---
created_date: "2026-12-16"
document_status: final
closed_date: "2026-12-16"
---

# Research: 20261216175747-d26dc98f-forager-several-hives

## Alternatives considered and rejected

- **Forager steers shares by toggling `hivectl hives disable/enable` between tasks.** Rejected: it re-implements the relay's between-task hive choice outside the relay (spec constraint: no copying relay logic), flickers the shared `disabled` flag the CLI and TUI show to the contributor, collides with the contributor's own disable choices and with spec 4's per-hive "stop taking work", and leaves the relay idle when the focused hive has no work. Evidence: the choice lives in `hive:bin/contributor-relay.js:3966-3985` (`chooseHubForNextTask`).
- **Reuse hive's existing `spread` strategy, ranking hives by share.** Rejected as the main path: weights are fixed by rank (`max(1, n - index)`, `hive:bin/contributor-relay.js:3923-3943`), not by the contributor's numbers, and a random pick every 7 tasks (`COMMONS_SPREAD_MIX_EVERY`, `:147`) cannot guarantee the spec's ±10 points over 20 tasks. Kept only as the stated fallback while hive lacks share support.
- **One isolated relay instance per hive (`hivectl hives instance`, `just contribute-hive-instance`).** Rejected: shares need one relay choosing between hives; several relays belong to spec `20261216175747-75bced83-forager-working-hours-and-relay-limits`. Evidence: `hive:src/docs/hivectl.md:1361-1377`.
- **Forager filters repositories itself (refusing offers, or reading `/api/contribute/repositories` at task start).** Rejected: hive v6 already enforces a saved selection fail-closed in the relay (`hive:bin/contributor-relay.js:2341-2389`), so Forager only edits the selection through `hivectl hives repos`.
- **Forager stores share numbers and repository choices in its own settings.** Rejected: duplicates hive's profiles (core plan: Forager settings "never duplicate hive's profiles"), and the CLI and TUI would not see them.
- **Leave = `hivectl hives remove` straight away.** Rejected: a task already running keeps its hive and lease after removal (`hive:src/docs/hivectl.md:1563-1565`), so the spec's finish-or-hand-back choice must run first.

## Chosen approach — evidence

- Hubs and one sign-in: hivectl tracks hubs (`hives hub add/show/adopt`, `hive:src/docs/hivectl.md:1950-1980`); adoption reuses a profile by normalized origin and registers only new hives (`:1383-1414`); registration sends only the GitHub username from the machine-wide sign-in (design §11). So a second hive on the same hub needs no new GitHub sign-in.
- Hub refresh is command-driven, never background; new hubs start `follow: off`; follow policies other than `off` auto-enroll on `hub refresh` (`hive:src/docs/hivectl.md:1966-1969`, `:1398-1405`). Forager must never set an auto-enroll policy.
- `hives add` has no "start disabled" flag (`hive:src/pkg/hivectl/commands/hives.go:400-409`); adding a hive signals the running relay (`hive:src/docs/hivectl.md:1563`). So consent must precede the hivectl join.
- Leaving: `hives disable` stops new work without interrupting the current task (`hive:src/docs/hivectl.md:1603-1617`); relay status marks the running task `draining` when its hive is disabled or out of scope (`hive:bin/contributor-relay.js:2540-2543`, `hive:src/pkg/hivectl/relay_status.go:35-42`); `hives remove --yes` discards the token (`hive:src/docs/hivectl.md:1741-1745`, `hive:src/pkg/hivectl/profiles_ops.go:118`); a removed, reviewed hive is not re-enrolled by `hub refresh` (`:1389-1392`).
- Repository choice: `hivectl hives repos <hive> --select all-current|none`, `--include`, `--exclude`, `--reset`, one operation per call; legacy (absent) selection means unrestricted (`hive:src/docs/hivectl.md:1506-1575`, `hive:src/pkg/hivectl/commands/hives_repos.go:114-124`). The relay sends `repo_scope` to hives advertising `repo_scope_v1`, refuses out-of-scope offers (`task_declined`, outcome `scope-refused`) and takes no work from a hive that cannot enforce a selection (readiness `scope-unsupported`) (`hive:bin/contributor-relay.js:2341-2389`, `:2524-2532`).
- Per-hive readiness and the current task's hive and repository are in relay status (`hive:src/pkg/hivectl/relay_status.go:17-42`); idle reasons include `all-subscriptions-disabled` and `no-repositories-selected` (`hive:bin/contributor-relay.js:2514-2518`).
- Strategy today: `ranked|spread|neediest` only (`hive:src/pkg/hivectl/profiles.go:48-50,629-636`); an unknown strategy fails hivectl validation but the relay silently treats it as `ranked` (`hive:bin/contributor-relay.js:149-152`). A share strategy is therefore a hive change, gated on both hivectl's and the relay's capabilities.
- Core plan pieces reused: `Hive` trait, `Capabilities`, `Reason`, `ForagerState`, local protocol, consent records per hive and tool, core's join flow and hand-back verb (`plan:20261216171142-5c47cf1c-forager`).

## Files examined

- forager:docs/design/forager/decisions-and-research.md — BOINC "resource share" row; §11 one sign-in per hub and consent on joining another hive; hive-change table (no share row).
- hive:src/docs/hivectl.md:1297-1980 — hives, hubs, repos, disable, strategies, remove, concurrent edits.
- hive:src/pkg/hivectl/commands/hives.go:379-409 — `hives add` flags (no disabled flag).
- hive:src/pkg/hivectl/commands/hives_hub_enroll.go:53-55,100,119 — adopt `--hive`, `--follow`, `--yes`.
- hive:src/pkg/hivectl/commands/hives_repos.go:114-124 — selection flags.
- hive:src/pkg/hivectl/profiles.go:48-50,83-113,629-636 — `Profile` (no share field), `CommonsStrategy` validation.
- hive:src/pkg/hivectl/profiles_ops.go:50,118 — `SetDisabled`, `Remove`.
- hive:src/pkg/hivectl/relay_status.go:17-42 — subscriptions, readiness, current task with draining.
- hive:bin/contributor-relay.js:140-153 — strategy constants and normalization.
- hive:bin/contributor-relay.js:2307-2389,2505-2545 — repository scope negotiation and enforcement, idle reasons, readiness.
- hive:bin/contributor-relay.js:3923-3985 — `spread`, `neediest`, `chooseHubForNextTask`.

## External references

- BOINC client scheduling ("resource share" and per-project debt) — model for share-proportional task choice among projects with work; inspiration only.

## Prior plans / specs consulted

- `plan:20261216171142-5c47cf1c-forager` (Forager core, final) — architecture, components, `Hive` trait, state, protocol, consent records, join, hand-back, fake-hub e2e layer, hive change proposals layout (`docs/hive-changes/`), repository layout. This plan extends it.
- `spec:20261216171142-5c47cf1c-forager` via the epic — consent per hive and tool already required.
- Epic `20261216171142-5c47cf1c-forager` — spec 3 adds several relays and per-hive overrides; spec 4 adds per-hive pause and "no new tasks"; spec 5 adds statistics.

## Open assumptions

- Hive accepts a share strategy (profile share numbers plus a relay strategy) in roughly the proposed shape. If refused: STOP and ask (no fallback meets the ±10-point criterion).
- Hive's published fake hub can serve two hives behind one hub listing, each with repositories and `repo_scope_v1`. If not: extend the fake-hub proposal; if hive refuses, STOP and ask.
- `hives remove` and `hives repos` gain machine-readable output through core's "machine-readable output from commands that change things" change.
- Core's join path registers through hivectl without asking for GitHub sign-in when a machine sign-in exists.

## Drafting assumptions

### Chosen direction (architecture)
- **Decision**: Extend core unchanged in shape: a list of joined hives in the core state, a Hives screen in the window, service-owned join/consent, repository choice, leave sequence and share settings, all through hivectl and hive's profiles; one relay across all hives; shares delivered as a hive change (profile share + relay `shares` strategy) gated on hivectl and relay capabilities.
- **Rationale**: Design §1, §2, §11 and the spec's no-copying-relay-logic constraint; hive v6 already enforces repository scope and has disable/remove.
- **Rejected**: Forager steering via enable/disable (copies relay logic); `spread` ranked by share (cannot meet ±10 points); Forager-side repo filtering or settings (duplicates hive).

### Images (architecture)
- **Decision**: Two images: leave-a-hive flow chart and Hives screen mock-up.
- **Rationale**: Leaving branches (task running? finish or hand back); the Hives screen is new.
- **Rejected**: A join-another-hive flow (linear, text suffices).

### Conventions (architecture)
- **Decision**: No conventions apply; the store has none. Two looked-up entries written here are cited inline.
- **Rationale**: `knowledge always-applied` returned no entries.
- **Rejected**: n/a.

### Shares are a hive change, not Forager steering (discovery)
- **Decision**: Share numbers live on hive's profiles and a new relay strategy picks the next hive by share; Forager sets them through hivectl. Proposed as a new hive change ("Needed by: Several hives").
- **Rationale**: The between-task hive choice is relay logic (spec forbids copying it); hive's profiles are the shared state the CLI and TUI read.
- **Rejected**: Forager toggling disable/enable between tasks (copies relay logic, pollutes shared state); `spread` ranked by share (cannot meet ±10 points).

### Fallback while hive lacks share support (discovery)
- **Decision**: Share editing is unavailable and shown as `FeatureMissing`; Forager leaves hive's current strategy in place and says work is not split by share. The share acceptance criterion depends on the hive change, as core's criteria depend on relay control.
- **Rationale**: No honest fallback meets the criterion; "when unsure, say so" beats an approximation presented as shares.
- **Rejected**: storing shares in Forager settings until hive catches up (duplicates hive's profiles).

### One relay across all joined hives (discovery)
- **Decision**: Forager keeps core's single relay and lets it serve every joined hive; no per-hive isolated instances.
- **Rationale**: Shares need one relay choosing between hives; several relays are spec 3.
- **Rejected**: one isolated instance per hive.

### Consent before the hivectl join; hives joined elsewhere are disabled until consent (discovery)
- **Decision**: Forager shows the consent statement before calling hivectl to join. A joined hive with no Forager consent record (joined with the CLI, TUI or a hub refresh) is disabled through hivectl and marked "consent needed"; if a task for it is already running, Forager hands it back.
- **Rationale**: `hives add` cannot create a disabled hive and signals the relay at once; disabling is hive's own control and visible in its tools.
- **Rejected**: stopping the whole relay (blocks consented hives); a new hive change for "add disabled" (not needed when consent comes first).

### Default repository choice at join is "all, including future" (discovery)
- **Decision**: A newly joined hive keeps hive's unrestricted (legacy) selection; narrowing converts it to an explicit selection with `--select all-current`, then includes or excludes.
- **Rationale**: Works with hives that lack `repo_scope_v1`; matches hivectl's default for `--follow off`.
- **Rejected**: snapshotting at join (a hive without `repo_scope_v1` would then give no work).

### Share default and counting window (data structures)
- **Decision**: Default share 100 per hive; the relay counts tasks taken since shares last changed; portion shown = share ÷ total of enabled hives' shares.
- **Rationale**: BOINC's default resource share is 100; counting since the last change makes a new setting take effect predictably and matches the 20-task acceptance check.
- **Rejected**: counting over hive's 90-day activity window (old history would skew a new setting); decaying debt as in BOINC (more complex than the criterion needs).

### Task shape (tasks)
- **Decision**: 9 tasks in 3 milestones; one human task (file the share proposal); two-hive end-to-end scenarios gathered in one task at the end; core tasks are not listed as dependencies (core must land first, stated under Dependencies).
- **Rationale**: Size budget of about 10 tasks; dependencies must be tasks in this plan.
- **Rejected**: one end-to-end task per feature (more tasks, each blocked on the same fake-hub extension).

## Rehydration cues

- `spektacular spec file read 20261216175747-d26dc98f-forager-several-hives`; `spektacular plan file read 20261216171142-5c47cf1c-forager plan` (and `context`).
- `spektacular design read --data '{"source":"design","path":"forager/decisions-and-research.md"}'`.
- In a read-only hive v6 clone: `src/docs/hivectl.md` sections "hives", "Editing repository selections", "The Commons strategies", "Tracking hubs"; `bin/contributor-relay.js` `chooseHubForNextTask`, `negotiateRepoScope`.
