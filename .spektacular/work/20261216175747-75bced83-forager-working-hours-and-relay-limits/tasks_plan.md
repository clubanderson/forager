### Milestone 1: Choose when Forager works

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
