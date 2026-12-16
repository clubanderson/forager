# Plan working context: forager-working-hours-and-relay-limits

Orchestrated run (parent span b9ddf6990e531e98ffc2ec09ba071cb5-29d2c0148626bc98). No user questions asked so far.

## Key decisions
- Gate = "no new tasks" per hive, computed by the service from global preferences + per-hive overrides + idle/power/clock; applied via proposed runtime no-new-tasks verbs (relay-wide and per-hive), strict fallback.
- Extra relays = hive named relays (one hive each); core's shared relay stays. Relay limit N in Forager settings; tiers enforced by hive (relays queue), shown as a reason.
- All relays use a shared quota pool (safety); same-account relays serialize until hive pool-concurrency change lands.
- Per-hive quota reserve: proposed hive change; named relays get their hive's reserve; shared relay uses strictest.
- Idle: Mutter IdleMonitor -> ext-idle-notify-v1 -> freedesktop ScreenSaver -> unmeasurable (hold). Battery: UPower OnBattery, unmeasurable holds.
- `relays: [RelayView]` shared with the advanced-view plan.

## Learnings
- hivectl has no command to edit a named relay (TUI only).
- Shared quota pool reservation serializes relays (pool_reserved).
- Quota reserve env is relay-wide.
