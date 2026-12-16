---
created_date: "2026-12-16"
document_status: final
closed_date: "2026-12-16"
---

# Context: 20261216175747-d26dc98f-forager-several-hives

## Current State Analysis

The forager repository holds no code yet; Forager core (plan `20261216171142-5c47cf1c-forager`) defines the layout this plan extends: a Rust workspace with `crates/forager-core` (state, reasons, protocol, hive client, service) and the Tauri app in `src-tauri`, a framework-free interface in `ui/`, interface tests in `tests/ui/`, end-to-end tests in `tests/e2e/`, and hive change proposals in `docs/hive-changes/`. Core models one joined hive. Hive v6 already offers what this spec needs except shares: hubs and per-origin identity reuse (`hive:src/docs/hivectl.md:1383-1414,1950-1980`), `hives disable|enable|remove` (`:1603-1617,1741-1745`), repository selections edited with `hives repos` (`hive:src/pkg/hivectl/commands/hives_repos.go:114-124`) and enforced fail-closed by the relay for hives advertising `repo_scope_v1` (`hive:bin/contributor-relay.js:2341-2389`), and per-hive readiness plus the current task's hive in relay status (`hive:src/pkg/hivectl/relay_status.go:17-42`). The relay chooses between hives only by rank (`ranked|spread|neediest`, `hive:bin/contributor-relay.js:3923-3985`).

## Per-Task Technical Notes

All paths are files in the `forager` repository unless prefixed `hive:` (hivecommons/hive branch v6, read-only reference). File names follow core's context document; where core's implementation chose different names, follow core's.

### Task: Write the share proposal and extend core's proposals
- `docs/hive-changes/commons-shares.md` — new: `share` (positive integer, default 100) on each profile in `profiles.yml` (today `Profile` has no such field, `hive:src/pkg/hivectl/profiles.go:83-106`); `hivectl hives set <name> --share N` (extends `hive:src/pkg/hivectl/commands/hives_set.go:57`); `shares` strategy accepted by `ValidateCommonsStrategy` (`hive:src/pkg/hivectl/profiles.go:629-636`) and by the relay's strategy set (`hive:bin/contributor-relay.js:143-152`), projected as an aligned `HIVE_HUB_SHARE` list; selection rule beside `chooseSpreadHub`/`chooseNeediestHub` (`hive:bin/contributor-relay.js:3927-3985`): among hubs passing `hubHasSelectedWork`, pick lowest tasks-taken-since-change ÷ share, fall through on `unavailable`; a `shares` token in hivectl's capabilities command (core proposal) and in relay status. Fallback: Forager shows `SharesUnavailable`. Note that an old relay maps unknown strategies to `ranked` (knowledge `gotchas/hive-unknown-commons-strategy.md`).
- `docs/hive-changes/hivectl-json-and-capabilities.md` — extend core's proposal: JSON results for `hives repos`, `hives remove`, `hives disable|enable`, `hives set --share`, `hives strategy`; `hives list -o json` includes selection summary and share.
- `docs/hive-changes/fake-hub-fixture.md` — extend core's proposal: two hives behind one `GET /api/hives`, each with `/api/contribute/repositories`, `/api/contribute/status` open work, `repo_scope_v1` and `task_declined` handling (`hive:bin/contributor-relay.js:2360-2389`).
- `docs/hive-changes/README.md` — index entry for the share proposal.
- `docs/design/forager/decisions-and-research.md` — add the "Several hives" share row through `spektacular design author`, never by hand.
- Complexity: Low. Token estimate: ~20k. Agent strategy: single agent.

### Task: File the share proposal with hive
- Person files `docs/hive-changes/commons-shares.md` and the two extensions as issues or RFCs in hivecommons/hive and adds each link at the top of its proposal.
- Checked by: each of the three proposal files carries a hive issue link.

