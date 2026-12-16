---
created_date: "2026-12-16"
document_status: final
closed_date: "2026-12-16"
---

# Plan: 20261216175747-75bced83-forager-working-hours-and-relay-limits

<!-- Metadata -->
<!-- Created: 2026-12-16T19:18:29Z -->
<!-- Commit: ebbc3a24211f4abd8cb6ae8e6b17629e71f1a654 -->
<!-- Branch: hive-session/43be56f3b6e1 -->
<!-- Repository: hivecommons/forager -->

## Overview

Gives Forager contributors BOINC-style control over when and how much Forager works: the days and hours it may work, only when the computer is idle, not on battery, how many relays run at once, and preferences set once for all hives with per-hive overrides. It extends Forager core and several hives so that a contributor's AI quota is spent only when they choose, every hold lets the current task finish and starts nothing new, and anything Forager cannot measure stops work. Contributors who share a laptop or work machine benefit, and hives get relays that run with different models and efforts within the contributor's limits. Spec: `20261216175747-75bced83-forager-working-hours-and-relay-limits`.

## Conventions

No project conventions apply to this feature: the forager knowledge base holds no conventions. The binding rules come from the spec's constraints, the referenced design `design:forager/decisions-and-research.md`, the core and several-hives plans, and the looked-up knowledge entries `gotchas/hive-relay-spending-gaps.md` (close the gate before the relay asks for its next task; limits must also stop rework) and `gotchas/hive-relays-share-quota-and-tier-limits.md` (written during this plan's discovery).

## Architecture & Design Decisions

This spec extends Forager core (plan `20261216171142-5c47cf1c-forager`) and several hives (plan `20261216175747-d26dc98f-forager-several-hives`) without changing their shape, and is built to `design:forager/decisions-and-research.md`: BOINC's computing preferences (time of day, "in use", on batteries, local preferences overriding project ones), decision 1 (the service owns schedule, idle, battery and limits; hive owns how a relay runs) and decision 3 ("no new tasks" lets the current task finish). All work lands in the forager repository, plus written proposals for hive. The service gains a **gate**: a pure function that, for each joined hive, combines the global preferences, that hive's overrides, the local clock, input idle time and power state into Allow or Hold with a reason. Every hold has the same meaning the spec's decisions give it: the task in progress finishes and no new task, rework included, starts until the gate allows again. A rule Forager cannot measure (no idle source, no power source) holds, as the spec's "when unsure, stop" constraint requires.

![When to work: from inputs to "no new tasks"](images/when-to-work-gate-flow.svg)

The gate is applied to relays only through hive's runtime "no new tasks" verbs, never by changing hive's profiles. A relay that serves one hive gets relay-wide no-new-tasks switched on and off; core's shared relay, which serves every joined hive, gets a per-hive no-new-tasks for each held hive. Both are proposed to hive as reversible, runtime-only extensions of core's relay-control proposal that also refuse rework. Until hive offers the per-hive form, the shared relay is held whenever any hive it serves is held, and the reason says which hive and why: stricter than asked, never looser. Toggling `hives disable` was rejected because it flickers shared state the CLI shows and fights the contributor's own choices, as several hives already decided for shares. Idle comes from GNOME's idle monitor on the reference desktops (with Wayland's idle protocol as a fallback elsewhere) and battery from UPower, each behind a small source interface with a scripted stand-in for tests; both need talk permissions that join core's permissions list.

**Several relays** reuse what hive v6 already has: core's shared relay stays the first relay, and each further relay is one of hive's named relays on one hive, with its own AI tool, model and effort, kept in hive's profiles and changed only through hivectl (several hives' rule), after core's model check against that hive's rules. Forager's own settings add only the relay limit N. Forager never starts an (N+1)th relay, and lowering N drains the newest relays. Hive enforces the trust tier's 1, 2 or 5 concurrent tasks per hive: extra relays queue, and Forager shows that as "waiting for a free slot" rather than counting tiers itself. Every relay is started on hive's shared quota pool, because relays on one AI account must not each keep their own reserve and together spend past it (knowledge `gotchas/hive-relays-share-quota-and-tier-limits.md`). Hive's pool lets only one of them run a task at a time today, so a proposal asks hive to admit several tasks on one pool while headroom stays above the reserve. Core's Pause, "No new tasks" and Quit now act on every running relay.

