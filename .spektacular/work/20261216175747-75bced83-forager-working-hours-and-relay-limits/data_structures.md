Extensions to core's and several hives' contracts (plans `20261216171142-5c47cf1c-forager` and `20261216175747-d26dc98f-forager-several-hives`, Data Structures & Interfaces); everything not named here is unchanged.

- **`Preferences` and `HiveOverride` (new)** — the contributor's rules, kept in Forager's settings. The global set is complete; an override holds only the fields set for one hive, and an unset field follows the global value.
  ```
  Preferences  { working_hours: WorkingHours, idle: IdleRule, battery: BatteryRule, quota_reserve_pct: u8 }
  HiveOverride { working_hours?: WorkingHours, idle?: IdleRule, battery?: BatteryRule, quota_reserve_pct?: u8 }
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
