---
created_date: "2026-12-16"
document_status: final
closed_date: "2026-12-16"
---

# Plan: 20261216175747-d26dc98f-forager-several-hives

<!-- Metadata -->
<!-- Created: 2026-12-16T19:06:52Z -->
<!-- Commit: ebbc3a24211f4abd8cb6ae8e6b17629e71f1a654 -->
<!-- Branch: hive-session/43be56f3b6e1 -->
<!-- Repository: hivecommons/forager -->

## Overview

Lets a Forager contributor work for more than one hive: join further hives on a hub with the same GitHub sign-in and a fresh consent for each, choose which of a hive's repositories they work on, give each hive a share of their tasks, and leave a hive cleanly by finishing or handing back its task first. It extends Forager core's single-hive app without changing its shape, keeping every fact about joined hives in hive's own profiles through hivectl, so the command-line tools and Forager always agree. Contributors who support several open-source projects benefit, and so do the hives, which get a fair, predictable share of donated AI time.

## Conventions

No project conventions apply to this feature: the forager knowledge base holds no conventions. The binding rules come from the spec's constraints, the referenced design `design:forager/decisions-and-research.md`, the core plan `20261216171142-5c47cf1c-forager`, and two looked-up knowledge entries written during this plan's discovery (`architecture/hive-repository-scope-enforcement.md`, `gotchas/hive-unknown-commons-strategy.md`).

## Architecture & Design Decisions