### Task: Several hives in the state, protocol and hive client
- `crates/forager-core/src/state.rs` — `hive: Option<HiveRef>` → `hives: Vec<JoinedHive>`, `RepoChoice`, `ShareView`, `LeaveChoice`, per-hive readiness; `Capabilities.repo_scope` (per hive), `Capabilities.shares`.
- `crates/forager-core/src/reason.rs` — `HiveConsentNeeded`, `LeavingHive`, `RepoChoiceUnenforceable`, `SharesUnavailable`, `NoRepositoriesChosen` with plain text.
- `crates/forager-core/src/protocol.rs` — `LeaveHive`, `SetRepos`, `SetShare`, `ListHiveRepos`, event `HiveRepos`; bump protocol version.
- `crates/forager-core/src/hive/mod.rs` — new trait methods per the plan's Data Structures.
- `crates/forager-core/src/hive/hivectl.rs` — `hives list -o json` (`hive:src/pkg/hivectl/commands/hives.go:221-234`), `hives repos <hive> -o json` and edit operations, one per call (`hive:src/pkg/hivectl/commands/hives_repos.go:114-124`), `hives disable|enable|remove --yes` (`hive:src/docs/hivectl.md:1603-1617,1741-1745`); per-hive readiness from relay status `subscriptions[].readiness` (`hive:src/pkg/hivectl/relay_status.go:28-33`): `scope-unsupported` → `repo_scope=false`.
- `crates/forager-core/src/hive/http.rs` — `GET /api/contribute/repositories` per hive (HTTPS, no redirects, as core).
- `crates/forager-core/src/hive/fake.rs` — several hives, selections, shares, missing capabilities.
- `crates/forager-core/src/service/mod.rs` — every core use of the single hive moved to the list; current task's hive from `current_task.hive`.
- `crates/forager-core/tests/hive_fixtures/` — recorded listings with two hives, selections, shares, older hivectl without shares, relay with `scope-unsupported`.
- `crates/forager-core/tests/state.rs`, `crates/forager-core/tests/protocol.rs` — list cases; one-hive regression.
- Complexity: Medium. Token estimate: ~45k. Agent strategy: 2 parallel agents (state and protocol; hive client), then integrate in the service.

