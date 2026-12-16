---
created_date: "2026-12-16"
document_status: final
closed_date: "2026-12-16"
---

# Research: 20261216175747-9f4a5ebb-forager-spending-caps-and-local-models

## Alternatives considered and rejected

### Option: Forager prices tasks itself from token counts and its own price table

The relay already reports per-task token counts (`hive:src/docs/contributor-relay.md:2208-2218`), so Forager could multiply them by a price list.

**Rejected**: hive deliberately sends "never cost, which the hub derives from its own price tables" (same lines), so a second table would copy hive logic (spec constraint), drift from hive's figures, and the spec's Technical Approach names "the per-task usage and cost hive already works out" and the hive change "hive showing the contributor each task's cost".

### Option: Read spending from the provider's billing API

Ask the AI provider's usage or billing API what the contributor has spent today and this month.

**Rejected**: needs an admin or billing key the contributor would have to hand Forager (credentials constraint), is provider-specific, lags by minutes to hours, and counts spending outside Forager.

### Option: Feed the caps to the relay's quota guard as a custom reading

Publish the remaining spending as a quota reading through the relay's custom reading input (`HIVE_CONTRIBUTOR_QUOTA_READING_FILE`, `hive:src/docs/contributor-relay.md:412-422`). The guard checks before every new task, which is attractive.

**Rejected**: it forces money into a percent-of-window reading with reset epochs it was not designed for, puts Forager policy inside hive's guard against design decision 1 (the service owns limits), and needs Forager to write a file hive reads.

### Option: Rely on "no new tasks" only once the cap is already reached

Let the relay take work freely and set "no new tasks" when the counted spending reaches a cap.

**Rejected**: the relay asks for the next task as soon as one ends, before the finished task's cost is known, so a task could start past the cap. Hive's bounded-batch cap does not close the gap alone either: rework (`fix-pr`) is never counted against it (`hive:src/docs/contributor-relay.md:140-160`).

### Option: Local models through goose + Ollama, or pi/omp

goose and pi are in the contributor image (`hive:docs/backend-setup.md:160`), but they add a second agent tool with its own setup, and pi/omp reach a host model only through host networking (`hive:src/docs/contributor-relay.md:240-246`, `hive:Justfile:2570-2610`), which weakens the container isolation (spec constraint).

**Rejected**: chosen instead is Claude Code pointed at a local endpoint, the tool core already supports.

### Option: Forager writes `HIVE_LITELLM_ENDPOINT` into `contributor.env` itself

Set the local model endpoint by editing hive's contributor configuration directly.

**Rejected**: Forager never writes hive's files (design decision 2); today only `just contribute-setup litellm` sets it and hivectl only carries it across (`hive:src/docs/hivectl.md:1438-1446`, `hive:src/pkg/hivectl/profiles.go:344-345`). This needs a hivectl input (new hive change).

## Chosen approach — evidence

- Per-task usage exists and is bounded and honest: the relay sends executor, prewalk and advisor token counts; a run with no usage reads as unknown, never zero (`hive:src/docs/contributor-relay.md:2208-2218`). Cost is derived on the hub from price tables and already shown in aggregate (`cost_per_merged_pr_usd`, `hive:src/docs/contributor-relay.md:1636-1640`, `docs/model-rankings.md`). So a per-task cost exposed to the contributor is a small hive change (already in the design table), and "unknown" maps cleanly onto "when unsure, stop".
- Gating between tasks can use core's own verbs: core's hive client already plans `relay_drain` and `relay_resume` (core plan, Data Structures, Hive client interface). Hive's relay already has a launch-time new-task cap, `HIVE_MAX_NEW_TASKS` (`hive:src/docs/contributor-relay.md:138-160`); exposing it through hivectl (start, and grant more on a running relay) gives a one-task permit with no race; the drain-on-assignment fallback works without it.
- Claude Code against a local endpoint is an existing hive backend: `litellm` launches the claude binary with `ANTHROPIC_BASE_URL` set from `HIVE_LITELLM_ENDPOINT`, never sent to the hive, runs in the contributor container and is a T1/T2 backend (`hive:docs/backend-setup.md:10,41-66`, `hive:src/docs/backend-support-tiers.md:23-24`). vLLM and llm-d self-hosted endpoints are documented flavours.
- Named relays already carry their own backend, model and effort (`hivectl hives add <hive> --relay NAME --backend BACKEND --model MODEL`, `hive:src/docs/hivectl.md:1318,1339,1366-1376`), so a local-model relay is a named relay with backend `litellm` plus an endpoint.
- Model rules decide acceptance through the existing check: `GET /api/contribute/check` answers whether a backend and model are accepted; an empty allowlist accepts all; hives "full of good-first-issue label work can accept anything, including local Ollama models" (`hive:src/docs/contributor-relay.md:1790-1806`). Core's `check_model` already calls it.
- Container to host: hive notes a host proxy is reached via `host.containers.internal` (`hive:Justfile:2068-2072`); pi and omp use host networking instead (`hive:Justfile:1324-1334,2570-2610`). Reaching a loopback-bound model server from a rootless container without host networking is unverified, hence the spike.