**Preferences are set once and overridden per hive.** Working hours, idle and battery live in Forager's settings as a global set plus a partial override per hive. The global quota reserve stays in the per-tool budget from the spending-caps plan (until that lands, core's single reserve stands for Claude Code's subscription budget); a per-hive override stores a reserve percentage that applies to subscription budgets for that hive. Every field is unset unless the contributor overrides it, and leaving a hive drops its overrides along with its consent. They are Forager policy, not hive facts, so they never enter hive's profiles. The quota reserve is enforced by the relay's own guard: a named relay gets its hive's effective reserve. For the shared relay, a proposal asks hive to honour a reserve per hive; until then the shared relay uses the highest reserve among the hives it serves. One Preferences screen, reached from the Simple View, edits both levels and the relays, as drawn below. The Simple View shows one row per busy relay and the reason for any hold ("outside working hours", "waiting for the computer to be idle", "on battery").

![Preferences screen mock-up](images/preferences-screen-mockup.svg)

This direction keeps every rule enforced by the service with the window closed, copies no relay logic, and leaves every shared file in hive's hands. Rejected options (disabling hives, stopping relays at boundaries, putting the schedule into hive, one relay per hive, Forager-side reserve checks, independent reserves per relay, X11 idle detection) and their evidence are in `research.md#alternatives-considered-and-rejected`.

## Component Breakdown

Every component below is core's or several hives', extended, except two small new pieces inside the service. Hive's hivectl, relay and public API are used as they are, plus the proposed changes.

- **Core library (changed).** The state snapshot gains the list of relays and the effective preferences per hive. The reason catalogue gains the hold reasons: outside working hours (with when work resumes), waiting for the computer to be idle, on battery, idle or power cannot be measured, relay limit reached, and waiting for a free slot on a hive. The local protocol gains commands for preferences, overrides, the relay limit and relay add, edit, remove, start and stop. Still no interface and no direct access to hive.
- **Preferences (new, in the core library).** Owns the global working hours, idle, battery and quota-reserve preferences, one partial override per hive, and the relay limit, all stored in Forager's settings. Resolves each hive's effective preferences (the override where one is set, otherwise the global value) and validates input.
- **Gate (new, in the service).** A pure policy function, beside core's other rules: from a hive's effective preferences, the local time, idle time and power state, it returns Allow or Hold with a reason. It holds when a rule it needs cannot be measured. It is re-run whenever any input changes.
- **Environment sources (new, in the service).** Small interfaces for the local clock, input idle time (GNOME's idle monitor, then Wayland's idle protocol, then none) and power state (UPower, then none). Each reports "cannot measure" rather than guessing. A scripted stand-in, built only for tests, lets end-to-end tests drive time, idle and battery.
- **Hive client (changed).** Gains the hivectl calls for named relays (list, add, edit, remove) and for per-relay start, stop, status and relay-wide or per-hive no-new-tasks on and off. Starting a relay passes the effective quota reserve and the shared quota pool. Detects the new capabilities: per-hive no-new-tasks, reversible no-new-tasks, relay edit, per-hive reserve and pool concurrency. Remains the only code that talks to hive.
- **Service (changed).** Supervises several relays instead of one. It applies the gate to each relay as the architecture flow shows, enforces the relay limit, maps each relay's status (including tier slot waits) to reasons, and runs core's Pause, hold timers, "No new tasks" and Quit across every relay. It also drops a hive's overrides when several hives' leave sequence removes the hive.
- **Preferences screen (new, in the window).** Edits global preferences, per-hive overrides and the relays, as the architecture mock-up shows. Reached from the Simple View and the Hives screen. Holds no policy, keyboard-operable, changes announced.
- **Simple View (changed).** Shows one row per busy relay and the current hold reason in plain language.
- **Flatpak package (changed).** Adds the session-bus permission for the idle monitor and the system-bus permission for UPower, each with its reason in the permissions document and screen.
- **Hive change proposals (changed).** Extends core's relay-control proposal (per-relay verbs, reversible and per-hive no-new-tasks that also refuse rework, relay edit) and fake-hub proposal (trust tiers and several sessions). Adds one new proposal for the quota guard: per-hive reserves and several tasks on one shared pool.
- **End-to-end tests (changed).** Core's suite gains working-hours, idle, battery, several-relay and per-hive override scenarios, using the scripted environment stand-in against hive's fake hub.

## Data Structures & Interfaces

Extensions to core's and several hives' contracts (plans `20261216171142-5c47cf1c-forager` and `20261216175747-d26dc98f-forager-several-hives`, Data Structures & Interfaces); everything not named here is unchanged.

- **`Preferences` and `HiveOverride` (new)** — the contributor's rules, kept in Forager's settings. The global set is complete; an override holds only the fields set for one hive, and an unset field follows the global value.
  ```
  Preferences  { working_hours: WorkingHours, idle: IdleRule, battery: BatteryRule }   // global reserve stays in the per-tool Budget
  HiveOverride { working_hours?: WorkingHours, idle?: IdleRule, battery?: BatteryRule, quota_reserve_pct?: u8 }   // overrides subscription budgets' reserve for this hive
  WorkingHours = Always | Weekly{ [Weekday -> Option<TimeRange{start, end}>] }   // end < start crosses midnight
  IdleRule     = Off | OnlyWhenIdle{ minutes: u16 }                                // spec default 3
  BatteryRule  = Allowed | NotOnBattery
  ```