### Task: Join further hives with consent
- `crates/forager-core/src/service/join.rs` — core's join reused for a further hive; refuse until `GiveConsent{hive, tool}` is recorded; never pass `--follow` other than `off` and never run `hives hub refresh` (`hive:src/docs/hivectl.md:1398-1405,1966-1969`); identity reused by origin (`:1407-1414`).
- `crates/forager-core/src/service/consent.rs` — new: reconciler over `hives` and consent records; disable unconsented enabled hives; hand back a running task whose `current_task.hive` lacks consent (core's hand-back verb).
- `ui/choose-hive.ts` — mark already-joined hives; skip the sign-in step when GitHub sign-in is present.
- `ui/consent.html` — unchanged wording, now shown per further hive.
- `crates/forager-core/tests/consent.rs`, `crates/forager-core/tests/join.rs`, `tests/ui/consent.spec.ts` — second-hive cases.
- Complexity: Medium. Token estimate: ~35k. Agent strategy: single agent.

### Task: Hives screen
- `ui/hives.html`, `ui/hives.ts` — new, per the plan's Hives screen mock-up; list rendered from `ForagerState.hives`; buttons for Join, Repositories, Share, Leave; live region for consent-needed and left-hive announcements.
- `ui/simple-view.html` — link to the Hives screen.
- `ui/styles.css` — list and focus styles.
- `tests/ui/hives.spec.ts` — keyboard traversal and automated accessibility check.
- Complexity: Medium. Token estimate: ~30k. Agent strategy: single agent.

### Task: Choose repositories
- `crates/forager-core/src/service/repos.rs` — new: `SetRepos` → minimal hivectl operations: `All` → `--reset --yes`; `Only[ids]` from legacy → `--select all-current` then `--exclude` for each unchosen (or `--select none` then `--include` each, whichever is shorter); read back with `hives repos -o json`. Warn with `RepoChoiceUnenforceable` when relay readiness is `scope-unsupported` (`hive:bin/contributor-relay.js:2369-2376`); see knowledge `architecture/hive-repository-scope-enforcement.md`.
- `ui/repos-dialog.html`, `ui/repos-dialog.ts` — new: checklist from `HiveRepos`.
- `crates/forager-core/tests/repos.rs`, `tests/ui/repos-dialog.spec.ts`.
- Complexity: Medium. Token estimate: ~30k. Agent strategy: single agent.

### Task: Leave a hive
- `crates/forager-core/src/service/leave.rs` — new: write `leaving[hive]` first; `hives disable`; if `current_task.hive == hive` and `current_task.draining` (`hive:src/pkg/hivectl/relay_status.go:35-42`): `Finish` waits for the task to end, `HandBack` uses core's hand-back verb; then `hives remove <hive> --yes` (`hive:src/pkg/hivectl/profiles_ops.go:118`); then drop consent and leaving entries. Each step idempotent; resume on service start.
- `crates/forager-core/src/settings.rs` — `leaving` map.
- `ui/leave-dialog.html` — finish or hand back, shown only with a task in progress for that hive.
- `crates/forager-core/tests/leave.rs` — restart at each step; never remove while the hive holds a task.
- Complexity: Medium. Token estimate: ~35k. Agent strategy: single agent.

### Task: Share work between hives
- `crates/forager-core/src/service/shares.rs` — new: when `Capabilities.shares`, `SetShare` → `hives set <hive> --share N`, and `hives strategy shares` once; portion = share ÷ sum over enabled hives; otherwise `SharesUnavailable`, leave the strategy untouched.
- `ui/hives.ts` — share field (number input, labelled) and portion text.
- `crates/forager-core/tests/shares.rs`, `tests/ui/hives.spec.ts` — share cases with and without capability.
- Complexity: Low. Token estimate: ~20k. Agent strategy: single agent.

### Task: Two-hive end-to-end scenarios
- `tests/e2e/two_hives.rs` (or the e2e harness core chose) — scenarios: second join with no sign-in prompt; no task before consent; repository choice respected; shares within 10 points over 20 tasks (skipped with reason when the fake hub's hive lacks shares); leave finish and leave hand-back with no task held; pause and quit with two hives joined.
- `.github/workflows/ci.yml` — include the two-hive scenarios.
- `.github/workflows/compat.yml` — two-hive scenarios against oldest and newest supported hive releases, expecting `SharesUnavailable` / `RepoChoiceUnenforceable` where capabilities are missing.
- Complexity: High. Token estimate: ~50k. Agent strategy: parallel scenario authoring, sequential CI integration.

## Testing Strategy

- State, protocol and hive client task: Rust tests in `crates/forager-core/tests/` against the fake hive client and recorded hivectl outputs (two hives, selections, shares, older hivectl, `scope-unsupported`); one-hive regression.
- Join and consent, repositories, leave and shares tasks: unit tests of the consent reconciler, the repository-operation mapping, the leave state machine (restart at every step) and capability gating; interface tests in `tests/ui/` with keyboard traversal and an automated accessibility check for the Hives screen, repository dialog, share field and leave dialog.
- Two-hive end-to-end task: scenarios in `tests/e2e/` against hive's fake hub with two hives on every pull request (second join with no sign-in prompt; no task before consent; repository choice respected; shares within 10 points over 20 tasks when supported; both leave choices with no task held; pause and quit with two hives); the same scenarios in the scheduled compatibility run.
- Manual items (Orca and keyboard pass over the new screens, wording review of new reasons and the leave dialog, post-release hive-records check) go to the implementation test plan, as plan.md's Testing Approach lists.

## Project References

- Spec: `20261216175747-d26dc98f-forager-several-hives`, spec 2 of epic `20261216171142-5c47cf1c-forager`.
- Plan built on: `20261216171142-5c47cf1c-forager` (Forager core, final).
- Design: `forager/decisions-and-research.md` from the `design` design source (`docs/design/` in the forager repo).
- Knowledge (repo tier, store `forager`): `architecture/hive-repository-scope-enforcement.md`, `gotchas/hive-unknown-commons-strategy.md`.
- Repo roots: `forager` at the project root (only registered repo). Reference repository read via a shallow clone: hivecommons/hive branch v6.

## Token Management Strategy

| Tier | Token Budget | Agent Strategy |
|------|-------------|----------------|
| Low | ~10k | Single agent, sequential |
| Medium | ~25k | 2-3 parallel agents |
| High | ~50k+ | Parallel analysis, sequential integration |

## Migration Notes

Core's single-hive state and protocol become a list; the protocol version is bumped, so a window and service from different builds refuse each other as core designed. Forager's settings gain a `leaving` map; existing consent records carry over. Hive's profiles are never migrated by Forager: a hive with no saved selection stays unrestricted until the contributor narrows it.

## Performance Considerations

The service re-reads hivectl's hive listing only after its own changes and when relay status or the profiles revision changes, not on a tight poll. Leaving waits on relay status events, not busy polling.
