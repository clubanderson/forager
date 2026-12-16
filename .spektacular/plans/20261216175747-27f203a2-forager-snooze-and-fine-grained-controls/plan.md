---
created_date: "2026-12-16"
document_status: final
closed_date: "2026-12-16"
---

# Plan: 20261216175747-27f203a2-forager-snooze-and-fine-grained-controls

<!-- Metadata -->
<!-- Created: 2026-12-16T19:28:50Z -->
<!-- Commit: 7745bbf9be1ec62550f917a8d05ce4dca769ae4b -->
<!-- Branch: hive-session/43be56f3b6e1 -->
<!-- Repository: hivecommons/forager -->

## Overview

Adds BOINC's finer controls to Forager: snooze everything for one hour, and pause, resume, snooze or stop taking new work for a single hive or a single task while the rest keeps working. It extends Forager core, several hives, and working hours and relay limits so that a snoozed task is frozen and continues unchanged after the hour, and a narrow control never stops more than the contributor chose unless hive cannot yet confine it, in which case Forager holds more and says why. Contributors who need a short break or want to set one project aside benefit, and hives keep their tasks rather than having them handed back. Spec: `20261216175747-27f203a2-forager-snooze-and-fine-grained-controls`.

## Conventions

No project conventions apply to this feature: the forager knowledge base holds no conventions or glossary entries. The binding rules come from the spec's constraints, the referenced design `design:forager/decisions-and-research.md`, the core, several-hives and working-hours plans, and the looked-up knowledge entries `gotchas/hive-relay-spending-gaps.md` (holds close before the relay asks again and also stop rework) and `gotchas/hive-relay-holds-one-main-task.md` (written during this plan's discovery).

## Architecture & Design Decisions

This spec extends Forager core (plan `20261216171142-5c47cf1c-forager`), several hives (`20261216175747-d26dc98f-forager-several-hives`) and working hours and relay limits (`20261216175747-75bced83-forager-working-hours-and-relay-limits`) without changing their shape. It is built to decision 3 of `design:forager/decisions-and-research.md`: pause freezes and hands back about 5 minutes before the hive's maximum hold, "no new tasks" drains, and snooze freezes like pause and continues the same task when the hour ends. All work lands in the forager repository (`crates/forager-core`, `src-tauri`, `ui/`, `tests/`), plus written proposals for hive in `docs/hive-changes/`. Core's single Pause, Resume and "No new tasks" become **controls with a scope**: everything, one hive, one relay or one task. Snooze is a fourth control that lifts itself after one hour. The service keeps the controls in Forager's own settings, so they survive a restart and the hour is measured on the wall clock across sleep. Hive's profiles are never touched.

The service resolves controls the way working hours resolves its gate: one pure function, beside the gate, decides for every running task whether it is frozen and for every relay and hive whether it takes new work. The strongest hold wins, extending working hours' precedence: pause, then snooze, then no new tasks, then outside working hours and the rest. Pause and snooze freeze the task through core's hivectl pause verb and start core's per-task hold timer. They also switch on "no new tasks" at the same scope, so neither a new task nor rework can start beside a frozen one (knowledge `gotchas/hive-relay-spending-gaps.md`). "No new tasks" reuses working hours' runtime verbs: relay-wide on a relay, per hive on the shared relay. On a task, it means "finish this task, then its relay takes nothing new". Changes are applied the moment they happen, as working hours does, and Resume clears the control at its own scope only. When the hour ends, the frozen tasks continue and new work is taken again unless another hold applies. The flow is drawn below.

![From controls to relay actions](images/controls-flow.svg)

Two facts from hive shape the per-hive and per-task forms (knowledge `gotchas/hive-relay-holds-one-main-task.md`). First, a relay works one main task at a time for all its hives, so freezing a task on the shared relay stops that relay for every hive. Second, a relay can also run rework beside its main task, and hivectl shows only the main task. Hive gets three proposals, each with a stricter fallback chosen at runtime from `Capabilities`, in core's pattern:
- **Task-addressed relay verbs**, and a status that lists every task a relay holds. Without them, a task control acts on the whole relay running the task.
- **A relay that keeps serving its other hives while one task is paused.** Without it, the shared relay is held entirely, with working hours' `HeldForOtherHive` reason naming the paused hive.
- **The design's row: a maximum hold for paused tasks of at least 65 minutes.** It extends core's paused-state proposal and asks hive to advertise each hive's effective hold. Below 65 minutes, or without the paused state, the snooze follows the design's own rule. The task is handed back before the limit, the snooze continues, and the contributor is told before snoozing.

