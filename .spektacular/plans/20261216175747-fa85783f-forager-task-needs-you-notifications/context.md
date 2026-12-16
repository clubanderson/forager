---
created_date: "2026-12-16"
document_status: final
closed_date: "2026-12-16"
---

# Context: 20261216175747-fa85783f-forager-task-needs-you-notifications

## Current State Analysis

The forager repository holds no code yet; Forager core's plan (`20261216171142-5c47cf1c-forager`) defines the layout this plan extends: `crates/forager-core/` (state, reasons, protocol, hive client, service modules including `service/notify.rs`), `src-tauri/` (tray), `ui/` (Simple View), `tests/ui/`, `tests/e2e/`, `docs/hive-changes/`. Hive v6 already knows when a person must act on an issue or pull request and why (`hive:src/pkg/dashboard/stage_tracker_needs_human_why.go:25-65`, `hive:src/pkg/dashboard/stage_tracker.go:515-542`), but exposes it only to dashboard sessions (`hive:src/docs/api-reference/dashboard-misc.md:121`); nothing tells a contributor, through hivectl or with their registration token, which of their tasks wait on them. The relay's status record has no such field (`hive:src/pkg/hivectl/relay_status.go:17-92`).

## Per-Task Technical Notes

All paths are in the `forager` repository unless prefixed with another repository's name; `hive` = hivecommons/hive branch v6 (read-only reference). Paths under `crates/`, `src-tauri/`, `ui/` and `tests/` are created by Forager core's tasks and extended here.

