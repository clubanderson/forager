---
created_date: "2026-12-16"
document_status: final
closed_date: "2026-12-16"
---

# Plan: 20261216175747-9f4a5ebb-forager-spending-caps-and-local-models

<!-- Metadata -->
<!-- Created: 2026-12-16T19:07:42Z -->
<!-- Commit: ebbc3a24211f4abd8cb6ae8e6b17629e71f1a654 -->
<!-- Branch: hive-session/43be56f3b6e1 -->
<!-- Repository: hivecommons/forager -->

## Overview

Spending caps and local models extend Forager core so that contributors can lend AI capacity that is not subscription quota. Pay-per-use contributors set a daily and a monthly spending cap in US dollars, which Forager checks between tasks using each task's cost as hive reports it. Contributors with capable hardware can lend a model served on their own computer, offered only to hives whose model rules accept it. Both keep the spec's promise that Forager stops when a limit is reached or cannot be measured, and the hive changes they need are written up as proposals for hive.

## Conventions

No project conventions apply to this feature: the forager knowledge base holds no conventions or glossary entries yet. The binding rules come instead from the spec's constraints, the referenced design document `design:forager/decisions-and-research.md`, and the Forager core plan this plan extends.

## Architecture & Design Decisions

This spec extends Forager core's plan (`20261216171142-5c47cf1c-forager`) inside the same Rust and Tauri 2 program in the forager repository, built to `design:forager/decisions-and-research.md` (decision 4, "a budget per AI tool, by how it is paid for"). Core's single quota reserve becomes one **budget** per AI tool, of three kinds: **subscription** (core's quota reserve, unchanged), **pay per use** (a daily and a monthly spending cap in US dollars) and **local model** (no quota or money, so only the contributor's working hours and idle rules limit it). The service still owns every limit (decision 1) and the window only shows and edits them. The service still reaches hive only through hivectl and hive's public API (decision 2). It gains two abilities there: reading each finished task's cost, and starting a relay that uses a model served on the contributor's machine.

Spending caps are checked between tasks, as the flow below shows. Hive works out each task's cost from the token counts the relay reports, and Forager never prices tasks itself. The service counts each cost into its own spending ledger and lets the relay take one more task only when the day's and the month's spending are both below their caps. A task whose cost hive cannot state counts as unmeasurable, so work stops with "spending unknown". This follows the spec's rule that Forager stops when it is unsure. Because the relay asks for its next task as soon as one ends, the gate is closed while a task runs: the service uses hivectl's one-task permit where hive offers it, and otherwise sets core's "no new tasks" as soon as a task is assigned and lifts it only after the check. A reached cap shows "spending cap reached" and lifts by itself at local midnight, or on the 1st of the month for the monthly cap. A running task is never stopped part-way (the design leaves a hard stop for later), so the last task can go a little over its cap, and the window says so.

![Spending-cap gate between tasks](images/spending-cap-gate-flow.svg)