Restarting relays or disabling hives to imitate these was rejected: stopping a relay leaves the task held until its lease ends, and disabling writes shared state. Rejected options and their evidence are in `research.md#alternatives-considered-and-rejected`.

The window gains one **Snooze for 1 hour** control beside core's Pause and "No new tasks", and a banner saying when work resumes, with **Resume now**. Each relay row in the Simple View gets a **Task actions** menu, and each hive on the Hives screen gets a **Hive actions** menu, offering only the controls that apply, as the mock-up shows. Every menu is keyboard-operable and labelled with its task or hive. A change is announced once, and the countdown is not announced, so screen readers are not flooded. The tray and window title gain a "snoozed" state.

![Snooze and per-hive and per-task controls](images/controls-mockup.svg)

## Component Breakdown

Every component is core's, several hives' or working hours', extended, except one small new piece inside the service. Hive's hivectl, relay and public API are used as they are, plus the proposed changes.

- **Core library (changed).** The state snapshot gains the contributor's controls and, for every task, hive and relay, which control holds it and when a snooze ends. The reason catalogue gains snoozed and per-scope paused and "no new tasks" reasons, and a notice that a snooze will hand a task back. The local protocol's Pause, Resume and "No new tasks" commands gain a scope, and Snooze is added. Still no interface and no direct access to hive.
- **Controls (new, in the service).** A pure policy function beside working hours' gate. From the controls, the gate's result and the running tasks, it works out which tasks are frozen and which relays and hives take no new work, with the reason for each. It also owns the snooze's one-hour wake-up. Re-run on every change, like the gate, and table-tested without hive.
- **Service (changed).** Applies what the controls function decides through the hive client: freezing and unfreezing single tasks, and "no new tasks" relay-wide or per hive. It runs core's hold timer per frozen task and hands a task back before the hive's limit when a snooze outlasts it. It chooses the stricter fallback when hive lacks a capability, keeps controls in Forager's settings, and drops hive and task controls when the hive is left or the task ends.
- **Hive client (changed).** Core's pause, resume and hand-back, already per relay in working hours, gain an optional task. It reads every task a relay holds and each hive's maximum hold for paused tasks, and detects the new capabilities. Remains the only code that talks to hive.
- **Simple View and status surfaces (changed).** Gain Snooze for 1 hour, the snoozed banner with its resume time and Resume now, and a Task actions menu on each relay row. The tray and window title show a snoozed state.
- **Hives screen (changed).** Each hive gains a Hive actions menu for pause, snooze, "no new tasks" and resume, and shows the control holding it.
- **Forager settings (changed).** Gains the list of controls with each snooze's end time. Still no tokens and no copy of hive's profiles.
- **Hive change proposals (changed).** Core's relay-control proposal gains task-addressed verbs and a status listing every task a relay holds. Core's paused-state proposal gains the 65-minute hold and an advertised effective hold. A new proposal lets a relay keep serving its other hives while one task is paused. Core's fake-hub proposal gains a scriptable clock and hold, and parallel rework sessions.
- **End-to-end tests (changed).** Core's suite gains snooze and per-hive and per-task scenarios, using working hours' scripted clock to pass the hour in seconds.

## Data Structures & Interfaces

Extensions to the contracts of core, several hives and working hours (plans `20261216171142-5c47cf1c-forager`, `20261216175747-d26dc98f-forager-several-hives`, `20261216175747-75bced83-forager-working-hours-and-relay-limits`, Data Structures & Interfaces); everything not named here is unchanged.

- **`Control` and `Scope` (new)** — one hold the contributor set, kept in Forager's settings and carried in the state.
  ```
  Control { scope: Scope, kind: Pause | Snooze{ until: WallClockTime } | NoNewTasks, set_at: WallClockTime }
  Scope   = All | Hive{hive} | Relay{relay} | Task{relay, task_id}
  ```
  Pause and Snooze are valid for All, Hive and Task. NoNewTasks is valid for All, Hive and Relay; "no new tasks" chosen on a task is stored for its relay. At most one control per scope: a new one replaces it, and a second Snooze while snoozed is refused.
