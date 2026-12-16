## Alternatives considered and rejected

- **Toggle a hive's enabled flag in hive's profiles to apply per-hive working hours, idle or battery.** `hivectl hives disable` already stops new work without interrupting the current task (`hive:src/docs/hivectl.md:1319,1605`; design decision 3 facts). Rejected: it flickers shared profile state the CLI and terminal UI show (idle flips many times a day), clashes with the contributor's own disable choices, and the several-hives plan already rejected switching hives on and off as a steering mechanism (plan `20261216175747-d26dc98f-forager-several-hives`, Architecture, shares paragraph).
- **Stop and restart relays at each boundary.** Rejected as the primary mechanism: stopping a relay kills the agent at once and records the attempt as cancelled (design decision 3 facts, `hive:bin/contributor-relay.js` shutdown), which breaks the spec's "current task finishes" rule. Kept only as the relay-wide fallback in the form "drain, then stop once idle, start again when allowed", using core's proposed verbs.
- **Put working hours, idle and battery rules into hive's relay.** Rejected: design decision 1 keeps policy (schedule, idle, battery, limits) in the Forager service so it does not follow hive's releases; hive owns only how a relay runs.
- **One relay per hive, so every per-hive rule becomes relay-wide.** Rejected: contradicts the several-hives plan's rule that one relay serves all joined hives and its share strategy, which chooses between hives inside one relay.
- **Forager checks per-hive quota reserves itself from published readings.** Rejected: copies the quota guard's window logic (`hive:bin/contributor-relay.js:1132-1139,1480-1490`) and races the relay's next request (knowledge `gotchas/hive-relay-spending-gaps.md`: the relay asks for its next task as soon as one ends).
- **Several relays without a shared quota pool.** Rejected: each relay then keeps its own reserve against the same provider account and together they can spend past it (`hive:src/docs/contributor-relay.md:929-940`), breaking "respect the limits the contributor sets, always".
- **Idle from X11 XScreenSaver or `org.freedesktop.ScreenSaver.GetSessionIdleTime`.** Rejected as primary: the reference desktops (Bluefin, Ubuntu LTS, Fedora Workstation) run GNOME on Wayland, where the X11 extension sees no native input and GNOME Shell does not implement `GetSessionIdleTime`. Kept as later fallbacks for other desktops.
- **Battery from the power-profile portal.** Rejected: `org.freedesktop.portal.PowerProfileMonitor` reports power-saver mode, not whether the machine runs on battery; UPower's `OnBattery` does.

## Chosen approach — evidence

- Hive v6 already has named relays on a hive profile, each with its own backend, model and effort, reusing the hive's token and repository selection: `hive:src/pkg/hivectl/relays.go:19-36,130-144`, `hive:src/docs/contributor-relay.md:1308-1346` (`hivectl hives add <hive> --relay <name> --backend --model --effort`, `hivectl hives remove <relay>`).
- Each named relay is an instance with its own PID record and, when launched through the instance recipe, its own config dir and `relay-status.json`; at most `HIVE_LOCAL_RELAY_MAX_INSTANCES` (32) per config dir: `hive:src/docs/contributor-relay.md:1165-1195,675`.
- Several relays under one account are separate sessions (`HIVE_SESSION`, defaulting to the relay name) but share the trust tier's `max_concurrent` (1 newcomer, 2 contributor, 5 trusted); extras queue until a slot frees: `hive:src/docs/contributor-relay.md:899-920,672`. Refusals for `concurrency_limit` are reported with `filter: quota` and as `queue_state` in relay status: `:428,1125`.
- Editing a named relay exists only in the terminal UI (`hive:src/pkg/tui/hives_relays.go:408` calls `UpdateRelay`, `hive:src/pkg/hivectl/relays.go:146-159`); hivectl has no edit command, so Forager needs one (or removes and re-adds a stopped relay).
- The quota reserve is relay-wide (`HIVE_CONTRIBUTOR_QUOTA_MIN_REMAINING_PCT`, `hive:bin/contributor-relay.js:1132`), not per hive; a relay serving several hives cannot hold one hive to a different reserve today.
- A shared quota pool is opt-in (`HIVE_CONTRIBUTOR_QUOTA_POOL_DIR`, `hive:bin/contributor-relay.js:1196-1220`) and, when active, a peer's in-flight reservation makes every other relay on the pool hold (`pool_reserved`, `:1741-1749`): same-account relays then run one task at a time.
- Relay status already reports per-hive readiness, `current_task` and `queue_state` (`hive:src/docs/contributor-relay.md:1125`), which the service maps to reasons, as core does.
- Design decision 3: "no new tasks" lets the current task finish and takes nothing new; this is the exact semantics the spec's user decisions give working hours ending, switching to battery and the user returning (spec Requirements).
- Core plan: the service owns policy as pure functions over the state, with a single hive boundary and capability-gated fallbacks (plan `20261216171142-5c47cf1c-forager`, Implementation Detail).
- GNOME exposes input idle time on the session bus as `org.gnome.Mutter.IdleMonitor` (`GetIdletime`, `AddIdleWatch`, `AddUserActiveWatch`); Wayland compositors that implement `ext-idle-notify-v1` give the same signal; UPower exposes `OnBattery` on the system bus.

