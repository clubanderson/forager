---
created_date: "2026-12-16"
document_status: final
closed_date: "2026-12-16"
---

# Research: 20261216175747-27f203a2-forager-snooze-and-fine-grained-controls

## Alternatives considered and rejected

### Option A: Snooze as a timed "no new tasks" (drain) instead of a freeze
- **What**: Snooze lets the running task finish and only stops new work for an hour.
- **Rejected**: contradicts the spec's recorded decision (snooze freezes the current task exactly like pause and the same task continues) and design decision 3 (`design:forager/decisions-and-research.md`, "Pause, 'no new tasks' and quitting").

### Option B: Hand the task back at the start of a snooze, take a fresh task after the hour
- **What**: Avoids depending on the hive's hold limit.
- **Rejected**: the spec requires the same task to continue without being handed back. Hand-back stays only as the design's stated fallback when the hive's maximum hold is below 65 minutes ("A snooze longer than the hold hands the task back and the snooze continues", design decision 3).

### Option C: Per-hive pause by disabling the hive in hive's profiles (`hivectl hives disable`)
- **What**: Reuse hive's existing per-hive switch.
- **Rejected**: disabling does not freeze a running task, writes shared state the CLI shows, and fights the contributor's own choices. Already rejected for the same reasons by the several-hives plan (shares) and the working-hours plan (gate) (plan `20261216175747-75bced83-forager-working-hours-and-relay-limits`, research Option A/D).

### Option D: Per-hive or per-task control by stopping and restarting relays
- **What**: Stop the relay running the hive's task; start it again on resume.
- **Rejected**: stopping kills the agent and leaves the task held until its lease expires (`hive:bin/contributor-relay.js` shutdown handling, design decision 3); loses work, breaks the "no task left stuck" constraint.

### Option E: One relay per hive so per-hive controls become relay-wide
- **What**: Give each hive its own relay, so pausing a hive never blocks another.
- **Rejected**: contradicts the several-hives plan's one shared relay for all joined hives and its share strategy; the working-hours plan rejected it for the same reason (its research, Option D).

### Option F: Forager starts a temporary named relay for the other hives while one hive's task is frozen on the shared relay
- **What**: Keep other hives working by launching another relay.
- **Rejected**: silently spends a relay slot the contributor did not ask for (relay limit N), picks a model and effort on the contributor's behalf, and imitates relay scheduling. Chosen instead: a hive change letting a relay serve its other hives while one task is paused, with a stricter fallback.

### Option G: Per-task "no new tasks" meaning "refuse rework for this task's pull request"
- **What**: Interpret "no new tasks" on a task as blocking only follow-up rework of that PR.
- **Rejected**: not BOINC's meaning, not testable against "other relays keep working", and not something hive exposes. Chosen: "finish this task, then the relay running it takes nothing new" (relay-scoped no-new-tasks).

## Chosen approach — evidence

- A relay runs one primary task at a time, rotating between hives (`hive:src/docs/contributor-relay.md:1104`, `:2934`), so per-task control maps onto the relay running the task, and a frozen task on the shared relay blocks that relay's other hives unless hive changes.
- A relay can also run `fix-pr` rework in parallel headless sessions beside the primary task (`hive:src/docs/contributor-relay.md:2477-2492`, `HIVE_MAX_PARALLEL_FIXES` default 1, `hive:bin/contributor-relay.js:2006`), so "one task" is not always "one relay": task-addressed verbs are a hive change, with relay-wide action as the stricter fallback.
- hivectl's relay status exposes only `current_task` with `task_id`, `hive` and `draining` (`hive:src/pkg/hivectl/relay_status.go:17-42`), not the parallel fix sessions; listing every in-flight task is part of the task-addressed proposal.
- Lease: 30 minutes without progress, 4-hour absolute backstop (`hive:src/docs/contributor-relay.md:2104`). No paused state exists in hive v6; core proposes it with a 60-minute default maximum hold (core plan, `docs/hive-changes/paused-state-and-hand-back.md`).
- Trust-tier concurrency is per account per hive (`hive:src/docs/contributor-relay.md:899-920`); a frozen task on hive A keeps its slot on A only, so hive B's slot is unaffected.
- Relays on one AI account share hive's quota pool and run one task at a time until the pool-concurrency change lands (knowledge `gotchas/hive-relays-share-quota-and-tier-limits.md`; working-hours plan). A frozen task's reservation therefore keeps same-account relays from starting new tasks until that change lands.
- Holds must close before the relay asks for its next task and must also refuse rework (knowledge `gotchas/hive-relay-spending-gaps.md`); working-hours already proposes reversible relay-wide and per-hive no-new-tasks that refuse rework, which pause and snooze reuse.
- Core's state machine, hold timers, Pause/Resume/NoNewTasks commands and reason catalogue (core plan, Data Structures; context `service/pause.rs`), several hives' `hives: [JoinedHive]` and Hives screen, working-hours' gate, `relays: [RelayView]`, per-hive no-new-tasks, `HeldForOtherHive` reason and scripted clock (`service/env/scripted.rs`) are the extension points.

