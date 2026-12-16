---
created_date: "2026-12-16"
document_status: final
closed_date: "2026-12-16"
---

# Context: 20261216175747-d6fbd0fa-forager-more-ai-tools

## Current State Analysis

The forager repository still holds no code. This plan builds on the code Forager core's plan (`20261216171142-5c47cf1c-forager`) creates: the `crates/forager-core` library (state, reasons, protocol, hive client, service policy, sign-in, notify), the Tauri window in `src-tauri/` and `ui/`, and the tests in `tests/`. Every task here changes core's files or adds files beside them. Hive v6 supports the four tools unevenly. Gemini has no relay wiring (`hive:config/backends.conf:22`, `hive:src/docs/contributor-relay.md:412`). Kiro runs host-only (`hive:Justfile:1250-1256`). No hivectl command reports tool sign-in (`hive:src/pkg/hivectl/login.go` is GitHub only). Login holds cover Claude Code only, and the status file does not record them (`hive:bin/lib/pane-classifier.js:1145-1151`, `hive:bin/contributor-relay.js:2546-2575`). The model check takes `backend` but its model list is hive-wide (`hive:src/pkg/dashboard/contribute_admission_check.go:26,55-66`). See `gotchas/hive-ai-tool-support-is-uneven.md`.

## Per-Task Technical Notes

All paths are files in the `forager` repository unless prefixed with another repository's name; "core file" marks a file Forager core's plan creates. Reference repository (read-only): `hive` = hivecommons/hive branch v6.

### Task: Write the hive change proposals for more AI tools
- `docs/hive-changes/README.md` — index: add the rows below, each marked "needed by: more AI tools".
- `docs/hive-changes/gemini-relay-backend.md` — add `gemini` to `KNOWN_BACKENDS` (`hive:config/backends.conf:22`), the Gemini CLI to the contributor image (`hive:src/Dockerfile.contributor:514-537` has agy only), and launch wiring (`hive:src/docs/contributor-relay.md:412`).
- `docs/hive-changes/kiro-container-mode.md` — container mode for Kiro (refused today, `hive:Justfile:1250-1256`), sign-in staged in the container, and a quota reading from a `kiro-cli` login (today `KIRO_API_KEY` only, `hive:src/pkg/rotation/rotation.go:2050-2057`).
- `docs/hive-changes/tool-sign-in-status.md` — `hivectl tools status [--tool X] -o json` (state, login kind subscription/api_key, capability token per tool) and `hivectl tools sign-in <tool>` that runs the tool's login in the contributor container and prints a URL or device code as JSON (Codex `--device-auth` at `hive:Justfile:220`; Kiro `hive:Justfile:372`; agy pane OAuth at `hive:bin/contributor-relay.js:9843-9862`). Extends core's `docs/hive-changes/claude-sign-in-in-container.md`.
- `docs/hive-changes/tool-login-holds.md` — detection for codex, gemini, kiro (headless) and agy (today Claude patterns only, `hive:bin/lib/pane-classifier.js:642-699,1145-1151`), recorded with `backend` in `relay-status.json` (`hive:bin/contributor-relay.js:2546-2575`) and parsed by `hive:src/pkg/hivectl/relay_status.go:18-41`. Extends core's `docs/hive-changes/login-and-quota-holds.md`.
- `docs/hive-changes/hivectl-backend-check-and-relay-edit.md` — checkout-free `hivectl tools check <tool>` replacing `just contribute-check` (`hive:Justfile:495-508`, enforced `hive:src/pkg/hivectl/relays.go:248-265`) and `hivectl relays set <relay> --backend --model --effort -o json` (TUI-only today, `hive:src/docs/hivectl.md:1158`).
- `docs/hive-changes/fake-hub-fixture.md` — extend: the fake AI tool answers as each backend name, with scripted sign-in, login expiry and quota readings.
- `docs/design/forager/decisions-and-research.md` — add the five rows from plan.md Dependencies to "Hive changes Forager depends on" (needed by: more AI tools) and widen the sign-in row, through `spektacular design` (never by hand).
- Complexity: Medium. Token estimate: ~30k. Agent strategy: 2 parallel agents (backends and sign-in; status, holds and fixture).