This spec extends Forager core (plan `20261216171142-5c47cf1c-forager`) without changing its shape, and is built to the settled design in `design:forager/decisions-and-research.md`: the BOINC "Account manager" and "Resource share" rows and decision 11 (one sign-in serves a hub's hives; consent again on joining another hive). All work lands in the forager repository. The service stays the only part that talks to hive and the only owner of policy; the window gains a **Hives** screen; the core library gains a list of joined hives in place of core's single hive. Every fact about a joined hive (membership, enabled or disabled, repository selection, share) stays in hive's profiles and is read and changed only through hivectl, so the CLI, terminal UI and Forager always show the same hives. Forager keeps core's single relay, which serves every joined hive; several relays are the next spec's.

Joining another hive reuses core's join flow from the hub's listing. Because the GitHub sign-in is per machine and registering with a hive sends only the username, a second hive on the same hub needs no new sign-in. Consent is asked **before** hivectl is told to join, because hivectl cannot add a hive disabled and signals the running relay at once. A hive that turns up in hive's profiles without a Forager consent record (joined with the CLI or terminal UI) is disabled through hivectl and shown as "consent needed"; if a task for it is already running, Forager hands it back. Forager never sets a hub to enrol new hives on its own.

Repository choice uses what hive v6 already enforces: Forager edits the hive's selection with `hivectl hives repos`, and the relay declines out-of-scope offers and takes no work from a hive that cannot enforce a selection (knowledge entry `architecture/hive-repository-scope-enforcement.md`). A new hive starts with hive's unrestricted selection, which every hive supports; Forager turns it into an explicit list only when the contributor narrows it, and says so plainly when that hive cannot enforce one. Leaving is a short, resumable sequence the service owns, shown below: disable the hive (so it takes nothing new), finish or hand back the running task as the contributor chose, remove the hive through hivectl, then drop Forager's consent record. A "leaving" marker in Forager's settings lets the sequence finish after a quit or crash.

![Leaving a hive](images/leave-hive-flow.svg)

Sharing work is the one piece hive cannot do today: its relay chooses the next hive by rank (`ranked`, `spread`, `neediest`), not by the contributor's numbers. Choosing between hives is relay logic, so it is proposed to hive as a new change rather than imitated: a share number on each hive profile and a `shares` strategy in which the relay asks next the hive with work whose tasks taken, divided by its share, is lowest. Forager sets shares and the strategy through hivectl and enables share editing only when both hivectl and the running relay advertise the capability, because an older relay silently runs `ranked` for a strategy it does not know (knowledge entry `gotchas/hive-unknown-commons-strategy.md`). Without it, Forager leaves hive's strategy alone and says work is not split by share. This beats steering the relay by switching hives on and off between tasks, which would copy relay logic, flicker shared state the CLI shows, and clash with the contributor's own disable choices; evidence for every rejected option is in `research.md#alternatives-considered-and-rejected`.

![Hives screen mock-up](images/hives-screen-mockup.svg)

## Component Breakdown

All components are core's (plan `20261216171142-5c47cf1c-forager`), extended; nothing new is added except the Hives screen and two hive change proposals. Hive's hivectl, relay and public API are used as they are, plus the proposed share change.

- **Core library (changed).** The state snapshot holds a list of joined hives instead of one, each with its hub, enabled or disabled, consent state, repository selection summary, share and readiness, and the reason catalogue gains the several-hives reasons (consent needed for a hive, leaving, repository choice not enforceable, shares unavailable). The local protocol gains the commands the Hives screen sends. Still no interface and no direct access to hive.
- **Hive client (changed).** Gains the hivectl calls for listing joined hives with their selections and shares, editing a repository selection, disabling, enabling and removing a hive, and setting shares and the strategy, plus the public repositories endpoint for a hive. Detects two new capabilities: hive-side repository scope (from relay status) and share support (from hivectl and the relay). Remains the only code that talks to hive.
- **Service (changed).** Owns the several-hives policy: consent before any join, disabling hives found without consent (and handing back a task already running for one), the resumable leave sequence, applying repository choices and shares through the hive client, and turning per-hive readiness into reasons. Keeps one relay for all joined hives and keeps core's pause, hand-back and quota rules unchanged.
- **Hives screen (new, in the window).** Lists joined hives with each one's state, repository choice, share and resulting portion of tasks, and offers Join another hive, Repositories, Share and Leave, as the mock-up shows. Reached from the Simple View; holds no policy and renders only what the service streams. Keyboard-operable with state changes announced, like every core screen.
- **Consent and join screens (changed).** Core's hive chooser and consent statement are reused for a second and later hive, with hives already joined marked and no sign-in step when the machine is signed in.
- **Forager settings (changed).** Consent records already exist per hive and tool; gains a "leaving" marker per hive so a leave survives a restart. Still holds no tokens and no copy of hive's profiles (repositories and shares live in hive's profiles).
- **Hive change proposals (changed).** Adds a proposal for share support (profile share numbers, a `shares` strategy in the relay, capability advertised by hivectl and relay) and extends core's fake-hub proposal so the fixture can serve two hives on one hub with repositories and repository scope.
- **End-to-end tests (changed).** Core's suite gains two-hive scenarios against the fake hub.

## Data Structures & Interfaces

Extensions to core's contracts (plan `20261216171142-5c47cf1c-forager`, Data Structures & Interfaces); everything not named here is unchanged.

- **`ForagerState` (changed)** — `hive: Option<HiveRef>` becomes `hives: [JoinedHive]`; the current task already names its hive. The window renders the Hives screen from this list alone.
  ```
  JoinedHive { name, hub, display_name, enabled: bool, consent: Given|Needed,
               leaving: Option<LeaveChoice>, repos: RepoChoice, share: Option<ShareView>,
               readiness: Ready|Disabled|ScopePending|ScopeUnsupported|NoWork|Other(code) }
  RepoChoice  = All | Selected{chosen: u32, of: u32}
  ShareView   { share: u32, portion_percent: u8 }   // share ÷ total of enabled hives' shares
  LeaveChoice = Finish | HandBack
  ```
