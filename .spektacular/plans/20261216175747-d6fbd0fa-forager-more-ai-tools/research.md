---
created_date: "2026-12-16"
document_status: final
closed_date: "2026-12-16"
---

# Research: 20261216175747-d6fbd0fa-forager-more-ai-tools

## Alternatives considered and rejected

- **Run Kiro the way hive does today (local mode on the host).** Rejected: hive runs Kiro only in local, unconfined mode (`hive:Justfile:1250-1256` refuses container mode); the spec forbids any task outside a container. Kiro waits for a hive change adding container mode.
- **Forager signs in to each tool itself on the host (running `codex login`, `kiro-cli login` and so on).** Rejected: copies hive's credential staging (`hive:Justfile:2293-2698`), and agy never reads the host home (`hive:Justfile:2660-2698`), so a host login would not even reach it. Sign-in goes through hivectl and the contributor container, as the design's hive-change row already says.
- **Detect expired logins by reading the relay's console log or pane text.** Rejected: copies the relay's pane classifier (`hive:bin/lib/pane-classifier.js:642-699,1145-1151`) and its login hold logic; the spec forbids copying relay logic. The relay must report the hold with the tool in its status.
- **Admit Codex API-key logins as the relay does (metered credits with a warning).** Rejected: the design (§4) says Forager never uses a tool whose budget it cannot measure; pay-per-use caps belong to spec `20261216175747-9f4a5ebb-forager-spending-caps-and-local-models`.
- **A per-tool Forager module for every tool.** Rejected: hive already abstracts tools as a backend name plus model and effort (`hive:src/pkg/hivectl/relays.go:31-36`); Forager adds a data-driven tool catalogue instead of tool-specific code paths.
- **Offer Gemini through agy (both use Google's quota pool).** Rejected: they are distinct CLIs; agy is Google Antigravity (`hive:src/Dockerfile.contributor:514-537`). Gemini CLI needs relay wiring from hive.

## Chosen approach — evidence

- Backend identifiers and configuration: `KNOWN_BACKENDS` = claude, codex, agy, kiro, no gemini (`hive:config/backends.conf:22`); relay picks `AGENT_BACKEND`, `AGENT_MODEL`, `AGENT_REASONING_EFFORT` from profile fields `backend/model/effort` (`hive:src/pkg/hivectl/profiles.go:92,351-353`); named relays `Relay{Name, Backend, Model, Effort}` (`hive:src/pkg/hivectl/relays.go:31-36`); `hivectl hives add <hive> --relay <name> --backend --model --effort` (`hive:src/pkg/hivectl/commands/hives.go:395-409`).
- A backend must pass `just contribute-check <backend>` (writes `~/.config/hive/checked-backends`) before a relay can use it (`hive:Justfile:495-508`; `relays.go:248-265`); needs a checkout, so a checkout-free check is a hive change.
- Changing a stopped relay's backend, model and effort exists only in the terminal UI (`hive:src/docs/hivectl.md:1158`); no CLI verb, so a hivectl relay edit with machine-readable output is a hive change.
- Credentials per tool: Claude access-token-only allowlist (`hive:Justfile:2293,2329-2336`); Codex whole `~/.codex` staged (`Justfile:2486-2488`); agy signs in inside the container, optional persistence in `~/.local/share/hive/agy-auth` (`Justfile:2660-2698`); Kiro host-only (`Justfile:1250-1256`, `KIRO_API_KEY` forwarded at `:2774`).
- Sign-in flows hive documents: `codex login --device-auth` (`Justfile:220`), `kiro-cli login` browser or device flow (`Justfile:372`), agy interactive Google OAuth in the pane with no link surfaced (`bin/contributor-relay.js:9843-9862`). No hivectl command reports any tool's sign-in state (`src/pkg/hivectl/login.go` is hive's own GitHub login).
- Quota guard readers: claude, codex, agy, gemini (via agy's prober), kiro (`bin/contributor-relay.js:1227`; `src/pkg/rotation/contributorreading.go:76-81`; `rotation.go:2225-2241`); Kiro needs `KIRO_API_KEY` for a reading, one monthly window (`rotation.go:2050-2057,2107-2112`); non-standard windows still checked against the reserve (`contributor-relay.js:1737`); Codex API key = `auth_mode:"api_key"` with no windows, admitted with warning (`src/docs/contributor-relay.md:420`).
- Login holds: pane patterns are Claude Code's only (`pane-classifier.js:1145-1151`); startup needs-login for gemini and agy only (`:642-643,699`); none for codex or headless kiro; `relay-status.json` never names the backend or records a login hold (`contributor-relay.js:2513-2575`; `src/pkg/hivectl/relay_status.go:18-41`).
- Model check: `GET /api/contribute/check?backend=&model=&effort=` returns `allowed, reason, accepted_models, min_reasoning_effort, model_guidance` (`src/pkg/dashboard/contribute_admission_check.go:55-66`); model allow-list is hive-wide (`:26`); effort vocabularies per backend for claude, codex, agy only; kiro and gemini have no effort control (`src/crux/config/agent_runtime.go:253-258`; `src/pkg/config/contribute_effort.go:19,59-84`).
- Core already has the extension points: `Hive::check_model(hive, tool, …)`, consent records per hive and tool, `LoginExpired{which}`, `SetupChecks` per sign-in (core plan, Data Structures).

## Files examined

- hive:config/backends.conf:22,50 — known relay backends; kiro binary `kiro-cli`.
- hive:Justfile:137-224,372,495-508,1250-1261,2293-2698,2774,3518-3534 — preflight, check list, container modes, credential staging, quota controls.
- hive:bin/contributor-relay.js:14,1131-1132,1227,1472-1473,1737,2513-2575,3306-3400,5587-5589,5766-5778,9804-9880,10027-10052,14919-14928 — backend env, quota guard, status file, login hold, effort flags, login banners.
- hive:bin/lib/pane-classifier.js:642-699,1145-1151 — needs-login patterns per tool.
- hive:src/pkg/hivectl/{profiles.go:92,351-353; relays.go:31-47,248-360; relay_status.go:18-79; commands/hives.go:380-409,828} — profile fields, relay struct, check client, status parsing.
- hive:src/pkg/dashboard/contribute_admission_check.go:26,55-93 — check response; hive-wide model list.
- hive:src/pkg/config/contribute_effort.go:19,59-84; src/crux/config/agent_runtime.go:253-258 — effort ladder and per-backend vocabularies.
- hive:src/pkg/rotation/{contributorreading.go:76-81,212-235; rotation.go:1033-1240,2050-2112,2225-2241} — quota readers per provider.
- hive:src/docs/contributor-relay.md:406-423 — quota guard reader set, Gemini has no relay wiring, API-key handling.
- hive:src/docs/backend-support-tiers.md:22-24,535-590 — claude/codex T1-T2, agy and kiro T3, gemini outside relay tiers.
- hive:src/docs/hivectl.md:1158,1303-1339 — relay backend edit in the TUI only; setup needs `contribute-setup <backend>`.
- hive:src/Dockerfile.contributor:514-537 — agy = Google Antigravity CLI in the image; no Gemini CLI.

## External references

- None beyond hive's source and the design document; each tool's own sign-in behaviour (device code, browser OAuth) is taken from hive's documentation of it, not from the vendors' docs.

## Prior plans / specs consulted

- Plan `20261216171142-5c47cf1c-forager` (core, final): architecture, `Hive` trait, `ForagerState`, `Reason`, `SetupChecks`, consent per hive and tool, sign-in, expired-login notification, e2e suite and hive-change proposal format (`docs/hive-changes/*.md`). This plan extends those components.
- Spec `20261216175747-9f4a5ebb-forager-spending-caps-and-local-models` (sibling, epic list): owns pay-per-use caps, so API-key logins are held here, not capped.
- Design `design:forager/decisions-and-research.md` §4, §8, §11, §12 and the hive-change table.

## Open assumptions

- Hive accepts the new changes (Gemini CLI relay wiring, Kiro in container mode, per-tool sign-in status and browser-link sign-in through hivectl, per-tool login-hold reporting, checkout-free backend check and relay edit). Until each lands, Forager hides that tool behind its capability with a plain reason.
- Each tool's sign-in can run inside the contributor container and surface a URL or device code (Codex device auth and Kiro device flow suggest yes; agy and Gemini unverified).
- Kiro's quota reading needs `KIRO_API_KEY`; whether a `kiro-cli login` alone can be read is for hive to settle. Without a reading, Forager does not start Kiro.
- The fake AI tool fixture can impersonate each backend name (needed for per-tool e2e tests).

## Drafting assumptions

### Chosen direction: data-driven AI tool catalogue with one capability-gated gate (architecture)
- **Decision**: extend core with a catalogue of tools (backend name, effort vocabulary, sign-in route, required hivectl capability) and generalise core's sign-in, model check, consent and expired-login flows to take the tool; one service-side gate (supported, signed in, measurable subscription quota, hive accepts model and effort, consent) decides whether a relay may take work.
- **Key design decisions**: tools hive cannot run safely yet are shown but unavailable, behind capabilities; changing a relay's tool drains it first and then sets the tool through hivectl; tools without effort control show effort as not used; API-key logins are held.
- **Rejected**: per-tool adapters (duplicate code, tempt copying relay logic); shipping only Codex and agy now (contradicts the spec's four tools).

### Changing a running relay's tool drains first (architecture)
- **Decision**: a tool change uses core's "no new tasks" drain, then edits the relay through hivectl and needs consent before work resumes.
- **Rationale**: hive edits only a stopped relay's backend (`hive:src/docs/hivectl.md:1158`); draining loses no work.
- **Rejected**: stopping the running task (loses work, breaks the constraint on suspending and quitting).

### No conventions apply (architecture)
- **Decision**: conventions section states none apply.
- **Rationale**: `knowledge always-applied` returned no entries for store `forager`.
- **Rejected**: none.

### Unready tools wait behind hive capabilities (discovery)
- **Decision**: Gemini (no relay wiring), Kiro (host-only, unconfined) and any tool whose sign-in or login-hold reporting hive lacks are shown but cannot be started until hivectl advertises the matching capability; each gap becomes a hive change proposal.
- **Rationale**: the spec requires all four tools but forbids unconfined tasks and copying relay logic; core's capability-and-fallback pattern already handles missing hive features.
- **Rejected**: running Kiro locally (breaks the container constraint); dropping Gemini or Kiro from scope (contradicts the spec).

### API-key logins are held, not capped (discovery)
- **Decision**: a tool signed in with an API key (pay-per-use, e.g. Codex `auth_mode: api_key`) is shown as "pay-per-use needs a spending cap" and never started by this spec.
- **Rationale**: design §4, never use a tool whose budget cannot be measured; caps are the spending-caps spec's scope.
- **Rejected**: admitting with a warning as the relay does (spends money unmeasured).

### Core plan is a cross-plan prerequisite, not a task dependency (tasks)
- **Decision**: tasks with no in-plan prerequisite say `Depends on: none`; the Dependencies section states that core's sign-in, consent, drain and expired-login tasks must be done first.
- **Rationale**: task dependencies must name tasks in this plan; the epic orders the specs.
- **Rejected**: duplicating core tasks here.

### Proposed hivectl verbs are working names (tasks)
- **Decision**: context names `hivectl tools status|sign-in|check` and `hivectl relays set` as the proposed contract; the hive client adapts to whatever shape hive accepts, as core's open question already allows.
- **Rationale**: hive's maintainers decide the final command names.
- **Rejected**: leaving the contract unnamed (proposals could not be filed as they stand).

### Design-table rows added by the proposals task (tasks)
- **Decision**: the agent proposals task records the new rows in the design document through `spektacular design`, as core's proposals task did for its row.
- **Rationale**: consistent with core; the planning run itself must not edit the design.
- **Rejected**: a separate human task (no secrets or outside access needed).

## Rehydration cues

- `spektacular spec file read 20261216175747-d6fbd0fa-forager-more-ai-tools`
- `spektacular plan file read 20261216171142-5c47cf1c-forager plan` (and `context`)
- `spektacular design read --data '{"source":"design","path":"forager/decisions-and-research.md"}'`
- Grep the hive v6 clone for `KNOWN_BACKENDS`, `BACKEND_LOGIN_HELP`, `needs-login`, `contribute_admission_check`, `contributorreading`.
