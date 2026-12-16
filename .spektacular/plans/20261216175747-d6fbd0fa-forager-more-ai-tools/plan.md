---
created_date: "2026-12-16"
document_status: final
closed_date: "2026-12-16"
---

# Plan: 20261216175747-d6fbd0fa-forager-more-ai-tools

<!-- Metadata -->
<!-- Created: 2026-12-16T19:11:00Z -->
<!-- Commit: ebbc3a24211f4abd8cb6ae8e6b17629e71f1a654 -->
<!-- Branch: hive-session/43be56f3b6e1 -->
<!-- Repository: hivecommons/forager -->

## Overview

Lets Forager contributors lend Codex, Gemini, Kiro and agy as well as Claude Code. These are the other AI tools whose quota hive can measure. Each tool gets the same terminal-free sign-in, hive-rule checks before starting, expired-login notice and consent on change that Forager core gives Claude Code. This plan extends core's service, hive client and window with a data-driven AI tool catalogue and a single start gate. It also writes the hive changes the tools still need. A tool hive cannot yet run safely is shown as unavailable rather than run outside a container.

## Conventions

No project conventions apply to this feature: the forager knowledge base holds no conventions or glossary entries. The binding rules come from the spec's constraints, the referenced design document `design:forager/decisions-and-research.md`, the Forager core plan this extends, and the gotcha `gotchas/hive-ai-tool-support-is-uneven.md` (repo tier, store `forager`).

## Architecture & Design Decisions

This plan extends Forager core (plan `20261216171142-5c47cf1c-forager`) and keeps its settled shape from `design:forager/decisions-and-research.md` (§2, §4, §8, §11, §12): the service owns policy and is the only part that talks to hive, through hivectl and hive's public API, and the window only renders state. All work lands in the `forager` repository. Core treats Claude Code as the one tool; this plan turns that into a small, data-driven **AI tool catalogue** in the core library. Each entry gives a tool's hive backend name (`claude`, `codex`, `gemini`, `kiro`, `agy`), its display name, its effort vocabulary, its sign-in route and the hivectl capability that must be present before Forager offers it. Sign-in, hive rules, consent and expired-login handling stay single, generic flows that core already built for Claude Code. They now take the tool as a parameter instead of growing a code path per tool.

Hive v6 supports these tools unevenly (knowledge gotcha `gotchas/hive-ai-tool-support-is-uneven.md`). Gemini CLI has no relay wiring at all, Kiro runs only unconfined on the host, and no hivectl command reports a tool's sign-in state. The relay also records expired logins only for Claude Code, and never in its status file. Forager does not work around any of this. Each tool is gated by a capability hivectl advertises, as core does for every hive feature. A tool whose capability is missing shows as "not available yet", with the plain reason, and cannot be chosen. Each gap becomes a written hive change proposal in core's `docs/hive-changes/` format. The result is that Forager never runs Kiro outside a container and never copies the relay's login detection, and each tool switches on by itself once hive ships the change.

Whether Forager will start a tool is decided by one gate, run by the service whenever a relay's tool is chosen or changed (flow below):
1. The tool must be supported by hivectl.
2. It must be signed in, with sign-in run through hivectl inside the contributor container as a browser link or device code.
3. It must have a subscription quota reading. A login with an API key (pay-per-use, such as Codex's API-key mode) is held with the reason "pay-per-use needs a spending cap", because design §4 forbids unmeasured spending and the caps belong to spec `20261216175747-9f4a5ebb-forager-spending-caps-and-local-models`.
4. The hive must accept the model and effort, checked with core's `check_model(hive, tool, model, effort)`. Tools with no effort control (Kiro, Gemini) show effort as "not used by this tool".
5. Consent must have been given for this hive and tool, using core's per-hive, per-tool consent records.

Changing a running relay's tool first drains it (core's "no new tasks"), so the current task finishes on the old tool. It then sets the backend, model and effort through hivectl and takes work again only after consent is confirmed.

![Gate before a relay takes work with a chosen AI tool](images/ai-tool-gate-flow.svg)