- **`Reason` (new codes)** — `HiveConsentNeeded{hive}`, `LeavingHive{hive, choice}`, `RepoChoiceUnenforceable{hive}` (the hive lacks repository scope; it gives no work while a selection is set), `SharesUnavailable` (hivectl or relay lacks share support; work is split by hive's own strategy), `NoRepositoriesChosen{hive}`. Codes are what tests assert, as in core.
- **`Capabilities` (new fields)** — `repo_scope: per hive bool` (from relay status readiness) and `shares: bool` (true only when hivectl **and** the running relay both advertise share support).
- **Local protocol (new commands)**
  ```
  LeaveHive{hive, choice: Finish|HandBack} | SetRepos{hive, change: All|Only[repo_id]}
  | SetShare{hive, share: u32} | ListHiveRepos{hive}
  Event: HiveRepos{hive, repos: [RepoOption{id, name, chosen}]}
  ```
  `JoinHive` and `GiveConsent` are core's, reused for each further hive; joining is refused by the service until consent for that hive and tool is recorded.
- **`Hive` trait (new methods)**
  ```
  fn hives() -> [HiveProfileView{name, hub, enabled, selection, share?}]
  fn hive_repositories(hive) -> [RepoOption]          // public GET /api/contribute/repositories
  fn set_repos(hive, RepoChange); fn disable(hive); fn enable(hive); fn remove(hive)
  fn set_share(hive, u32); fn set_strategy_shares()
  ```
  `RepoChange` maps to one `hivectl hives repos` operation per call; `HiveProfileView` mirrors hivectl's machine-readable listing and never carries tokens.
- **Forager settings (changed)** — adds `leaving: {hive -> LeaveChoice}` beside core's consent records; removing a hive deletes both its consent and its leaving entry.
- **Hive change contract: shares (proposed)** — a positive integer `share` on each hive profile (default 100, as BOINC), settable with hivectl and shown in its machine-readable listings; a `shares` Commons strategy in which the relay, between tasks, asks the enabled hive with selected work whose tasks taken (counted since shares last changed) divided by its share is lowest, falling through when it has no work; a `shares` capability advertised by both hivectl and the relay.

## Implementation Detail

- **From one hive to a list, in one move.** Core's single `hive` field becomes a list across the state, protocol, service and window at once, so no code path keeps a "the hive" assumption; the current task's own hive is what Simple View shows. Core's tests that joined one hive keep passing as the one-element case.
- **Hive's profiles are the only record of membership, repositories and shares.** The service re-reads them through the hive client after every change it makes and whenever relay status or hivectl's listing changes, so edits made with the CLI or terminal UI appear in Forager and vice versa. Forager's own settings add only what hive has no place for: consent and the leaving marker.
- **A reconciler for consent.** On every refresh, the service compares joined hives with its consent records: an enabled hive without consent is disabled through hivectl and, if a task for it is running, handed back. This is a pure policy function over the state, unit-tested like core's other rules.
- **Leaving as a small resumable state machine.** Disable, then wait for the task to end or hand it back, then remove, then forget consent; each step is idempotent and the leaving marker is written first, so a restart resumes at the right step and a hive is never left half-removed or removed with a task still held.
- **Repository edits as a sequence of single hivectl operations.** A choice in the window becomes the minimum list of `hives repos` operations (snapshot first when moving away from "all", then includes or excludes); the result is read back rather than assumed.
- **Capability-gated features, as in core.** Share editing appears only when the shares capability is present on both hivectl and the relay; repository narrowing warns before saving when the hive cannot enforce it. Both follow core's "missing capability → stated fallback with a reason" pattern.
- **No new process or network paths.** Every new hive interaction goes through core's hive client; the window gains a screen but no logic.

## Dependencies

- **Design documents this plan was built on:** `forager/decisions-and-research.md` from the `design` design source — the BOINC mapping (account manager, resource share), decision 11 (one sign-in per hub, consent on each new hive) and the hive-change table. This plan needs one row added to that table (below); the design document is not edited here.
- **Forager core, plan `20261216171142-5c47cf1c-forager` — must land first.** Provides the workspace, service, window, hive client, state, protocol, consent records, join flow, hand-back verb, fake-hub end-to-end layer and the hive change proposals this plan extends. No changes to its decisions.
- **hivecommons/hive v6 hivectl and relay — used as they are** for hubs, joining, `hives disable/enable/remove`, repository selections and repository-scope enforcement (hives must advertise `repo_scope_v1` for a narrowed choice to give work).
- **hivecommons/hive — needs one new change (added to the design table during epic planning): share support.** Row-level note for the "Hive changes Forager depends on" table: *"Per-hive share numbers on profiles and a `shares` relay strategy that picks the next hive by tasks taken divided by share, advertised as a capability by hivectl and the relay | Sharing work between several hives by the contributor's numbers | Several hives."* Until it lands, share editing is unavailable and the share acceptance criterion cannot pass.
- **hivecommons/hive — core's listed changes, with one extension.** Machine-readable output from commands that change things now also covers `hives repos`, `hives remove`, `hives disable/enable` and setting shares; the fake-hub fixture must serve two hives on one hub, each with repositories and repository scope. Both are added to core's existing proposals.
- **Upstream specs:** epic `20261216171142-5c47cf1c-forager`; this spec depends only on core. Specs `20261216175747-75bced83-forager-working-hours-and-relay-limits` and `20261216175747-27f203a2-forager-snooze-and-fine-grained-controls` build on the hive list and per-hive state introduced here.

## Testing Approach

Core's three layers and conventions apply unchanged (Rust tests in the core library against the fake hive client and recorded hivectl outputs; interface tests with an automated accessibility check per screen; end-to-end tests on every pull request with the real hivectl and relay against hive's fake hub; a scheduled run against the oldest and newest supported hive releases). This plan adds cases to each.

