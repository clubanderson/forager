---
created_date: "2026-12-16"
document_status: final
closed_date: "2026-12-16"
---

# Context: 20261216175747-9f4a5ebb-forager-spending-caps-and-local-models

## Current State Analysis

The forager repository holds no code yet; Forager core's plan (`20261216171142-5c47cf1c-forager`, final) defines the layout this plan extends: `crates/forager-core` (state, reasons, protocol, settings, hive client, service policy and relay supervision), `src-tauri`, `ui/`, `tests/ui/`, `tests/e2e/` and `docs/hive-changes/`. Core treats every tool as subscription quota with a reserve and never starts a tool whose quota it cannot read. Hive v6 reports per-task token counts but no per-task cost to the contributor (`hive:src/docs/contributor-relay.md:2208-2218`); it already has a `litellm` backend that runs Claude Code against any Anthropic-compatible endpoint in the contributor container (`hive:docs/backend-setup.md:10`), a Model Filter answered by `GET /api/contribute/check` (`hive:src/docs/contributor-relay.md:1790-1806`), and a launch-time new-task cap that does not count rework (`hive:src/docs/contributor-relay.md:138-160`).

## Per-Task Technical Notes

All paths are files in the `forager` repository (most created by core's plan); `hive:` paths refer to hivecommons/hive branch v6, read-only.

### Task: Write the spending and local-model hive change proposals
- `docs/hive-changes/task-cost-for-contributors.md` — new; existing design row "Hive showing the contributor each task's cost". Contract: per finished task `cost_usd` or `cost_unknown{why}` on the relay history's `terminal` row (`hivectl hives audit --json`, from `relay-activity.jsonl`, which already carries backend and outcome per attempt; see knowledge `gotchas/hive-contributor-statistics-and-history.md`), available at task end, with the contributor's own credentials; fake hub reports scripted costs. Today: relay sends tokens only, hub prices them (`hive:src/docs/contributor-relay.md:2208-2218`).
- `docs/hive-changes/local-model-endpoint.md` — new row; `hivectl hives add <hive> --relay NAME --backend litellm --model M --endpoint URL` (or equivalent) stored by hivectl; relay reaches it from the container without host networking. Today only `just contribute-setup litellm` sets `HIVE_LITELLM_ENDPOINT` (`hive:src/pkg/hivectl/profiles.go:344-345`, `hive:src/docs/hivectl.md:1366-1376,1438-1446`); pi/omp use host networking (`hive:Justfile:2570-2610`). Use the route the spike records if it has run.
- `docs/hive-changes/relay-budget-declaration.md` — new row; a relay declared `pay_per_use` or `local` is admitted without a quota reading even after core's hold-by-default change (`docs/hive-changes/login-and-quota-holds.md` from core; `hive:src/docs/contributor-relay.md:412-422`).
- `docs/hive-changes/one-task-permit.md` — new row; expose `HIVE_MAX_NEW_TASKS` on `hivectl relay start` and add "permit one more" on a running relay; note rework is not counted today (`hive:src/docs/contributor-relay.md:138-160`) and the permit must cover it. Fallback: close the gate on assignment.
- `docs/hive-changes/README.md` — add the four proposals; mark the last three "not yet in design table" (the table itself changes only through the design workflow).
- Complexity: Low. Token estimate: ~20k. Agent strategy: Single agent, sequential.

### Task: File the spending and local-model hive proposals with hive
- Person files each of the four proposals above as an issue or RFC in hivecommons/hive and adds the link at the top of the proposal.
- Checked by: every one of the four proposal files carries a hive issue link.

### Task: Per-tool budgets and spending ledger
- `crates/forager-core/src/budget.rs` — new; `Budget`, `Money` (integer micro-dollars), policy `admit(budget, spending, capabilities) -> Result<(), Reason>`.
- `crates/forager-core/src/ledger.rs` — new; append-only JSON-lines `SpendEntry` file in Forager's data dir (`$XDG_DATA_HOME/forager/spending.jsonl`), unique by `task_id`; `Spending` totals per local day and month with reset instants (local time zone, DST-safe).
- `crates/forager-core/src/settings.rs` — core file; per-tool `Budget` replaces the single reserve, with migration of an existing reserve into `Subscription`.
- `crates/forager-core/src/state.rs` — core file; `BudgetView` per tool in `ForagerState`; new `Capabilities` flags.
- `crates/forager-core/src/reason.rs` — core file; `SpendingCapReached{period, resets_at}`, `SpendingUnknown`, `LocalModelServerUnavailable`, `LocalModelNotAccepted{hive}`.
- `crates/forager-core/src/protocol.rs` — core file; `SetBudget{tool, budget}` replaces `SetReserve`; `ProbeLocalModels{endpoint}`; bump protocol version.
- `crates/forager-core/src/service/policy.rs` — core file; unmeasured-budget rule now per budget kind.
- `crates/forager-core/tests/budget.rs`, `crates/forager-core/tests/ledger.rs` — new; fake clock.
- Complexity: Medium. Token estimate: ~40k. Agent strategy: 2-3 parallel agents (budget/policy, ledger, state/protocol), then integrate.

### Task: Read task costs through the hive client
- `crates/forager-core/src/hive/mod.rs` — core file; add `task_cost`, `relay_permit_one` to the `Hive` trait.
- `crates/forager-core/src/hive/hivectl.rs` — core file; parse cost fields from the `terminal` rows of `hivectl hives audit --json` (never read `relay-activity.jsonl` directly) per the task-cost proposal; unknown fields ignored, missing required fields raise `FeatureMissing`.
- `crates/forager-core/src/hive/capabilities.rs` (or core's capability code) — detect `task_cost`, `one_task_permit`, `budget_declaration`.
- `crates/forager-core/src/hive/fake.rs` — core file; scripted costs and permits.
- `crates/forager-core/tests/hive_fixtures/task_cost/` — new recorded outputs: known, unknown, absent, older hivectl.
- Complexity: Medium. Token estimate: ~30k. Agent strategy: Single agent, sequential.

### Task: Spending-cap gate in the service
- `crates/forager-core/src/service/gate.rs` — new; gate state machine `Open → TaskRunning → AwaitingCost → Open|Closed{reason}`; permit mode via `relay_permit_one`, fallback calls core's `relay_drain` on assignment and `relay_resume` to open; cost wait timeout → `SpendingUnknown`; timers for `resets_at`.
- `crates/forager-core/src/service/relay.rs` — core file; route relay status (task assigned, task ended, including rework) into the gate for pay-per-use tools; on start, fetch costs of tasks that ended while the service was down.
- `crates/forager-core/tests/gate.rs` — new; cap reached, unknown cost, rework, reset, cap raised and lowered, both permit modes.
- Complexity: High. Token estimate: ~50k. Agent strategy: Parallel analysis, sequential integration.

### Task: Budget screen and spending in the Simple View
- `ui/budget.html`, `ui/budget.ts` — new; per the `budget-screen-mockup` image: kind radio group, cap inputs (USD, two decimals, positive), overrun note; subscription option keeps core's reserve control.
- `ui/simple-view.ts` — core file; spending line from `BudgetView`; reasons announced through core's live region.
- `tests/ui/budget.spec.ts` — new; accessibility check, keyboard-only flow, validation messages.
- Complexity: Medium. Token estimate: ~30k. Agent strategy: Single agent, sequential.

### Task: Spending-cap end-to-end scenarios
- `tests/e2e/spending_caps.*` — new scenarios in core's e2e suite: cap reached after scripted costs, unknown cost, reset with a controllable clock (service test hook), rework while capped.
- `.github/workflows/ci.yml` — core file; scenarios run in the existing e2e job.
- Requires the fake hub's scripted cost (task-cost proposal); until it lands, the scenarios are marked pending with a link to the hive issue rather than faked in Forager.
- Complexity: Medium. Token estimate: ~30k. Agent strategy: Single agent, sequential.

### Task: Local model route spike
- `docs/spikes/local-model-route.md` — new; results for rootless podman (pasta, `host.containers.internal`, host-loopback mapping) and docker (`host-gateway`) on Bluefin, Ubuntu LTS and Fedora Workstation, with Ollama's Anthropic-compatible API and at least one other server (llama.cpp or vLLM); evidence that the container had no host networking.
- Evidence: `litellm` = claude with `ANTHROPIC_BASE_URL` (`hive:docs/backend-setup.md:10`); host proxy via `host.containers.internal` (`hive:Justfile:2068-2072`).
- If only host networking works: STOP and ask the user (spec constraint on isolation).
- Complexity: Medium. Token estimate: ~25k. Agent strategy: 2 parallel agents (podman, docker), then write up.

### Task: Local model discovery and relay
- `crates/forager-core/src/local_model.rs` — new; `list_models(endpoint)` over the server's model listing (Ollama `/api/tags`, OpenAI-style `/v1/models`); loopback and private addresses only; no redirects.
- `crates/forager-core/src/hive/mod.rs`, `crates/forager-core/src/hive/hivectl.rs` — core files; `relay_add_local` through the endpoint input in the local-model proposal; capability `local_model_endpoint`.
- `crates/forager-core/src/service/relay.rs` — core file; start the local-model named relay; `LocalModel` budget skips the quota rule.
- `crates/forager-core/src/service/local_offer.rs` — new; per hive `check_model(hive, "litellm", model, effort)` (core's call, `hive:src/docs/contributor-relay.md:1790-1806`); only `allowed: true` offers.
- `crates/forager-core/tests/local_model.rs` — new; stub server up, down, empty; accept, refuse, no answer.
- Complexity: Medium. Token estimate: ~40k. Agent strategy: 2 parallel agents (finder, relay and offer), then integrate.

### Task: Local model choice in the window and end-to-end
- `ui/budget.html`, `ui/budget.ts` — local-model section per the mock-up: address (default `http://localhost:11434`), model list, accepting and refusing hives.
- `tests/ui/budget.spec.ts` — local-model cases with accessibility and keyboard checks.
- `tests/e2e/local_model.*` — new; stub Anthropic-compatible model server on the host, two fake-hub hives with different `contribute_allow_models`, assertion that the relay container has no host networking.
- `docs/permissions.md` — core file; confirm no new permission is needed, or document it.
- Complexity: Medium. Token estimate: ~35k. Agent strategy: 2 parallel agents (window, e2e), then integrate.

## Testing Strategy

- Budgets, ledger, task cost, gate and local model discovery: Rust unit and integration tests in `crates/forager-core/tests/` (`budget.rs`, `ledger.rs`, `gate.rs`, `local_model.rs`) with core's fake hive client, a fake clock, recorded hivectl fixtures and a stub model server.
- Budget screen and Simple View spending line: interface tests in `tests/ui/budget.spec.ts` with the automated accessibility check and keyboard-only traversal, as in core.
- Spending caps and local models end to end: `tests/e2e/spending_caps.*` and `tests/e2e/local_model.*` in core's e2e job against hive's fake hub with scripted costs and two hives with different model rules; asserts no task starts while capped or unmeasured and no relay uses host networking.
- Manual items (real local model, real API key cap, wording, credential review, Orca and keyboard pass) go to the implementation test plan, as plan.md's Testing Approach lists.

## Project References

- Spec: `20261216175747-9f4a5ebb-forager-spending-caps-and-local-models`, spec 7 of epic `20261216171142-5c47cf1c-forager`; depends on Forager core only.
- Plan built on: `20261216171142-5c47cf1c-forager` (Forager core, final).
- Design: `forager/decisions-and-research.md` from the `design` design source (decision 4 and the hive-change table).
- Knowledge: none applies (the forager knowledge base holds no conventions; its only entry is a publish gotcha).
- Repo roots: `forager` at the project root (only registered repo). Reference: shallow clone of hivecommons/hive branch v6.

## Token Management Strategy

| Tier | Token Budget | Agent Strategy |
|------|-------------|----------------|
| Low | ~10k | Single agent, sequential |
| Medium | ~25k | 2-3 parallel agents |
| High | ~50k+ | Parallel analysis, sequential integration |

## Migration Notes

Core's single quota reserve in Forager's settings is migrated on first start into a subscription budget for Claude Code with the same reserve, so existing contributors see no change. The local protocol version is bumped because `SetBudget` replaces `SetReserve`; window and service from different builds refuse each other plainly, as core designed. The spending ledger is a new file in Forager's data directory; nothing in hive's files changes.

## Performance Considerations

The gate adds a short idle between pay-per-use tasks while the finished task's cost is fetched; that is acceptable since caps are checked between tasks. The ledger is append-only and small (one line per task); totals are recomputed on start and kept in memory. The local model finder only runs when the contributor opens or changes the local-model settings, not continuously.
