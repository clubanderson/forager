### Chosen direction: a per-hive gate in the service applied through hive's runtime "no new tasks" (architecture)
- **Decision**: the service computes Allow/Hold per hive from global preferences, per-hive overrides, clock, idle and power; holds are applied with relay-wide or per-hive "no new tasks" on running relays (proposed to hive), with a stricter fallback; several relays are hive named relays capped by Forager's relay limit and hive's tiers; all relays share hive's quota pool.
- **Key design decisions**: every hold is "no new tasks" (current task finishes, rework refused); unmeasurable rules hold; preferences live in Forager's settings, relay definitions in hive's profiles; reasons for each hold; Pause, "No new tasks" and Quit act on all relays.
- **Rejected**: disabling hives in profiles; stopping relays at boundaries; schedule inside hive; one relay per hive; Forager-side reserve checks (see research.md).

### No conventions apply (architecture)
- **Decision**: Conventions section states none apply; cites the two relevant gotchas instead.
- **Rationale**: the forager knowledge base holds no convention entries.
- **Rejected**: padding with design rules already cited in Architecture.

### Reason precedence and re-evaluation (architecture)
- **Decision**: when several holds apply, the reason shown follows: user pause, user "no new tasks", outside working hours, on battery, waiting for idle, quota reserve, tier slot wait; the gate is re-evaluated on every input event and at least every 15 seconds, and on resume from system sleep.
- **Rationale**: user actions explain themselves first; schedule before momentary states; periodic check covers missed events cheaply.
- **Rejected**: showing all reasons at once (noisy for screen readers).

### Lowering the relay limit drains the newest relays (architecture)
- **Decision**: if N is lowered below the number running, the most recently started relays get "no new tasks" and stop after their task; relays started outside Forager count toward N but are never stopped by Forager.
- **Rationale**: matches the spec's "no new tasks" semantics; never interrupts work or the contributor's own relays.
- **Rejected**: stopping relays at once (loses work).

### Extra relays are hive's named relays, each on one hive (discovery)
- **Decision**: Forager's first relay stays core's shared relay serving every joined hive; each further relay is a hive v6 named relay on one hive profile, with its own AI tool, model and effort, defined in hive's profiles through hivectl.
- **Rationale**: hive v6 already supports exactly this (`hivectl hives add <hive> --relay`), keeps relay definitions in hive's profiles (several-hives rule), and keeps the "one relay serves all joined hives" rule intact.
- **Rejected**: one relay per hive (contradicts several-hives); further relays that serve several hives (needs a new hive change for no spec benefit).

### Relays on one provider account share one quota pool (discovery)
- **Decision**: every relay Forager starts uses hive's shared quota pool, so relays on the same AI account never jointly spend past the reserve; until hive's pool-concurrency change lands, same-account relays therefore run one task at a time.
- **Rationale**: the spec constraint "respect the limits the contributor sets, always; when unsure, stop" outranks throughput; the spec's acceptance criterion asks that N relays run, which they do.
- **Rejected**: independent reserves per relay (can overspend the reserve).

### Per-hive rules applied through a proposed per-hive "no new tasks" (discovery)
- **Decision**: per-hive working hours, idle and battery are applied with a proposed runtime-only, per-hive "no new tasks" on the running relay; until it lands, a relay serving several hives is held whenever any of its hives must stop (stricter, never looser).
- **Rationale**: avoids changing shared profile state and copying relay logic; the fallback can only stop more work, never less.
- **Rejected**: toggling `hives disable` (flicker, clashes with contributor choices); one relay per hive.

### Per-hive quota reserve through a proposed hive change (discovery)
- **Decision**: propose per-hive reserves honoured by the relay's guard; a named relay (one hive) already gets its hive's reserve; until the change lands, the shared relay uses the highest reserve among the hives it serves.
- **Rationale**: the reserve is relay-wide in hive v6; the strictest value never spends past any hive's reserve.
- **Rejected**: Forager evaluating readings per hive (copies guard logic, races the next request).

### Test-only environment stand-in (components)
- **Decision**: a scripted clock, idle and power stand-in compiled only into test builds drives end-to-end scenarios.
- **Rationale**: end-to-end tests must cross working-hour boundaries, idle periods and battery switches deterministically; release builds must offer no way to fake them.
- **Rejected**: real waiting in CI (slow, flaky); a runtime switch in release builds (could defeat the contributor's limits).

### One time range per weekday (data_structures)
- **Decision**: working hours are one start-end range per weekday (or "always"), a range ending before it starts crosses midnight, evaluated in the system's current local time zone.
- **Rationale**: matches BOINC's time-of-day window per day of week and the spec's "days and hours"; covers night-time contribution.
- **Rejected**: several ranges per day (more UI for no stated need).

### Relay limit default 1 (data_structures)
- **Decision**: `relay_limit` defaults to 1, so core's behaviour is unchanged until the contributor raises it; upper bound 32, hive's per-config-dir instance cap.
- **Rationale**: no surprise spending after upgrade; 32 mirrors `HIVE_LOCAL_RELAY_MAX_INSTANCES`.
- **Rejected**: defaulting to the tier limit (Forager cannot read the tier reliably with contributor credentials).

### Reserve changes restart a relay only after its task (tasks)
- **Decision**: a changed quota reserve is applied by setting no-new-tasks on the relay, letting its task finish, then restarting it with the new reserve.
- **Rationale**: hive applies a relay's settings only at launch; restarting mid-task would lose work, and keeping the old reserve for new tasks would break the contributor's limit.
- **Rejected**: restarting at once; waiting for the next natural restart.

### Ten tasks across three milestones (tasks)
- **Decision**: proposals (agent) and filing (human) first; core-library rules, environment sources, gate application and the global Preferences screen in milestone 1; per-hive overrides in milestone 2; several relays, their screen and the end-to-end scenarios in milestone 3.
- **Rationale**: each milestone is usable on its own; the end-to-end task runs last so it covers every acceptance criterion against the finished service.
- **Rejected**: one end-to-end task per milestone (exceeds the task budget).
