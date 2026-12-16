---
created_date: "2026-12-16"
document_status: final
closed_date: "2026-12-16"
---

# Context: 20261216175747-75bced83-forager-working-hours-and-relay-limits

## Current State Analysis

The forager repository holds no code yet; Forager core (plan `20261216171142-5c47cf1c-forager`) and several hives (plan `20261216175747-d26dc98f-forager-several-hives`) define what this plan extends: a Rust workspace with `crates/forager-core` (state, reasons, protocol, settings, hive client, service with pure policy rules), the Tauri app in `src-tauri`, a framework-free interface in `ui/`, interface tests in `tests/ui/`, end-to-end tests in `tests/e2e/` against hive's fake hub, the Flatpak manifest and permissions document, and hive change proposals in `docs/hive-changes/`. Those plans run one shared relay for all joined hives with one quota reserve and no schedule. Hive v6 already offers named relays on a hive with their own backend, model and effort (`hive:src/pkg/hivectl/relays.go:19-180`, `hive:src/docs/contributor-relay.md:1308-1346`), per-instance records (`:1165-1195`), session labels with trust-tier concurrency limits (`:899-920`) and an opt-in shared quota pool that serialises its relays (`hive:bin/contributor-relay.js:1196-1220,1741-1749`). It has no runtime "no new tasks" toggle, no per-hive reserve (`hive:bin/contributor-relay.js:1132`) and no hivectl command to edit a relay (`hive:src/pkg/tui/hives_relays.go:408`).

## Per-Task Technical Notes

All paths are files in the `forager` repository unless prefixed `hive:` (hivecommons/hive branch v6, read-only reference). File names follow core's and several hives' context documents; where their implementation chose different names, follow theirs.

### Task: Write the hive change proposals
- `docs/hive-changes/hivectl-relay-control.md` — extend core's proposal: every verb takes `<relay>` (default: the shared relay), matching instance names (`hive:src/pkg/hivectl/relays.go:19-36,54`); `hivectl relay no-new-tasks <relay> on|off [--hive <hive>] -o json`, runtime-only (never written to `profiles.yml`), reversible, refusing new leases **and** `fix-pr` rework while on (knowledge `gotchas/hive-relay-spending-gaps.md`; rework path `hive:src/docs/contributor-relay.md:2477-2492`), current lease finishes; `hivectl hives relay edit <name> --backend --model --effort -o json` (today only the TUI calls `UpdateRelay`: `hive:src/pkg/tui/hives_relays.go:408`, `hive:src/pkg/hivectl/relays.go:146-159`); relays and their running state in `hives list -o json` (text-only today: `hive:src/pkg/hivectl/commands/hives.go:283-300`); per-relay status from the instance's own config dir (`hive:src/docs/contributor-relay.md:1165-1195`); capability tokens `relay_no_new_tasks_v1`, `hive_no_new_tasks_v1`, `relay_edit_v1` in hivectl's capabilities and relay status. Fallbacks: drain then stop and start again; hold the whole shared relay; remove then add while stopped.
- `docs/hive-changes/quota-guard-several-relays.md` — new: per-profile `quota_reserve_pct` projected per hub and applied by the guard when soliciting that hub (reserve is relay-wide today: `hive:bin/contributor-relay.js:1132-1139,1480-1490`); on a shared pool, admit a further task while the reading minus in-flight reservations stays above the reserve instead of holding on any peer reservation (`pool_reserved`, `hive:bin/contributor-relay.js:1741-1749`; pool `:1196-1220`); tokens `hive_quota_reserve_v1`, `pool_concurrency_v1`. Fallbacks: highest reserve on the shared relay; one task at a time per pool.
- `docs/hive-changes/fake-hub-fixture.md` — extend core's (and several hives') proposal: scriptable trust tier and `max_concurrent` per contributor with `concurrency_limit` refusals (`hive:src/docs/contributor-relay.md:428,899-920`), several `HIVE_SESSION` sessions from one contributor, scripted `fix-pr` rework offers.
- `docs/hive-changes/README.md` — index entries for the new proposal and the extensions.
- `docs/design/forager/decisions-and-research.md` — no edit: this plan's rows were added to the hive-change table during epic planning.
- Complexity: Medium. Token estimate: ~30k. Agent strategy: single agent.

### Task: File the hive change proposals with hive
- Person files `docs/hive-changes/quota-guard-several-relays.md` and the two extensions as issues or RFCs in hivecommons/hive and adds each link at the top of its proposal.
- Checked by: each of the three proposal files carries a hive issue link.