The window gains one screen: the relay's AI tool picker. It lists every catalogue tool with its sign-in state, its quota or the reason it is unavailable, a sign-in action, and the hive's rules for the chosen model and effort. The start control stays unavailable until the gate passes. Every row is a labelled radio, so its status and reason are read out with it.

![AI tool picker mock-up](images/ai-tool-picker-mockup.svg)

This beats per-tool adapters because hive already abstracts tools as a backend name plus model and effort, so the tool-specific differences are data. It also beats shipping only the tools hive fully supports today, because the spec requires all four. Rejected options and their evidence are in `research.md#alternatives-considered-and-rejected`.

## Component Breakdown

The components below are Forager core's, extended. There is one new component, the AI tool catalogue, plus one new window screen. Hive's hivectl, contributor relay and public API stay as they are, and are extended only through the hive change proposals listed last.

- **AI tool catalogue (new, core library).** The single source of what Forager knows about each tool: its hive backend name, display name, effort vocabulary (or none), sign-in route, how it is paid for and the hivectl capability it needs. The service, the window and the tests read it. Adding a tool means adding an entry, not new code paths.
- **Hive client (changed).** Gains per-tool calls that pass the tool through to hivectl: report a tool's sign-in state and login kind (subscription or API key), start its sign-in and return a browser link or device code, set a relay's tool, model and effort, and run hivectl's own backend check. Its capability detection now also reports which tools hivectl supports. It remains the only code that talks to hive.
- **Service policy (changed).** Runs the gate before a relay takes work with a tool: supported, signed in, a measurable subscription quota, the hive accepting the model and effort, and consent for the hive and tool. Changing a relay's tool drains the relay before making the change. The service turns a per-tool login hold reported by the relay into `LoginExpired` for that tool.
- **Sign-in flow (changed).** Core's Claude Code sign-in becomes a flow for any catalogue tool. It shows the link or code hivectl returns so the contributor can finish in the browser, then checks the state again. It never sees or stores the tool's credentials.
- **Expired-login notification (changed).** The same single notification and reason as core, now naming the tool and its sign-in action, for every catalogue tool.
- **AI tool picker screen (new, window).** Lists each tool with its sign-in state, its quota or the reason it is unavailable, and a sign-in action. It shows the hive's accepted models and minimum effort against the contributor's choice, and keeps the start control unavailable until the gate passes. Core's first-run checks and Simple View show the chosen tool's state instead of Claude Code's.
- **Consent (unchanged component, new trigger).** Core already records consent per hive and tool. A tool change leaves no consent record for the new pair, so the consent statement is asked again before any task runs.
- **Hive change proposals (extended).** New proposals, in core's format, for each gap this spec finds in hive (listed in the plan's Dependencies), plus a row-level note for the design document's hive-change table.

## Data Structures & Interfaces

The plan extends core's types (`ForagerState`, `Reason`, `SetupChecks`, `Capabilities`, the local protocol and the `Hive` trait). It does not replace them.

- **`AiTool` and the catalogue.** A tool's identity is hive's backend name, and the catalogue holds one static descriptor per tool.
  ```
  enum AiTool { Claude, Codex, Gemini, Kiro, Agy }        // serialises as hive's backend name
  ToolDescriptor { tool, display_name, efforts: Option<[Effort]>,   // None = tool has no effort control
                   sign_in: BrowserLink|DeviceCode, required_capability: CapabilityToken }
  ```
- **`ToolStatus`** is what the service knows about one tool on this machine. It is streamed inside `ForagerState`.
  ```
  ToolStatus { tool, available: Ok | Unavailable{reason},
               sign_in: SignedIn{kind: Subscription|ApiKey} | SignedOut | Expired | Unknown,
               quota: Option<QuotaView> }
  ```