## Files examined

- `forager:docs/design/forager/decisions-and-research.md:79-83` — pause/snooze decision: freeze, hand back ~5 min before the hive's max hold; snooze longer than the hold hands back and continues; snooze needs ≥65-minute hold.
- `forager:docs/design/forager/decisions-and-research.md:167` — hive-change row "maximum hold for paused tasks of at least 65 minutes", needed by this spec.
- `hive:src/docs/contributor-relay.md:1104` — one CLI/tmux session, one task at a time per relay across hubs.
- `hive:src/docs/contributor-relay.md:2455-2492` — `fix-pr` rework: spawn (parallel headless child) and preempt modes; `max_parallel_fixes`.
- `hive:src/docs/contributor-relay.md:2104` — 30-minute progress lease, 4-hour backstop, 55-minute task token.
- `hive:src/docs/contributor-relay.md:899-920` — session labels; tier `max_concurrent` 1/2/5 per account.
- `hive:src/docs/contributor-relay.md:2586` — the relay's own lease-less PR review cycle (not a hive task; Forager's per-task controls apply to hive tasks only).
- `hive:src/pkg/hivectl/relay_status.go:17-42` — status fields: `current_task{hive, repository, task_id, issue, started_at, draining}`, no list of parallel sessions.
- `hive:bin/contributor-relay.js:2006` — `FIX_PR_MAX_PARALLEL` from `HIVE_MAX_PARALLEL_FIXES`.

## External references

