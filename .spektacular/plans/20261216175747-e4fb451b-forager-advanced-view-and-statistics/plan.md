---
created_date: "2026-12-16"
document_status: final
closed_date: "2026-12-16"
---

# Plan: 20261216175747-e4fb451b-forager-advanced-view-and-statistics

<!-- Metadata -->
<!-- Created: 2026-12-16T19:06:07Z -->
<!-- Commit: ebbc3a24211f4abd8cb6ae8e6b17629e71f1a654 -->
<!-- Branch: hive-session/43be56f3b6e1 -->
<!-- Repository: hivecommons/forager -->

## Overview

Forager's Advanced View: a second view in the Forager window, beside the Simple View, with tabs for hives, tasks, relays, statistics and the event log. It gives contributors who want detail the history of what their relays did and their standing on each hive (tasks completed, pull requests opened and merged, trust tier and what the next tier takes, and leaderboard rank), matching what the hive itself reports. This plan extends Forager core's service, hive client and window, and writes the one hive change it needs, statistics readable with contributor credentials, as a proposal for hive. Spec: `20261216175747-e4fb451b-forager-advanced-view-and-statistics`.

## Conventions

No project conventions apply to this feature: the forager knowledge base holds no convention or glossary entries yet. The binding rules come from the spec's constraints, the referenced design document `design:forager/decisions-and-research.md` and the rules Forager core's plan established (single hive boundary in the service, tokens only inside hivectl, capability-gated features with stated fallbacks, accessibility checks on every screen).

## Architecture & Design Decisions

The Advanced View is a second view inside core's window, built on the settled design in `design:forager/decisions-and-research.md` (BOINC's Advanced View: hives, tasks, relays, statistics and an event log) and on Forager core's architecture, unchanged: the service is still the only part that talks to hive, and the window still holds no policy. All work lands in the `forager` repository. The window gains a Simple/Advanced switch (remembered in Forager's settings) and an accessible tab list with five panels. The hives, relays and current-task panels render from core's streamed `ForagerState`, extended with one entry per joined hive and per relay; history and statistics, which are large and change rarely, are fetched from the service on request over the local protocol and cached there, not pushed in every state update.

![Advanced View with the statistics tab and the event log](images/advanced-view-mockup.svg)

The event log and the tasks tab's recent tasks come from hive's own record of what the relay did, read through hivectl: `hivectl hives audit`, in machine-readable form, already returns each finished attempt (hive, repository, issue, outcome, time) and lifecycle events such as a pull request opened or a task waiting on a person, redacted by the relay. Forager adds only what hive cannot know, its own actions (pause, resume, hand-back, "no new tasks", quota holds), in a small bounded journal in its data directory, and merges both by time. It never reads hive's files and keeps no copy of hive's history. Command-level audit rows are not shown.

Statistics come from the hive, so they match what the hive reports. Today no payload a contributor credential can read holds pull requests merged, the next tier's requirement and the leaderboard standing together, so the design's hive change "statistics readable with contributor credentials" is written as a concrete proposal: a hive endpoint authenticated by the contributor's registration token, read through a new `hivectl hives stats` command so the credential stays inside hivectl. Forager enables it by capability, as core does for every hive feature; against an older hive it shows the trust tier, tasks completed and standing from the public leaderboard and says in words that the other figures are not available from this hive yet, never a zero. Cached figures show their age, and an unreachable hive never blanks the last figures read.

![Where statistics come from](images/statistics-source-flow.svg)