- **`ForagerState` (changed).** It adds `tools: [ToolStatus]` and names the relay's current tool in `RelayView { tool, model, effort, … }`. `SetupChecks` replaces its Claude Code sign-in item with one item for the relay's chosen tool.
- **`Reason` (changed).** It adds `ToolUnavailable{tool, needs}` and `PayPerUseNeedsCap{tool}`. `LoginExpired{which}` and `ConsentNeeded` now carry the tool. As in core, codes are what tests assert, and the text is fixed.
- **Local protocol (changed, version bumped).** It adds `StartToolSignIn{tool}` and `ChangeTool{relay, tool, model, effort}`, and the event `SignInPrompt{tool, url, code: Option}`, which carries only the public link or code, never a credential. A window and service on different protocol versions still refuse each other, as core requires.
- **`Hive` trait (extended).**
  ```
  fn tool_status(tool) -> ToolSignIn{state, kind}          // hivectl, machine-readable
  fn tool_sign_in(tool) -> SignInPrompt{url, code}          // runs inside the contributor container
  fn tool_check(tool)                                       // hivectl's backend check, no checkout
  fn relay_set_tool(relay, tool, model, effort)
  ```
  `check_model(hive, tool, model, effort)` is unchanged. Its `accepted_models` list is hive-wide, and `min_effort` is shown only for tools that have efforts. Unknown fields are ignored, and a missing required field raises `FeatureMissing`, as in core.
- **`Capabilities` (changed).** It adds the set of tool capability tokens hivectl advertises, which the catalogue's `required_capability` is matched against.

## Implementation Detail

- **Generalise, don't fork, core's Claude Code paths.** Wherever core hard-codes Claude Code, the code now takes an `AiTool` and reads the catalogue: the sign-in flow, the setup check, the login-expired mapping and the Simple View's tool line. A developer adding a sixth tool edits only the catalogue and its test fixtures.
- **Catalogue-driven tests.** Unit tests for the gate, reasons, sign-in prompts and notifications are parameterised over every catalogue entry. A new tool is then covered automatically, and a tool without effort control or without a capability is exercised as a case, not as a special branch.
- **Capability gating follows core's pattern.** Each tool's availability is a capability token checked at start-up and on every hivectl version change. A missing token yields `ToolUnavailable` with the hive change it waits for. Nothing in Forager tests a tool's name to decide behaviour.
- **The gate is a pure function.** Core's policy rules are pure functions over `ForagerState`. The new gate (supported, signed in, subscription reading, model check, consent) is one more of them, so the service and the window cannot disagree on whether a tool may start.
- **Tool change as a small state sequence.** A tool change goes through drain, set the tool through hivectl, require consent, then take work. It reuses core's drain and consent states rather than adding a parallel mechanism. An interrupted change resumes from the service's state after a restart.
- **Secrets stay where hive puts them.** Sign-in runs through hivectl in the contributor container. Forager relays only the public link or device code, and core's redaction and credential scan now include each tool's token shapes (OpenAI, Google, AWS-style keys).
- **Accessibility as in core.** The picker uses semantic radio groups. Sign-in prompts announce through the live region, and the start control states why it is unavailable.

## Dependencies

- **Design documents this plan was built on:** `forager/decisions-and-research.md` from the `design` design source. It gives the settled decisions (§4 budgets by how a tool is paid for, §8 container-only tasks, §11 consent on changing AI tool, §12 the four tools) and the hive-change table this plan extends.
- **Forager core plan `20261216171142-5c47cf1c-forager` (must land first).** This plan provides the service, window, hive client, `ForagerState` and `Reason`, Claude Code sign-in, consent per hive and tool, the drain, the expired-login notification, the e2e suite, the credential scan and the hive-change proposal format. This plan extends them; core's sign-in, consent and expired-login tasks must be done before this plan starts.
- **Sibling spec `20261216175747-9f4a5ebb-forager-spending-caps-and-local-models` (not a prerequisite).** It owns spending caps for pay-per-use tools. Until it lands, API-key logins are held here. Once it lands, they become startable under its caps without changes to this plan.
- **hivecommons/hive (hivectl, contributor relay, contributor image), needs changes.** Each tool is enabled only when its change ships. Until then Forager shows the tool as unavailable with the reason. Already in the design's table: "AI tool sign-in from inside the contributor container with a browser link" (the other tools) and core's rows this plan relies on. **Row-level notes for the design document's "Hive changes Forager depends on" table** (needed by: more AI tools; not yet listed):
  - Gemini CLI as a relay backend: in `KNOWN_BACKENDS`, in the contributor image, with launch wiring. Today Gemini has no relay wiring.
  - Kiro running in the contributor container, with its sign-in staged there and a quota reading from a `kiro-cli` login. Today Kiro runs only unconfined on the host, and its reading needs `KIRO_API_KEY`.
  - A hivectl command reporting each tool's sign-in state and login kind (subscription or API key), as an extension of the sign-in row. Today no hivectl command reports it.
  - Expired-login detection for Codex, Gemini, Kiro and agy, recorded with the tool in the relay's machine-readable status. Today only Claude Code's login wall is detected, and only in the log.
  - Checkout-free hivectl commands to run the backend check and to set a relay's tool, model and effort, with machine-readable output. Today these need `just contribute-check` or the terminal UI.
  - The fake AI tool fixture answering as each backend name, extending core's fixture row.
