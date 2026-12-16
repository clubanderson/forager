---
created_date: "2026-12-16"
document_status: final
closed_date: "2026-12-16"
---

# Plan: 20261216175747-fa85783f-forager-task-needs-you-notifications

<!-- Metadata -->
<!-- Created: 2026-12-16T19:05:17Z -->
<!-- Commit: ebbc3a24211f4abd8cb6ae8e6b17629e71f1a654 -->
<!-- Branch: hive-session/43be56f3b6e1 -->
<!-- Repository: hivecommons/forager -->

## Overview

Forager task-needs-you notifications: when one of a contributor's tasks is waiting on them for a question or a review, Forager raises a desktop notification saying what is needed, opens the question or review on GitHub when acted on, and shows the task as waiting on them until it is answered. It keeps tasks from sitting stuck because nobody noticed, for contributors who are not watching a terminal or GitHub. This plan extends Forager core's service, hive client, notifications and Simple View, and writes the hive change proposal the feature depends on.

## Conventions

No project conventions apply to this feature: the forager knowledge base holds no conventions or glossary entries yet. The binding rules come from the spec's constraints, the referenced design document `design:forager/decisions-and-research.md`, and the conventions Forager core's plan establishes (hive reached only through the hive client; reasons and text as data; accessibility checks on every screen).

## Architecture & Design Decisions

This spec extends Forager core (plan `20261216171142-5c47cf1c-forager`) and keeps its shape from `design:forager/decisions-and-research.md`: the background **service** is the only part that talks to hive and owns notifications; the **window** only renders the state the service streams to it. All work lands in the `forager` repository, in the core library's hive client and service, and in the window's Simple View; hive's side is a written change proposal, as core does for its own hive changes.

The service learns which of the contributor's tasks wait on them from hive, never from GitHub directly. Hive already decides when a person must act on an issue or pull request and why (its stage tracker's needs-human reasons), so the hive change asks for a contributor-scoped view of that: a list of the caller's own waiting items, each with a stable id, a kind (`question` or `review`), one plain line saying what is needed, the GitHub link, the hive, repository and number, and when the wait began. Because that list needs the contributor's hive credential, it is read through a new hivectl read command with machine-readable output, so hivectl keeps the registration token and Forager never sees one (the spec's credentials constraint, design decision 2). The command is a capability: where hivectl or the hive lacks it, Forager says plainly that this hive cannot tell it when a task needs the contributor, and everything else keeps working (design decision 9).

The service checks every five minutes per joined hive, and at once when relay status changes or a window connects, as the flow below shows. Each item seen for the first time raises one desktop notification through the notification portal, with an "Open on GitHub" action that the service handles by opening the link through the portal's browser hand-off; several new items at once raise one summary notification. Items stay in the service's state, shown as "waiting on you" in the Simple View and as needs-attention in the tray and window title, until hive stops listing them, which happens once the question or review is answered. Already-notified ids are remembered across restarts so a reboot does not repeat notifications, and only `https` links on the hive's GitHub host are ever opened.

![How the service finds, notifies and clears tasks that need you](images/needs-you-flow.svg)

The Simple View gains a "Needs you" section above the current task, one row per waiting item with its kind, hive, repository and number, what is needed, how long it has waited, and an "Open on GitHub" button. New rows are announced through the view's existing live region, and every row and button is reachable by keyboard and labelled for screen readers.

![Simple View with the Needs you section](images/needs-you-simple-view-mockup.svg)

This beats reading GitHub with the contributor's token (Forager would hold a token and copy hive's judgement of what needs a person) and beats having the relay report waits in its status file (a task waits on the contributor long after the relay has moved on or stopped). Evidence for the rejected options is in `research.md#alternatives-considered-and-rejected`.

## Component Breakdown

Everything here extends a component Forager core introduces; there is one new piece, the needs-you watcher inside the service. Hive's side is reused through the hive-change proposal below.