## Files examined

- hive:src/docs/contributor-relay.md:138-160 — bounded batches (`HIVE_MAX_NEW_TASKS`); rework is not counted and is still accepted.
- hive:src/docs/contributor-relay.md:233-246 — pi and omp need host networking to reach a host-served model.
- hive:src/docs/contributor-relay.md:406-423 — quota guard readers; `unprovisioned` admits with a warning; codex API key admitted as metered.
- hive:src/docs/contributor-relay.md:874-895 — backend table: `litellm` = Claude Code at your own endpoint, endpoint/key never sent to the hive; goose defaults to local Ollama.
- hive:src/docs/contributor-relay.md:1636-1640 — `rank_by=cost` uses relay-reported tokens; cost is hub-side.
- hive:src/docs/contributor-relay.md:1790-1806 — Model Filter (`contribute_allow_models`, reject unknown), `/api/contribute/check`, local Ollama models as an accepted case.
- hive:src/docs/contributor-relay.md:2208-2218 — per-task `usage` object; unknown is never zero; hub derives cost from price tables.
- hive:docs/backend-setup.md:10,41-66,160 — litellm flavours (vLLM, llm-d self-hosted); contributor image contents.
- hive:src/docs/backend-support-tiers.md:23-24 — claude/litellm are T1/T2.
- hive:src/docs/hivectl.md:1318,1339,1366-1376,1438-1446 — named relays with backend/model; instances inherit the base LiteLLM endpoint; hivectl does not own it.
- hive:src/pkg/hivectl/profiles.go:344-345 — `HIVE_LITELLM_ENDPOINT` carried, not set, by hivectl.
- hive:Justfile:1598-1608,2068-2072,2570-2610 — goose starts host Ollama in local mode; host proxy via `host.containers.internal`; omp host-network opt-in.

## External references

- Ollama Anthropic-compatible Messages API (Ollama docs, "Anthropic compatibility"), which lets Claude Code run against a local Ollama model — the route the local-model spike verifies.
- Podman `host.containers.internal` and pasta host-loopback mapping (Podman 5 networking docs) — whether a loopback-bound model server is reachable without host networking.
- BOINC computing preferences (via the design document) — limits are preferences the client enforces between work units.

## Prior plans / specs consulted

- Plan `20261216171142-5c47cf1c-forager` (Forager core, final): reuse `ForagerState`, `Reason`, `Capabilities`, the `Hive` trait (`check_model`, `relay_start`, `relay_drain`, `relay_resume`), Forager settings file, consent per hive and tool, the quota-reserve policy, Simple View, and the e2e suite against hive's fake hub. Its "never start with an unreadable quota" rule is generalised here into a per-tool budget kind.
- Spec `20261216171142-5c47cf1c-forager` and design `design:forager/decisions-and-research.md` (decisions 1, 2, 4, 8, 9, 10; hive-change table row "Hive showing the contributor each task's cost").
- Sibling working notes for `20261216175747-d6fbd0fa-forager-more-ai-tools`: it leaves pay-per-use (codex API key) to this spec, so the budget kind must be per tool and not Claude-specific.

## Open assumptions

- Hive will expose each finished task's cost (USD, or unknown with a reason) to the contributor through hivectl's machine-readable relay output soon after the task ends. If hive offers it only through a dashboard session or only in aggregate, STOP and ask.
- Hive's "no new tasks" (drain) also refuses pushed rework. If drain lets rework in, STOP and ask: the cap would not hold.
- A rootless podman or docker container can reach a model server on the contributor's machine without host networking. If only host networking works, STOP and ask (isolation constraint).
- Claude Code works against a local Anthropic-compatible endpoint (Ollama, llama.cpp, vLLM) well enough to complete a simple task with a tool-capable model.
- Caps are in US dollars, matching hive's price tables.

## Drafting assumptions

### Cost comes from hive, not from Forager's own prices (discovery)
- **Decision**: Forager counts spending only from the per-task cost hive reports to the contributor; an unknown cost stops work.
- **Rationale**: Spec Technical Approach names hive's cost and the hive change; hive deliberately keeps price tables on the hub.
- **Rejected**: Forager's own price table (copies hive logic); provider billing APIs (extra credentials, lag).

### Local models run as Claude Code at a local endpoint (discovery)
- **Decision**: A local model is lent through hive's existing `litellm` backend (Claude Code with a local Anthropic-compatible endpoint) in the contributor container, never with host networking.
- **Rationale**: Reuses the one AI tool Forager supports, in hive's container, with the endpoint never sent to the hive.
- **Rejected**: goose + Ollama (second tool), pi/omp (need host networking, weakening isolation).