### Task: Preferences, gate and hold reasons
- `crates/forager-core/src/preferences.rs` — new: `Preferences`, `HiveOverride`, `WorkingHours`, `IdleRule`, `BatteryRule`, `effective(hive)`; validation (idle 1-240 minutes, default 3; reserve 0-95; time ranges on minutes).
- `crates/forager-core/src/settings.rs` — add `preferences`, `overrides`, `relay_limit` (default 1, max 32 per `hive:src/docs/contributor-relay.md:675`); keep the global quota reserve in the per-tool `Budget` (spending-caps plan; until it lands, core's single reserve stands for Claude Code's subscription budget); `overrides[hive].quota_reserve_pct` applies to subscription budgets for that hive; serde defaults so older files load.
- `crates/forager-core/src/service/gate.rs` — new: `gate(effective, Environment) -> Gate`; local time via a time-zone-aware library (system zone read at each evaluation); next-boundary computation for `resumes_at`; `Unmeasurable` holds.
- `crates/forager-core/src/state.rs` — `JoinedHive.gate`, `JoinedHive.overridden`, `relay_limit`; `relays: Vec<RelayView>` if the Advanced View plan has not added it.
- `crates/forager-core/src/reason.rs` — `OutsideWorkingHours`, `WaitingForIdle`, `OnBattery`, `IdleUnmeasurable`, `PowerUnmeasurable`, `RelayLimitReached`, `WaitingForTierSlot`, `HeldForOtherHive`, with plain text; precedence helper.
- `crates/forager-core/src/protocol.rs` — commands from plan.md's Data Structures; bump protocol version.
- `crates/forager-core/tests/gate.rs`, `crates/forager-core/tests/preferences.rs` — table tests from the Testing Approach; settings migration.
- Complexity: Medium. Token estimate: ~40k. Agent strategy: 2 parallel agents (preferences and settings; gate and reasons), then integrate.

### Task: Idle and power sources
- `crates/forager-core/src/service/env/mod.rs` — `Environment`, `Measured<T>`, `IdleSource`, `PowerSource`, `Clock` traits.
- `crates/forager-core/src/service/env/idle.rs` — `org.gnome.Mutter.IdleMonitor` on the session bus (`/org/gnome/Mutter/IdleMonitor/Core`: `GetIdletime`, `AddIdleWatch`, `AddUserActiveWatch`); fallback `ext-idle-notify-v1` over the Wayland socket; then `org.freedesktop.ScreenSaver.GetSessionIdleTime` (non-GNOME); else `Unmeasurable`.
- `crates/forager-core/src/service/env/power.rs` — `org.freedesktop.UPower` `OnBattery` and `PropertiesChanged` on the system bus; no UPower → `Unmeasurable`; a machine without a battery reads `false`.
- `crates/forager-core/src/service/env/scripted.rs` — behind a `test-env` cargo feature, never enabled in release builds; reads a scripted timeline (time offset, idle seconds, on-battery) from the e2e harness.
- `flatpak/io.github.hivecommons.Forager.yml` — `--talk-name=org.gnome.Mutter.IdleMonitor`, `--system-talk-name=org.freedesktop.UPower`.
- `docs/permissions.md`, `ui/permissions.html` — both permissions with reasons.
- `.github/workflows/release.yml` — assert the `test-env` feature is off in release builds.
- `crates/forager-core/tests/env.rs` — recorded D-Bus replies; missing services → `Unmeasurable`.
- Complexity: Medium. Token estimate: ~40k. Agent strategy: 2 parallel agents (idle; power and scripted stand-in).

### Task: Apply the gate to the relay
- `crates/forager-core/src/service/mod.rs` — event loop gains environment events, boundary timer (`resumes_at`), wake-from-sleep (logind `PrepareForSleep(false)`) and a 15-second safety tick; recompute gates; edge-triggered apply.
- `crates/forager-core/src/service/policy.rs` — combine user pause and "No new tasks", gate holds and quota into one reason by precedence.
- `crates/forager-core/src/service/relay.rs` — `relay_no_new_tasks(shared, on)`; without `relay_no_new_tasks_reversible`: core's `relay_drain`, `relay_stop` once `current_task` is empty in relay status (`hive:src/pkg/hivectl/relay_status.go:35-42`), `relay_start` when allowed.
- `crates/forager-core/src/hive/mod.rs`, `crates/forager-core/src/hive/hivectl.rs`, `crates/forager-core/src/hive/fake.rs` — `relay_no_new_tasks`, capability detection for the reversible form.
- `crates/forager-core/tests/apply_gate.rs` — hold applied on input change; running task never stopped; fallback sequence; resume without user action.
- Complexity: High. Token estimate: ~45k. Agent strategy: parallel analysis, sequential integration.

