---
created_date: "2026-12-16"
document_status: final
closed_date: "2026-12-16"
---

# Context: 20261216175747-27f203a2-forager-snooze-and-fine-grained-controls

## Current State Analysis

The forager repository holds no code yet. Forager core (plan `20261216171142-5c47cf1c-forager`), several hives (plan `20261216175747-d26dc98f-forager-several-hives`) and working hours and relay limits (plan `20261216175747-75bced83-forager-working-hours-and-relay-limits`) define what this plan extends: `crates/forager-core` (state, reasons, protocol, settings, hive client, service with pure policy rules including the gate), the Tauri app in `src-tauri`, the framework-free interface in `ui/` (Simple View with relay rows, Hives screen, Preferences screen), interface tests in `tests/ui/`, end-to-end tests in `tests/e2e/` with a scripted clock against hive's fake hub, and hive change proposals in `docs/hive-changes/`. Those plans offer one global Pause, Resume and "No new tasks", per-task hold deadlines, per-hive "no new tasks" on the shared relay (proposed), and `HeldForOtherHive`. Hive v6 has no paused task state (lease 30 minutes, 4-hour backstop: `hive:src/docs/contributor-relay.md:2104`), a relay works one main task at a time across its hives (`:1104`) but can run `fix-pr` rework in parallel sessions (`:2455-2492`), and hivectl's relay status shows only `current_task` (`hive:src/pkg/hivectl/relay_status.go:17-42`).

## Per-Task Technical Notes

All paths are files in the `forager` repository unless prefixed `hive:` (hivecommons/hive branch v6, read-only reference). File names follow the core, several-hives and working-hours context documents; where their implementation chose different names, follow theirs.

### Task: Write the hive change proposals
- `docs/hive-changes/hivectl-relay-control.md` — extend core's (and working hours') proposal: `hivectl relay pause|resume|hand-back|no-new-tasks <relay> --task <id> -o json`, acting on one task including a parallel `fix-pr` session (`hive:src/docs/contributor-relay.md:2455-2492`); relay status lists every held task (`task_id`, `hive`, `kind: main|rework`, `started_at`), today only `current_task` (`hive:src/pkg/hivectl/relay_status.go:17-42`); token `task_control_v1`. Fallback: act on the whole relay.
- `docs/hive-changes/paused-state-and-hand-back.md` — extend core's proposal: maximum hold for paused tasks settable to 65 minutes or more (within the 4-hour backstop, `hive:src/docs/contributor-relay.md:2104`); each hive's effective hold sent to relays and shown per hive by hivectl. Keep core's 60-minute default and state that snooze keeps a task only at 65 minutes or more. Fallback: hand back about 5 minutes before the hold; the snooze continues (design decision 3).
- `docs/hive-changes/park-paused-tasks.md` — new: a relay serving several hives (one main session, `hive:src/docs/contributor-relay.md:1104`) keeps taking work from its other hives while one task is paused, in a separate session like a parallel fix; on resume the paused task continues in its own session within tier limits (`:899-920`); token `park_paused_v1`. Fallback: hold the whole shared relay with `HeldForOtherHive`.
- `docs/hive-changes/fake-hub-fixture.md` — extend: scriptable clock for leases and holds, configurable maximum hold per hive, parallel `fix-pr` sessions (`spawn` mode).
- `docs/hive-changes/README.md` — index entries for the new proposal and the extensions.
- `docs/design/forager/decisions-and-research.md` — add the two rows given in plan.md's Dependencies through `spektacular design author`, never by hand.
- Complexity: Medium. Token estimate: ~30k. Agent strategy: single agent.

### Task: File the hive change proposals with hive
- Person files `docs/hive-changes/park-paused-tasks.md` and the three extensions as issues or RFCs in hivecommons/hive and adds each link at the top of its proposal.
- Checked by: each of the four proposal files carries a hive issue link for this spec's part.