- **Forager settings (changed)** — gains `preferences: Preferences`, `overrides: {hive -> HiveOverride}` and `relay_limit: u8` (default 1). Leaving a hive deletes its override with its consent and leaving entries. Still no tokens and no copy of hive's profiles.
- **`Environment` (new)** — what the gate reads besides preferences; each source may be unable to measure.
  ```
  Environment { now_local: LocalDateTime, idle: Measured<Duration>, on_battery: Measured<bool> }
  Measured<T> = Known(T) | Unmeasurable
  trait IdleSource  { fn idle_time() -> Measured<Duration>; fn watch(threshold) -> events }
  trait PowerSource { fn on_battery() -> Measured<bool>;   fn watch() -> events }
  ```
- **Gate (new)** — the pure policy function the service runs per joined hive.
  ```
  fn gate(effective: Preferences, env: Environment) -> Gate
  Gate = Allow | Hold(Reason)
  ```
- **`ForagerState` (changed)** — gains `relays: [RelayView]` (the same list the Advanced View plan adds; whichever lands first adds it, the other reuses it), `relay_limit` and, per `JoinedHive`, `gate: Gate` and `overridden: [field]`.
  ```
  RelayView { id, kind: Shared | Named{hive}, ai_tool, model, effort?, state, isolation,
              task: TaskView?, hold: Reason? }
  ```