### Task: File the AI tool proposals with hive
- A person files each new or extended `docs/hive-changes/*.md` from the previous task in hivecommons/hive, and adds the issue link at the top of each.
- Checked by: every new or extended proposal carries a hive issue link.

### Task: AI tool catalogue and per-tool hive client
- `crates/forager-core/src/tools.rs` — new: `AiTool`, `ToolDescriptor`, static catalogue. Efforts: claude low..max, codex minimal..xhigh, agy low..max, kiro and gemini none (`hive:src/crux/config/agent_runtime.go:253-258`, `hive:src/pkg/config/contribute_effort.go:19`).
- `crates/forager-core/src/state.rs` — `ToolStatus`, `tools` in `ForagerState`, `tool` in `RelayView`, `SetupChecks` tool item (core file).
- `crates/forager-core/src/reason.rs` — `ToolUnavailable`, `PayPerUseNeedsCap`, tool-aware `LoginExpired` and `ConsentNeeded`.
- `crates/forager-core/src/protocol.rs` — `StartToolSignIn`, `ChangeTool`, `SignInPrompt`; bump protocol version.
- `crates/forager-core/src/hive/mod.rs` — trait additions `tool_status`, `tool_sign_in`, `tool_check`, `relay_set_tool`; tool tokens in `Capabilities`.
- `crates/forager-core/src/hive/hivectl.rs` — run the proposed `hivectl tools …` and `relays set …` with `-o json`; nothing passed on argv except tool and relay names.
- `crates/forager-core/src/hive/fake.rs` — scripted per-tool states.
- `crates/forager-core/tests/hive_fixtures/tools/` — recorded outputs per tool, plus a hivectl without the tool capabilities.
- `crates/forager-core/tests/tools.rs` — catalogue-parameterised tests.
- Complexity: Medium. Token estimate: ~40k. Agent strategy: 2 parallel agents (catalogue and state; hive client and fixtures), then integrate.

### Task: AI tool picker and sign-in
- `ui/ai-tool.html`, `ui/ai-tool.ts` — new picker per `images/ai-tool-picker-mockup.svg`: radio group, per-row status and reason, sign-in action, rules area (filled by the gate task).
- `crates/forager-core/src/signin/tool.rs` — generalises core's `signin/claude.rs` to any `AiTool`: request `SignInPrompt`, poll `tool_status` until signed in or cancelled.
- `ui/sign-in.ts` — show URL or device code from `SignInPrompt`; announce through the live region.
- `src-tauri/src/setup.rs`, `ui/first-run.ts`, `ui/simple-view.ts` — the chosen tool instead of Claude Code (core files).
- `tests/ui/ai-tool.spec.ts`, `tests/ui/sign-in.spec.ts` — every state, accessibility check, keyboard-only traversal.
- Complexity: Medium. Token estimate: ~40k. Agent strategy: 2 parallel agents (window screens; sign-in flow), sequential integration.

### Task: Start gate with hive rules and measurable quota
- `crates/forager-core/src/service/policy.rs` — new pure `tool_gate(state, relay) -> Result<(), Reason>`: capability, sign-in, `ApiKey` → `PayPerUseNeedsCap`, quota unmeasurable or at reserve, `check_model` refusal, consent (core file).
- `crates/forager-core/src/service/relay.rs` — apply the gate before start and on every state change (core file).
- `crates/forager-core/src/hive/http.rs` — call `/api/contribute/check` with the tool's backend; empty model to list accepted models; omit effort for tools without one (`hive:src/pkg/dashboard/contribute_admission_check.go:26,55-93`).
- `ui/ai-tool.ts` — rules area: accepted models, minimum effort, refusal reason; start control disabled with its reason.
- `crates/forager-core/tests/gate.rs` — parameterised over the catalogue.
- Complexity: Medium. Token estimate: ~35k. Agent strategy: single agent.