## Files examined

- forager:docs/design/forager/decisions-and-research.md — decisions 1, 3, 4, 8, 9; hive-change table has no row for per-hive no-new-tasks, per-hive reserve, pool concurrency or relay edit.
- hive:src/docs/contributor-relay.md:428 — queue states and `concurrency_limit` refusal wording.
- hive:src/docs/contributor-relay.md:672-690 — `HIVE_SESSION`, `HIVE_CONTRIBUTOR_INSTANCE`, quota env vars.
- hive:src/docs/contributor-relay.md:897-940 — several relays per account, tier concurrency, shared quota pool.
- hive:src/docs/contributor-relay.md:1125 — relay status fields (readiness, current_task, queue_state).
- hive:src/docs/contributor-relay.md:1130-1346 — named instances, one record per instance, several relays on one hive.
- hive:src/pkg/hivectl/relays.go:19-160 — `Relay{name, backend, model, effort}`, add, update, remove, instance dir.
- hive:src/pkg/hivectl/commands/hives.go:61-148,283-300 — relay running check, relays printed only in text listing.
- hive:src/pkg/tui/hives_relays.go:408 — only caller of `UpdateRelay`.
- hive:bin/contributor-relay.js:1132-1139 — relay-wide reserve env vars.
- hive:bin/contributor-relay.js:1196-1220,1403-1420,1741-1749 — pool activation, reservation, `pool_reserved` hold.
- hive:src/docs/hivectl.md:1319,1605 — disable stops new work, keeps credentials.

## External references

- GNOME Mutter `org.gnome.Mutter.IdleMonitor` D-Bus interface — input idle time and watches on the reference desktops.
- Wayland `ext-idle-notify-v1` protocol — idle notification on compositors that implement it (KDE, wlroots, recent Mutter).
- UPower D-Bus API (`org.freedesktop.UPower`, `OnBattery`) — on-battery state, readable from a Flatpak with `--system-talk-name=org.freedesktop.UPower`.
- BOINC wiki, Computing-preferences — "suspend when computer is in use", "suspend on batteries", per-day time-of-day window, local preferences override project ones.

## Prior plans / specs consulted

- Plan `20261216171142-5c47cf1c-forager` (Forager core) — service/window split, `ForagerState`, `Reason`, `Capabilities`, local protocol, `Hive` trait, Forager settings, drain verb, quota reserve per relay start, hive-change proposal files under `docs/hive-changes/`, three test layers.
- Plan `20261216175747-d26dc98f-forager-several-hives` — `hives: [JoinedHive]`, one relay for all joined hives, hive facts only in hive's profiles through hivectl, leave sequence that drops Forager's per-hive records, capability gating both hivectl and relay.
- Plan `20261216175747-e4fb451b-forager-advanced-view-and-statistics` — adds `relays: [RelayView{id, hive, ai_tool, model, effort, state, isolation, task}]` to the state; this plan uses the same list.
- Plan `20261216175747-fa85783f-forager-task-needs-you-notifications` — no overlap beyond the Simple View and reason catalogue.
- Spec `20261216175747-75bced83-forager-working-hours-and-relay-limits` — requirements, user decisions on "no new tasks" semantics and 3-minute idle default.

## Open assumptions

- Core's drain verb can be reversed (take new work again) without restarting the relay once hive's proposal lands; until then the relay-wide fallback is drain, stop once idle, start again.
- Hive will accept a per-hive, runtime-only "no new tasks" on a running relay that also refuses rework; until then a relay serving several hives is held when any of its hives must stop.
- The instance recipe's per-instance config dir keeps each named relay's status separate when started through the proposed checkout-free `hivectl relay start <relay>`.
- Every relay Forager starts can be given the same shared quota pool, so relays on one provider account never jointly spend past the reserve, at the cost of running one task at a time per account until hive's pool-concurrency change lands.
- `org.gnome.Mutter.IdleMonitor` and UPower are reachable from the Flatpak with talk-name permissions on all three reference desktops; if not, idle or battery is "cannot be measured" and holds work.
- Relay-status `queue_state` (or the proposed machine-readable status) distinguishes a tier concurrency wait well enough to show it as its own reason.

## Rehydration cues

- `spektacular spec file read 20261216175747-75bced83-forager-working-hours-and-relay-limits`
- `spektacular plan file read 20261216171142-5c47cf1c-forager plan` and `context`; same for `20261216175747-d26dc98f-forager-several-hives`.
- `spektacular design read --data '{"source":"design","path":"forager/decisions-and-research.md"}'`
- `spektacular knowledge read` for `gotchas/hive-relay-spending-gaps.md`, `gotchas/hive-unknown-commons-strategy.md`, `gotchas/hive-relays-share-quota-and-tier-limits.md` (repo tier, store `forager`).
- Re-read hive v6: `src/docs/contributor-relay.md:897-940,1130-1346`, `src/pkg/hivectl/relays.go`, `bin/contributor-relay.js:1132-1220,1741-1749`.