- **Controls function (new)** — the pure rule the service runs beside working hours' gate.
  ```
  fn resolve(controls: [Control], gates: {hive -> Gate}, tasks: [TaskRef{relay, task_id, hive}], now) -> Plan
  Plan { frozen: {TaskRef -> Reason}, no_new: {(relay, hive?) -> Reason}, wake_at: Option<WallClockTime> }
  ```
  `wake_at` is the earliest snooze end. Reasons follow the precedence pause, snooze, no new tasks, then working hours' order.
- **`ForagerState` (changed)** — `mode` gains `Snoozed`. The state gains `controls: [Control]`. Each `JoinedHive` and `RelayView` gains `control: Option<Reason>`. Each `TaskView` gains `control: Option<Reason>`, `hold_deadline` (now per task) and `will_hand_back_at: Option<Instant>`.
- **`Reason` (new or changed codes)** — core's `Paused` becomes `Paused{scope}`. New: `Snoozed{scope, resumes_at}`, `NoNewTasksSet{scope}`, `SnoozeHandsBack{hive, at}` (a notice shown before and during a snooze that outlasts the hive's hold). Working hours' `HeldForOtherHive{hive, because}` is reused with `because` = paused or snoozed. Codes are what tests assert, as in core.
- **`Capabilities` (new fields)** — `task_control` (verbs and status by task id), `park_paused` (a relay keeps serving its other hives while one task is paused) and, per hive, `paused_max_hold: Option<Duration>` (the hive's advertised effective hold; none means no paused state). Each relay capability is true only when hivectl and the running relay both advertise it, as working hours does.
- **Local protocol (changed commands)**
  ```
  Pause{scope} | Resume{scope} | NoNewTasks{scope} | Snooze{scope}    // scope defaults to All
  ```
  Core's unscoped forms map to `All`. The protocol version rises, so window and service from different builds refuse each other as core designed.
- **`Hive` trait (changed methods)**
  ```
  fn relay_pause(relay, task_id?); fn relay_resume(relay, task_id?); fn relay_hand_back(relay, task_id?)
  fn relay_tasks(relay) -> [HeldTask{task_id, hive, kind: Main|Rework, started_at}]   // every task the relay holds
  fn paused_max_hold(hive) -> Option<Duration>
  ```
  Without `task_control`, `task_id` is dropped and the verb acts on the whole relay; `relay_tasks` returns the main task from core's relay status only.
- **Forager settings (changed)** — gains `controls: [Control]`. Leaving a hive deletes its hive controls with its consent, leaving and override entries. Task and relay controls are deleted when hive no longer holds the task or the relay is removed.
- **Hive change contracts (proposed)**
  - *Relay control, extended:* `pause`, `resume`, `hand-back` and `no-new-tasks` accept `--task <id>`, acting on that task only, including a parallel rework session. Relay status lists every held task with its id, hive and kind. Capability token `task_control_v1`.
  - *Paused state, extended:* a hive's maximum hold for paused tasks can be 65 minutes or more, and the effective value is sent to relays and shown by hivectl per hive. A hive below 65 minutes cannot keep a task through a snooze.
  - *Park paused tasks (new):* while one task on a relay is paused, the relay keeps taking work from its other hives in a separate session. On resume the paused task continues in its own session, within tier limits. Capability token `park_paused_v1`.
  - *Fake hub, extended:* scriptable clock for leases and holds, a configurable maximum hold per hive, and parallel rework sessions.

## Implementation Detail

- **One more pure rule, in the gate's style.** The controls function sits beside working hours' gate and core's policy rules and takes a snapshot of controls, gates and held tasks. Scopes, precedence, snooze ends, fallbacks and "Resume clears only its own scope" are therefore table-tested without hive, a clock or a desktop.
- **Pause becomes a special case of controls.** Core's Pause, Resume and "No new tasks" are re-expressed as `All`-scope controls through the same function, so no code path keeps a separate global pause flag. Core's and working hours' pause tests keep passing as the `All` case.
- **Edge-triggered application, closed before the relay asks.** As working hours does, the service keeps the last result and calls hive only for what changed. "No new tasks" is switched on before a task is frozen, so the relay cannot pick up new work or rework in between. A snooze end is a timer to `wake_at`, re-checked on wake from sleep and by working hours' 15-second safety pass.
- **Hold timers become per task.** Working hours already keeps one hold deadline per task. This plan has the deadline come from the task's hive's advertised maximum hold (or core's 25-minute fallback), so a snooze across two hives with different holds hands back only the task whose hive cannot keep it.
- **Capability-gated fallbacks, as in core.** Each proposed hive change has a runtime fallback chosen from `Capabilities`, and every fallback holds more, never less. Without per-task verbs, a control acts on the whole relay. Without the "park" change, the shared relay is held with a reason naming the hive. With a hold below 65 minutes, the task is handed back and the snooze continues. The contributor sees the fallback's reason before and while it applies.
- **Controls persist with Forager's settings.** They are written before hive is called, so a crash mid-change is resumed from settings at start-up. Snooze ends are wall-clock times, so sleep and restarts end the hour correctly. Task controls are pruned when hive stops reporting the task.
- **The window only sends scoped commands.** The menus on relay rows and the Hives screen send the same four commands with a scope. Which items are enabled comes from the state, so the window holds no policy, and a disabled item shows its reason.
- **No new process or network paths.** Everything about hive still goes through core's hive client. The window gains menus and a banner and no logic.

## Dependencies

- **Design documents this plan was built on:** `forager/decisions-and-research.md` from the `design` design source. It provides the BOINC mapping (suspend, resume, snooze, "no new tasks" per task, per hive or for everything), decision 3 (freeze with a hold limit, hand back about 5 minutes early, a snooze longer than the hold hands back and continues) and the hive-change table row "A maximum hold for paused tasks of at least 65 minutes", needed by this spec. This plan needs two rows added to that table (below); the design document is not edited during planning.
- **Forager core, plan `20261216171142-5c47cf1c-forager` — must land first.** Provides the service, window, hive client, state, reasons, protocol, Forager settings, the freeze-and-hold-timer pause, hand-back, "No new tasks", the paused-state, relay-control and fake-hub proposals this plan extends, and the end-to-end layer. No changes to its decisions.
- **Several hives, plan `20261216175747-d26dc98f-forager-several-hives` — must land first.** Provides `hives: [JoinedHive]`, the Hives screen, the one shared relay for every joined hive, and the leave sequence (which now also drops a hive's controls).
- **Working hours and relay limits, plan `20261216175747-75bced83-forager-working-hours-and-relay-limits` — must land first.** Provides the gate and its precedence, edge-triggered application, reversible relay-wide and per-hive "no new tasks" refusing rework (and their fallbacks), `relays: [RelayView]`, per-relay verbs, per-task hold deadlines, `HeldForOtherHive`, the scripted clock for end-to-end tests and the Simple View's relay rows.
- **Advanced View and statistics, plan `20261216175747-e4fb451b-forager-advanced-view-and-statistics` — no ordering.** Its Tasks tab can reuse the same scoped commands; nothing here waits for it.
- **hivecommons/hive — the 65-minute row already in the design table.** It extends core's paused-state proposal: a hive's maximum hold for paused tasks can be 65 minutes or more, and each hive's effective hold is advertised. Until a hive offers it, a snooze on that hive hands the task back about 5 minutes before its hold, so the "snooze keeps the same task" criterion passes only against a hive whose hold is 65 minutes or more.
- **hivecommons/hive — needs two changes added to the design table during epic planning.** Row-level notes for the "Hive changes Forager depends on" table:
  - *"Relay pause, resume, hand-back and 'no new tasks' addressed to one task, including a parallel rework session, and relay status listing every task a relay holds | Pausing, snoozing or resuming one task while the relay's other work continues | Snooze and fine-grained controls."*
  - *"A relay serving several hives keeps taking work from its other hives while one of its tasks is paused, and resumes that task in its own session | Pausing or snoozing one hive while the other hives on the shared relay keep working | Snooze and fine-grained controls."*
  Until the second lands, pausing or snoozing a hive whose task runs on the shared relay holds that relay for every hive, so the per-hive criterion passes only when the other hive has a relay of its own.
- **hivecommons/hive — core's fake-hub proposal, extended** with a scriptable clock for leases and holds, a configurable maximum hold per hive, and parallel rework sessions. This must land before the snooze and per-task end-to-end scenarios can run.
- **Hive's shared quota pool (working hours).** While one task is frozen, its pool reservation keeps other relays on the same AI account from starting a task until hive's pool-concurrency change (working hours' proposal) lands. Relays already running continue.
- **No new libraries.** The wall-clock timer, D-Bus wake-from-sleep signal and time library come from working hours.
- **Upstream specs:** epic `20261216171142-5c47cf1c-forager`; this spec depends on several hives and working hours and relay limits (and through them on core).

## Testing Approach

The layers and conventions of core, several hives and working hours apply unchanged. That means Rust tests in the core library against the fake hive client and recorded hivectl outputs, and interface tests with an automated accessibility check per screen. It also means end-to-end tests on every pull request with the real hivectl and relay against hive's fake hub, using working hours' scripted clock, and a scheduled run against the oldest and newest supported hive releases. This plan adds cases to each.

- **Unit tests (most coverage: the controls function).** These decide what is frozen and what takes work, so they get table tests:
  - each of pause, snooze, "no new tasks" and resume at each scope;
  - precedence against each other and against working hours' gate;
  - Resume clearing only its own scope;
  - a snooze ending on time, including across a restart and a sleep;
  - a second snooze refused while snoozed;
  - per-task "no new tasks" landing on the task's relay;
  - every fallback (no task verbs, no park, a hold below 65 minutes, no paused state) holding more, never less.

  The service is tested against the fake hive client:
  - "no new tasks" is applied before a freeze;
  - a frozen task gets a hold deadline from its own hive's hold;
  - a snooze that outlasts a hive's hold hands back only that hive's task, about 5 minutes before the limit, and the snooze continues;
  - leaving a hive drops its controls, and a task control ends with its task;
  - controls written to settings are re-applied after a crash.

  The hive client is tested on recorded outputs for task-addressed verbs, relay status with a main task and a rework session, advertised maximum holds, and older hivectl without them.
- **Interface tests.** Against a scripted service:
  - Snooze for 1 hour, the banner with resume time and Resume now;
  - the Task actions and Hive actions menus, with only the applicable items enabled and disabled items giving their reason;
  - the hand-back notice before a snooze on a short-hold hive.

  All of these are keyboard-only, with an automated accessibility check, one announcement per change and no announced countdown.
- **End-to-end tests on every pull request (fake hub, real hivectl and relay, scripted clock).** These carry the spec's acceptance criteria:
  - snooze with no task: nothing is taken for one hour, then work starts with no tester action;
  - snooze mid-task on a hive with a 65-minute hold or more: the task is frozen, the same task continues after the hour and completes, and the fake hub records no hand-back;
  - snooze mid-task on a hive with a 60-minute hold: the task is handed back before the limit and the snooze continues;
  - with two hives joined, pause, resume, snooze and "no new tasks" for one hive change only that hive while the other keeps working;
  - the same four on one task change only that task while another relay keeps working.

  The per-hive scenarios run with the other hive on its own relay, and on the shared relay when hive offers the "park" change. Without that change, they are skipped with their reason and the stricter fallback is asserted instead. Per-task scenarios on a relay with a parallel rework session need task-addressed verbs, with the same skip-and-assert rule. After every scenario the fake hub's records are checked: no task left held past its hold or lease, and no task or rework accepted under a hold.
- **Scheduled compatibility run.** Adds the scenarios above against real hive releases, expecting the stated fallbacks where capabilities are missing.
- **Deliberate gaps:**
  - whether Claude Code and the provider's connection survive an hour-long freeze is not tested automatically, because the fake AI tool cannot show it; it is checked by hand below;
  - how hive schedules work after a resume is hive's to test.

Success metrics:
- Zero tasks left held on a hive past its hold limit or lease after a Forager pause or quit — **Behavioural test**: every pause, snooze, per-hive and per-task scenario ends with the fake hub's records showing no task held past its hold or lease, including a snooze that outlasts a short hold. Checking hive's records of tasks released only by lease expiry after release is **Manual — captured in the implementation test plan**.
- Every release passes the keyboard-only and Orca screen-reader pass with no blocking issue — **Manual — captured in the implementation test plan** (now including the Snooze control and banner, and the Task actions and Hive actions menus).

Manual reviews:
- An hour-long snooze mid-task with real Claude Code on a reference desktop: the same task continues and completes after the hour — **Manual — captured in the implementation test plan**.
- Orca and keyboard-only pass over Snooze, the banner, Resume now and both action menus on Project Bluefin, Ubuntu LTS and Fedora Workstation — **Manual — captured in the implementation test plan**.
- Plain-language review of the new reason texts, the snooze banner and the hand-back notice — **Manual — captured in the implementation test plan**.

## Milestones & Tasks

### Milestone 1: Snooze everything for an hour

**What changes**: Beside Pause and "No new tasks", the contributor has a **Snooze for 1 hour** control. Snoozing freezes every running task as Pause does and takes no new work, rework included. A banner says when work resumes and offers Resume now. When the hour ends, the same tasks continue and new work is taken again without any action, unless working hours or another hold says otherwise. On a hive that cannot keep a paused task for at least 65 minutes, Forager says before snoozing that the task will be handed back. It then hands it back about 5 minutes before the hive's limit, and the snooze carries on. Behind this, the service treats every pause, snooze and "no new tasks" as a control with a scope, kept across restarts. The hive changes this spec needs are written up and filed with hive.

**Validation point**: Against hive's fake hub with the scripted clock, a snooze with no task takes nothing for an hour and then starts work by itself. A snooze mid-task on a hive with a hold of 65 minutes or more continues and completes the same task without a hand-back. On a 60-minute hive, the snooze hands the task back before the limit.

#### - [ ] Task: Write the hive change proposals
**Id:** 1e54cd0d-49bd-4628-af6f-78ab3415a295
**Repo:** forager
**Depends on:** none
**Execution:** agent

Extend three of core's proposals. The relay-control proposal gains verbs addressed to one task and a status listing every task a relay holds. The paused-state proposal gains a maximum hold of 65 minutes or more, with each hive's effective hold advertised. The fake-hub proposal gains a scriptable clock, a configurable hold and parallel rework. Also write a new proposal so a relay keeps serving its other hives while one task is paused. Each states the contract, why Forager needs it and Forager's fallback until it lands.

*Technical detail:* [context.md#task-write-the-hive-change-proposals](./context.md#task-write-the-hive-change-proposals)

**Acceptance criteria**:
- [ ] Each proposal and extension can be filed with hive as it stands and names Forager's stricter fallback.
- [ ] The design document's hive-change table carries the two new "Snooze and fine-grained controls" rows beside the existing 65-minute row.

#### - [ ] Task: File the hive change proposals with hive
**Id:** 6f9028bf-b74c-464c-9ffb-025cdb6626cf
**Repo:** forager
**Depends on:**
- 1e54cd0d-49bd-4628-af6f-78ab3415a295 — Write the hive change proposals
**Execution:** human — action outside the repo: filing issues or RFCs in hivecommons/hive

File the new "park paused tasks" proposal and the three extensions with hive, and link the resulting issues from the proposals.

*Technical detail:* [context.md#task-file-the-hive-change-proposals-with-hive](./context.md#task-file-the-hive-change-proposals-with-hive)

**Acceptance criteria**:
- [ ] The new proposal and the three extensions link to their hive issues.

#### - [ ] Task: Scoped controls in the core library
**Id:** 7b72ec61-8a1c-4051-b6fe-6842014acd4d
**Repo:** forager
**Depends on:** none
**Execution:** agent

Add controls with a scope (everything, hive, relay, task) to Forager's state and settings, give Pause, Resume and "No new tasks" a scope, and add Snooze. Add the snoozed and per-scope reasons, the task-addressed hive client verbs and each hive's maximum hold, with capability detection. Builds on core, several hives and working hours, which must have landed.

*Technical detail:* [context.md#task-scoped-controls-in-the-core-library](./context.md#task-scoped-controls-in-the-core-library)

**Acceptance criteria**:
- [ ] Settings and windows from the previous release still work: core's unscoped commands act on everything, and existing settings load with no controls.
- [ ] Task-addressed verbs and each hive's maximum hold are used only when hivectl and the running relay advertise them.
- [ ] No token appears in any new command line, log line or error.

#### - [ ] Task: Controls in the service
**Id:** 8d011075-0be7-420c-bfe0-2016efdfc14e
**Repo:** forager
**Depends on:**
- 7b72ec61-8a1c-4051-b6fe-6842014acd4d — Scoped controls in the core library
**Execution:** agent

Add the controls function beside working hours' gate and apply its result through hivectl. That covers freezing and unfreezing tasks, "no new tasks" relay-wide or per hive, per-task hold timers from each hive's hold, and the snooze's one-hour wake-up. Choose the stricter fallback when hive lacks a capability, keep controls across restarts, and drop them when their hive is left or their task ends.

*Technical detail:* [context.md#task-controls-in-the-service](./context.md#task-controls-in-the-service)

**Acceptance criteria**:
- [ ] A snooze freezes running tasks and takes no new work or rework; after one hour the same tasks continue and new work is taken without any action.
- [ ] A snooze on a hive whose hold is under 65 minutes hands that task back before the limit and the snooze continues; on a hive with 65 minutes or more no task is handed back.
- [ ] Resume clears only its own scope, and a restart or sleep during a snooze still ends it on time.
- [ ] Without the hive support a narrow control needs, Forager holds more work, never less, and the reason names what holds it.

#### - [ ] Task: Snooze in the window
**Id:** d29ebca2-7094-45a4-84fc-7e666e71d99e
**Repo:** forager
**Depends on:**
- 8d011075-0be7-420c-bfe0-2016efdfc14e — Controls in the service
**Execution:** agent

Add Snooze for 1 hour beside Pause and "No new tasks" in the Simple View, the banner with the resume time and Resume now, and a snoozed state in the tray and window title, as the plan's mock-up shows. Before snoozing on a hive that will hand its task back, say so.

*Technical detail:* [context.md#task-snooze-in-the-window](./context.md#task-snooze-in-the-window)

**Acceptance criteria**:
- [ ] While snoozed, the window shows when work resumes and Resume now ends the snooze at once.
- [ ] Snoozed can be told apart from paused and working with and without a tray.
- [ ] Every new control is reachable by keyboard, labelled, announced once on change, and passes the automated accessibility check.

### Milestone 2: Control one hive or one task

**What changes**: Each hive on the Hives screen and each relay row in the Simple View gets an actions menu. With it, the contributor can pause, snooze, stop new work for, or resume just that hive or just that task, while everything else keeps working. "No new tasks" on a task lets it finish and then that relay takes nothing new. Where hive cannot yet confine a hold that narrowly, Forager holds more instead, never less, and says which hive or task is holding the rest.

**Validation point**: With two hives joined on hive's fake hub, each of the four controls applied to one hive changes only that hive while the other keeps working. Applied to one task, each changes only that task while another relay keeps working. Where hive lacks support, the stricter fallback and its reason are shown, and the full end-to-end suite passes on each pull request.

#### - [ ] Task: Hive actions on the Hives screen
**Id:** 88d8b37d-c592-4def-823e-741b7cf9acc1
**Repo:** forager
**Depends on:**
- 8d011075-0be7-420c-bfe0-2016efdfc14e — Controls in the service
**Execution:** agent

Give each hive on the Hives screen an actions menu to pause, snooze, stop new work for, or resume just that hive. Show the control holding each hive, and the reason when a hold has to reach other hives.

*Technical detail:* [context.md#task-hive-actions-on-the-hives-screen](./context.md#task-hive-actions-on-the-hives-screen)

**Acceptance criteria**:
- [ ] Each of the four controls on one hive changes only that hive while another hive keeps working, when hive supports it.
- [ ] Only the actions that apply are enabled, and each menu is reachable by keyboard, labelled with its hive and passes the automated accessibility check.

#### - [ ] Task: Task actions on the Simple View
**Id:** 608cf75d-a5db-46cc-99dc-de5960b77ddf
**Repo:** forager
**Depends on:**
- d29ebca2-7094-45a4-84fc-7e666e71d99e — Snooze in the window
**Execution:** agent

Give each relay row in the Simple View an actions menu to pause, snooze, resume, or stop new work after just that task. Show each task's control and when it will be handed back.

*Technical detail:* [context.md#task-task-actions-on-the-simple-view](./context.md#task-task-actions-on-the-simple-view)

**Acceptance criteria**:
- [ ] Each of the four controls on one task changes only that task while another relay keeps working.
- [ ] "No new tasks" on a task lets it finish, after which its relay takes nothing new until resumed.
- [ ] Each menu is reachable by keyboard, labelled with its task and passes the automated accessibility check.

#### - [ ] Task: End-to-end scenarios
**Id:** e0f6eb53-bd93-4d8c-9051-6e33f47cc40f
**Repo:** forager
**Depends on:**
- 88d8b37d-c592-4def-823e-741b7cf9acc1 — Hive actions on the Hives screen
- 608cf75d-a5db-46cc-99dc-de5960b77ddf — Task actions on the Simple View
**Execution:** agent

Add the plan's snooze, per-hive and per-task scenarios to core's suite against hive's fake hub, with the scripted clock. Add them to the scheduled run against real hive releases.

*Technical detail:* [context.md#task-end-to-end-scenarios](./context.md#task-end-to-end-scenarios)

**Acceptance criteria**:
- [ ] Every scenario in the Testing Approach runs on each pull request, and scenarios skipped for missing hive support say why and assert the stricter fallback.
- [ ] The suite fails if any task is left held past its hold or lease, or any task or rework starts under a hold.

## Open Questions

- **Will hive allow and advertise a maximum hold for paused tasks of 65 minutes or more?** Depends on hive's maintainers. If it lands in a different shape, adapt the hive client. If hive refuses it, STOP and ask the user. The fallback (hand back, snooze continues) is safe but means the "snooze keeps the same task" criterion can never pass.
- **Will hive accept task-addressed relay verbs and a relay that keeps serving its other hives while one task is paused, and in what shape?** Depends on hive's maintainers. If either lands in a different shape, adapt the hive client. If hive refuses the "park" change, STOP and ask the user. The fallback holds the whole shared relay, so the per-hive criterion cannot pass for two hives sharing the shared relay, and Forager must not start relays of its own to work around it.
- **Does a task frozen for an hour still continue and complete with Claude Code?** Depends on how Claude Code and the provider's connection behave after an hour's freeze, which the fake AI tool cannot show (an open question in the design and core's plan). If the task cannot continue after a snooze, STOP and ask the user. Do not shorten the snooze or hand the task back on your own.

## Out of Scope

- Implementing the hive changes themselves: this plan writes the proposals; hive's maintainers implement them in hivecommons/hive.
- Anything core, several hives or working hours already plans: the freeze-and-hand-back pause, quitting, joining and leaving hives, shares, working hours, idle and battery rules, several relays and the relay limit. See plans `20261216171142-5c47cf1c-forager`, `20261216175747-d26dc98f-forager-several-hives` and `20261216175747-75bced83-forager-working-hours-and-relay-limits`.
- A snooze of any length other than one hour, or extending a snooze while it runs: the spec fixes snooze at one hour.
- Aborting or handing back a single task by hand: BOINC's "abort" has no counterpart in the spec. A task is handed back only by the hold timer or by quitting, as core plans.
- Starting extra relays so other hives keep working while one is paused: Forager never starts a relay the contributor did not ask for.
- A Tasks tab, event log or history of controls: `20261216175747-e4fb451b-forager-advanced-view-and-statistics`, which can reuse the scoped commands.
- Notifications when a snooze ends: the window and tray show the state; desktop notifications for tasks needing the contributor are `20261216175747-fa85783f-forager-task-needs-you-notifications`.
- From the spec's non-goals: running or administering a hive, replacing hivectl or the relay, changing how a hive schedules or assigns work, BOINC compatibility, managing another machine, installing a container runtime or AI tool, other Linux packages, self-updating, and usage telemetry.