### Task: Write the waiting-list hive change proposal
- `docs/hive-changes/tasks-waiting-on-contributor.md` — new proposal (core's format, core task `5645242a`): self-scoped endpoint authenticated by the registration token, following `hive:src/docs/api-reference/contribute.md:23,65` (`/api/contribute/me`, operator messages); a hivectl read command with `-o json` and a `waiting-list` capability token; item fields `id, kind (question|review), needed, url, repository, number, since`; answered waits drop out; built from what hive already computes (`hive:src/pkg/dashboard/stage_tracker_needs_human_why.go:25-65`, `hive:src/pkg/dashboard/stage_tracker.go:515-542`, `hive:src/pkg/dashboard/contribute_rework_queue.go:45-47`); fake hub can script waiting items (`hive:bin/test_backend_smoke.sh:206-290`); hive records wait start and answer times per contributor with the registering client; fallback: feature off with a plain note.
- `docs/hive-changes/README.md` — add the proposal to the index, linked to the design-table row "Hive telling a contributor which of their tasks are waiting on them, and for what".
- Complexity: Low. Token estimate: ~15k. Agent strategy: single agent.

### Task: File the waiting-list proposal with hive
- Person files `docs/hive-changes/tasks-waiting-on-contributor.md` as an issue or RFC in hivecommons/hive, adds the link at the top of the proposal, and asks the design document's owner to add the plan's row-level note (hivectl exposure, fake hub fixture, metric records) to the hive-change table through `spektacular design`.
- Checked by: the proposal carries a hive issue link.

### Task: Waiting list in the state model and hive client
- `crates/forager-core/src/state.rs` — add `WaitingItem`, `WaitingView` and `ForagerState.waiting`; `Capabilities.waiting_list`.
- `crates/forager-core/src/reason.rs` — add `WaitingListUnavailable`, `WaitingListCheckFailed` with plain text.
- `crates/forager-core/src/protocol.rs` — add `Command::OpenWaiting{id}`; bump the protocol version.
- `crates/forager-core/src/hive/` (core's hive client, task `604375d4`) — `waiting(hive)` running the hivectl command with `-o json`, parsing versioned output, ignoring unknown fields; capability read from hivectl's and the hive's capability lists; fake client support.
- `crates/forager-core/src/links.rs` — new: `https` only, host must equal the hive's forge host; used by every link-opening path.
- `crates/forager-core/tests/fixtures/hivectl-waiting-*.json` — recorded outputs: current, newer with unknown fields; plus an older hivectl without the command.
- `crates/forager-core/tests/waiting_client.rs`, `crates/forager-core/tests/links.rs`, `crates/forager-core/tests/protocol.rs` (extend).
- Complexity: Medium. Token estimate: ~30k. Agent strategy: 2-3 parallel agents (types and protocol; hive client; links).

### Task: Needs-you watcher and notifications
- `crates/forager-core/src/service/waiting.rs` — new watcher: timer (5 min per joined hive), immediate check on relay status change and window connect; pure `diff(previous, current, notified) -> (to_notify, removed, notified')`; keeps last list on error with `WaitingListCheckFailed`.
- `crates/forager-core/src/service/notified.rs` — notified-ids record in Forager's state directory (`$XDG_STATE_HOME/forager/`), pruned on removal; no tokens.
- `crates/forager-core/src/service/notify.rs` (core task `37965528`) — needs-you notification with "Open on GitHub" action via the Notification portal; summary when more than one new item; action handled in the service.
- `crates/forager-core/src/service/open.rs` — new: handles `OpenWaiting{id}` and notification actions; validates via `links.rs`; opens via the OpenURI portal.
- `src-tauri/src/tray.rs` (core task `87896515`) — needs-attention with count when `waiting.items` is non-empty; window-title fallback.
- `crates/forager-core/tests/waiting.rs`, `crates/forager-core/tests/notify.rs` (extend).
- Complexity: Medium. Token estimate: ~35k. Agent strategy: 2-3 parallel agents (watcher and record; notifications and open), then integrate.

### Task: Needs-you section in the Simple View
- `ui/simple-view.html`, `ui/simple-view.ts` (core task `87896515`) — "Needs you" list above the current task, per the mock-up `images/needs-you-simple-view-mockup.svg`; rows as list items with an "Open on GitHub" button sending `OpenWaiting{id}`; waiting time; unavailable note from `WaitingListUnavailable`; new rows announced through the existing live region.
- `tests/ui/simple-view.spec.ts` — extend: rows render, keyboard traversal reaches every button, live-region announcement, automated accessibility check, unavailable note.
- Complexity: Low. Token estimate: ~20k. Agent strategy: single agent.

### Task: End-to-end needs-you scenarios
- `tests/e2e/needs_you.rs` (core's suite, task `3c0a4a07`) — scripted waiting item in hive's fake hub; capture notifications with a test notification server on the session bus and link opening with a stub OpenURI handler; assert one notification, the exact link, the Simple View row, removal after the fake hub marks it answered; second scenario without the capability.
- `.github/workflows/compat.yml` — include the needs-you scenarios; expect the feature-off path on releases without the capability.
- Blocked until hive releases the waiting-list change and its fake hub fixture support.
- Complexity: Medium. Token estimate: ~30k. Agent strategy: single agent for scenarios, then CI wiring.

## Testing Strategy

- Waiting list in the state model and hive client: Rust tests in `crates/forager-core/tests/` on recorded hivectl outputs (current, older without the command, newer with unknown fields), link validation and protocol version refusal.
- Needs-you watcher and notifications: Rust tests against the fake hive client for notify-once (including restart), summary batching, keep-until-dropped, keep-on-error, capability-off, unknown kinds; notification and open paths with a fake portal.
- Needs-you section in the Simple View: interface tests in `tests/ui/` with keyboard traversal, live-region announcement and the automated accessibility check.
- End-to-end needs-you scenarios: `tests/e2e/` against hive's fake hub with a scripted waiting item and a capability-less hub; included in the scheduled compatibility run.
- Proposal tasks: no automated tests; reviewed by hand.
- Manual items (Manual — captured in the implementation test plan): the 24-hour response metric from hive's records; the keyboard-only and Orca pass including the new section and notification action; notification action on the three reference desktops with the window closed; plain-language review of notification and row texts; review of the filed proposal against hive's implementation before switching the feature on.

## Project References

- Spec: `20261216175747-fa85783f-forager-task-needs-you-notifications`, in epic `20261216171142-5c47cf1c-forager`.
- Prior plan: `20261216171142-5c47cf1c-forager` (Forager core, final) — the architecture, files and tasks this plan extends.
- Design: `forager/decisions-and-research.md` from the `design` design source (`docs/design/` in the forager repo).
- Knowledge: none applicable (the forager knowledge base holds no conventions; one unrelated gotcha about publishing).
- Repo roots: `forager` at the project root (only registered repo). Reference repositories read via shallow clones: hivecommons/hive branch v6, hivecommons/quorum-companion.

## Token Management Strategy

| Tier | Token Budget | Agent Strategy |
|------|-------------|----------------|
| Low | ~10k | Single agent, sequential |
| Medium | ~25k | 2-3 parallel agents |
| High | ~50k+ | Parallel analysis, sequential integration |

## Migration Notes

The protocol version rises by one; window and service are one binary, so only a mid-upgrade mismatch is affected, and it is refused plainly as core designs. The notified-ids record is a new file in Forager's state directory; its absence means nothing has been notified yet (at worst, one repeat notification after upgrade for items already waiting). Nothing is written to hive's files.

## Performance Considerations

One hivectl call per joined hive every five minutes, plus one on relay status change or window connect; checks are skipped while one is in flight. The diff is over a handful of items. Notifications never exceed one per new item, and several new items fold into one.