### Chosen direction: per-tool budgets with a between-task gate (architecture)
- **Decision**: Replace core's single reserve with a per-tool budget (subscription, pay per use, local model). Pay-per-use caps are enforced by a gate that admits one task at a time and checks hive-reported cost after each task. Local models run as hive's `litellm` backend in the container and are offered only where the hive's model check accepts them.
- **Rationale**: Keeps policy in the service (design decision 1), cost in hive (spec Technical Approach), and isolation intact (spec constraint); reuses core's drain, resume and model check.
- **Rejected**: Forager price table; billing APIs; quota-guard reading file; drain only when the cap is already reached (race with the next assignment).

### Caps in US dollars, local calendar periods (architecture)
- **Decision**: Caps are in USD; the day resets at local midnight and the month on the 1st, local time.
- **Rationale**: Hive's price tables are in USD (`cost_per_merged_pr_usd`); local time matches what a contributor expects.
- **Rejected**: Provider billing periods (vary per provider, unknowable without billing access); UTC (surprising to contributors).

### No hard stop mid-task; the last task may overrun (architecture)
- **Decision**: Caps are checked between tasks only; a running task is never stopped for spending.
- **Rationale**: Spec Technical Approach says "checked between tasks"; the design defers the optional hard stop.
- **Rejected**: Stopping a task at the cap (out of scope; loses work); predicting a task's cost before admitting it (no reliable estimate).

### Caps count only Forager's tasks (architecture)
- **Decision**: The ledger counts the cost of tasks run through Forager, across all hives, per tool; the contributor's own use of the same key is not counted.
- **Rationale**: Forager can only measure what hive reports; billing access is rejected.
- **Rejected**: Whole-account spending (needs billing credentials).

### A hive that cannot answer the model check is not offered the local model (architecture)
- **Decision**: Only an explicit "accepted" offers the local model.
- **Rationale**: "When unsure, stop" and the acceptance criterion "not offered for a hive whose rules refuse it".
- **Rejected**: hive launcher behaviour of starting anyway when the check cannot answer.

### Conventions (architecture)
- **Decision**: No conventions selected; the knowledge base has none.
- **Rationale**: always-applied load returned no entries.
- **Rejected**: n/a.

### Ledger kept by Forager, reconciled from hive (components)
- **Decision**: Forager keeps its own spending ledger in its data directory instead of asking hive for totals.
- **Rationale**: Totals must survive restarts and work across hives; per-day and per-month sums are Forager's own policy, not hive logic.
- **Rejected**: Asking hive for a contributor's spending totals (no such endpoint; dashboard session needed for `/api/contribute/me`).

### SetBudget replaces SetReserve (data_structures)
- **Decision**: Core's `SetReserve{percent}` command is folded into `SetBudget{tool, budget}`; a subscription budget carries the reserve.
- **Rationale**: One budget per tool is the design's model; keeping both commands would allow contradictory state.
- **Rejected**: Adding SetCaps alongside SetReserve (two sources of truth).

### Pay per use needs at least one cap (data_structures)
- **Decision**: A pay-per-use budget must have a daily or a monthly cap set before work starts.
- **Rationale**: "Forager never uses a tool whose budget it cannot measure" and the spec's purpose; an uncapped pay-per-use tool would spend without limit.
- **Rejected**: Allowing an uncapped pay-per-use tool.

### Local model server reached with core's existing network permission (dependencies)
- **Decision**: No new Flatpak permission for local models; core's network access reaches a localhost model server.
- **Rationale**: Flatpak's network share includes the host loopback; the relay container reaches the server through hive, not Forager.
- **Rejected**: A new host-network or filesystem permission.

### Two end-to-end tasks, one per milestone (tasks)
- **Decision**: Each milestone ends with its own end-to-end task so it can be validated on its own.
- **Rationale**: Milestones must be independently deliverable.
- **Rejected**: One combined e2e task at the end.

### E2E scenarios pending until hive's fake hub reports cost (tasks)
- **Decision**: If the fake hub cannot yet script task costs, the spending scenarios are marked pending with the hive issue link, not faked inside Forager.
- **Rationale**: Faking hive behaviour in Forager would test a copy of hive logic.
- **Rejected**: A Forager-side fake cost source in the e2e layer.

## Rehydration cues

- `spektacular spec file read 20261216175747-9f4a5ebb-forager-spending-caps-and-local-models`
- `spektacular plan file read 20261216171142-5c47cf1c-forager plan` (and `context`)
- `spektacular design read --data '{"source":"design","path":"forager/decisions-and-research.md"}'`
- In the hive clone: `sed -n 138,160p src/docs/contributor-relay.md`, `sed -n 2208,2218p src/docs/contributor-relay.md`, `sed -n 1790,1806p src/docs/contributor-relay.md`, `sed -n 1,70p docs/backend-setup.md`.