- **Codex, Gemini CLI, Kiro CLI and agy (Google Antigravity CLI).** These are the tools themselves, installed in hive's contributor image by hive. Forager installs none of them (spec non-goal). Their quota is read by hive's quota guard.
- **No new libraries.** The plan uses core's Tauri 2, Rust and interface stack unchanged.

## Testing Approach

The plan uses core's three test layers and conventions unchanged, adding coverage per tool rather than new kinds of test.

- **Unit tests (most coverage: the gate and the catalogue).** These are parameterised over every catalogue tool, against core's fake hive client. They assert that:
  - a tool without its capability is unavailable with its reason;
  - a signed-out or expired tool cannot start;
  - an API-key login is held as pay-per-use;
  - an unreadable quota never starts a task;
  - a refused model or effort blocks start and gives the hive's reason;
  - tools without effort control never send or require one;
  - a tool change drains first and takes no task before consent for the new hive-and-tool pair.

  The hive client is tested on recorded hivectl outputs for each tool's status, sign-in prompt and relay edit, including outputs from a hivectl without the new capabilities.
- **Interface tests.** These cover the AI tool picker and the per-tool sign-in prompt: each state (signed in, signed out, expired, unavailable, refused, pay-per-use) is rendered with the automated accessibility check, the flow is traversed by keyboard only, and the start control is shown unavailable with its reason announced.
- **End-to-end tests on every pull request.** For each catalogue tool whose capability the fixture supports, the real service, hivectl and relay run against hive's fake hub, with the fake AI tool answering as that tool. The scenarios are: sign in, then complete a task; a refused model; login expiry raising one notification; changing tool asking for consent before the next task; and the quota reserve holding. Where hive has not yet shipped a tool's change, the e2e suite asserts that the tool is shown unavailable and never started.
- **Credential scan.** Core's scan gains token shapes for OpenAI, Google and AWS (Kiro) credentials. Planted test tokens of each shape must fail it.
- **Deliberate gap.** There are no tests against the real Codex, Gemini, Kiro or agy services. Hive's own backend smoke covers that seam, and the end-to-end check with real tools is a manual item below.

Success metrics:
- Zero tasks started while a limit was reached or could not be measured — **Behavioural test**: the unit and end-to-end layers assert, for every tool, that no task starts at the reserve, with an unreadable quota or with an API-key login. The moderated user studies are **Manual — captured in the implementation test plan**.
- Zero tokens or keys in logs, diagnostics or screens — **Behavioural test**: the credential scan over test logs, diagnostics and interface snapshots, with each tool's token shapes, runs in CI and on every release.

Manual reviews:
- End-to-end with each real tool: a tester signed in to Codex, Gemini, Kiro and agy in turn completes a task through Forager on a real hive — **Manual — captured in the implementation test plan**.
- Terminal-free sign-in for each real tool, from signed out to signed in through the browser link or code — **Manual — captured in the implementation test plan**.
- Expired login for each real tool during contribution raises a desktop notification saying how to sign in again — **Manual — captured in the implementation test plan**.
- Orca screen-reader and keyboard-only pass over the AI tool picker and sign-in prompt on the reference desktops — **Manual — captured in the implementation test plan**.
- Plain-language review of the new reason texts and sign-in prompts — **Manual — captured in the implementation test plan**.