- BOINC wiki, BOINC Manager and Advanced View (via the design document's BOINC section) — snooze is one hour; suspend/resume per task and per project; "no new tasks" per project. Why: defines the control set this spec copies.

## Prior plans / specs consulted

- Plan `20261216171142-5c47cf1c-forager` (core) — pause freeze, hold timer and hand-back, `Pause|Resume|NoNewTasks` commands, `Paused` reason, `Capabilities` with paused state and max hold, relay-control and fake-hub proposals, end-to-end layer.
- Plan `20261216175747-d26dc98f-forager-several-hives` — `hives: [JoinedHive]`, Hives screen, one shared relay for every joined hive, leave sequence.
- Plan `20261216175747-75bced83-forager-working-hours-and-relay-limits` — gate, edge-triggered holds, reversible relay-wide and per-hive no-new-tasks refusing rework, `relays: [RelayView]`, one hold deadline per task, `HeldForOtherHive`, reason precedence, scripted clock, stricter-fallback pattern.
- Spec `20261216175747-27f203a2-forager-snooze-and-fine-grained-controls` and epic `20261216171142-5c47cf1c-forager`.

## Open assumptions

- Hive's paused-state proposal (core) will let a hive's maximum hold be set to 65 minutes or more and will advertise the effective value; if hive refuses a hold of 65 minutes or more, the "snooze keeps the same task" criterion cannot pass and implementation must STOP and ask.
- Freezing a task (core's pause verb) also freezes its relay's polling for that task's hive; a relay with a frozen task takes no new work unless the proposed "park" change lands.
- The relay's own lease-less PR review cycle counts as the relay's current activity: per-task controls are offered for hive tasks only; pausing the relay (global or its hive) freezes it like any task.
- Advanced View and statistics may add per-task rows too; this plan's per-task controls live on the Simple View's relay rows and are reusable there.

## Drafting assumptions

### Chosen direction: scoped controls resolved beside the gate, with three hive proposals and stricter fallbacks (architecture)
- **Decision**: Pause, Resume, "No new tasks" and a new Snooze become controls with a scope (everything, hive, relay, task), kept in Forager's settings and resolved by one pure function next to working hours' gate. Pause and snooze freeze through core's hivectl pause verb and also set no-new-tasks at the same scope. Hive gets three proposals: task-addressed verbs, a relay serving its other hives while one task is paused, and a maximum hold of 65 minutes or more that hive advertises. Each has a stricter runtime fallback.
- **Rationale**: Builds on core's freeze, hold timer and capability pattern, several hives' hive list and working hours' gate, per-hive no-new-tasks and `HeldForOtherHive`. Copies no relay logic and touches no shared profiles.
- **Rejected**: snooze as a drain; hand back at the start of a snooze; disabling hives; stopping or restarting relays; one relay per hive; Forager starting a temporary relay (research.md).

### Snooze with a hold below 65 minutes follows the design's hand-back rule (architecture)
- **Decision**: When a hive's advertised maximum hold is below 65 minutes, or it lacks the paused state, snoozing still freezes the task. The task is handed back about 5 minutes before the limit, the snooze continues to the end of the hour, and the contributor is told before snoozing that the task will be handed back.
- **Rationale**: Design decision 3 states exactly this ("A snooze longer than the hold hands the task back and the snooze continues"). It keeps snooze safe on hives that have not raised the hold.
- **Rejected**: hiding snooze on such hives (the design gives a fallback); keeping the task past the limit (strands work).

### The 65-minute proposal keeps core's 60-minute default and asks hive to allow and advertise 65 or more (architecture)
- **Decision**: The proposal extends core's paused-state proposal. It states that snooze keeps the task only when a hive's maximum hold is at least 65 minutes, and asks hive to allow such a value and advertise each hive's effective hold to relays and through hivectl. Whether hive raises its default or leaves it to operators is hive's choice. Forager reads the advertised value either way.
- **Rationale**: The design proposes a 60-minute default for pause and lists the 65-minute hold as a separate change. Raising core's default here would change a decision already recorded in the design.
- **Rejected**: changing core's proposed default to 65 minutes in this plan.

### Per-task "no new tasks" means its relay takes nothing new after the task (architecture)
- **Decision**: "No new tasks" on a task lets the task finish, then the relay running it takes no new work, rework included, until Resume on that relay. It is stored as a relay-scoped control.
- **Rationale**: A relay works one main task at a time, the spec's criterion speaks of "other relays keep working", and the Simple View already shows one row per relay.
- **Rejected**: refusing only rework for that task's pull request (not BOINC's meaning, not observable).

### Resume clears only its own scope (architecture)
- **Decision**: Resume for everything, a hive or a task clears the controls at that scope only. A hive or task paused separately stays paused, and the Simple View and Hives screen show it.
- **Rationale**: BOINC keeps project and task suspensions separate from the global one. This also never resumes something the contributor deliberately held.
- **Rejected**: a global Resume that clears every hive and task control (surprising, and it can restart work the contributor held on purpose).

### Snooze is not extended while snoozed (architecture)
- **Decision**: While a scope is snoozed, its control shows the resume time and "Resume now"; snoozing again does not extend the hour.
- **Rationale**: The spec fixes snooze at one hour, and extending it would push frozen tasks toward hand-back without the contributor seeing it.
- **Rejected**: restarting the hour on a second press.

### Controls survive a restart; task and hive controls end with their task or hive (architecture)
- **Decision**: Controls are stored in Forager's settings with the snooze's end as wall-clock time. A task control ends when hive no longer holds the task. Hive controls are dropped when several hives' leave sequence removes the hive, as working hours does for overrides.
- **Rationale**: A service crash must not unfreeze or forget a frozen task, and a sleeping computer must still end the snooze on time when it wakes.
- **Rejected**: keeping controls only in memory.

### No project conventions apply (architecture)
- **Decision**: The Conventions section states that none apply and cites the two relevant gotchas instead.
- **Rationale**: `knowledge always-applied` returned no entries for the forager store.
- **Rejected**: none.

## Rehydration cues

- `spektacular spec file read 20261216175747-27f203a2-forager-snooze-and-fine-grained-controls`
- `spektacular design read --data '{"source":"design","path":"forager/decisions-and-research.md"}'` (decision 3 and the hive-change table)
- `spektacular plan file read <name> plan` and `context` for `20261216171142-5c47cf1c-forager`, `20261216175747-d26dc98f-forager-several-hives`, `20261216175747-75bced83-forager-working-hours-and-relay-limits`
- `spektacular knowledge read` for `gotchas/hive-relay-spending-gaps.md` and `gotchas/hive-relays-share-quota-and-tier-limits.md` (repo tier, store `forager`)
- hive v6: `src/docs/contributor-relay.md` (lines 1104, 2104, 2455-2492, 899-920), `src/pkg/hivectl/relay_status.go`