### Task: Preferences screen
- `ui/preferences.html`, `ui/preferences.ts` — new, per the plan's Preferences mock-up (global scope only in this task): weekly hours editor (one row per weekday, start and end time inputs, "always" option), idle checkbox and minutes, battery checkbox, reserve percentage; sends `SetPreferences`; live region for saved changes.
- `ui/simple-view.html`, `ui/simple-view.ts` — Preferences link; hold reason line from `ForagerState`.
- `ui/styles.css` — form and focus styles.
- `tests/ui/preferences.spec.ts` — keyboard traversal, accessibility check, reasons shown.
- Complexity: Medium. Token estimate: ~30k. Agent strategy: single agent.

### Task: Per-hive overrides
- `ui/preferences.ts` — scope selector (All hives / each joined hive); per-field "Same as all hives" toggle; `SetOverride`, `ClearOverride`.
- `ui/hives.ts` — "Preferences" entry per hive opening the screen scoped to it.
- `crates/forager-core/src/service/mod.rs` — per-hive gates applied to the shared relay with `hive_no_new_tasks` when `Capabilities.hive_no_new_tasks`; otherwise hold the shared relay with `HeldForOtherHive`; named relays use their own hive's gate relay-wide.
- `crates/forager-core/src/service/relay.rs` — reserve passed at start: named relay → its hive's effective reserve; shared relay → per-hive reserves when `hive_quota_reserve`, else the highest effective reserve among enabled hives; a changed reserve applies only at the next launch (`hive:src/docs/contributor-relay.md:1290-1306`), so the service sets no-new-tasks on the affected relay, lets its task finish, then restarts it with the new reserve; it never stops a running task to do so.
- `crates/forager-core/src/service/leave.rs` — drop `overrides[hive]` with consent and leaving entries.
- `crates/forager-core/tests/overrides.rs`, `tests/ui/preferences.spec.ts` — each field overridden for one of two hives; fallback stricter; rejoin clears.
- Complexity: Medium. Token estimate: ~40k. Agent strategy: 2 parallel agents (service; window).

### Task: Several relays in the service
- `crates/forager-core/src/service/relays.rs` — new: map keyed by relay name (shared relay plus `Profile.Relays`, `hive:src/pkg/hivectl/relays.go:130-180`); limit check counts every running instance hivectl reports; lowering the limit sets no-new-tasks on the newest Forager-started relays, then stops them after their task.
- `crates/forager-core/src/hive/hivectl.rs` — `hives add <hive> --relay <name> --backend --model --effort` (`hive:src/docs/contributor-relay.md:1336-1342`), `hives relay edit` when `relay_edit` else `hives remove <relay>` then add while stopped, per-relay `relay start|stop|status|drain|pause|resume|hand-back <relay>`; start passes the shared pool and reserve (`HIVE_CONTRIBUTOR_QUOTA_POOL_DIR`, `hive:bin/contributor-relay.js:1196-1220`) through hivectl's start options.
- `crates/forager-core/src/service/relay.rs` — status per relay; `queue_state` `filtered:quota` with `concurrency_limit` → `WaitingForTierSlot{hive}` (`hive:src/docs/contributor-relay.md:428,1125`); `pool_reserved` → quota reason.
- `crates/forager-core/src/service/pause.rs`, `crates/forager-core/src/service/quit.rs` — iterate every relay; one hold deadline per task.
- `crates/forager-core/tests/relays.rs`, `crates/forager-core/tests/hive_fixtures/` — listings with named relays, older hivectl without edit, tier wait.
- Complexity: High. Token estimate: ~55k. Agent strategy: parallel analysis, sequential integration.