- **`Reason` (new codes)** — `OutsideWorkingHours{hive?, resumes_at}`, `WaitingForIdle{hive?, minutes}`, `OnBattery{hive?}`, `IdleUnmeasurable`, `PowerUnmeasurable`, `RelayLimitReached{limit}`, `WaitingForTierSlot{hive}`, `HeldForOtherHive{hive, because}` (the shared relay's fallback). Codes are what tests assert, as in core.
- **`Capabilities` (new fields)** — `relay_no_new_tasks_reversible`, `hive_no_new_tasks` (per-hive form on a running relay), `relay_edit`, `hive_quota_reserve` (per-hive reserve on the shared relay) and `pool_concurrency`. Each is true only when both hivectl and the running relay advertise it, as several hives does for shares.
- **Local protocol (new commands)**
  ```
  SetPreferences(Preferences) | SetOverride{hive, HiveOverride} | ClearOverride{hive}
  | SetRelayLimit(u8) | AddRelay{hive, ai_tool, model, effort?} | EditRelay{id, ai_tool, model, effort?}
  | RemoveRelay{id} | StartRelay{id} | StopRelay{id, finish_first: bool}
  ```
  The protocol version rises, so window and service from different builds refuse each other as core designed. The service validates a relay's model and effort against its hive with core's model check before saving.
- **`Hive` trait (new or changed methods)**
  ```
  fn relays() -> [RelayDef{id, hive, backend, model, effort?}]           // from hivectl's listing
  fn add_relay(hive, RelayDef); fn edit_relay(id, RelayDef); fn remove_relay(id)
  fn relay_start(id, reserve_pct, shared_pool: true)                      // core's start, now per relay
  fn relay_status(id) -> RelayStatus; fn relay_stop(id); fn relay_drain(id)
  fn relay_no_new_tasks(id, on: bool)                                     // relay-wide, reversible
  fn hive_no_new_tasks(id, hive, on: bool)                                // per hive on a shared relay
  ```
  Core's pause, resume and hand-back gain the relay id. Without `relay_edit`, editing is remove then add while the relay is stopped. Without `relay_no_new_tasks_reversible`, "on" is core's drain then stop once idle, and "off" is start.
- **Hive change contracts (proposed)**
  - *Relay control, extended:* every relay verb takes a relay name (default: the shared relay). `no-new-tasks on|off` is runtime-only and reversible, optionally `--hive <hive>`. While on, it refuses new tasks and rework but lets the current task finish. `hives relay edit <name> --backend --model --effort`. Relays and their state appear in machine-readable listings.
  - *Quota guard for several hives and relays (new):* a per-hive reserve on profiles that the relay applies when asking that hive for work; on a shared pool, admit a further task while the reading stays above the reserve, instead of holding on any peer's reservation; both advertised as capabilities.
  - *Fake hub, extended:* scriptable trust tier and concurrency limit per contributor, several sessions from one contributor, and rework offers.

## Implementation Detail

- **One more pure rule, in core's style.** The gate sits beside core's policy rules as a pure function over preferences and an environment snapshot, so working hours, idle, battery, overrides, cross-midnight ranges, daylight-saving days and "cannot measure" are all table-tested without hive, a clock or a desktop.
- **Edge-triggered application, closed before the relay asks.** The service keeps the last gate per hive and per relay and calls hive only when it changes. Holds are applied the moment an input changes, never checked when a task ends: the relay asks for its next task as soon as one finishes (knowledge `gotchas/hive-relay-spending-gaps.md`). Inputs are event-driven (idle and active watches, power change signals, a timer to the next working-hours boundary, wake from sleep), with a 15-second safety re-evaluation.
- **Environment behind interfaces, faked only in tests.** Clock, idle and power sources are traits with a real desktop implementation and a scripted stand-in that exists only in test builds. End-to-end tests can cross boundaries in seconds, and a release build has no way to fake idle or power.
- **Supervision goes from one relay to a list.** Core's single relay supervision becomes a map of relays keyed by hive's relay name. The shared relay is the entry it already had; named relays are added beside it. Pause, hold timers, hand-back, "No new tasks" and Quit iterate over the map, so no code path keeps a "the relay" assumption. Core's one-relay tests keep passing as the one-entry case.
- **Hive's profiles stay the only record of relays.** Relay definitions are read back from hivectl's listing after every change and whenever it changes, so relays added in the terminal UI appear in Forager and the other way round. Forager's settings add only the relay limit, preferences and overrides.
- **Capability-gated fallbacks, as in core.** Each proposed hive change has a stated fallback chosen at runtime from `Capabilities`: drain then stop for reversible no-new-tasks, holding the whole shared relay for per-hive no-new-tasks, the highest reserve for per-hive reserves, one task at a time per pool for pool concurrency, and remove-then-add for relay edit. Every fallback is stricter, never looser, and is named in a reason the contributor can read.
- **Preferences resolve in one place.** Effective preferences per hive are computed once by the preferences module and carried in the state, so the gate, the window's "Same as all hives" toggles and the quota reserve passed to each relay never disagree.
- **No new process or network paths.** Idle and power are read over the desktop's D-Bus; everything about hive still goes through core's hive client. The window gains one screen and no logic.

## Dependencies

- **Design documents this plan was built on:** `forager/decisions-and-research.md` from the `design` design source. It provides the BOINC computing-preferences mapping, decision 1 (policy in the service), decision 3 ("no new tasks" semantics), decision 4 (quota reserve) and the hive-change table. This plan needs three rows added to that table (below); the design document is not edited during planning.
- **Forager core, plan `20261216171142-5c47cf1c-forager` — must land first.** Provides the service, window, hive client, state, reasons, protocol, Forager settings, quota reserve, Pause, hold timers, "No new tasks", Quit, the Flatpak permissions document, the fake-hub end-to-end layer and the hive change proposals this plan extends. No changes to its decisions.
- **Several hives, plan `20261216175747-d26dc98f-forager-several-hives` — must land first.** Provides `hives: [JoinedHive]`, the Hives screen, the one shared relay for all joined hives and the leave sequence (which now also drops a hive's overrides). No changes to its decisions.
- **Advanced View and statistics, plan `20261216175747-e4fb451b-forager-advanced-view-and-statistics` — no ordering.** Both plans add the same `relays: [RelayView]` list; whichever lands second reuses it.
- **hivecommons/hive v6 — used as it is** for named relays on a hive (`hivectl hives add <hive> --relay`, `hives remove`), per-instance relay records and status, session labels, trust-tier concurrency limits and the shared quota pool.
- **hivecommons/hive — core's relay-control and fake-hub proposals, extended.** Every relay verb takes a relay name; a reversible, runtime-only no-new-tasks, relay-wide and per hive, that also refuses rework; a `hives relay edit` command; relays in machine-readable listings. The fake hub gains scriptable trust tiers and concurrency limits, several sessions and rework offers. Until per-hive no-new-tasks lands, a shared relay is held whenever any of its hives is held, so the per-hive override criterion for working hours, idle and battery cannot pass with two hives on the shared relay.
- **hivecommons/hive — needs three changes added to the design table during epic planning.** Row-level notes for the "Hive changes Forager depends on" table:
  - *"Reversible, runtime-only 'no new tasks' for a running relay, relay-wide and per hive, refusing rework too | Working hours, idle and battery rules, per hive, without changing shared profiles | Working hours and relay limits."*
  - *"Per-hive quota reserve applied by the relay's guard, and several concurrent tasks on one shared quota pool while the reading stays above the reserve | Per-hive reserve overrides; several relays on one AI account without overspending or running one at a time | Working hours and relay limits."*
  - *"`hivectl hives relay edit` for a named relay's backend, model and effort, with machine-readable output | Changing a relay's model or effort from Forager | Working hours and relay limits."*
- **GNOME's idle monitor (`org.gnome.Mutter.IdleMonitor`) on the session bus, and Wayland's `ext-idle-notify-v1` as a fallback** — input idle time; needs a Flatpak talk permission.
- **UPower (`org.freedesktop.UPower`) on the system bus** — on-battery state; needs a Flatpak system-talk permission.
- **A Rust D-Bus client and a time-zone-aware date library** — added to the core library for the sources and the gate; no other new runtime dependency.
- **Upstream specs:** epic `20261216171142-5c47cf1c-forager`; this spec depends on core and several hives. Spec `20261216175747-27f203a2-forager-snooze-and-fine-grained-controls` builds on the per-hive no-new-tasks and the relay list introduced here.

## Testing Approach

Core's three layers and conventions apply unchanged: Rust tests in the core library against the fake hive client and recorded hivectl outputs; interface tests with an automated accessibility check per screen; end-to-end tests on every pull request with the real hivectl and relay against hive's fake hub; and a scheduled run against the oldest and newest supported hive releases. This plan adds cases to each, plus the test-only environment stand-in.

- **Unit tests (most coverage: the gate and preference resolution).** These are the rules that decide whether work may start, so they get table tests:
  - inside and outside each day's hours, ranges that cross midnight, daylight-saving days and a time-zone change;
  - the idle threshold reached and lost;
  - on battery and on mains;
  - each of working hours, idle, battery and quota reserve overridden for one hive while another follows the global value;
  - an unmeasurable idle or power source always holding;
  - reason precedence.

  The service's supervision is tested against the fake hive client:
  - holds are applied when an input changes, not when a task ends;
  - a hold never stops the task in progress;
  - the relay limit refuses an (N+1)th relay, and lowering it drains the newest relays;
  - every capability fallback is chosen correctly and is never looser;
  - Pause, "No new tasks" and Quit reach every relay;
  - leaving a hive drops its override.

  The hive client is tested on recorded outputs for relay listings, per-relay status with tier waits, and older hivectl without the new verbs.
- **Interface tests.** The Preferences screen against a scripted service: global and per-hive editing with "Same as all hives", the weekly hours editor, the relay list with add, edit, start, stop and remove, the relay-limit refusal, and the Simple View's per-relay rows and hold reasons. All are keyboard-only, with an automated accessibility check and hold-reason announcements.
- **End-to-end tests on every pull request (fake hub, real hivectl and relay, scripted environment).** These carry the spec's acceptance criteria:
  - working hours end mid-task: the task completes, no further task starts, and "outside working hours" is shown;
  - "only when idle" with P minutes: no task starts before P minutes without input, a running task continues when input resumes, and "waiting for the computer to be idle" is shown;
  - switching to battery mid-task: the task completes, no further task starts, and "on battery" is shown;
  - with the relay limit N, N relays run with distinct models and efforts and an (N+1)th is refused;
  - for each of the four rules, an override on one of two hives applies only to that hive. These scenarios are skipped, with their reason, against a hive without per-hive no-new-tasks or per-hive reserve; against such a hive the fallback is asserted to hold more, never less;
  - a newcomer tier with two relays shows "waiting for a free slot".

  After every scenario the fake hub's records are checked: no task was assigned or accepted, rework included, while a hold was in force or a rule was unmeasurable.
- **Scheduled compatibility run.** Adds the scenarios above against real hive releases, expecting the stated fallbacks where capabilities are missing.
- **Deliberate gaps:**
  - no test of how a hive schedules relays within a tier; that is hive's job.
  - idle and power detection on real desktops is checked by hand, because CI has no GNOME session or battery.

Success metrics:
- Zero tasks started while a contributor's limit was reached or could not be measured — **Behavioural test**: the unit layer asserts the gate holds for every reached or unmeasurable rule, and every end-to-end scenario asserts from the fake hub's records that no task or rework started under a hold. Across moderated user studies: **Manual — captured in the implementation test plan**.
- Every release passes the keyboard-only and Orca screen-reader pass with no blocking issue — **Manual — captured in the implementation test plan** (now including the Preferences screen, relay dialogs and the Simple View's relay rows).

Manual reviews:
- Idle and battery detection on Project Bluefin, Ubuntu LTS and Fedora Workstation: a laptop unplugged and replugged, and the keyboard left alone for the set period and then touched, with the shown reason checked each time — **Manual — captured in the implementation test plan**.
- Orca and keyboard-only pass over the Preferences screen, weekly hours editor, relay dialogs and hold reasons — **Manual — captured in the implementation test plan**.
- Plain-language review of the new reason texts and the Preferences screen wording — **Manual — captured in the implementation test plan**.
- Review of the two new Flatpak permissions and their stated reasons — **Manual — captured in the implementation test plan**.

## Milestones & Tasks

### Milestone 1: Choose when Forager works

**What changes**: A contributor can open a Preferences screen and set the days and hours Forager may work, choose to work only when the computer has been idle for a set number of minutes (3 by default), and choose not to work on battery. When any of these says stop, the task in progress finishes, no new task starts, and Forager says why in plain language: "outside working hours", "waiting for the computer to be idle" or "on battery". It also says so when it cannot tell whether the computer is idle or on battery, and then takes no work. The hive changes this needs are written up and filed with hive.

**Validation point**: Against hive's fake hub with the scripted environment, a task running when working hours end or the computer switches to battery completes and no further task starts; with "only when idle" on, no task starts until the idle period passes, and a running task continues when input resumes.

#### - [ ] Task: Write the hive change proposals
**Id:** 20e64d9a-63a0-43fa-9805-8cf408a1754d
**Repo:** forager
**Depends on:** none
**Execution:** agent

Extend core's relay-control proposal with per-relay verbs, a reversible no-new-tasks (relay-wide and per hive) that also refuses rework, and a relay edit command. Write a new quota-guard proposal for per-hive reserves and several tasks on one shared pool. Extend core's fake-hub proposal with trust tiers, several sessions and rework offers. Each states the contract Forager relies on and Forager's fallback until it lands.

*Technical detail:* [context.md#task-write-the-hive-change-proposals](./context.md#task-write-the-hive-change-proposals)

**Acceptance criteria**:
- [ ] Each proposal and extension can be filed with hive as it stands and names Forager's fallback.
- [ ] The design document's hive-change table carries the three "Working hours and relay limits" rows.

#### - [ ] Task: File the hive change proposals with hive
**Id:** 7271ffec-1f6c-4a7d-b3a3-155628d787a3
**Repo:** forager
**Depends on:**
- 20e64d9a-63a0-43fa-9805-8cf408a1754d — Write the hive change proposals
**Execution:** human — action outside the repo: filing issues or RFCs in hivecommons/hive

File the new quota-guard proposal and the two extensions with hive, and link the resulting issues from the proposals.

*Technical detail:* [context.md#task-file-the-hive-change-proposals-with-hive](./context.md#task-file-the-hive-change-proposals-with-hive)

**Acceptance criteria**:
- [ ] The quota-guard proposal and both extensions link to their hive issues.

#### - [ ] Task: Preferences, gate and hold reasons
**Id:** 8b980166-7da3-4056-9e7f-17b3858f4397
**Repo:** forager
**Depends on:** none
**Execution:** agent

Add global preferences, per-hive overrides and the relay limit to Forager's settings, the resolution of each hive's effective preferences, and the gate that turns preferences plus clock, idle and power into Allow or Hold. Add the new reason codes and protocol commands. Builds on Forager core and several hives, which must have landed.

*Technical detail:* [context.md#task-preferences-gate-and-hold-reasons](./context.md#task-preferences-gate-and-hold-reasons)

**Acceptance criteria**:
- [ ] Outside the set days and hours, below the idle period, on battery, or with idle or power unmeasurable, the gate holds with the matching reason; otherwise it allows.
- [ ] An override for one hive changes only that hive's effective preferences.
- [ ] Settings written by core and several hives load unchanged, with the relay limit at 1.

#### - [ ] Task: Idle and power sources
**Id:** a57d8b83-1481-4653-8158-c584cf459698
**Repo:** forager
**Depends on:**
- 8b980166-7da3-4056-9e7f-17b3858f4397 — Preferences, gate and hold reasons
**Execution:** agent

Read input idle time from GNOME's idle monitor (falling back to Wayland's idle protocol) and on-battery state from UPower, reporting "cannot measure" when neither answers, and add the scripted stand-in that only test builds contain. Add the two Flatpak permissions with their reasons to the manifest and permissions document.

*Technical detail:* [context.md#task-idle-and-power-sources](./context.md#task-idle-and-power-sources)

**Acceptance criteria**:
- [ ] Given the replies GNOME's idle monitor and UPower give, the sources report the same idle time and battery state.
- [ ] The permissions document and screen list the two new permissions with their reasons, and the manifest requests nothing else new.
- [ ] Without an idle or power service, the source reports "cannot measure", never idle or on mains.
- [ ] A release build contains no way to script idle, power or time.

#### - [ ] Task: Apply the gate to the relay
**Id:** 77a124f0-a2ff-4e4b-89aa-0dff5cc11d79
**Repo:** forager
**Depends on:**
- a57d8b83-1481-4653-8158-c584cf459698 — Idle and power sources
**Execution:** agent

Run the gate in the service on every input change and turn its result into "no new tasks" on or off for the relay through hivectl, falling back to drain-then-stop and restart where hive lacks the reversible verb. The task in progress always finishes. Map holds to reasons with the precedence the plan sets, alongside core's pause and quota reasons.

*Technical detail:* [context.md#task-apply-the-gate-to-the-relay](./context.md#task-apply-the-gate-to-the-relay)

**Acceptance criteria**:
- [ ] When working hours end or the computer switches to battery, the running task completes and no new task or rework starts until the gate allows again.
- [ ] With "only when idle" on, a running task continues when input resumes, and no new task starts until the idle period has passed.
- [ ] Work resumes on its own when the gate allows again, without the contributor doing anything.

#### - [ ] Task: Preferences screen
**Id:** c184b3bf-d227-4983-9669-4830dd4212ca
**Repo:** forager
**Depends on:**
- 77a124f0-a2ff-4e4b-89aa-0dff5cc11d79 — Apply the gate to the relay
**Execution:** agent

Build the Preferences screen from the plan's mock-up for the settings that apply to all hives: weekly working hours, idle with its period, battery and quota reserve. Reach it from the Simple View, which now shows the hold reason in plain language. Fully keyboard-operable, with changes announced.

*Technical detail:* [context.md#task-preferences-screen](./context.md#task-preferences-screen)

**Acceptance criteria**:
- [ ] Working hours, idle and its period, battery and quota reserve can each be set and are kept after a restart.
- [ ] The Simple View shows "outside working hours", "waiting for the computer to be idle" or "on battery" while that hold applies.
- [ ] Every control is reachable by keyboard, labelled, and passes the automated accessibility check.

### Milestone 2: Override preferences for one hive

**What changes**: For any joined hive, the contributor can override working hours, idle, battery or quota reserve, leaving the rest to follow the settings for all hives. The overridden hive follows its own rule while every other hive keeps the global one. Until hive can stop one hive on a shared relay, or hold one hive to its own reserve, Forager is stricter instead and says which hive's rule is holding the others.

**Validation point**: With two hives on hive's fake hub, an override of each of the four settings on one hive applies only to that hive when hive supports the per-hive changes, and the stated stricter fallback is shown when it does not.

#### - [ ] Task: Per-hive overrides
**Id:** 8c2854ee-88d5-405a-9161-ec7b88adaf71
**Repo:** forager
**Depends on:**
- c184b3bf-d227-4983-9669-4830dd4212ca — Preferences screen
**Execution:** agent

Let the contributor choose a hive on the Preferences screen (or from the Hives screen) and override any of the four settings with "Same as all hives". In the service, apply a held hive on the shared relay as per-hive "no new tasks" and pass per-hive reserves where hive supports them, otherwise hold the whole shared relay or use the highest reserve, with a reason naming the hive. Leaving a hive drops its overrides.

*Technical detail:* [context.md#task-per-hive-overrides](./context.md#task-per-hive-overrides)

**Acceptance criteria**:
- [ ] For each of working hours, idle, battery and quota reserve, an override on one hive applies to that hive while the other hive follows the global setting, when hive supports the per-hive changes.
- [ ] Without that support, Forager holds more work, never less, and says which hive's rule is holding it.
- [ ] Rejoining a hive that was left starts with no overrides.

### Milestone 3: Run several relays

**What changes**: The contributor can add relays to a hive, each with its own model and effort (and AI tool, once Forager supports more than one), start and stop them, and set how many may run at once. Forager never starts more than that number. When a hive's trust tier allows fewer at once, the extra relays wait and Forager says so. Pause, "No new tasks" and Quit act on every relay, and relays on the same AI account never together spend past the quota reserve.

**Validation point**: With the relay limit set to N, a tester runs N relays with different models and efforts and Forager refuses an (N+1)th; the full end-to-end suite, including every acceptance criterion of the spec, passes on each pull request.

#### - [ ] Task: Several relays in the service
**Id:** e67f9b14-3821-49dd-92cf-026a43130da7
**Repo:** forager
**Depends on:**
- 77a124f0-a2ff-4e4b-89aa-0dff5cc11d79 — Apply the gate to the relay
**Execution:** agent

Supervise core's shared relay plus hive's named relays as a list. Add, edit and remove relays through hivectl after core's model check, start each on the shared quota pool with its effective reserve, and enforce the relay limit. Extend Pause, hold timers, "No new tasks" and Quit to every relay, and show tier waits as "waiting for a free slot".

*Technical detail:* [context.md#task-several-relays-in-the-service](./context.md#task-several-relays-in-the-service)

**Acceptance criteria**:
- [ ] With the relay limit N, N relays run with their own model and effort, and an (N+1)th is refused with the reason.
- [ ] A relay added or changed with hive's own tools appears in Forager, and one added in Forager appears in hivectl.
- [ ] Pause, "No new tasks" and Quit act on every relay, and after Quit the hive holds no task for the contributor.
- [ ] Two relays on the same AI account never both start a task while the quota is at or below the reserve.

#### - [ ] Task: Relays on the Preferences screen and Simple View
**Id:** f14f9c18-11d9-4590-9aa3-1875a00cfa02
**Repo:** forager
**Depends on:**
- e67f9b14-3821-49dd-92cf-026a43130da7 — Several relays in the service
- c184b3bf-d227-4983-9669-4830dd4212ca — Preferences screen
**Execution:** agent

Add the relays section to the Preferences screen as in the mock-up: the relay limit, the list of relays with their hive, AI tool, model, effort and state, and add, edit, start, stop and remove. The Simple View shows one row per busy relay. The AI tool is fixed to Claude Code until more tools exist.

*Technical detail:* [context.md#task-relays-on-the-preferences-screen-and-simple-view](./context.md#task-relays-on-the-preferences-screen-and-simple-view)

**Acceptance criteria**:
- [ ] A relay can be added with a model and effort the hive accepts; one it refuses shows why and cannot be saved.
- [ ] Each running relay's task shows in the Simple View, and a relay waiting for a tier slot says so.
- [ ] Every new control is reachable by keyboard, labelled, and passes the automated accessibility check.

#### - [ ] Task: End-to-end scenarios
**Id:** 7518eeea-57a7-44f9-bc1d-5242ec799f39
**Repo:** forager
**Depends on:**
- 8c2854ee-88d5-405a-9161-ec7b88adaf71 — Per-hive overrides
- f14f9c18-11d9-4590-9aa3-1875a00cfa02 — Relays on the Preferences screen and Simple View
**Execution:** agent

Add the plan's end-to-end scenarios to core's suite: working hours, idle, battery, several relays up to the limit, a tier wait and each per-hive override, driven by the scripted environment against hive's fake hub. Add them to the scheduled run against real hive releases too.

*Technical detail:* [context.md#task-end-to-end-scenarios](./context.md#task-end-to-end-scenarios)

**Acceptance criteria**:
- [ ] Every scenario in the Testing Approach runs on each pull request, and per-hive scenarios skipped for missing hive support say why.
- [ ] The suite fails if any task or rework starts while a hold is in force or a rule cannot be measured.

## Open Questions

- **Will hive accept per-hive "no new tasks" and per-hive quota reserves, and in what shape?** Depends on hive's maintainers. If they land in a different shape, adapt the hive client. If hive refuses either one, STOP and ask the user: the fallback is safe but cannot meet the spec's per-hive override criterion for hives sharing a relay, and Forager must not imitate the relay's choice of work.
- **Will hive accept several concurrent tasks on one shared quota pool?** Depends on hive's maintainers. Until it lands, relays on one AI account run one task at a time. If hive refuses it, STOP and ask the user. Dropping the shared pool would let relays together spend past the reserve, which the spec forbids.
- **Do GNOME's idle monitor and UPower answer from inside the Flatpak on all three reference desktops, and will Flathub accept the two permissions?** Depends on the desktops' D-Bus policies and Flathub review. If a source cannot be reached on a reference desktop, STOP and ask the user before shipping. The fallback ("cannot measure", so no work while that rule is on) is safe but makes the setting useless there.

## Out of Scope

- Implementing the hive changes themselves: this plan writes the proposals; hive's maintainers implement them in hivecommons/hive.
- Anything core or several hives already plans (sign-in, joining, consent, Pause, hold timers, Quit, the quota reserve's first form, repositories, shares, leaving, the release pipeline): plans `20261216171142-5c47cf1c-forager` and `20261216175747-d26dc98f-forager-several-hives`.
- Snooze, and pausing, snoozing or stopping new work for one hive or one task by hand: `20261216175747-27f203a2-forager-snooze-and-fine-grained-controls`, which builds on the per-hive "no new tasks" proposed here.
- Further relays that serve several hives at once: core's shared relay keeps that role, and each added relay works for one hive.
- Choosing an AI tool other than Claude Code for a relay: `20261216175747-d6fbd0fa-forager-more-ai-tools`; the relay's AI tool field is there but fixed until then.
- Spending caps for pay-per-use tools and local models: `20261216175747-9f4a5ebb-forager-spending-caps-and-local-models`.
- Relay history and statistics per relay: `20261216175747-e4fb451b-forager-advanced-view-and-statistics`.
- Reading a contributor's trust tier ahead of time to warn before adding relays: hive enforces the tier, and Forager reports a tier wait only when it happens.
- Idle and battery detection on macOS and Windows: `20261216175747-3d7e6f47-forager-macos` and `20261216175747-b3f6c72e-forager-windows`.
- From the spec's non-goals: running or administering a hive, replacing hivectl or the relay, changing how a hive schedules or assigns work, BOINC compatibility, managing another machine, installing a container runtime or AI tool, other Linux packages, self-updating, and usage telemetry.