### Task: Scoped controls in the core library
- `crates/forager-core/src/controls.rs` — new: `Control`, `Scope`, `ControlKind`; validity per scope (Pause/Snooze: All, Hive, Task; NoNewTasks: All, Hive, Relay; a task's "no new tasks" stored as `Relay`); one control per scope; second Snooze refused.
- `crates/forager-core/src/settings.rs` — add `controls` with serde defaults so older files load with none; snooze `until` as UTC wall-clock time.
- `crates/forager-core/src/state.rs` — `Mode::Snoozed`; `controls`; `control` on `JoinedHive`, `RelayView`, `TaskView`; `TaskView.will_hand_back_at`.
- `crates/forager-core/src/reason.rs` — `Paused{scope}` (replacing core's `Paused`), `Snoozed{scope, resumes_at}`, `NoNewTasksSet{scope}`, `SnoozeHandsBack{hive, at}`; precedence helper extended (pause, snooze, no new tasks, then working hours' order).
- `crates/forager-core/src/protocol.rs` — `Pause{scope}`, `Resume{scope}`, `NoNewTasks{scope}`, `Snooze{scope}` with `scope` defaulting to `All`; bump protocol version.
- `crates/forager-core/src/hive/mod.rs`, `crates/forager-core/src/hive/hivectl.rs`, `crates/forager-core/src/hive/fake.rs` — optional `task_id` on `relay_pause|relay_resume|relay_hand_back` (dropped without `task_control`); `relay_tasks(relay)` falling back to `current_task` (`hive:src/pkg/hivectl/relay_status.go:35-42`); `paused_max_hold(hive)`; capabilities `task_control`, `park_paused`, per-hive `paused_max_hold`, each true only when hivectl and the running relay advertise it.
- `crates/forager-core/tests/controls.rs`, `crates/forager-core/tests/hive_fixtures/` — scope validity, settings migration, protocol defaults; recorded outputs with task lists, advertised holds, older hivectl.
- Complexity: Medium. Token estimate: ~40k. Agent strategy: 2 parallel agents (state, reasons, protocol and settings; hive client), then integrate.

### Task: Controls in the service
- `crates/forager-core/src/service/controls.rs` — new: `resolve(controls, gates, tasks, now) -> Plan` (frozen tasks, no-new per relay and hive, `wake_at`), beside `service/gate.rs`; fallbacks from `Capabilities` (no `task_control` → relay scope; no `park_paused` → shared relay held with `HeldForOtherHive`; hold < 65 min or none → hand-back deadline before the snooze end).
- `crates/forager-core/src/service/mod.rs` — event loop: snooze wake timer at `wake_at`, re-checked on wake from sleep and the 15-second safety pass (working hours); controls written to settings before hive is called; edge-triggered apply, "no new tasks" on before freeze, off after unfreeze.
- `crates/forager-core/src/service/policy.rs` — combine `Plan` with gate holds into one reason per task, relay and hive.
- `crates/forager-core/src/service/pause.rs` — core's pause re-expressed as `All`-scope controls; hold deadline per task from `paused_max_hold(hive)` minus 5 minutes, or last progress plus 25 minutes without the paused state; hand-back per task; notice `SnoozeHandsBack`.
- `crates/forager-core/src/service/relay.rs`, `crates/forager-core/src/service/relays.rs` — apply per-hive `hive_no_new_tasks` on the shared relay and relay-wide on named relays (working hours' verbs and fallbacks); prune task controls when `relay_tasks` no longer lists the task, and relay controls when the relay is removed.
- `crates/forager-core/src/service/leave.rs` — drop the hive's controls with its consent, leaving and override entries.
- `crates/forager-core/tests/apply_controls.rs` — table tests from the Testing Approach (scopes, precedence, resume scope, snooze end across restart and sleep, every fallback stricter, short-hold hand-back, leave and task-end pruning, crash re-apply).
- Complexity: High. Token estimate: ~55k. Agent strategy: parallel analysis, sequential integration.

### Task: Snooze in the window
- `ui/simple-view.html`, `ui/simple-view.ts` — Snooze for 1 hour button beside Pause and No new tasks; snoozed banner with resume time (local time, not a ticking countdown) and Resume now; `SnoozeHandsBack` notice in a confirmation before snoozing; one live-region announcement per change.
- `src-tauri/src/tray.rs` — snoozed state; tray menu item "Snooze for 1 hour" where a tray exists; window-title fallback.
- `ui/styles.css` — banner styles.
- `tests/ui/snooze.spec.ts` — keyboard traversal, accessibility check, banner, Resume now, hand-back notice, no repeated announcements.
- Complexity: Medium. Token estimate: ~25k. Agent strategy: single agent.

### Task: Hive actions on the Hives screen
- `ui/hives.html`, `ui/hives.ts` — per-hive "Hive actions" menu button (ARIA menu pattern, labelled "Actions for <hive>"): Pause, Snooze for 1 hour, No new tasks, Resume, sending scoped commands; items enabled from `JoinedHive.control`; disabled items give their reason; the hive's control and any `HeldForOtherHive` reason shown on its row.
- `tests/ui/hives-actions.spec.ts` — keyboard-only through each item, accessibility check, announcements.
- Complexity: Low. Token estimate: ~20k. Agent strategy: single agent.

### Task: Task actions on the Simple View
- `ui/simple-view.ts` — per relay row "Task actions" menu (labelled "Actions for <repo>#<n>"): Pause this task, Snooze this task for 1 hour, No new tasks after this one, Resume; items from `TaskView.control` and `RelayView.control`; show `will_hand_back_at`; a relay row with no task but a relay control offers Resume.
- `tests/ui/task-actions.spec.ts` — keyboard-only through each item, accessibility check, announcements.
- Complexity: Low. Token estimate: ~20k. Agent strategy: single agent.

### Task: End-to-end scenarios
- `tests/e2e/snooze.rs` (or the harness core chose) — snooze with no task (nothing for one hour, then work with no action); snooze mid-task with a 65-minute hold (same task continues and completes, no hand-back recorded); snooze mid-task with a 60-minute hold (hand-back before the limit, snooze continues); scripted clock via working hours' `test-env` build and the fake hub's scriptable clock.
- `tests/e2e/fine_grained.rs` — with two hives: each of the four controls on one hive while the other keeps working, with the other hive on its own named relay and, when `park_paused` is present, both on the shared relay; each of the four on one task while another relay keeps working; a task beside a parallel rework session when `task_control` is present. Skipped with reason otherwise, asserting the stricter fallback.
- `tests/e2e/support/` — after every scenario: no task held past its hold or lease, no task or rework accepted under a hold (extends working hours' assertion).
- `.github/workflows/ci.yml`, `.github/workflows/compat.yml` — include the scenarios.
- Complexity: High. Token estimate: ~45k. Agent strategy: parallel scenario authoring, sequential CI integration.

## Testing Strategy

- Scoped controls in the core library: `crates/forager-core/tests/controls.rs` (scope validity, one control per scope, second snooze refused, settings migration, unscoped protocol commands map to `All`) and hive client fixtures (task lists, advertised holds, older hivectl).
- Controls in the service: table tests in `crates/forager-core/tests/apply_controls.rs` against the fake hive client (each control at each scope, precedence with the gate, Resume scope, snooze end across restart and sleep, "no new tasks" before freeze, per-task hold deadlines from each hive's hold, short-hold hand-back with the snooze continuing, every fallback stricter, leave and task-end pruning, crash re-apply).
- Snooze in the window, Hive actions, Task actions: interface tests in `tests/ui/` with keyboard traversal, automated accessibility check, one announcement per change and no announced countdown.
- End-to-end scenarios: `tests/e2e/` against hive's fake hub with the scripted clock on every pull request, each asserting from the fake hub's records that no task is held past its hold or lease and no task or rework started under a hold; skipped scenarios state their reason and assert the stricter fallback; the same scenarios in the scheduled compatibility run.
- Manual items (hour-long snooze with real Claude Code, Orca and keyboard pass over the new controls, wording review, post-release hive-records check) go to the implementation test plan, as plan.md's Testing Approach lists.

## Project References

- Spec: `20261216175747-27f203a2-forager-snooze-and-fine-grained-controls`, spec 4 of epic `20261216171142-5c47cf1c-forager`.
- Plans built on: `20261216171142-5c47cf1c-forager` (Forager core), `20261216175747-d26dc98f-forager-several-hives`, `20261216175747-75bced83-forager-working-hours-and-relay-limits`; `20261216175747-e4fb451b-forager-advanced-view-and-statistics` may reuse the scoped commands.
- Design: `forager/decisions-and-research.md` from the `design` design source (`docs/design/` in the forager repo): decision 3 and the hive-change table.
- Knowledge (repo tier, store `forager`): `gotchas/hive-relay-spending-gaps.md`, `gotchas/hive-relays-share-quota-and-tier-limits.md`, `gotchas/hive-relay-holds-one-main-task.md` (written during this plan's discovery).
- Repo roots: `forager` at the project root (only registered repo). Reference repository read via a shallow clone: hivecommons/hive branch v6.

## Token Management Strategy

| Tier | Token Budget | Agent Strategy |
|------|-------------|----------------|
| Low | ~10k | Single agent, sequential |
| Medium | ~25k | 2-3 parallel agents |
| High | ~50k+ | Parallel analysis, sequential integration |

## Migration Notes

Forager's settings gain `controls`, loading as empty from older files, so behaviour is unchanged until the contributor uses a control. Core's `Paused` reason becomes `Paused{scope}` and core's unscoped Pause, Resume and "No new tasks" commands map to scope `All`. The protocol version rises, so window and service from different builds refuse each other. Hive's profiles are never touched.

## Performance Considerations

Controls add one timer (the earliest snooze end) and no polling; the controls function runs only when a control, a gate or the held tasks change, and hivectl is called only for what changed. "No new tasks" must reach the relay before a freeze and before the relay next asks for work, so control changes are applied at once rather than batched. Pause and snooze must take effect within core's 10 seconds.