A local model is lent as Claude Code pointed at a model server on the contributor's machine. This is hive's existing `litellm` backend, run in hive's contributor container. The model server's address stays local and is never sent to a hive. The service finds the server at an address the contributor confirms (Ollama's address by default) and lists its models. It then asks each hive's model check (core's `check_model`) about that backend and model, and offers the local model only for the hives that answer "accepted". A hive that refuses, or cannot answer, is not offered it. The relay is a named hive relay with its own backend, model and endpoint. It reaches the model without host networking, so the relay's container isolation is not weakened, and a feasibility spike proves the route before anything is built on it. The budget-kind screen and the Simple View additions are in the mock-up below.

![Budget screen and Simple View additions](images/budget-screen-mockup.svg)

This beats the alternatives. A Forager price table would copy logic hive keeps on purpose, billing APIs would need extra credentials, and feeding caps into the relay's quota guard would move Forager's policy into hive. The chosen design keeps every figure in hive's hands and every limit in Forager's service, and it reuses core's verbs and model check. Its new dependencies on hive are small, each with a fallback or a stop. The rejected options and their evidence are in `research.md#alternatives-considered-and-rejected`.

## Component Breakdown

Every component below belongs to Forager core's plan and is extended here; the only new ones are the spending ledger and the local model finder, both inside the core library.

- **Budget policy (changed, in the service).** Core's quota-reserve rule becomes a per-tool budget with three kinds. Subscription keeps core's reserve. Pay per use adds the daily and monthly caps and the between-task gate. Local model needs no quota reading. The rule that a tool whose budget cannot be measured never starts still holds for every kind. These are pure functions over the state, and the service runs them before each task.
- **Spending ledger (new, core library).** Owns the record of each counted task: its tool, hive, task, cost and time. It also owns the day and month totals in local time, and when each cap resets. It lives in Forager's own data directory, never in hive's files, and holds no tokens. The budget policy reads it, and the window shows its totals.
- **Hive client (changed).** Gains a read of each finished task's cost from hivectl's machine-readable relay output, a one-task permit where hivectl offers it, and starting a named relay with a local model endpoint. Each of these is a capability with its documented fallback or refusal. Core's model check is reused, unchanged, for local models.
- **Local model finder (new, core library).** Checks that a model server answers at the address the contributor confirmed (Ollama's address by default) and lists its models. It talks only to that address and sends it nothing but the listing request. It does not install, start or benchmark a model server.
- **Service relay supervision (changed).** Runs the gate for pay-per-use tools. It closes the gate when a task is assigned, reads the cost when the task ends, counts it, and opens the gate again only below both caps. It resumes by itself when a cap resets, and it starts a local-model relay through the hive client.
- **State model and reasons (changed).** `ForagerState` gains the budget and spending view for each tool. New reason codes are spending cap reached (daily or monthly), spending unknown, local model server unavailable and local model not accepted, each in plain language.
- **Window (changed).** Adds a budget screen for each AI tool, where the contributor picks how the tool is paid for, sets the caps, or chooses a local model server and model. Hives that accept the local model are listed apart from those that refuse it. The Simple View gains a line for today's and this month's spending against the caps. Everything is keyboard-operable and labelled for screen readers, as core's screens are.
- **Hive change proposals (extended).** Adds proposals for this spec's hive changes, each with its contract and fallback, in the same set core starts.
- **End-to-end suite (extended).** Adds spending-cap and local-model scenarios against hive's fake hub and fake AI tool.

## Data Structures & Interfaces

All types extend Forager core's plan (`ForagerState`, `Reason`, `Capabilities`, the local protocol, the `Hive` trait and Forager settings); nothing in core is removed.

- **`Budget`** — how one AI tool is paid for and limited, stored in Forager's settings per tool; replaces core's single reserve.
  ```
  Budget = Subscription{ reserve_percent }
         | PayPerUse{ daily_cap_usd: Option<Money>, monthly_cap_usd: Option<Money> }   // at least one set
         | LocalModel{ endpoint: LocalEndpoint, model: String }
  ```
- **`SpendEntry` and the spending ledger** — one counted task, appended when its cost is known; the ledger sums them per local day and month. Kept in Forager's data directory, never in hive's files; holds no tokens.
  ```
  SpendEntry { tool, hive, task_id, cost: Money, ended_at }
  Spending   { today: Money, this_month: Money, day_resets_at, month_resets_at }
  ```
- **`TaskCost`** — what the hive client returns for a finished task, mirroring hive's versioned machine-readable output; `Unknown` carries hive's reason (no usage reported, no price for the model).
  ```
  TaskCost = Known{ task_id, usd: Money } | Unknown{ task_id, why }
  ```
- **`BudgetView`** — added to `ForagerState` per tool: the kind, the caps, `Spending`, whether the gate is open, and for a local model the hives that accept and refuse it.
- **New `Reason` codes** — `SpendingCapReached{period: Daily|Monthly, resets_at}`, `SpendingUnknown`, `LocalModelServerUnavailable`, `LocalModelNotAccepted{hive}`; plain-language text as core's catalogue.
- **New `Capabilities`** — `task_cost` (per-task cost in relay output), `one_task_permit`, `local_model_endpoint`, `budget_declaration`. Missing `task_cost` makes pay per use unavailable; missing `one_task_permit` falls back to closing the gate on assignment; missing `local_model_endpoint` makes local models unavailable.
- **Hive client additions** — the only new boundary calls.
  ```
  fn task_cost(relay, task_id) -> TaskCost
  fn relay_permit_one(relay)                                   // when one_task_permit is present
  fn relay_add_local(hive, relay_name, endpoint, model)        // named relay, backend litellm
  ```
  `check_model(hive, tool, model, effort)` from core is called with the `litellm` backend and the local model name.
- **Local model finder** — `fn list_models(endpoint) -> Result<[String], Unavailable>` over the model server's listing endpoint, local addresses only.
- **Local protocol commands** — `SetBudget{tool, budget}` replaces core's `SetReserve{percent}` (a subscription budget carries the reserve); `ProbeLocalModels{endpoint}` returns the models found and each hive's answer.

## Implementation Detail

- **Core's patterns are followed, not replaced.** The policy stays as pure functions over `ForagerState`, every hive call stays behind the hive client and its fake, and every idle cause is a `Reason` from one catalogue. A developer who knows core finds budgets where the reserve used to be, and spending where quota is shown.
- **The budget becomes a tagged kind per tool.** Each place that used to read core's single reserve now matches on the tool's budget kind, so a later AI tool, such as Codex with an API key from the more-AI-tools spec, joins by choosing a kind and needs no new policy. This is the main change to core's code shape.
- **The gate is a small state machine inside the relay supervision.** Its states are open, task running, waiting for cost, and closed (with the cap or the unknown cost as the reason). Its inputs are relay status, the hive-reported cost, the clock for resets and the contributor's changes to caps. Every transition is a pure function, so the tests drive it with a fake clock and a fake hive. Raising a cap or a reset reopens the gate, while lowering a cap below today's spending closes it at once.
- **The spending ledger is append-only, with derived totals.** Entries are only ever added, and the totals are recomputed from them, so a crash cannot lose a cost or count one twice. The task id keeps entries unique. On start, the service reads back the cost of any task that ended while it was not running.
- **Capability-gated features, as core does it.** Pay per use is offered only when hive reports task costs, the one-task permit is used when present (otherwise the gate closes on assignment), and the local model is offered only when hivectl can configure its endpoint. Each missing capability shows its reason instead of failing quietly.
- **The local model is a hive relay, not a Forager feature.** Forager only finds the server, lists its models, asks each hive and passes the choice to hivectl. Hive launches and confines the relay. Forager does not set the relay's networking, and no Forager setting can grant host networking.
- **Accessibility as in core.** The budget screen and the spending line use semantic controls and visible focus. Cap changes and "spending cap reached" are announced through core's live region.

## Dependencies

- **Design documents this plan was built on:** `forager/decisions-and-research.md` from the `design` design source — decision 4 (a budget per AI tool by how it is paid for; caps checked between tasks; local models only where model rules accept them), decisions 1, 2, 8 and 9, and the hive-change table.
- **Forager core plan `20261216171142-5c47cf1c-forager` (must land first).** It provides the service, window, state model, reasons, hive client (`check_model`, relay start, drain and resume), settings, Simple View, Flatpak and the end-to-end suite against hive's fake hub. This plan changes core's quota reserve into a per-tool budget and extends the rest. No other spec in the epic is needed; working hours and idle rules, which also limit local models, come from `20261216175747-75bced83-forager-working-hours-and-relay-limits` when it lands.
- **hivecommons/hive — the existing design-table row "Hive showing the contributor each task's cost" (needed by this spec).** The contract Forager needs: each finished task's cost in US dollars, or "unknown" with hive's reason, in hivectl's versioned machine-readable relay output, available as soon as the task ends, using the contributor's own credentials. Hive's published fake hub must report a scripted cost too. Without it, pay per use is not offered.
- **hivecommons/hive — row-level notes for changes added to the design document's table during epic planning** (needed by "Spending caps and local models"; to be added to the table through the design workflow, not by this plan):
    - *A hivectl input to give a named relay a model server on the contributor's machine, which the relay reaches from its container without host networking.* Local models need it, because today only hive's terminal setup recipe sets the endpoint, and pi and omp use host networking. There is no fallback: local models are not offered without it.
    - *A budget declaration for a relay, so a pay-per-use relay that Forager caps, or a local-model relay, is not held for lacking a quota reading.* Core's change "Holding work by default when no quota reading is available" would otherwise stall both. Fallback: none for local models; a pay-per-use tool with a hive quota reading (such as a codex API key) works without it.
    - *A one-task permit: hivectl exposing the relay's existing new-task cap (`HIVE_MAX_NEW_TASKS`) on start and letting a running relay take one more task.* Fallback: Forager closes the gate with "no new tasks" as soon as a task is assigned.
- **hive's contributor container image and `litellm` backend** — Claude Code pointed at a local Anthropic-compatible endpoint; used as-is.
- **A local model server the contributor installs** (for example Ollama, llama.cpp or vLLM) with a tool-capable model — detected, never installed or started by Forager (spec non-goal).
- **Claude Code with an Anthropic API key** — the pay-per-use tool available at this point; other pay-per-use tools come with `20261216175747-d6fbd0fa-forager-more-ai-tools` and use the same budget kind.
- **Flatpak permissions** — no new permission: the network access core already takes covers the local model server's address. The permissions document is re-checked.

## Testing Approach

The tests fit into core's three layers: Rust unit and integration tests with the fake hive client, interface tests with an automated accessibility check, and end-to-end tests against hive's published fake hub and fake AI tool. No new test framework is added.

- **Unit tests (most coverage: the budget policy, the gate and the ledger).** Driven by a fake clock and a fake hive. They check these points:
    - No task is admitted once today's or this month's spending reaches its cap.
    - A task whose cost is unknown, or never arrives, stops work with "spending unknown".
    - The gate is closed whenever a task is running, in both the permit mode and the close-on-assignment fallback.
    - Rework counts like any other task.
    - Work resumes at local midnight and on the 1st of the month, including across daylight-saving changes and month ends.
    - Raising a cap reopens the gate, and lowering one below today's spending closes it.
    - A restart neither loses a cost nor counts one twice.
    - A pay-per-use budget with no cap, or with no task-cost capability, never starts.
    - A local-model budget needs no quota reading.
  The hive client is tested on recorded hivectl output: known, unknown and missing cost, older and newer versions, and a missing capability. The local model finder is tested against a stub server that is answering, not answering, or returning no models.
- **Interface tests.** These drive the budget screen and the Simple View spending line against a scripted service. They cover choosing each budget kind, cap validation, the "spending cap reached" and "spending unknown" states, and the local model offered for an accepting hive but not for a refusing or silent one. Each screen gets an automated accessibility check and a keyboard-only pass.
- **End-to-end tests on every pull request.** These run the real service, hivectl and relay against hive's fake hub, with the fake AI tool reporting scripted costs:
    - The cap is reached after a scripted run of tasks: no new task starts and the reason is shown, then work resumes when the fake clock resets the day.
    - The fake hub reports an unknown cost, and work stops.
    - A fake local model server and two hives, one accepting and one refusing the model: the option is offered only for the first, and a task completes there through the `litellm` relay in its container.

  These are the load-bearing guarantees. The suite fails if any task starts while a cap is reached or the spending is unknown, and it asserts that no relay runs with host networking.
- **Deliberate gaps.** There is no test against a live paid provider or a real local model in CI: the fake AI tool and stub server stand in for them, and the manual checks below cover the real ones. Mid-task overrun is not tested as a failure, because caps are checked between tasks.

Success metrics:
- Zero tasks started while a contributor's limit was reached or could not be measured — **Behavioural test** in the unit and end-to-end layers (cap reached, cost unknown, no task-cost capability), plus the moderated user studies (**Manual — captured in the implementation test plan**).
- Every release passes the keyboard-only and Orca screen-reader pass with no blocking issue — **Manual — captured in the implementation test plan** (the budget screen and spending line are added to core's pass).

Manual reviews:
- A tester with a real local model (for example Ollama with a tool-capable model) on a reference desktop completes a task for a hive whose model rules accept it, and the model is not offered for a hive that refuses it — **Manual — captured in the implementation test plan**.
- A tester with a real Anthropic API key and a low daily cap sees work stop at the cap with "spending cap reached" and resume the next day, and the spending shown matches hive's per-task costs — **Manual — captured in the implementation test plan**.
- Plain-language review of the budget screen, the cap overrun note and the new reason texts — **Manual — captured in the implementation test plan**.
- Credential review: no API key, model server credential or token appears in the window, logs or diagnostics after the budget and local-model flows (core's credential scan also runs) — **Manual — captured in the implementation test plan**.

## Milestones & Tasks

### Milestone 1: Pay-per-use contributors cap their daily and monthly spending

**What changes**: A contributor who pays for Claude Code per use (with an API key) tells Forager how it is paid for and sets a daily cap, a monthly cap or both, in US dollars. Forager then shows today's and this month's spending against the caps and checks them before every task. Once a cap is reached, no new task starts and the window says "spending cap reached" and when work will resume. If hive cannot say what a task cost, Forager stops and says so rather than guess. Work resumes by itself when the cap resets at local midnight or on the 1st of the month. The hive changes this spec needs are written up for hive.

**Validation point**: Against hive's fake hub with scripted task costs, the end-to-end suite shows that no task starts once a cap is reached or a cost is unknown, and that work resumes after the reset. The budget screen passes the automated accessibility and keyboard checks.

#### - [ ] Task: Write the spending and local-model hive change proposals
**Id:** cfdaa7cb-376a-4fde-bea7-bab91a72f0a5
**Repo:** forager
**Depends on:** none
**Execution:** agent

Add proposals to the hive-change set core starts. They cover each task's cost shown to the contributor, a local model endpoint for a named relay reached without host networking, a budget declaration so capped and local relays are not held for lacking a quota reading, and a one-task permit. Each states the contract Forager relies on and its fallback or refusal.

*Technical detail:* [context.md#task-write-the-spending-and-local-model-hive-change-proposals](./context.md#task-write-the-spending-and-local-model-hive-change-proposals)

**Acceptance criteria**:
- [ ] Every hive change in this plan's Dependencies has a proposal with its contract and fallback, which can be filed as it stands.
- [ ] The proposals index marks the three changes added to the design document's table during epic planning, so they can be added to it.

#### - [ ] Task: File the spending and local-model hive proposals with hive
**Id:** 14ceedfb-7159-49cf-9489-9f47c3f04b5d
**Repo:** forager
**Depends on:**
- cfdaa7cb-376a-4fde-bea7-bab91a72f0a5 — Write the spending and local-model hive change proposals
**Execution:** human — action outside the repo: filing issues or RFCs in hivecommons/hive

File each new proposal with hive and link the resulting issue from the proposal.

*Technical detail:* [context.md#task-file-the-spending-and-local-model-hive-proposals-with-hive](./context.md#task-file-the-spending-and-local-model-hive-proposals-with-hive)

**Acceptance criteria**:
- [ ] Each of this plan's proposals links to its hive issue.

#### - [ ] Task: Per-tool budgets and spending ledger
**Id:** c2d6f7ae-052b-40e3-b1f0-d0b0b6bd8789
**Repo:** forager
**Depends on:** none
**Execution:** agent

Replace core's single quota reserve with a budget for each AI tool: subscription, pay per use with daily and monthly caps, or local model. Add the spending ledger with its local-day and local-month totals and reset times, and add the new reasons and state fields. All of this is pure policy, tested with a fake clock.

*Technical detail:* [context.md#task-per-tool-budgets-and-spending-ledger](./context.md#task-per-tool-budgets-and-spending-ledger)

**Acceptance criteria**:
- [ ] A subscription budget behaves exactly as core's quota reserve did.
- [ ] Spending totals are right across midnight, month ends, daylight-saving changes and a restart, and no cost is counted twice.
- [ ] A pay-per-use budget without a cap, or a tool whose budget cannot be measured, is never admitted.

#### - [ ] Task: Read task costs through the hive client
**Id:** f12a8b57-2bb8-47ee-aabd-a612741d00fd
**Repo:** forager
**Depends on:**
- c2d6f7ae-052b-40e3-b1f0-d0b0b6bd8789 — Per-tool budgets and spending ledger
**Execution:** agent

Teach the hive client to read each finished task's cost from hivectl's machine-readable relay output. It also detects the task-cost and one-task-permit capabilities and uses the permit where hive offers it. A cost hive cannot state comes back as unknown with hive's reason, never as zero.

*Technical detail:* [context.md#task-read-task-costs-through-the-hive-client](./context.md#task-read-task-costs-through-the-hive-client)

**Acceptance criteria**:
- [ ] Known, unknown and missing costs are each reported correctly from recorded hive output.
- [ ] Without the task-cost capability, pay per use is reported as unavailable with its reason.

#### - [ ] Task: Spending-cap gate in the service
**Id:** d7c0f22a-cf85-44d6-9c95-1ead02004155
**Repo:** forager
**Depends on:**
- f12a8b57-2bb8-47ee-aabd-a612741d00fd — Read task costs through the hive client
**Execution:** agent

Run the gate from the plan's flow for pay-per-use tools. It admits one task, keeps the relay from taking another while that task runs, counts the task's cost when it ends, and opens again only below both caps. When a cap is reached or a cost is unknown, it stops with the reason, and it resumes by itself when the cap resets or is raised.

*Technical detail:* [context.md#task-spending-cap-gate-in-the-service](./context.md#task-spending-cap-gate-in-the-service)

**Acceptance criteria**:
- [ ] Once a cap is reached, no new task starts, rework included, and "spending cap reached" says when work resumes.
- [ ] A task with an unknown cost stops work with "spending unknown".
- [ ] Work resumes after the daily or monthly reset, or when the cap is raised above the spending.

#### - [ ] Task: Budget screen and spending in the Simple View
**Id:** db1469ca-1242-4c03-b083-0e7a94f59ac7
**Repo:** forager
**Depends on:**
- d7c0f22a-cf85-44d6-9c95-1ead02004155 — Spending-cap gate in the service
**Execution:** agent

Build the budget screen from the plan's mock-up, where the contributor chooses how Claude Code is paid for and sets the caps, and add the spending line to the Simple View. It explains that caps are checked between tasks, so one task can go a little over.

*Technical detail:* [context.md#task-budget-screen-and-spending-in-the-simple-view](./context.md#task-budget-screen-and-spending-in-the-simple-view)

**Acceptance criteria**:
- [ ] A contributor can set, change and clear each cap by keyboard alone, and invalid amounts are explained.
- [ ] The Simple View shows today's and this month's spending against the caps, and screen readers announce "spending cap reached".

#### - [ ] Task: Spending-cap end-to-end scenarios
**Id:** 4e43d5a7-db5b-4631-b4d5-7fa89e384e28
**Repo:** forager
**Depends on:**
- db1469ca-1242-4c03-b083-0e7a94f59ac7 — Budget screen and spending in the Simple View
**Execution:** agent

Add the spending-cap scenarios from the Testing Approach to core's end-to-end suite. They run the real service, hivectl and relay against hive's fake hub, with scripted task costs.

*Technical detail:* [context.md#task-spending-cap-end-to-end-scenarios](./context.md#task-spending-cap-end-to-end-scenarios)

**Acceptance criteria**:
- [ ] The suite fails if any task starts while a cap is reached or a cost is unknown.
- [ ] The suite shows work resuming after a reset, on every pull request.

### Milestone 2: Contributors lend a local model to hives that accept it

**What changes**: A contributor with a model server on their own computer, such as Ollama, chooses it in Forager. Forager finds the server, lists its models, and shows which hives accept the chosen model and which refuse it. The local model is offered only for the accepting hives. Tasks then run through Claude Code against that model, inside hive's usual container, without spending quota or money.

**Validation point**: In the end-to-end suite, a task completes through a stub local model for an accepting hive, and the option is absent for a refusing hive. A tester with a real local model completes a task on a reference desktop (manual check).

#### - [ ] Task: Local model route spike
**Id:** 92c0d1b1-7839-42f0-8039-8b8f14abdf19
**Repo:** forager
**Depends on:** none
**Execution:** agent

Before building on it, prove that hive's contributor container running Claude Code through the `litellm` backend can reach a model server on the contributor's own computer, without host networking, with rootless podman and with docker on the reference desktops. Record the route, or stop and ask if only host networking works.

*Technical detail:* [context.md#task-local-model-route-spike](./context.md#task-local-model-route-spike)

**Acceptance criteria**:
- [ ] The finding is recorded in the repository: the route that works, its limits, and the model servers tried.
- [ ] A Claude Code task runs against a local model through the route without host networking, or the spike reports that it cannot.

#### - [ ] Task: Local model discovery and relay
**Id:** da93ecd8-fe73-4c63-b5f8-f1ae8a023b41
**Repo:** forager
**Depends on:**
- 92c0d1b1-7839-42f0-8039-8b8f14abdf19 — Local model route spike
- c2d6f7ae-052b-40e3-b1f0-d0b0b6bd8789 — Per-tool budgets and spending ledger
**Execution:** agent

Add the local model finder, which checks a confirmed address and lists its models. It asks each hive's model check about the chosen model, and through hivectl it starts a named relay that uses the model. A hive that refuses, or cannot answer, is not offered the model, and a local-model budget needs no quota reading.

*Technical detail:* [context.md#task-local-model-discovery-and-relay](./context.md#task-local-model-discovery-and-relay)

**Acceptance criteria**:
- [ ] The local model is offered for a hive whose model rules accept it and not for one that refuses it or cannot answer.
- [ ] A missing model server, or hivectl without the endpoint capability, shows its reason and starts nothing.
- [ ] The model server's address is never sent to a hive.

#### - [ ] Task: Local model choice in the window and end-to-end
**Id:** b99cea67-25d0-4cac-8c74-aa91d232da9c
**Repo:** forager
**Depends on:**
- da93ecd8-fe73-4c63-b5f8-f1ae8a023b41 — Local model discovery and relay
- 4e43d5a7-db5b-4631-b4d5-7fa89e384e28 — Spending-cap end-to-end scenarios
**Execution:** agent

Add the local-model part of the budget screen, with the server address, the model and the accepting and refusing hives. Add the local-model end-to-end scenario: a stub model server, one accepting hive and one refusing hive.

*Technical detail:* [context.md#task-local-model-choice-in-the-window-and-end-to-end](./context.md#task-local-model-choice-in-the-window-and-end-to-end)

**Acceptance criteria**:
- [ ] A contributor can choose a local model by keyboard alone and sees which hives accept it.
- [ ] End to end, a task completes through the local model for the accepting hive, the option is absent for the refusing one, and no relay runs with host networking.

## Open Questions

- **Can hive's contributor container reach a model server on the contributor's computer without host networking?** This depends on rootless podman's and docker's host-loopback routes on the reference desktops, and the local model route spike finds out. If only host networking works, STOP and ask the user: the spec forbids weakening the relay's container isolation.
- **Will hive expose each task's cost to the contributor in the shape proposed, and soon after the task ends?** This depends on hive's maintainers. If the cost comes only in aggregate, only through a dashboard session, or long after the task, STOP and ask the user: the caps cannot then be measured between tasks.
- **Does hive's "no new tasks" (drain) also refuse rework the hub pushes?** This depends on how hive implements core's drain proposal; the relay's existing new-task cap does not count rework. If drain lets rework in and hive offers no permit that covers it, STOP and ask the user.
- **Does Claude Code complete hive tasks against common local models?** This depends on the model's tool use through the server's Anthropic-compatible API, and the spike and the manual local-model check show it. If no widely available local model completes a simple task, STOP and ask the user before building the local-model screens.

## Out of Scope

- Implementing the hive changes themselves: this plan writes the proposals, and hive's maintainers implement them in hivecommons/hive. (The three new rows were added to the design document's hive-change table during epic planning.)
- A hard stop that ends a running task when a cap is reached: the design leaves this optional and for later, so caps are checked between tasks only.
- Predicting a task's cost before admitting it, and spending caps in currencies other than US dollars.
- Counting spending made outside Forager with the same key, or reading a provider's billing account.
- Installing, starting, updating or benchmarking a local model server or model: Forager detects one and explains what is missing (spec non-goal on installing AI tools).
- Local models through other agent tools (goose, pi, omp, opencode) and on macOS or Windows: `20261216175747-d6fbd0fa-forager-more-ai-tools`, `20261216175747-3d7e6f47-forager-macos`, `20261216175747-b3f6c72e-forager-windows`.
- Working hours and idle rules, the only limits on a local model: `20261216175747-75bced83-forager-working-hours-and-relay-limits`.
- Pay-per-use tools other than Claude Code with an API key: `20261216175747-d6fbd0fa-forager-more-ai-tools`, which uses this plan's budget kinds.
- Spending history beyond today's and this month's totals: `20261216175747-e4fb451b-forager-advanced-view-and-statistics`.
- From the spec's non-goals: running or administering a hive, replacing hivectl or the relay, changing how hives schedule work, BOINC compatibility, managing another machine, other Linux packages, self-updating, and usage telemetry.