This beats letting the window call hivectl or hive itself (it would break core's single hive boundary and run with the window closed), streaming history inside the state snapshot (heavy on every change), and computing statistics from local history (local counts are pruned after 90 days and cannot know about merges). Rejected options and their evidence are in `research.md#alternatives-considered-and-rejected`.

## Component Breakdown

Every component below already exists in Forager core's plan; this spec extends them. One new piece, the action journal, is justified because hive has no record of Forager's own actions.

- **Core library (changed).** The state snapshot gains a list of joined hives and of relays (AI tool, model, effort, state, isolation) so the hives and relays tabs render from the stream; new shared types describe event-log entries, recent tasks and statistics; the local protocol gains request and reply messages for history and statistics, and new reason codes cover "statistics not available from this hive" and "history unavailable".
- **Hive client (changed).** Gains three reads behind the existing single boundary: hive's relay history through `hivectl hives audit` with machine-readable output, the contributor's statistics through the proposed `hivectl hives stats`, and the public leaderboard over HTTPS as the statistics fallback. The statistics capability joins core's capability detection; the fake hive client gains recorded outputs for each.
- **Service (changed).** Answers the window's history and statistics requests, merges hive's history with the action journal, caches statistics per hive with their age, and refreshes them after a task finishes. Turns the hive client's answers into entries and figures, and applies Forager's redaction to every free-text field before it leaves the service.
- **Action journal (new, inside the service).** A small, bounded, local record of Forager's own control actions (pause, resume, hand-back, "no new tasks", quota holds and their reasons), with no personal data or secrets. Written by the service as it acts; read only to build the event log.
- **Window (changed).** Gains the Simple/Advanced switch and the Advanced View: an accessible tab list with hives, tasks, relays, statistics and event-log panels, each with an empty state and a plain-language error state, as the architecture mock-up shows. Holds no policy; everything comes from the service.
- **Hive change proposals (changed).** Gains the statistics proposal (endpoint on contributor credentials plus `hivectl hives stats`), and adds `hivectl hives audit` to core's versioned machine-readable output proposal.
- **Test suites and credential scan (changed).** Interface, end-to-end and scan coverage extended to the new tabs, as the Testing Approach sets out.

## Data Structures & Interfaces

All types extend Forager core's (`ForagerState`, `Reason`, `Capabilities`, the local protocol and the `Hive` trait); none of core's existing fields change meaning.

- **`ForagerState` additions** — the per-hive and per-relay lists the hives and relays tabs render. Core's single `hive` and `relay` stay as the Simple View's focus.
  ```
  ForagerState { …core fields…,
                 hives:  [HiveView{ name, hub, enabled, state: Reason?, open_work: u32? }],
                 relays: [RelayView{ id, hive, ai_tool, model, effort, state, isolation, task: TaskView? }] }
  ```
- **`EventEntry`** — one line of the event log: either an attempt or lifecycle event from hive's history, or one of Forager's own actions. Times are UTC and shown in local time.
  ```
  EventEntry { at, source: Relay|Forager, hive?, repository?, item?: IssueOrPr{number, url?},
               kind: TaskFinished|TaskAssigned|PrOpened|WaitingOnYou|Revoked|Declined
                   | Paused|Resumed|HandedBack|NoNewTasks|QuotaHold|QuotaHoldEnded,
               outcome?: Completed|Failed|Cancelled|OutsideSelection, detail?: Reason }
  ```
- **`RecentTask`** — one row of the tasks tab: hive, repository, issue or pull request, started and ended times, outcome, AI tool and model. Built from the same history as the event log.
- **`Statistics`** — one hive's figures for the contributor, each optional so a missing figure is never a zero, with where they came from and when.
  ```
  Statistics { hive, source: Hive|PublicLeaderboard, read_at, stale: bool,
               tasks_completed?, prs_opened?, prs_merged?,
               tier?: TierView{ name, allows: [text], next?: NextTier{ name, requirement: text, progress?: (done, needed) } },
               standing?: (rank, of) , missing: [figure] }
  ```
- **Local protocol additions** — request and reply messages; the protocol version (one whole number) rises by one so an older window is told plainly.
  ```
  Command: GetEventLog{since?, before?, limit} | GetRecentTasks{limit} | GetStatistics{hive, refresh: bool}
         | SetView{Simple|Advanced}
  Event:   EventLog([EventEntry], more: bool) | RecentTasks([RecentTask]) | Statistics(Statistics)
  ```
- **`Hive` trait additions** — the only new boundary calls.
  ```
  fn relay_history(since?, limit) -> [HistoryRow]          // hivectl hives audit, machine-readable
  fn contributor_stats(hive) -> ContributorStats            // proposed hivectl hives stats
  fn public_leaderboard(hive) -> [LeaderboardRow]           // public GET, no credentials, no redirects
  ```
  `Capabilities` gains `contributor_stats` and `audit_json_version`; `Reason` gains `StatisticsUnavailable{figure}` and `HistoryUnavailable`.
- **Action journal record** — `{at, action, hive?, reason_code}` as one JSON line per action in Forager's data directory, capped by count and age; no task content, no tokens, no usernames.
- **Proposed hive contract (for the statistics proposal)** — `hivectl hives stats <hive>`, in machine-readable form, returning `{tasks_completed, prs_opened, prs_merged, tier{name, allows[], next{name, requirement, progress{done, needed}}?}, standing{rank, of}, as_of}`, backed by a hive endpoint that accepts the contributor's registration token and answers only for that contributor.
- **Forager settings addition** — the last view chosen (Simple or Advanced).

## Implementation Detail

- **Follows core's patterns throughout.** Every new hive read goes behind core's `Hive` trait with a fake for unit tests and recorded fixtures for older, current and newer hivectl output; unknown fields are ignored, missing required fields raise `FeatureMissing`. Every new screen follows core's interface-test and accessibility-check pattern. No new process launch or network call exists outside the hive client.
- **A new request/reply shape on the local protocol.** Core's protocol is commands plus a pushed state stream; this plan adds the first query messages, answered only to the asking window. The service serves them from a cache, so opening the Advanced View never blocks on hive; a slow or failed read returns the cached answer with its age, or a `Reason`.
- **History is a merge, not a store.** The service asks hivectl for hive's history for the requested time window, reads its own action journal for the same window, maps both to `EventEntry`, and merges by time. Mapping hive's row kinds to entry kinds is one table, so a new row kind hive adds shows as a generic "relay event" rather than breaking the log.
- **Statistics are capability-gated, with a named fallback.** Exactly as core treats the paused state: with the statistics capability, the hive's own figures are shown; without it, the public leaderboard fills what it can and every other figure carries `StatisticsUnavailable`, which the window renders as words, never as zero.
- **Redaction at the service edge.** Hive already redacts its history; the service still passes every free-text field (reasons, URLs, repository names) through core's redaction before it leaves the service, so the credential scan's guarantee covers the new screens without depending on hive.
- **The tab pattern is built once.** The window gains one accessible tab-list component (arrow keys between tabs, Tab into the panel, the selected tab announced) and one table component with sortable, labelled columns, reused by the tasks, relays and event-log panels and by later specs.
- **Several hives from the start.** Hives, relays and statistics are lists keyed by hive, so the view works with core's one hive now and with the several-hives spec without reshaping.

## Dependencies

- **Design documents this plan was built on:** `forager/decisions-and-research.md` from the `design` design source — the BOINC mapping (Advanced View tabs, statistics, event log), the version-compatibility rules and the hive-change row "Statistics readable with contributor credentials" this plan turns into a proposal. **Row-level note for that table:** the row should also name a `hivectl hives stats` command (so the credential stays in hivectl) and the figures it must return (pull requests opened and merged, tier with next-tier requirement, standing), and the "Forager core" row on versioned machine-readable output should include `hivectl hives audit`. This plan does not edit the design document; the orchestrator or a design revision carries the note.
- **Forager core plan `20261216171142-5c47cf1c-forager`** — must land first: the workspace, service, local protocol, `ForagerState`, hive client with capability detection, window, Simple View, pause and quota policy (which the action journal records), interface, end-to-end and credential-scan suites. Extended here, not changed in meaning.
- **hivecommons/hive: `hivectl hives audit` with machine-readable output** — exists in hive v6 and needs no new feature; needs to be covered by core's versioned-output proposal so its shape is stable.
- **hivecommons/hive: statistics readable with contributor credentials** — **needs a hive change** (endpoint on the registration token plus `hivectl hives stats` command). Not needed to start: Forager ships the public-leaderboard fallback until it lands; the "statistics match the hive" acceptance criterion is fully met only against a hive that has it.
- **hivecommons/hive: public `GET /api/leaderboard`** — used as-is for the fallback (rank, tier, tasks completed); no credentials.
- **hivecommons/hive: fake hub fixture (core's hive change)** — must serve the audit history and, once proposed, the statistics endpoint, so the end-to-end tests can check both; extended through this plan's proposal.
- **Spec `20261216175747-d26dc98f-forager-several-hives`** — not required first; this plan's lists are per hive so they fill out when it lands.
- **External libraries** — none new beyond core's (Tauri 2, the Rust toolchain, the interface test runner with its accessibility checker).

## Testing Approach

Uses the three test layers Forager core establishes (Rust unit tests against the fake hive client and recorded fixtures, interface tests with an automated accessibility check and keyboard-only traversal, end-to-end tests against hive's published fake hub and fake AI tool), adding no new layer.

- **Unit tests (most coverage: the service's history merge and statistics).** History from recorded `hivectl hives audit` output, older, current and newer, including an unknown row kind, maps to the right entries; the action journal and hive history merge in time order; the journal stays within its caps. Statistics: with the capability, every figure comes from the hive; without it, tier, tasks completed and standing come from the public leaderboard and every other figure is reported unavailable, never zero; a failed read returns cached figures with their age. Every free-text field leaving the service passes redaction, checked with planted token-shaped strings.
- **Interface tests.** The Simple/Advanced switch, each of the five tabs with data, empty and error states, driven against a scripted service, with the accessibility check on every tab and keyboard-only navigation of the tab list and tables.
- **End-to-end tests on every pull request.** Against the fake hub with the real hivectl and relay: one task completes and another fails, then the event log and tasks tab list both with their hive, repository, outcome and time (the spec's event-log criterion); a pause and resume appear as Forager actions; the statistics tab's figures equal what the fake hub reports for the same contributor, with and without the statistics capability (the spec's statistics criterion); the hives and relays tabs show the joined hive and the relay's AI tool, model, effort and state (the tabs criterion).
- **Load-bearing guarantees:** no figure the hive did not report is shown as a number, and no token or key reaches the new screens.
- **Deliberate gap:** no test against a live hive's statistics; core's scheduled compatibility run against real hive releases covers the hivectl and public-leaderboard shapes.

Success metrics:
- Zero tokens or keys in Forager's logs, diagnostics or screens — **Behavioural test**: core's credential scan is extended to interface snapshots of all five tabs and to the end-to-end logs, with planted tokens in the fake hub's history that must not appear; run in CI and on every release.
- Every release passes the keyboard-only and Orca screen-reader pass with no blocking issue — **Manual — captured in the implementation test plan**.

Manual reviews:
- Orca screen-reader and keyboard-only pass over the Simple/Advanced switch and all five tabs on Project Bluefin, Ubuntu LTS and Fedora Workstation — **Manual — captured in the implementation test plan**.
- Plain-language review of the event-log wording, the "not available from this hive" texts and the trust-tier explanations — **Manual — captured in the implementation test plan**.
- Once a hive offers contributor statistics, a check that the statistics tab matches that hive's dashboard for a real contributor — **Manual — captured in the implementation test plan**.

## Milestones & Tasks

### Milestone 1: See your hives, relays, tasks and what your relays did

**What changes**: A contributor can switch the window from the Simple View to an Advanced View with tabs for hives, tasks, relays, statistics and the event log. The hives tab lists the joined hives and their state; the relays tab shows each relay's AI tool, model, effort and state; the tasks tab shows the current task and recent ones with their outcome; and the event log tells the history of what the relays did, task by task, alongside what Forager itself did (pauses, hand-backs, quota holds). The statistics tab exists but is filled in the next milestone. The statistics change Forager needs from hive is written up and filed in parallel.

**Validation point**: Against hive's fake hub, after one task completes and another fails, the event log and tasks tab list both with hive, repository, outcome and time, and every tab passes the automated accessibility check and keyboard-only navigation.

#### - [ ] Task: Write the contributor statistics hive change proposal
**Id:** f8ab5fdf-28b3-4425-80a3-1c3bde21c7f7
**Repo:** forager
**Depends on:** none
**Execution:** agent

Write the proposal for the design's hive change "statistics readable with contributor credentials": a hive endpoint that answers only for the contributor holding the registration token, read through a new `hivectl hives stats` command, returning tasks completed, pull requests opened and merged, trust tier with what it allows and the next tier's requirement, and leaderboard standing. Also add `hivectl hives audit` to core's versioned-output proposal and the statistics endpoint to the fake-hub proposal.

*Technical detail:* [context.md#task-write-the-contributor-statistics-hive-change-proposal](./context.md#task-write-the-contributor-statistics-hive-change-proposal)

**Acceptance criteria**:
- [ ] The proposal states the contract Forager relies on, why, and Forager's public-leaderboard fallback, and can be filed with hive as it stands.
- [ ] Core's versioned-output and fake-hub proposals cover the relay history and statistics this plan reads.

#### - [ ] Task: File the contributor statistics proposal with hive
**Id:** 5c5510e0-d8c9-413d-b633-ea8a60202b96
**Repo:** forager
**Depends on:**
- f8ab5fdf-28b3-4425-80a3-1c3bde21c7f7 — Write the contributor statistics hive change proposal
**Execution:** human — action outside the repo: filing an issue or RFC in hivecommons/hive

File the statistics proposal with hive, and the additions to the versioned-output and fake-hub proposals if those are already filed, and link the resulting issues from the proposals.

*Technical detail:* [context.md#task-file-the-contributor-statistics-proposal-with-hive](./context.md#task-file-the-contributor-statistics-proposal-with-hive)

**Acceptance criteria**:
- [ ] The statistics proposal links to its hive issue.

#### - [ ] Task: Extend the state, protocol and hive client
**Id:** 3b5740c7-f6d5-407e-97ec-2daf9a742ad2
**Repo:** forager
**Depends on:** none
**Execution:** agent

Add the per-hive and per-relay lists to the state snapshot, the event-log, recent-task and statistics types, the new request and reply messages and reason codes, and the hive client's reads of relay history, contributor statistics and the public leaderboard, with the statistics capability and recorded fixtures. Builds on Forager core's state model and hive client, which must already exist.

*Technical detail:* [context.md#task-extend-the-state-protocol-and-hive-client](./context.md#task-extend-the-state-protocol-and-hive-client)

**Acceptance criteria**:
- [ ] Relay history from older, current and newer hivectl output is read correctly, and an unknown event kind is kept as a generic relay event.
- [ ] A hive without the statistics capability is reported with its fallback, and no read passes a token on a command line or into a log.

#### - [ ] Task: Event log and action journal in the service
**Id:** 6546ebfe-8b6e-4f31-8be7-b714d0a97556
**Repo:** forager
**Depends on:**
- 3b5740c7-f6d5-407e-97ec-2daf9a742ad2 — Extend the state, protocol and hive client
**Execution:** agent

Record Forager's own actions (pause, resume, hand-back, "no new tasks", quota holds) in a bounded local journal, and answer the window's event-log and recent-tasks requests by merging hive's relay history with that journal by time, redacting every free-text field on the way out.

*Technical detail:* [context.md#task-event-log-and-action-journal-in-the-service](./context.md#task-event-log-and-action-journal-in-the-service)

**Acceptance criteria**:
- [ ] After a task completes and another fails, the service's event log lists both with hive, repository, outcome and time, in order, alongside Forager's own actions.
- [ ] The journal never grows past its limits and holds no task content, usernames or secrets.

#### - [ ] Task: Advanced View with hives, relays and tasks tabs
**Id:** 750300db-5290-4052-8646-78b039a58f91
**Repo:** forager
**Depends on:**
- 6546ebfe-8b6e-4f31-8be7-b714d0a97556 — Event log and action journal in the service
**Execution:** agent

Add the Simple/Advanced switch, remembered between sessions, and the Advanced View's accessible tab list and table components, with the hives, relays and tasks panels as in the plan's mock-up, each with empty and error states.

*Technical detail:* [context.md#task-advanced-view-with-hives-relays-and-tasks-tabs](./context.md#task-advanced-view-with-hives-relays-and-tasks-tabs)

**Acceptance criteria**:
- [ ] The Advanced View has tabs for hives, tasks, relays, statistics and the event log, reachable and operable by keyboard alone.
- [ ] The hives tab shows each joined hive and its state, the relays tab each relay's AI tool, model, effort and state, and the tasks tab the current task and recent ones with their outcome.

#### - [ ] Task: Event log tab
**Id:** fa2017ff-783a-45ed-be52-83c587b9c5aa
**Repo:** forager
**Depends on:**
- 750300db-5290-4052-8646-78b039a58f91 — Advanced View with hives, relays and tasks tabs
**Execution:** agent

Build the event-log panel: a time-ordered, labelled table of relay events and Forager's own actions, with hive, repository, event, outcome and time, loading older entries on request and saying plainly when history is unavailable.

*Technical detail:* [context.md#task-event-log-tab](./context.md#task-event-log-tab)

**Acceptance criteria**:
- [ ] A completed task and a failed task each appear with hive, repository, outcome and time, and a pause shows as a Forager action.
- [ ] With no history, the tab says so in words rather than showing an empty table.

### Milestone 2: See your statistics as the hive reports them

**What changes**: The statistics tab shows, for each joined hive, the contributor's tasks completed, pull requests opened and merged, trust tier with what it allows and what it takes to reach the next tier, and their standing on the hive's leaderboard, matching what the hive reports. Against a hive that cannot yet report a figure, the tab shows what the public leaderboard offers and says in words which figures are not available, instead of a zero. The end-to-end and credential checks cover the whole Advanced View.

**Validation point**: Against the fake hub, with and without the statistics capability, the tab's figures equal the hive's own, and the credential scan finds no token in any tab.

#### - [ ] Task: Statistics in the service with a leaderboard fallback
**Id:** 6d8f9828-82c7-4a6a-8de0-e1d404e836d9
**Repo:** forager
**Depends on:**
- 3b5740c7-f6d5-407e-97ec-2daf9a742ad2 — Extend the state, protocol and hive client
- f8ab5fdf-28b3-4425-80a3-1c3bde21c7f7 — Write the contributor statistics hive change proposal
**Execution:** agent

Answer the window's statistics requests per hive: from the hive through hivectl when the capability is present, otherwise from the public leaderboard with every missing figure marked unavailable; cache figures with their age and refresh them after a task finishes, as in the plan's statistics flow.

*Technical detail:* [context.md#task-statistics-in-the-service-with-a-leaderboard-fallback](./context.md#task-statistics-in-the-service-with-a-leaderboard-fallback)

**Acceptance criteria**:
- [ ] With the capability, every figure equals what the hive reports for the same contributor.
- [ ] Without it, tier, tasks completed and standing come from the public leaderboard, and no other figure is ever given as a number.
- [ ] When the hive cannot be reached, the last figures are returned with their age, or a reason when there are none.

#### - [ ] Task: Statistics tab
**Id:** 8cee9d26-acb8-4b51-a089-c6e25d577ca0
**Repo:** forager
**Depends on:**
- 6d8f9828-82c7-4a6a-8de0-e1d404e836d9 — Statistics in the service with a leaderboard fallback
- 750300db-5290-4052-8646-78b039a58f91 — Advanced View with hives, relays and tasks tabs
**Execution:** agent

Build the statistics panel as in the plan's mock-up: per hive, tasks completed, pull requests opened and merged, trust tier with what it allows and the next tier's requirement, and standing, with each figure's age and a plain sentence for any figure the hive cannot report.

*Technical detail:* [context.md#task-statistics-tab](./context.md#task-statistics-tab)

**Acceptance criteria**:
- [ ] Each figure is shown with a label a screen reader announces with its value, and the trust tier says what it allows and what reaching the next tier takes.
- [ ] A figure the hive cannot report reads as a sentence saying so, never as zero.

#### - [ ] Task: End-to-end and credential checks for the Advanced View
**Id:** 18c53ae0-16bb-4f8e-8342-c2092fe0335f
**Repo:** forager
**Depends on:**
- fa2017ff-783a-45ed-be52-83c587b9c5aa — Event log tab
- 8cee9d26-acb8-4b51-a089-c6e25d577ca0 — Statistics tab
**Execution:** agent

Add the Advanced View scenarios to core's end-to-end suite against hive's fake hub, and extend the credential scan to every tab and to planted tokens in the fake hub's history.

*Technical detail:* [context.md#task-end-to-end-and-credential-checks-for-the-advanced-view](./context.md#task-end-to-end-and-credential-checks-for-the-advanced-view)

**Acceptance criteria**:
- [ ] Every end-to-end scenario in the plan's Testing Approach runs on each pull request.
- [ ] The credential scan fails the build when a planted token reaches any tab, log or diagnostics file.

## Open Questions

- **Will hive accept the contributor statistics change, and in what form?** Depends on hive's maintainers. If it lands in a different shape that still keeps the credential inside hivectl, adapt the hive client. If hive refuses it, or offers it only in a way that would have Forager hold or send a token itself, STOP and ask the user: the public-leaderboard fallback cannot show pull requests opened and merged or the next tier's requirement, so the spec's statistics criterion would not be met.
- **Is the machine-readable output of `hivectl hives audit` accepted as versioned output?** Depends on hive's response to the versioned-output proposal. If hive changes the row shape without versioning it, STOP and ask the user before parsing an unversioned format.

## Out of Scope

- Implementing the hive change itself: this plan writes the statistics proposal; hive's maintainers implement it in hivecommons/hive.
- Anything Forager core's plan already covers (the service, local channel, hive client foundations, Simple View, pause and release pipeline); this plan only extends them.
- Joining or leaving several hives and sharing work between them: `20261216175747-d26dc98f-forager-several-hives` (this plan's lists already handle several hives once that lands).
- Controls inside the Advanced View (pause, snooze or stop one hive or one task): `20261216175747-27f203a2-forager-snooze-and-fine-grained-controls`.
- Notifications and a notices tab for tasks waiting on the contributor: `20261216175747-fa85783f-forager-task-needs-you-notifications` (the event log only records "waiting on you" events).
- Showing each task's cost or spending in the statistics: `20261216175747-9f4a5ebb-forager-spending-caps-and-local-models`.
- Command-level audit rows (the `gh` and `git` commands an agent ran) in the event log; contributors can still read them with `hivectl hives audit`.
- Changing hive's audit level or clearing hive's history from Forager.
- Teams, achievements and other leaderboards beyond the contributor's own standing.
- From the spec's non-goals: running or administering a hive, replacing hivectl or the relay, changing how hives schedule work, BOINC compatibility, managing another machine, installing a container runtime or AI tool, other Linux packages, self-updating, and usage telemetry.