### Task: Change a relay's AI tool with renewed consent
- `crates/forager-core/src/service/tool_change.rs` — new: state sequence drain → `relay_set_tool` → `ConsentNeeded{hive, tool}` → resume; persisted so a restart resumes it.
- `crates/forager-core/src/settings.rs` — pending tool change record; consent keyed by hive and tool as in core.
- `crates/forager-core/src/service/join.rs` — reuse core's consent screen trigger for the new pair (core file).
- `ui/ai-tool.ts`, `ui/consent.html` — "use this tool" leads to the consent statement naming the new tool.
- `crates/forager-core/tests/tool_change.rs`, `tests/ui/consent.spec.ts` (extended).
- Complexity: Medium. Token estimate: ~30k. Agent strategy: single agent.

### Task: Expired-login notification for every tool
- `crates/forager-core/src/service/relay.rs` — map the relay status login hold with `backend` (proposal `tool-login-holds`) to `LoginExpired{tool}`; keep core's Claude mapping as the fallback when the field is absent (core file).
- `crates/forager-core/src/service/notify.rs` — notification text from the catalogue: tool name and sign-in action; one per expiry (core file).
- `crates/forager-core/tests/notify.rs` — parameterised over the catalogue.
- Complexity: Low. Token estimate: ~20k. Agent strategy: single agent.

### Task: Per-tool end-to-end and credential checks
- `tests/e2e/tools/` — scenarios from plan.md Testing Approach, per tool the fixture supports; unsupported-tool scenario against a hivectl without the capability.
- `.github/workflows/ci.yml` — run the per-tool matrix on pull requests (core file).
- `scripts/credential-scan.sh` — add OpenAI (`sk-…`), Google OAuth (`ya29.…`, `1//…` refresh) and AWS-style (`AKIA…`, Kiro) token patterns; planted tokens per shape in its self-test (core file).
- Complexity: High. Token estimate: ~50k. Agent strategy: parallel scenario authoring per tool, sequential CI integration.

## Testing Strategy

- Catalogue, hive client, gate, tool change and notify tasks: Rust tests in `crates/forager-core/tests/`, parameterised over the catalogue, using core's fake hive client and recorded per-tool hivectl outputs (including a hivectl without the tool capabilities).
- AI tool picker and sign-in task: interface tests in `tests/ui/` for every tool state, with core's automated accessibility check and keyboard-only traversal.
- Per-tool end-to-end task: `tests/e2e/tools/` runs core's scenarios once per tool the fake fixture supports, plus an unsupported-tool scenario; runs on every pull request.
- Credential scan (`scripts/credential-scan.sh`) gains each tool's token shapes, with planted tokens in its self-test.
- Manual items (real-tool end-to-end, real-tool sign-in and expiry, Orca and keyboard pass over the new screens, wording review, user studies) go to the implementation test plan, as plan.md's Testing Approach lists.

## Project References

- Spec: `20261216175747-d6fbd0fa-forager-more-ai-tools`, epic `20261216171142-5c47cf1c-forager`.
- Upstream plan: `20261216171142-5c47cf1c-forager` (Forager core, final).
- Design: `forager/decisions-and-research.md` from the `design` design source (`docs/design/` in the forager repo).
- Knowledge: `gotchas/hive-ai-tool-support-is-uneven.md` (repo tier, store `forager`), written by this plan.
- Repo roots: `forager` at the project root (only registered repo). Reference: hivecommons/hive branch v6 (read-only shallow clone).

## Token Management Strategy

| Tier | Token Budget | Agent Strategy |
|------|-------------|----------------|
| Low | ~10k | Single agent, sequential |
| Medium | ~25k | 2-3 parallel agents |
| High | ~50k+ | Parallel analysis, sequential integration |

## Migration Notes

Existing Forager installs keep their Claude Code relay. The settings gain a pending tool change record, and consent records are already keyed by hive and tool, so no consent is lost or reused across tools. The protocol version bump makes an old window and a new service refuse each other plainly, as core requires. Forager writes nothing into hive's files, and relay tool changes go through hivectl.

## Performance Considerations

Tool status is read from hivectl at start-up, on a sign-in, and on a hivectl version change, not polled tightly. A sign-in in progress is polled at most every few seconds until it completes or is cancelled. Core's 10-second pause target is unaffected.