- **Hive client (changed).** Gains one read: the contributor's waiting list for a joined hive, run through hivectl with machine-readable output and parsed into waiting items. It reports whether hivectl and the hive offer the list as a capability, ignores unknown fields, raises "feature missing" on missing required ones, and never sees the hive credential, which stays with hivectl. Still the only code that talks to hive.
- **Needs-you watcher (new, in the service).** Owns the list of tasks waiting on the contributor: when to check (every five minutes per joined hive, on relay status changes and when a window connects), which items are new, which are gone, and which ids were already notified, remembered across restarts in Forager's own state directory. It hands new items to notifications and the current list to the state the service streams. A separate component rather than part of relay supervision because waiting items outlive the relay's current task and are checked even while the relay is paused or stopped.
- **Notifications (changed).** Core's desktop-notification module gains needs-you notifications: what is needed, the hive and item, and an "Open on GitHub" action, with several new items folded into one summary. The service handles the action and opens the link through the desktop's browser hand-off, only for `https` links on the hive's GitHub host.
- **Core state model and local protocol (changed).** The state snapshot carries the waiting list and whether the hive can provide it; the reason catalogue gains a "this hive cannot tell Forager when a task needs you" reason; the protocol version rises so mismatched window and service builds refuse each other as before. The window asks the service to open an item rather than opening links itself, so one place validates them.
- **Status surfaces (changed).** The tray icon and window title show needs-attention, with the number of waiting items, whenever the list is not empty, independent of what the relay is doing.
- **Simple View (changed).** A "Needs you" section above the current task, as drawn in the architecture section: one row per waiting item with an "Open on GitHub" button, announced through the existing live region and fully keyboard-operable.
- **End-to-end suite (changed).** New scenarios drive a waiting item through hive's fake hub, from appearing to notification to opening to answered.
- **Hive change proposal (new document).** One proposal, in core's proposal format, for the hive change this spec depends on: the contributor-scoped waiting list, its hivectl command and capability, the fake hub's ability to script waiting items, and the records hive keeps for the response-time metric.

## Data Structures & Interfaces

All shapes extend Forager core's (plan `20261216171142-5c47cf1c-forager`, Data Structures & Interfaces).

- **`WaitingItem`** — one task waiting on the contributor, as hive reports it; the unit the watcher diffs, notifies and shows. `id` is hive's stable id for the wait, so the same wait is never notified twice.
  ```
  WaitingItem { id: String, hive: HiveRef, kind: Question | Review | Other(String),
                needed: String,            // one plain line from hive: what is needed
                url: Url,                  // the question or review on GitHub
                repository: String, number: u64, since: Timestamp }
  ```
- **`WaitingView`** — added to `ForagerState` as `waiting: WaitingView`; what the window and status surfaces render.
  ```
  WaitingView { items: [WaitingItem], available: bool, checked_at: Option<Timestamp>,
                error: Option<Reason> }
  ```
  `available` is false when hivectl or the hive lacks the capability; `error` carries the reason when the last check failed, while the last known items stay shown.