### Task: Relays on the Preferences screen and Simple View
- `ui/preferences.ts`, `ui/preferences.html` — relays section: limit input, table (relay, hive, AI tool, model and effort, state), Add, Edit, Start/Stop, Remove with confirmation; model check result shown before saving (core's `check_model`).
- `ui/relay-dialog.html`, `ui/relay-dialog.ts` — new: hive, AI tool (Claude Code only, shown not chosen), model, effort.
- `ui/simple-view.ts` — one row per busy relay; per-relay hold reason.
- `tests/ui/relays.spec.ts` — keyboard, accessibility, refused model, limit refusal.
- Complexity: Medium. Token estimate: ~30k. Agent strategy: single agent.

### Task: End-to-end scenarios
- `tests/e2e/when_to_work.rs` (or the harness core chose) — hours end mid-task, idle with input resuming, battery mid-task, unmeasurable idle and power; scripted environment via the `test-env` build.
- `tests/e2e/relays.rs` — N relays with distinct model and effort, (N+1)th refused, newcomer tier with two relays waits, two same-account relays never both admitted at the reserve.
- `tests/e2e/overrides.rs` — each of the four overrides on one of two hives; skipped with reason without `hive_no_new_tasks` or `hive_quota_reserve`, plus the stricter-fallback assertion.
- `tests/e2e/support/` — assertion over the fake hub's records: no assignment or rework accepted under a hold.
- `.github/workflows/ci.yml`, `.github/workflows/compat.yml` — include the scenarios.
- Complexity: High. Token estimate: ~50k. Agent strategy: parallel scenario authoring, sequential CI integration.

## Testing Strategy

- Preferences, gate and hold reasons: table tests in `crates/forager-core/tests/gate.rs` and `preferences.rs` (hours incl. cross-midnight and daylight-saving days, idle threshold, battery, each override field on one of two hives, unmeasurable sources, reason precedence, settings migration).
- Idle and power sources: recorded D-Bus replies and missing services in `crates/forager-core/tests/env.rs`; release build checked to exclude the `test-env` feature.
- Apply the gate, per-hive overrides and several relays: service tests against the fake hive client (holds applied on input change, running task never stopped, every capability fallback stricter, relay limit and lowering it, Pause/No new tasks/Quit on every relay, leave drops overrides) and recorded hivectl fixtures (named relays, older hivectl, tier waits).
- Preferences screen and relays UI: interface tests in `tests/ui/` with keyboard traversal, automated accessibility check and announcements.
- End-to-end scenarios: `tests/e2e/` against hive's fake hub with the scripted environment on every pull request, each asserting from the fake hub's records that no task or rework started under a hold; the same scenarios in the scheduled compatibility run.
- Manual items (idle and battery on the three reference desktops, Orca and keyboard pass over the new screens, wording review, review of the two new Flatpak permissions, user studies) go to the implementation test plan, as plan.md's Testing Approach lists.

## Project References

- Spec: `20261216175747-75bced83-forager-working-hours-and-relay-limits`, spec 3 of epic `20261216171142-5c47cf1c-forager`.
- Plans built on: `20261216171142-5c47cf1c-forager` (Forager core), `20261216175747-d26dc98f-forager-several-hives`; shares `relays: [RelayView]` with `20261216175747-e4fb451b-forager-advanced-view-and-statistics`.
- Design: `forager/decisions-and-research.md` from the `design` design source (`docs/design/` in the forager repo).
- Knowledge (repo tier, store `forager`): `gotchas/hive-relay-spending-gaps.md`, `gotchas/hive-relays-share-quota-and-tier-limits.md` (written during this plan's discovery), `gotchas/hive-unknown-commons-strategy.md`.
- Repo roots: `forager` at the project root (only registered repo). Reference repository read via a shallow clone: hivecommons/hive branch v6.

## Token Management Strategy

| Tier | Token Budget | Agent Strategy |
|------|-------------|----------------|
| Low | ~10k | Single agent, sequential |
| Medium | ~25k | 2-3 parallel agents |
| High | ~50k+ | Parallel analysis, sequential integration |

## Migration Notes

Forager's settings gain `preferences`, `overrides` and `relay_limit`; the global quota reserve stays in the per-tool `Budget` (core's single reserve until spending caps lands), and the defaults (always working, idle and battery rules off, relay limit 1) keep core's behaviour until the contributor changes them. The protocol version rises, so window and service from different builds refuse each other. Hive's profiles are never migrated by Forager; relays already defined with hive's tools appear as they are.

## Performance Considerations

The service stays light while idle: idle and power are watched through D-Bus signals, working hours through a timer to the next boundary, with only a 15-second safety re-evaluation; hivectl is called only when a gate changes. A hold must reach the relay before it next asks for work, so gate changes are applied at once rather than batched.