- **Unit tests (most coverage: the service's several-hives policy).** The consent reconciler disables any enabled hive without consent and hands back a task already running for it; joining is refused before consent; the leave sequence resumes correctly from each step after a restart and never removes a hive while a task for it is held; a repository choice becomes the right minimal list of hivectl operations; share editing is offered only when both hivectl and the relay report share support; every new idle cause yields its reason. The hive client is tested on recorded outputs for hives listings with selections and shares, older hivectl without shares, and relays reporting `scope-unsupported`.
- **Interface tests.** The Hives screen and the second-hive join path, driven against a scripted service: keyboard-only through join, repositories, share and both leave choices, an automated accessibility check, and announcements of consent-needed and left-hive changes.
- **End-to-end tests on every pull request (two hives on hive's fake hub).** These carry the spec's acceptance criteria: joining a second hive on the same hub asks for no GitHub sign-in; no task for it is taken before consent; after narrowing repositories, every task taken for that hive is from a chosen repository; with two hives with open work and shares set, over 20 tasks each hive's portion is within 10 percentage points of its share divided by the total; leaving with a task in progress finishes or hands back as chosen, after which the hive is no longer joined and the fake hub sends it no work from this machine and holds no task for the contributor. The share scenario needs the hive share change and is skipped, with its reason, against a hive without it.
- **Scheduled compatibility run.** Adds the two-hive scenarios against real hive releases, expecting `SharesUnavailable` and `RepoChoiceUnenforceable` on releases without those capabilities.
- **Deliberate gap:** no Forager test of how a hive assigns work between contributors (a spec non-goal); the share strategy's own correctness is hive's to test, and Forager checks only the observed portions end to end.

Success metrics:
- Zero tasks left held past a hold limit or lease after a pause or quit — **Behavioural test**: core's end-to-end assertions now also run with two hives joined and after each leave choice, asserting the fake hub holds no task for the contributor; the hive-records check after release is **Manual — captured in the implementation test plan**.
- Every release passes the keyboard-only and Orca screen-reader pass — **Manual — captured in the implementation test plan** (now including the Hives screen and second-hive join).

Manual reviews:
- Orca and keyboard-only pass over the Hives screen, repository choice, share setting and leave dialog on Project Bluefin, Ubuntu LTS and Fedora Workstation — **Manual — captured in the implementation test plan**.
- Plain-language review of the new reason texts and the leave dialog wording — **Manual — captured in the implementation test plan**.

## Milestones & Tasks

### Milestone 1: Join more than one hive

**What changes**: A contributor who already works for one hive can open a Hives screen, see the hives they have joined, and join another hive from the same hub without signing in to GitHub again. Forager shows the consent statement for the new hive first and takes no task for it until it is confirmed; a hive joined some other way (with hive's own command-line tools) is held back the same way until consent is given. The one relay then works for all joined hives, using hive's current way of choosing between them. The hive change Forager needs for sharing work is written up for hive.

**Validation point**: Against hive's fake hub with two hives, a tester joins the second hive with no GitHub prompt, sees no task for it until consent, and sees both hives on the Hives screen and in hivectl's listing.

#### - [ ] Task: Write the share proposal and extend core's proposals
**Id:** 4e5ca5c3-6999-4553-8499-8f1527023821
**Repo:** forager
**Depends on:** none
**Execution:** agent

Write the hive change proposal for share support (a share number per hive profile and a relay strategy that splits tasks by share, advertised as a capability), and extend two of core's proposals: machine-readable output for the hivectl commands this spec changes, and a fake hub that serves two hives with repositories. Record the new row for the design document's hive-change table.

*Technical detail:* [context.md#task-write-the-share-proposal-and-extend-cores-proposals](./context.md#task-write-the-share-proposal-and-extend-cores-proposals)

**Acceptance criteria**:
- [ ] The share proposal states the contract Forager relies on, why, and Forager's behaviour until it lands, and can be filed without reading Forager's code.
- [ ] Core's machine-readable-output and fake-hub proposals cover what this spec needs.
- [ ] The design document's hive-change table has a "Several hives" row for share support.

#### - [ ] Task: File the share proposal with hive
**Id:** 0bfd52e7-ebcc-48a3-b065-6a7c2b1700d6
**Repo:** forager
**Depends on:**
- 4e5ca5c3-6999-4553-8499-8f1527023821 — Write the share proposal and extend core's proposals
**Execution:** human — action outside the repo: filing an issue or RFC in hivecommons/hive

File the share proposal and the two extensions with hive, and link the resulting issues from the proposals.

*Technical detail:* [context.md#task-file-the-share-proposal-with-hive](./context.md#task-file-the-share-proposal-with-hive)

**Acceptance criteria**:
- [ ] The share proposal and both extensions link to their hive issues.

#### - [ ] Task: Several hives in the state, protocol and hive client
**Id:** 3782556b-71f0-4968-b075-3faf99a83454
**Repo:** forager
**Depends on:** none
**Execution:** agent

Turn core's single joined hive into a list across the state, the local protocol and the service, add the new reason codes, and give the hive client the calls this spec needs (listing hives with selections and shares, a hive's repositories, disable, enable, remove, repository edits, shares) with capability detection for repository scope and shares. Builds on Forager core, which must have landed.

*Technical detail:* [context.md#task-several-hives-in-the-state-protocol-and-hive-client](./context.md#task-several-hives-in-the-state-protocol-and-hive-client)

**Acceptance criteria**:
- [ ] Two hives joined with hivectl appear in Forager's state with their own readiness, and core's one-hive behaviour is unchanged.
- [ ] Share support is reported only when both hivectl and the running relay advertise it.
- [ ] No token appears in any new command line, log line or error.

#### - [ ] Task: Join further hives with consent
**Id:** 8c1640ed-4a5e-4318-b3dc-531f75d680f7
**Repo:** forager
**Depends on:**
- 3782556b-71f0-4968-b075-3faf99a83454 — Several hives in the state, protocol and hive client
**Execution:** agent

Reuse core's hive chooser and consent statement to join another hive on the same hub, asking consent before hivectl joins and no GitHub sign-in when the machine is signed in. Add the consent reconciler: a joined hive without Forager consent is disabled through hivectl until consent is given, and a task already running for it is handed back.

*Technical detail:* [context.md#task-join-further-hives-with-consent](./context.md#task-join-further-hives-with-consent)

**Acceptance criteria**:
- [ ] Joining a second hive on the same hub asks for no GitHub sign-in.
- [ ] No task for a newly joined hive is taken until its consent statement is confirmed, whether it was joined in Forager or with hive's own tools.
- [ ] Forager never turns on a hub's automatic enrolment of new hives.

#### - [ ] Task: Hives screen
**Id:** dfdbb9a7-b304-4239-aadf-372625797583
**Repo:** forager
**Depends on:**
- 8c1640ed-4a5e-4318-b3dc-531f75d680f7 — Join further hives with consent
**Execution:** agent

Build the Hives screen from the plan's mock-up, reached from the Simple View: each joined hive with its state, repository choice and share, the consent-needed state, and the entry points for joining, repositories, share and leaving. Fully keyboard-operable, with changes announced.

*Technical detail:* [context.md#task-hives-screen](./context.md#task-hives-screen)

**Acceptance criteria**:
- [ ] Every joined hive is listed with its state, and a hive needing consent says so and offers the consent statement.
- [ ] Every control on the screen is reachable by keyboard, labelled, and passes the automated accessibility check.

### Milestone 2: Choose repositories and leave a hive

**What changes**: For each joined hive the contributor can choose which repositories they work on, and every task taken for that hive comes from one of them; where a hive cannot enforce a choice, Forager says so before it is saved. The contributor can leave a hive: if a task for it is running, they choose to finish it or hand it back, and afterwards the hive is no longer joined and gets no more work from this machine, even if Forager is closed or restarted half way.

**Validation point**: Against hive's fake hub with two hives, tasks come only from chosen repositories, and after each leave choice the hive is gone from Forager and hivectl and the fake hub holds no task for the contributor.

#### - [ ] Task: Choose repositories
**Id:** be261c3e-e53d-4b8b-840c-717eb44d7999
**Repo:** forager
**Depends on:**
- dfdbb9a7-b304-4239-aadf-372625797583 — Hives screen
**Execution:** agent

Let the contributor choose a hive's repositories from the hive's public list, saving the choice through hivectl so hive's relay enforces it, and show the result read back from hive. Where the hive cannot enforce a choice, say so before saving.

*Technical detail:* [context.md#task-choose-repositories](./context.md#task-choose-repositories)

**Acceptance criteria**:
- [ ] After limiting a hive to chosen repositories, every task taken for that hive is from one of them.
- [ ] A choice made in Forager shows in hivectl, and one made with hivectl shows in Forager.
- [ ] A hive that cannot enforce a choice is named with the reason before the choice is saved.

#### - [ ] Task: Leave a hive
**Id:** ed8f004d-85fb-48c4-ba7e-8c00a6dba6e4
**Repo:** forager
**Depends on:**
- dfdbb9a7-b304-4239-aadf-372625797583 — Hives screen
**Execution:** agent

Implement leaving as in the plan's flow: stop new work from the hive, finish or hand back its running task as the contributor chooses, remove the hive through hivectl, then forget its consent. The sequence resumes after a quit or crash.

*Technical detail:* [context.md#task-leave-a-hive](./context.md#task-leave-a-hive)

**Acceptance criteria**:
- [ ] Leaving with a task in progress asks finish or hand back, does it, and then the hive no longer appears as joined and gets no further work from this machine.
- [ ] Quitting or killing Forager part-way through a leave finishes the leave on restart, and no task is left held.
- [ ] Rejoining a hive that was left asks for consent again.

### Milestone 3: Share work between hives

**What changes**: Once hive supports shares, the contributor gives each hive a share number and sees the portion of tasks each will get; the relay then splits tasks between hives with work in that proportion. Against a hive without share support, Forager says work is not split by share rather than pretending it is.

**Validation point**: With two hives with open work and shares set, over 20 tasks each hive's portion is within 10 percentage points of its share divided by the total; against a hive without share support, the reason is shown and share editing is unavailable.

#### - [ ] Task: Share work between hives
**Id:** 56629b98-472e-4207-857b-76609df99b6f
**Repo:** forager
**Depends on:**
- dfdbb9a7-b304-4239-aadf-372625797583 — Hives screen
**Execution:** agent

Let the contributor set a share number per hive and show each hive's resulting portion, saving shares and the share strategy through hivectl when hive supports it. Without support, show that work is not split by share and offer no share editing.

*Technical detail:* [context.md#task-share-work-between-hives](./context.md#task-share-work-between-hives)

**Acceptance criteria**:
- [ ] Shares set in Forager appear in hivectl, and each hive's shown portion is its share divided by the total.
- [ ] Against a hive or relay without share support, the reason is shown and shares cannot be edited.

#### - [ ] Task: Two-hive end-to-end scenarios
**Id:** 600ebd55-1729-4958-abf9-b53d1ac3065e
**Repo:** forager
**Depends on:**
- be261c3e-e53d-4b8b-840c-717eb44d7999 — Choose repositories
- ed8f004d-85fb-48c4-ba7e-8c00a6dba6e4 — Leave a hive
- 56629b98-472e-4207-857b-76609df99b6f — Share work between hives
**Execution:** agent

Add the two-hive scenarios from the plan's Testing Approach to core's end-to-end suite against hive's fake hub, and to the scheduled run against real hive releases.

*Technical detail:* [context.md#task-two-hive-end-to-end-scenarios](./context.md#task-two-hive-end-to-end-scenarios)

**Acceptance criteria**:
- [ ] Every two-hive scenario in the Testing Approach runs on each pull request.
- [ ] With shares set, over 20 tasks each hive's portion is within 10 percentage points of its share divided by the total, when hive supports shares.
- [ ] The suite fails if any task is left held after a leave, pause or quit with two hives joined.

## Open Questions

- **Will hive accept share support, and in what shape?** Depends on hive's maintainers. If it lands in a different shape (another field name, strategy name or counting window), adapt the hive client and the shares task. If hive refuses it, STOP and ask the user: no fallback meets the spec's share criterion, and Forager must not imitate the relay's choice of hive.
- **Will hive's fake hub serve two hives with repositories and repository scope?** Depends on the extension to core's fake-hub proposal. If hive declines, STOP and ask the user before building a Forager-side fake (the design rejects copying hive's protocol).

## Out of Scope

- Implementing share support in hive: this plan writes the proposal; hive's maintainers implement it in hivecommons/hive.
- Anything Forager core already plans (sign-in, the first join, pause, quit, the quota reserve, the release pipeline): plan `20261216171142-5c47cf1c-forager`.
- Several relays, working hours, idle and battery rules, and per-hive overrides of these: `20261216175747-75bced83-forager-working-hours-and-relay-limits`.
- Pausing, snoozing or "no new tasks" for one hive (beyond the disable step inside leaving): `20261216175747-27f203a2-forager-snooze-and-fine-grained-controls`.
- Per-hive statistics and the achieved portion of tasks over time: `20261216175747-e4fb451b-forager-advanced-view-and-statistics`.
- Joining hives on more than one hub in one flow, and following a hub so new hives enrol automatically: not requested; Forager leaves hub follow policies off.
- From the spec's non-goals: running or administering a hive, replacing hivectl or the relay, changing how a hive schedules or assigns work, BOINC compatibility, managing another machine, installing a container runtime or AI tool, other Linux packages, self-updating, and usage telemetry.