## Milestones & Tasks

### Milestone 1: See every AI tool and sign in to it without a terminal

**What changes**: A relay's AI tool picker lists Claude Code, Codex, Gemini, Kiro and agy. For each it shows whether the tool is signed in, how much of its quota is left, or why it is not available yet. A signed-out tool can be signed in from the app through a browser link or code. Behind this, the hive changes the four tools need are written up and filed with hive. Each tool appears as available as soon as the contributor's hivectl supports it.

**Validation point**: Against hive's fake hub with a hivectl offering the new capabilities, each tool's sign-in state is shown correctly and a signed-out tool can be signed in from the app. With an older hivectl, each unsupported tool is shown unavailable with its reason, and the proposals carry hive issue links.

#### - [ ] Task: Write the hive change proposals for more AI tools
**Id:** 08aa890e-da61-454f-af00-3bb6712d3ba7
**Repo:** forager
**Depends on:** none
**Execution:** agent

Write one proposal per hive gap this plan's Dependencies lists for the four tools, in core's proposal format: each gives the contract Forager relies on, why, and Forager's fallback (the tool is shown as unavailable). Extend core's sign-in-in-container and fake-fixture proposals to name every tool, and add the new rows to the design document's hive-change table through Spektacular's design workflow.

*Technical detail:* [context.md#task-write-the-hive-change-proposals-for-more-ai-tools](./context.md#task-write-the-hive-change-proposals-for-more-ai-tools)

**Acceptance criteria**:
- [ ] Every hive change this plan's Dependencies lists for more AI tools has a proposal with its contract and fallback.
- [ ] Each proposal can be filed with hive as it stands, without reading Forager's code.
- [ ] The design document's hive-change table lists each new change as needed by "more AI tools".

#### - [ ] Task: File the AI tool proposals with hive
**Id:** c6f65ac2-b0b4-4e37-bdb7-185695d8965d
**Repo:** forager
**Depends on:**
- 08aa890e-da61-454f-af00-3bb6712d3ba7 — Write the hive change proposals for more AI tools
**Execution:** human — action outside the repo: filing issues or RFCs in hivecommons/hive

File each new or extended proposal with hive and link the resulting issues from the proposals.

*Technical detail:* [context.md#task-file-the-ai-tool-proposals-with-hive](./context.md#task-file-the-ai-tool-proposals-with-hive)

**Acceptance criteria**:
- [ ] Each new or extended proposal links to its hive issue.

#### - [ ] Task: AI tool catalogue and per-tool hive client
**Id:** 79a248a7-cb36-4492-b4a2-a6981b037a9d
**Repo:** forager
**Depends on:** none
**Execution:** agent

Add the catalogue of the five tools and extend the state, reasons, protocol and capabilities as the plan's Data Structures section describes. Extend the hive client with each tool's sign-in state, sign-in prompt, backend check and relay tool change through hivectl, plus the fake client and recorded outputs. Detect which tools hivectl supports, so a tool whose hive change has not shipped is reported as unavailable with its reason.

*Technical detail:* [context.md#task-ai-tool-catalogue-and-per-tool-hive-client](./context.md#task-ai-tool-catalogue-and-per-tool-hive-client)

**Acceptance criteria**:
- [ ] With a hivectl lacking a tool's capability, that tool is reported as unavailable with the change it waits for.
- [ ] Each tool's sign-in state and login kind (subscription or API key) are read from hivectl's recorded outputs.
- [ ] No token appears in any command line, log line, protocol message or error the client produces.

#### - [ ] Task: AI tool picker and sign-in
**Id:** 8adbded4-9d6f-4fb0-88e3-03e7c188c282
**Repo:** forager
**Depends on:**
- 79a248a7-cb36-4492-b4a2-a6981b037a9d — AI tool catalogue and per-tool hive client
**Execution:** agent

Build the AI tool picker as in the plan's mock-up, showing each tool's sign-in state, quota or unavailability reason. Turn core's Claude Code sign-in into a sign-in for any catalogue tool, showing the browser link or code hivectl returns and checking the state again afterwards. First-run checks and the Simple View show the relay's chosen tool.

*Technical detail:* [context.md#task-ai-tool-picker-and-sign-in](./context.md#task-ai-tool-picker-and-sign-in)

**Acceptance criteria**:
- [ ] For each available tool, a signed-out state is shown and can be fixed from the app without a terminal, after which it shows signed in.
- [ ] The picker and sign-in prompt are fully operable by keyboard and pass the automated accessibility check.

### Milestone 2: Contribute with another AI tool, inside the hive's rules

**What changes**: The contributor chooses a tool, model and effort, and sees the hive's accepted models and minimum effort against that choice. A setup the hive would refuse, a tool with no measurable quota, or a pay-per-use login cannot be started, and each says why. Changing a relay's tool lets the current task finish, then asks for the consent statement again before any task runs with the new tool.

**Validation point**: Against the fake hub, a task completes with each available tool. A refused model leaves the start control unavailable with the hive's reason, and after a tool change no task is taken until consent is confirmed.

#### - [ ] Task: Start gate with hive rules and measurable quota
**Id:** c20c96f9-c54e-459d-87ce-cad435619169
**Repo:** forager
**Depends on:**
- 79a248a7-cb36-4492-b4a2-a6981b037a9d — AI tool catalogue and per-tool hive client
- 8adbded4-9d6f-4fb0-88e3-03e7c188c282 — AI tool picker and sign-in
**Execution:** agent

Add the service's gate deciding whether a relay may take work with a tool: supported, signed in, a measurable subscription quota and the hive accepting the model and effort. Show the hive's accepted models and minimum effort against the choice in the picker, with effort marked as not used for tools without it. A pay-per-use login is held with its reason until spending caps exist.

*Technical detail:* [context.md#task-start-gate-with-hive-rules-and-measurable-quota](./context.md#task-start-gate-with-hive-rules-and-measurable-quota)

**Acceptance criteria**:
- [ ] For each tool, choosing a model or effort the hive refuses shows why and leaves the start control unavailable.
- [ ] No task starts with a tool that is at its reserve, has an unreadable quota or is signed in with an API key, and each case shows its reason.

#### - [ ] Task: Change a relay's AI tool with renewed consent
**Id:** 49072eda-98de-433c-b303-75bf7fd31693
**Repo:** forager
**Depends on:**
- c20c96f9-c54e-459d-87ce-cad435619169 — Start gate with hive rules and measurable quota
**Execution:** agent

Let the contributor change a relay's tool, model and effort. The service drains the relay so the current task finishes, sets the new tool through hivectl and asks for the consent statement for the hive and the new tool before taking work. An interrupted change resumes correctly after a service restart.

*Technical detail:* [context.md#task-change-a-relays-ai-tool-with-renewed-consent](./context.md#task-change-a-relays-ai-tool-with-renewed-consent)

**Acceptance criteria**:
- [ ] After changing a relay's tool, no task is taken with it until the contributor confirms the consent statement.
- [ ] A task running when the tool is changed finishes on the old tool and is not lost.
- [ ] The change made in Forager is visible in hivectl's relay listing.

### Milestone 3: Hear when any tool's login expires, and release with every tool covered

**What changes**: When any supported tool's login expires during contribution, the contributor gets one desktop notification naming the tool and how to sign in again, and the window shows it until it is fixed. The pull-request end-to-end suite and the credential scan cover every tool, so the release checks hold for all of them.

**Validation point**: The end-to-end suite passes for every available tool, including login expiry and the no-task-past-a-limit checks, and the credential scan fails on a planted token of each tool's shape.

#### - [ ] Task: Expired-login notification for every tool
**Id:** fcd4044f-5899-407a-af75-2aa142664fb2
**Repo:** forager
**Depends on:**
- 79a248a7-cb36-4492-b4a2-a6981b037a9d — AI tool catalogue and per-tool hive client
**Execution:** agent

Map the relay's per-tool login hold to the "login expired" reason for that tool, and raise core's single desktop notification naming the tool and its sign-in action. Signing in again clears both.

*Technical detail:* [context.md#task-expired-login-notification-for-every-tool](./context.md#task-expired-login-notification-for-every-tool)

**Acceptance criteria**:
- [ ] For each tool, an expired login during contribution produces one notification saying how to sign in again, and the "login expired" reason; signing in again clears both.

#### - [ ] Task: Per-tool end-to-end and credential checks
**Id:** a30fd696-d26b-49b7-8c73-de03ecd282c4
**Repo:** forager
**Depends on:**
- 8adbded4-9d6f-4fb0-88e3-03e7c188c282 — AI tool picker and sign-in
- c20c96f9-c54e-459d-87ce-cad435619169 — Start gate with hive rules and measurable quota
- 49072eda-98de-433c-b303-75bf7fd31693 — Change a relay's AI tool with renewed consent
- fcd4044f-5899-407a-af75-2aa142664fb2 — Expired-login notification for every tool
**Execution:** agent

Extend the pull-request end-to-end suite to run every scenario in the plan's Testing Approach once per tool, with hive's fake AI tool answering as that tool, and assert that unsupported tools are never started. Add each tool's token shapes to the credential scan.

*Technical detail:* [context.md#task-per-tool-end-to-end-and-credential-checks](./context.md#task-per-tool-end-to-end-and-credential-checks)

**Acceptance criteria**:
- [ ] Every Testing Approach scenario runs for each tool the fixture supports on every pull request.
- [ ] The suite fails if any task starts past a limit, with an unmeasurable quota or with a tool hive cannot run in a container.
- [ ] The credential scan fails the build on a planted token of each tool's shape.

## Open Questions

- **Will hive accept the AI tool changes, and in what form?** This depends on hive's maintainers. Where a change lands in a different shape (other command names, other status fields), adapt the hive client. Where hive refuses Gemini relay wiring or Kiro container mode, that tool can never meet the spec without running a task outside a container or copying relay logic: STOP and ask the user, and never run the tool unconfined.
- **Can each tool's sign-in finish inside the contributor container with a browser link or device code?** This depends on each CLI's login flow, especially agy's Google OAuth and Gemini's, which hive has not shown to surface a link. If a tool cannot, and hive declines the change, STOP and ask the user before offering a terminal-based route.
- **Can hive detect each tool's expired login reliably, including headless Kiro?** This depends on what each CLI prints or returns when its token expires, which is only observable with real expired logins. If a tool's expiry cannot be detected, STOP and ask the user. Do not treat silent failures as expiry by guessing.

## Out of Scope

- Implementing the hive changes themselves. This plan writes the proposals, and hive's maintainers implement them in hivecommons/hive.
- Spending caps for pay-per-use (API-key) logins, and local models. Those logins are held here and become usable under spec `20261216175747-9f4a5ebb-forager-spending-caps-and-local-models`.
- AI tools beyond Codex, Gemini, Kiro and agy (for example Pi, Copilot or omp), because hive cannot read their quota.
- Running any tool outside a container, including Kiro's current host-only local mode.
- Re-planning core's Claude Code sign-in, consent, drain, quota reserve and notification machinery, which this plan only generalises.
- Several relays with different tools at once, which belongs to spec `20261216175747-75bced83-forager-working-hours-and-relay-limits`. This plan changes the tool of the relay core runs.
- macOS and Windows behaviour of these tools, which belongs to specs `20261216175747-3d7e6f47-forager-macos` and `20261216175747-b3f6c72e-forager-windows`.
- The spec's other non-goals: running or administering a hive, replacing hivectl or the relay, changing how hives schedule work, BOINC compatibility, managing another machine, installing a container runtime or AI tool, other Linux packages, self-updating, and usage telemetry.