- **`Capabilities`** — gains `waiting_list: bool` (from hivectl's and the hive's capability lists).
- **`Reason`** — gains `WaitingListUnavailable` (this hive or hivectl cannot say when a task needs you) and `WaitingListCheckFailed`.
- **Local protocol** — `Command` gains `OpenWaiting{id}` (the service validates and opens the item's link); the protocol version is raised by one.
- **Hive client interface** — one new call, returning the list for one joined hive or `FeatureMissing`.
  ```
  fn waiting(hive) -> Result<[WaitingItem], HiveError>   // read through hivectl, machine-readable output
  ```
- **hivectl and hive contract (proposed to hive)** — the machine-readable output Forager parses: a version field and an array of items with `id`, `kind`, `needed`, `url`, `repository`, `number`, `since`; an answered wait no longer appears. The exact command name and field names are settled by the hive proposal; Forager parses the versioned output and ignores unknown fields.
- **Notified-ids record** — Forager's own small file in its state directory: the ids already notified per hive, pruned when hive drops them. Holds no tokens and nothing from hive's files.

## Implementation Detail

- **Follows core's patterns; introduces no new module boundary.** The waiting list is one more read behind the single hive boundary, one more input to the service's state machine, one more field in the streamed snapshot and one more section of the Simple View. A developer who knows core finds each change where the same kind of change already lives.
- **The watcher is a pure diff plus a timer.** Given the previous list, the new list and the notified-ids record, a pure function returns what to notify, what to remove and the new record; the timer and hivectl call sit around it. That keeps notify-once, batching, restart and answered-item behaviour unit-testable with the fake hive client, the same way core tests its policy rules.
- **Capability first, then fallback text.** The watcher runs only when `waiting_list` is advertised; otherwise the state carries `available: false` and the window shows the reason once, as core does for every other missing optional capability. A failed check keeps the last known list and shows when it was last checked, rather than clearing it and hiding a task that needs the contributor.
- **One place opens links.** Notification actions and the Simple View button both go through the service, which checks the link's scheme and host against the hive's GitHub host before handing it to the desktop's browser hand-off. Nothing else in the code base opens a URL.
- **Notifications stay in the service.** The notification action arrives at the running service, not the window, so acting on a notification works with the window closed, as core's expired-login notification does.
- **Accessibility as in core.** The new section uses semantic list and button elements, announces new rows through the existing live region, and is covered by the automated accessibility check and keyboard traversal in the interface tests.

## Dependencies

- **Design documents this plan was built on:** `forager/decisions-and-research.md` from the `design` design source — the settled architecture (service and window, hivectl plus public API, capabilities and fallbacks, fake hub fixture) and the hive-change table whose row "Hive telling a contributor which of their tasks are waiting on them, and for what" this plan depends on.
- **Forager core plan `20261216171142-5c47cf1c-forager` (must land first)** — provides the hive client, capability detection, service and local channel, notifications module, status surfaces, Simple View, hive-change proposal format and end-to-end suite this plan extends. Its tasks this plan builds on: hive client (`604375d4`), background service (`95b74fc7`), expired-login notification (`37965528`), Simple View and status surfaces (`87896515`), hive change proposals (`5645242a`), end-to-end and credential checks (`3c0a4a07`).
- **hivecommons/hive (hivectl and the public contributor API) — needs a change before the feature can work.** The existing design-table row, refined by this plan (row-level note for the design document's owner; the design document itself is not edited here): the waiting list must be contributor-scoped and authenticated by the hive registration token, **reachable through a hivectl read command with versioned machine-readable output and advertised as a capability**; each item must carry a stable id, kind (question or review), a plain line saying what is needed, the GitHub link, repository, number and when the wait began, and drop out once answered; **hive's fake hub fixture must be able to script waiting items**; and **hive must keep when each wait began and was answered, and through which client the contributor registered**, so the 24-hour response metric can be read from hive's records. Until it lands, Forager ships the feature switched off with a plain note.
- **xdg-desktop-portal Notification and OpenURI portals (via the Flatpak runtime)** — notifications with an action, and opening a link in the contributor's browser; no extra Flatpak permission beyond core's.
- **Tauri 2 and the Rust toolchain** — unchanged from core.
- **Upstream specs** — only Forager core; no other spec in the epic is needed. The several-hives spec (`20261216175747-d26dc98f-forager-several-hives`) will run the same watcher per joined hive; nothing here needs changing for that.

## Testing Approach

The same three layers as Forager core, slotted into the suites core establishes; no new test conventions.

- **Unit tests (most coverage: the watcher and the hive client's new read).** The watcher's diff is tested against the fake hive client: a new item is notified exactly once, including across a service restart; several new items give one summary; an item stays shown until hive drops it, then disappears; a failed check keeps the last list and sets the reason; a missing capability turns the feature off with its reason; an unknown kind is shown, not dropped. The hive client is tested on recorded hivectl output (current, older without the command, newer with unknown fields). Link validation refuses anything but `https` on the hive's GitHub host.
- **Interface tests.** The Simple View's "Needs you" section driven by a scripted service: rows render with kind, hive, item, what is needed and waiting time; a new row is announced through the live region; every row and "Open on GitHub" button is reachable and operable by keyboard; the automated accessibility check passes; the unavailable-capability note shows.
- **End-to-end tests on every pull request.** Real Forager service, real hivectl and relay against hive's fake hub with a scripted waiting item: the item appears, exactly one desktop notification is raised (captured by a test notification server) saying what is needed, its action opens the GitHub link (captured by a stub browser hand-off), the Simple View shows it as waiting, and once the fake hub marks it answered it disappears. A second scenario runs against a fake hub without the capability and asserts the plain note and no notification. These are the load-bearing guarantees of the acceptance criterion.
- **Scheduled compatibility run** — core's run against the oldest and newest supported hive releases also covers the waiting list on the releases that offer it, and the feature-off path on those that do not.
- **Deliberate gap:** no tests against real GitHub; the link's target is hive's responsibility, and the end-to-end layer asserts Forager opens exactly the link hive gave.

Success metrics:
- At least 80% of tasks waiting on a Forager contributor get a response within 24 hours, measured from hive's records — **Manual — captured in the implementation test plan** (read from hive's wait start and answer records, filtered to contributors registered through Forager).
- Every release passes the keyboard-only and Orca screen-reader pass with no blocking issue — **Manual — captured in the implementation test plan** (the new "Needs you" section and the notification's action are added to core's pass); the automated accessibility check and keyboard traversal in the interface tests are the **Behavioural test** part.

Manual reviews:
- Desktop notification with its "Open on GitHub" action, checked on Project Bluefin, Ubuntu LTS and Fedora Workstation, including with the window closed — **Manual — captured in the implementation test plan**.
- Plain-language review of the notification texts, the "Needs you" rows and the unavailable-capability note — **Manual — captured in the implementation test plan**.
- Review of the filed hive proposal against the hive change as implemented (command, fields, capability name) before the feature is switched on — **Manual — captured in the implementation test plan**.

## Milestones & Tasks

### Milestone 1: Hive is asked to tell Forager when a task needs you

**What changes**: No change a contributor sees yet. The hive change this feature depends on is written up in Forager core's proposal format and filed with hive: a contributor-scoped list of tasks waiting on the contributor, reached through hivectl, with the fake hub able to script such tasks and hive keeping the records the response-time metric needs. It is its own milestone because hive's maintainers need the contract early, while Forager's side is built against it.

**Validation point**: The proposal is filed with hive, linked from the proposal index, and states the contract, the capability name and Forager's fallback.

#### - [ ] Task: Write the waiting-list hive change proposal
**Id:** 37403c2c-587d-4c33-8b01-4752cc9b9089
**Repo:** forager
**Depends on:** none
**Execution:** agent

Write the proposal for hive's "tasks waiting on a contributor" change in the same format as Forager core's other hive proposals, and add it to their index. It states the contract Forager relies on (a contributor-scoped list reached through hivectl, its fields, its capability), the fake hub's scripted waiting items, the records hive keeps for the response-time metric, and Forager's fallback until it lands.

*Technical detail:* [context.md#task-write-the-waiting-list-hive-change-proposal](./context.md#task-write-the-waiting-list-hive-change-proposal)

**Acceptance criteria**:
- [ ] The proposal can be filed with hive as it stands, without reading Forager's code, and names the hive code that already knows who must act.
- [ ] It covers the hivectl command and capability, every field Forager reads, removal once answered, the fake hub fixture and the metric records.

#### - [ ] Task: File the waiting-list proposal with hive
**Id:** 43027c6f-c727-4b86-b653-0c442e07185b
**Repo:** forager
**Depends on:**
- 37403c2c-587d-4c33-8b01-4752cc9b9089 — Write the waiting-list hive change proposal
**Execution:** human — action outside the repo: filing an issue or RFC in hivecommons/hive

File the proposal with hive and link the resulting issue from it, and ask the design document's owner to fold the plan's row-level note into the hive-change table.

*Technical detail:* [context.md#task-file-the-waiting-list-proposal-with-hive](./context.md#task-file-the-waiting-list-proposal-with-hive)

**Acceptance criteria**:
- [ ] The proposal links to its hive issue.

### Milestone 2: Forager tells you when a task needs you

**What changes**: When one of the contributor's tasks is waiting on them for a question or a review, Forager raises a desktop notification saying what is needed, with an action that opens the question or review on GitHub, and the Simple View lists the task under "Needs you" until it is answered, with the tray and window title showing that something needs attention. On a hive or hivectl that cannot provide the list, Forager says so plainly and everything else keeps working.

**Validation point**: With a hive and hivectl offering the list (or recorded output from them), a waiting task produces one notification, opens on GitHub from the notification and from the Simple View, stays listed until answered, and passes the interface accessibility checks.

#### - [ ] Task: Waiting list in the state model and hive client
**Id:** 3ef6440f-3a89-4f2c-aab5-03228ac5c2ac
**Repo:** forager
**Depends on:** none
**Execution:** agent

Add the waiting-item types, the capability flag, the two new reasons and the open-item command to core's state model and protocol, and the hive client's read of the waiting list through hivectl with its fake and recorded outputs. Also add the single link check that only lets `https` links on the hive's GitHub host through.

*Technical detail:* [context.md#task-waiting-list-in-the-state-model-and-hive-client](./context.md#task-waiting-list-in-the-state-model-and-hive-client)

**Acceptance criteria**:
- [ ] Waiting items are read from current, older and newer hivectl output; an older hivectl without the list is reported as the feature being unavailable.
- [ ] A link to any host other than the hive's GitHub host, or not over `https`, is refused.
- [ ] A window and service on different protocol versions still refuse each other plainly.

#### - [ ] Task: Needs-you watcher and notifications
**Id:** 96de0689-cd29-4f97-91f8-94d6a21e0d35
**Repo:** forager
**Depends on:**
- 3ef6440f-3a89-4f2c-aab5-03228ac5c2ac — Waiting list in the state model and hive client
**Execution:** agent

Add the service's watcher that checks the waiting list on its schedule, notifies each new item once (with a summary for several), remembers notified items across restarts, keeps items until hive drops them, and opens an item's link from the notification action or a window request. The tray and window title show needs-attention while anything waits.

*Technical detail:* [context.md#task-needs-you-watcher-and-notifications](./context.md#task-needs-you-watcher-and-notifications)

**Acceptance criteria**:
- [ ] A new waiting task produces exactly one desktop notification saying what is needed, also after the service restarts.
- [ ] Acting on the notification opens the question or review on GitHub, with the window closed or open.
- [ ] The task stays shown as waiting until hive stops listing it, and a failed check does not clear it.
- [ ] Without the capability, no check runs and the reason says this hive cannot tell Forager when a task needs you.

#### - [ ] Task: Needs-you section in the Simple View
**Id:** 2006951a-7c5c-486a-9c37-70575211c3cd
**Repo:** forager
**Depends on:**
- 3ef6440f-3a89-4f2c-aab5-03228ac5c2ac — Waiting list in the state model and hive client
**Execution:** agent

Add the "Needs you" section to the Simple View as in the plan's mock-up: one row per waiting task with its kind, hive, item, what is needed, how long it has waited and an "Open on GitHub" button, plus the note shown when the hive cannot provide the list.

*Technical detail:* [context.md#task-needs-you-section-in-the-simple-view](./context.md#task-needs-you-section-in-the-simple-view)

**Acceptance criteria**:
- [ ] Each waiting task shows what is needed and can be opened on GitHub by keyboard alone.
- [ ] A newly waiting task is announced to screen readers, and the automated accessibility check passes.

### Milestone 3: Proven end to end against hive

**What changes**: No new behaviour; the end-to-end suite now proves the acceptance criterion on every pull request with the real hivectl and relay against hive's fake hub, and the scheduled run covers hive releases with and without the list.

**Validation point**: The new end-to-end scenarios pass on a pull request, and fail if the notification, the GitHub link or the answered-item removal breaks.

#### - [ ] Task: End-to-end needs-you scenarios
**Id:** f6799cba-572c-4200-a54b-ce54295daa44
**Repo:** forager
**Depends on:**
- 96de0689-cd29-4f97-91f8-94d6a21e0d35 — Needs-you watcher and notifications
- 2006951a-7c5c-486a-9c37-70575211c3cd — Needs-you section in the Simple View
- 43027c6f-c727-4b86-b653-0c442e07185b — File the waiting-list proposal with hive
**Execution:** agent

Add end-to-end scenarios that script a waiting task in hive's fake hub and follow it from notification to opening on GitHub to answered, plus a hive without the capability, and include the list in the scheduled compatibility run. They can only run once hive ships the change and its fixture.

*Technical detail:* [context.md#task-end-to-end-needs-you-scenarios](./context.md#task-end-to-end-needs-you-scenarios)

**Acceptance criteria**:
- [ ] On every pull request, a scripted waiting task raises one notification, opens the right GitHub link, shows as waiting, and disappears once answered.
- [ ] Against a hive without the capability, the plain note shows and no notification is raised.

## Open Questions

- **Will hive accept the waiting-list change, and in what shape?** Depends on hive's maintainers. Where it lands with a different command or field names, adapt the hive client and recorded fixtures. If hive offers the list only over HTTP with a credential Forager would have to hold, or declines it, STOP and ask the user: the design gives no other route that keeps credentials out of Forager.
- **Do the reference desktops deliver the notification's action to the Flatpak service?** Depends on each desktop's notification server and portal version (GNOME on Bluefin, Ubuntu LTS and Fedora Workstation). If the action is not delivered on one of them, keep the notification text and the Simple View button as the way to act, and STOP and ask the user before adding any further permission or workaround.

## Out of Scope

- Implementing the hive change itself: this plan writes and files the proposal; hive's maintainers build it in hivecommons/hive.
- Answering a question or review inside Forager: Forager opens it on GitHub; replying happens there.
- An agent waiting for input in its terminal pane: not a needs-you item here, since it has no GitHub link; core reports the relay's state.
- Expired GitHub or Claude Code logins: already notified by Forager core.
- Reminders for tasks that stay waiting, notification preferences or quiet hours beyond what the desktop provides: not in the spec; a later spec may add them.
- A push stream from hive instead of checking every few minutes: a later hive change if latency matters.
- Waiting tasks across several hives at once: the watcher runs per joined hive, and joining more than one hive comes with `20261216175747-d26dc98f-forager-several-hives`.
- From the spec's non-goals: running or administering a hive, replacing hivectl or the relay, changing how hives schedule work, BOINC compatibility, managing another machine, installing a container runtime or AI tool, other Linux packages, self-updating, and usage telemetry.
