---
created_date: "2026-12-16"
---

# Planning summary: 20261216171142-5c47cf1c-forager

## Decisions
- **Local protocol version** — plans: advanced view, several hives, notifications, spending caps, more AI tools, working hours, snooze. Outcome: one whole number, raised by one each time a spec that changes the protocol lands; window and service must match exactly.
- **Who adds rows to the design document's hive-change table** — plans: all nine. Outcome: every new row was added during epic planning; plans reference the rows and no task edits the table.
- **The platform layer** — plans: macOS, Windows. Outcome: both keep the task, reworded "create the platform interface if it does not exist yet"; whichever ships first creates it.
- **Where the quota reserve lives** — plans: working hours, spending caps. Outcome: the global reserve lives in the per-tool budget (core's single reserve until spending caps lands); a per-hive override stores a reserve that applies to subscription budgets for that hive.
- **Snooze and the 65-minute hold** — plans: snooze, core. Outcome: hive keeps the proposed 60-minute default and is asked to allow holds of 65 minutes or more and advertise each hive's effective hold; shorter holds hand the task back while the snooze continues.
- **Windows and macOS against the pinned-image constraint** — plans: Windows, macOS. Outcome: an OS that cannot build or run in a container builds and tests on a pinned machine image of that OS, and its releases are built only there (constraint added to both specs).

## Order added for shared files
- Added: `20261216175747-e4fb451b-forager-advanced-view-and-statistics` now depends on `20261216175747-d26dc98f-forager-several-hives`. Both change `forager:hive:src/pkg/hivectl/profiles.go`, `forager:docs/hive-changes/hivectl-json-and-capabilities.md`, `forager:docs/hive-changes/fake-hub-fixture.md`, `forager:docs/hive-changes/README.md`, `forager:crates/forager-core/src/state.rs`, `forager:crates/forager-core/src/reason.rs`, `forager:crates/forager-core/src/protocol.rs`, `forager:crates/forager-core/src/hive/mod.rs`, `forager:crates/forager-core/src/hive/hivectl.rs`, `forager:hive:src/pkg/hivectl/relay_status.go`, `forager:crates/forager-core/src/hive/http.rs`, `forager:crates/forager-core/src/hive/fake.rs`, `forager:ui/simple-view.html`, `forager:crates/forager-core/src/settings.rs`, `forager:.github/workflows/ci.yml`.
- Added: `20261216175747-e4fb451b-forager-advanced-view-and-statistics` now depends on `20261216175747-75bced83-forager-working-hours-and-relay-limits`. Both change `forager:hive:src/docs/contributor-relay.md`, `forager:docs/hive-changes/fake-hub-fixture.md`, `forager:docs/hive-changes/README.md`, `forager:crates/forager-core/src/settings.rs`, `forager:crates/forager-core/src/state.rs`, `forager:crates/forager-core/src/reason.rs`, `forager:crates/forager-core/src/protocol.rs`, `forager:crates/forager-core/src/service/relay.rs`, `forager:hive:src/pkg/hivectl/relay_status.go`, `forager:crates/forager-core/src/hive/mod.rs`, `forager:crates/forager-core/src/hive/hivectl.rs`, `forager:crates/forager-core/src/hive/fake.rs`, `forager:ui/simple-view.html`, `forager:crates/forager-core/src/service/pause.rs`, `forager:crates/forager-core/src/service/quit.rs`, `forager:.github/workflows/ci.yml`.
- Added: `20261216175747-e4fb451b-forager-advanced-view-and-statistics` now depends on `20261216175747-27f203a2-forager-snooze-and-fine-grained-controls`. Both change `forager:hive:src/docs/contributor-relay.md`, `forager:hive:src/pkg/hivectl/relay_status.go`, `forager:docs/hive-changes/fake-hub-fixture.md`, `forager:docs/hive-changes/README.md`, `forager:crates/forager-core/src/settings.rs`, `forager:crates/forager-core/src/state.rs`, `forager:crates/forager-core/src/reason.rs`, `forager:crates/forager-core/src/protocol.rs`, `forager:crates/forager-core/src/hive/mod.rs`, `forager:crates/forager-core/src/hive/hivectl.rs`, `forager:crates/forager-core/src/hive/fake.rs`, `forager:crates/forager-core/src/service/pause.rs`, `forager:crates/forager-core/src/service/relay.rs`, `forager:ui/simple-view.html`, `forager:.github/workflows/ci.yml`.
- Added: `20261216175747-fa85783f-forager-task-needs-you-notifications` now depends on `20261216175747-d26dc98f-forager-several-hives`. Both change `forager:docs/hive-changes/README.md`, `forager:crates/forager-core/src/state.rs`, `forager:crates/forager-core/src/reason.rs`, `forager:crates/forager-core/src/protocol.rs`, `forager:crates/forager-core/tests/protocol.rs`, `forager:ui/simple-view.html`, `forager:.github/workflows/compat.yml`.
- Added: `20261216175747-fa85783f-forager-task-needs-you-notifications` now depends on `20261216175747-75bced83-forager-working-hours-and-relay-limits`. Both change `forager:docs/hive-changes/README.md`, `forager:crates/forager-core/src/state.rs`, `forager:crates/forager-core/src/reason.rs`, `forager:crates/forager-core/src/protocol.rs`, `forager:ui/simple-view.html`, `forager:ui/simple-view.ts`, `forager:.github/workflows/compat.yml`.
- Added: `20261216175747-fa85783f-forager-task-needs-you-notifications` now depends on `20261216175747-27f203a2-forager-snooze-and-fine-grained-controls`. Both change `forager:docs/hive-changes/README.md`, `forager:crates/forager-core/src/state.rs`, `forager:crates/forager-core/src/reason.rs`, `forager:crates/forager-core/src/protocol.rs`, `forager:ui/simple-view.html`, `forager:ui/simple-view.ts`, `forager:src-tauri/src/tray.rs`, `forager:.github/workflows/compat.yml`.
- Added: `20261216175747-fa85783f-forager-task-needs-you-notifications` now depends on `20261216175747-e4fb451b-forager-advanced-view-and-statistics`. Both change `forager:/api/contribute/me`, `forager:docs/hive-changes/README.md`, `forager:crates/forager-core/src/state.rs`, `forager:crates/forager-core/src/protocol.rs`, `forager:crates/forager-core/src/reason.rs`, `forager:ui/simple-view.html`.
- Added: `20261216175747-9f4a5ebb-forager-spending-caps-and-local-models` now depends on `20261216175747-d26dc98f-forager-several-hives`. Both change `forager:hive:src/pkg/hivectl/profiles.go`, `forager:docs/hive-changes/README.md`, `forager:crates/forager-core/src/state.rs`, `forager:crates/forager-core/src/reason.rs`, `forager:crates/forager-core/src/protocol.rs`, `forager:crates/forager-core/src/hive/mod.rs`, `forager:crates/forager-core/src/hive/hivectl.rs`, `forager:hive:src/docs/hivectl.md`, `forager:crates/forager-core/src/hive/fake.rs`, `forager:crates/forager-core/src/settings.rs`, `forager:.github/workflows/ci.yml`.
- Added: `20261216175747-9f4a5ebb-forager-spending-caps-and-local-models` now depends on `20261216175747-75bced83-forager-working-hours-and-relay-limits`. Both change `forager:hive:src/docs/contributor-relay.md`, `forager:docs/hive-changes/README.md`, `forager:crates/forager-core/src/settings.rs`, `forager:crates/forager-core/src/service/gate.rs`, `forager:crates/forager-core/src/state.rs`, `forager:crates/forager-core/src/reason.rs`, `forager:crates/forager-core/src/protocol.rs`, `forager:crates/forager-core/tests/gate.rs`, `forager:docs/permissions.md`, `forager:crates/forager-core/src/service/policy.rs`, `forager:crates/forager-core/src/service/relay.rs`, `forager:crates/forager-core/src/hive/mod.rs`, `forager:crates/forager-core/src/hive/hivectl.rs`, `forager:crates/forager-core/src/hive/fake.rs`, `forager:ui/simple-view.ts`, `forager:.github/workflows/ci.yml`.
- Added: `20261216175747-9f4a5ebb-forager-spending-caps-and-local-models` now depends on `20261216175747-27f203a2-forager-snooze-and-fine-grained-controls`. Both change `forager:hive:src/docs/contributor-relay.md`, `forager:docs/hive-changes/README.md`, `forager:crates/forager-core/src/settings.rs`, `forager:crates/forager-core/src/state.rs`, `forager:crates/forager-core/src/reason.rs`, `forager:crates/forager-core/src/protocol.rs`, `forager:crates/forager-core/src/hive/mod.rs`, `forager:crates/forager-core/src/hive/hivectl.rs`, `forager:crates/forager-core/src/hive/fake.rs`, `forager:crates/forager-core/src/service/policy.rs`, `forager:crates/forager-core/src/service/relay.rs`, `forager:ui/simple-view.ts`, `forager:.github/workflows/ci.yml`.
- Added: `20261216175747-9f4a5ebb-forager-spending-caps-and-local-models` now depends on `20261216175747-e4fb451b-forager-advanced-view-and-statistics`. Both change `forager:docs/hive-changes/README.md`, `forager:crates/forager-core/src/state.rs`, `forager:hive:src/pkg/hivectl/profiles.go`, `forager:hive:src/docs/contributor-relay.md`, `forager:crates/forager-core/src/protocol.rs`, `forager:crates/forager-core/src/reason.rs`, `forager:crates/forager-core/src/hive/mod.rs`, `forager:crates/forager-core/src/hive/hivectl.rs`, `forager:crates/forager-core/src/hive/fake.rs`, `forager:crates/forager-core/src/service/relay.rs`, `forager:crates/forager-core/src/settings.rs`, `forager:.github/workflows/ci.yml`.
- Added: `20261216175747-9f4a5ebb-forager-spending-caps-and-local-models` now depends on `20261216175747-fa85783f-forager-task-needs-you-notifications`. Both change `forager:docs/hive-changes/README.md`, `forager:crates/forager-core/src/state.rs`, `forager:crates/forager-core/src/reason.rs`, `forager:crates/forager-core/src/protocol.rs`, `forager:ui/simple-view.ts`.
- Added: `20261216175747-d6fbd0fa-forager-more-ai-tools` now depends on `20261216175747-d26dc98f-forager-several-hives`. Both change `forager:hive:bin/contributor-relay.js`, `forager:docs/hive-changes/fake-hub-fixture.md`, `forager:docs/hive-changes/README.md`, `forager:docs/design/forager/decisions-and-research.md`, `forager:crates/forager-core/src/state.rs`, `forager:crates/forager-core/src/reason.rs`, `forager:crates/forager-core/src/protocol.rs`, `forager:crates/forager-core/src/hive/mod.rs`, `forager:crates/forager-core/src/hive/hivectl.rs`, `forager:hive:src/docs/hivectl.md`, `forager:hive:src/pkg/hivectl/relay_status.go`, `forager:crates/forager-core/src/hive/http.rs`, `forager:crates/forager-core/src/hive/fake.rs`, `forager:crates/forager-core/src/service/join.rs`, `forager:ui/consent.html`, `forager:tests/ui/consent.spec.ts`, `forager:crates/forager-core/src/settings.rs`, `forager:.github/workflows/ci.yml`.
- Added: `20261216175747-d6fbd0fa-forager-more-ai-tools` now depends on `20261216175747-75bced83-forager-working-hours-and-relay-limits`. Both change `forager:hive:src/pkg/hivectl/relays.go`, `forager:hive:src/docs/contributor-relay.md`, `forager:hive:bin/contributor-relay.js`, `forager:docs/hive-changes/fake-hub-fixture.md`, `forager:docs/hive-changes/README.md`, `forager:docs/design/forager/decisions-and-research.md`, `forager:crates/forager-core/src/settings.rs`, `forager:crates/forager-core/src/state.rs`, `forager:crates/forager-core/src/reason.rs`, `forager:crates/forager-core/src/protocol.rs`, `forager:crates/forager-core/tests/gate.rs`, `forager:crates/forager-core/src/service/policy.rs`, `forager:crates/forager-core/src/service/relay.rs`, `forager:hive:src/pkg/hivectl/relay_status.go`, `forager:crates/forager-core/src/hive/mod.rs`, `forager:crates/forager-core/src/hive/hivectl.rs`, `forager:crates/forager-core/src/hive/fake.rs`, `forager:ui/simple-view.ts`, `forager:.github/workflows/ci.yml`.
- Added: `20261216175747-d6fbd0fa-forager-more-ai-tools` now depends on `20261216175747-27f203a2-forager-snooze-and-fine-grained-controls`. Both change `forager:hive:src/docs/contributor-relay.md`, `forager:hive:src/pkg/hivectl/relay_status.go`, `forager:docs/hive-changes/fake-hub-fixture.md`, `forager:docs/hive-changes/README.md`, `forager:docs/design/forager/decisions-and-research.md`, `forager:crates/forager-core/src/settings.rs`, `forager:crates/forager-core/src/state.rs`, `forager:crates/forager-core/src/reason.rs`, `forager:crates/forager-core/src/protocol.rs`, `forager:crates/forager-core/src/hive/mod.rs`, `forager:crates/forager-core/src/hive/hivectl.rs`, `forager:crates/forager-core/src/hive/fake.rs`, `forager:crates/forager-core/src/service/policy.rs`, `forager:crates/forager-core/src/service/relay.rs`, `forager:ui/simple-view.ts`, `forager:.github/workflows/ci.yml`.
- Added: `20261216175747-d6fbd0fa-forager-more-ai-tools` now depends on `20261216175747-e4fb451b-forager-advanced-view-and-statistics`. Both change `forager:docs/hive-changes/fake-hub-fixture.md`, `forager:docs/hive-changes/README.md`, `forager:crates/forager-core/src/state.rs`, `forager:hive:src/pkg/hivectl/relay_status.go`, `forager:hive:src/docs/contributor-relay.md`, `forager:crates/forager-core/src/protocol.rs`, `forager:crates/forager-core/src/reason.rs`, `forager:crates/forager-core/src/hive/mod.rs`, `forager:crates/forager-core/src/hive/hivectl.rs`, `forager:crates/forager-core/src/hive/http.rs`, `forager:crates/forager-core/src/hive/fake.rs`, `forager:crates/forager-core/src/service/relay.rs`, `forager:crates/forager-core/src/settings.rs`, `forager:scripts/credential-scan.sh`, `forager:.github/workflows/ci.yml`.
- Added: `20261216175747-d6fbd0fa-forager-more-ai-tools` now depends on `20261216175747-fa85783f-forager-task-needs-you-notifications`. Both change `forager:docs/hive-changes/README.md`, `forager:crates/forager-core/src/state.rs`, `forager:crates/forager-core/src/reason.rs`, `forager:crates/forager-core/src/protocol.rs`, `forager:crates/forager-core/src/service/notify.rs`, `forager:crates/forager-core/tests/notify.rs`, `forager:ui/simple-view.ts`.
- Added: `20261216175747-d6fbd0fa-forager-more-ai-tools` now depends on `20261216175747-9f4a5ebb-forager-spending-caps-and-local-models`. Both change `forager:hive:src/docs/contributor-relay.md`, `forager:hive:src/docs/hivectl.md`, `forager:docs/hive-changes/login-and-quota-holds.md`, `forager:docs/hive-changes/README.md`, `forager:crates/forager-core/src/settings.rs`, `forager:crates/forager-core/src/state.rs`, `forager:crates/forager-core/src/reason.rs`, `forager:crates/forager-core/src/protocol.rs`, `forager:crates/forager-core/src/service/policy.rs`, `forager:crates/forager-core/src/hive/mod.rs`, `forager:crates/forager-core/src/hive/hivectl.rs`, `forager:crates/forager-core/src/hive/fake.rs`, `forager:crates/forager-core/src/service/relay.rs`, `forager:crates/forager-core/tests/gate.rs`, `forager:ui/simple-view.ts`, `forager:.github/workflows/ci.yml`.
- Added: `20261216175747-3d7e6f47-forager-macos` now depends on `20261216175747-d26dc98f-forager-several-hives`. Both change `forager:docs/hive-changes/README.md`, `forager:crates/forager-core/src/reason.rs`, `forager:crates/forager-core/src/hive/hivectl.rs`, `forager:hive:src/docs/hivectl.md`, `forager:crates/forager-core/src/settings.rs`, `forager:.github/workflows/ci.yml`.
- Added: `20261216175747-3d7e6f47-forager-macos` now depends on `20261216175747-75bced83-forager-working-hours-and-relay-limits`. Both change `forager:docs/hive-changes/hivectl-relay-control.md`, `forager:hive:src/docs/contributor-relay.md`, `forager:docs/hive-changes/README.md`, `forager:crates/forager-core/src/settings.rs`, `forager:crates/forager-core/src/reason.rs`, `forager:docs/permissions.md`, `forager:.github/workflows/release.yml`, `forager:crates/forager-core/src/hive/hivectl.rs`, `forager:.github/workflows/ci.yml`.
- Added: `20261216175747-3d7e6f47-forager-macos` now depends on `20261216175747-27f203a2-forager-snooze-and-fine-grained-controls`. Both change `forager:docs/hive-changes/hivectl-relay-control.md`, `forager:hive:src/docs/contributor-relay.md`, `forager:docs/hive-changes/README.md`, `forager:crates/forager-core/src/settings.rs`, `forager:crates/forager-core/src/reason.rs`, `forager:crates/forager-core/src/hive/hivectl.rs`, `forager:src-tauri/src/tray.rs`, `forager:.github/workflows/ci.yml`.
- Added: `20261216175747-3d7e6f47-forager-macos` now depends on `20261216175747-e4fb451b-forager-advanced-view-and-statistics`. Both change `forager:docs/hive-changes/README.md`, `forager:hive:src/docs/contributor-relay.md`, `forager:crates/forager-core/src/reason.rs`, `forager:crates/forager-core/src/hive/hivectl.rs`, `forager:crates/forager-core/src/settings.rs`, `forager:scripts/credential-scan.sh`, `forager:.github/workflows/ci.yml`.
- Added: `20261216175747-3d7e6f47-forager-macos` now depends on `20261216175747-fa85783f-forager-task-needs-you-notifications`. Both change `forager:docs/hive-changes/README.md`, `forager:crates/forager-core/src/reason.rs`, `forager:crates/forager-core/src/service/notify.rs`, `forager:src-tauri/src/tray.rs`.
- Added: `20261216175747-3d7e6f47-forager-macos` now depends on `20261216175747-9f4a5ebb-forager-spending-caps-and-local-models`. Both change `forager:hive:src/docs/contributor-relay.md`, `forager:hive:src/docs/hivectl.md`, `forager:docs/hive-changes/README.md`, `forager:crates/forager-core/src/settings.rs`, `forager:crates/forager-core/src/reason.rs`, `forager:crates/forager-core/src/hive/hivectl.rs`, `forager:.github/workflows/ci.yml`, `forager:docs/permissions.md`.
- Added: `20261216175747-3d7e6f47-forager-macos` now depends on `20261216175747-d6fbd0fa-forager-more-ai-tools`. Both change `forager:docs/hive-changes/README.md`, `forager:hive:src/docs/contributor-relay.md`, `forager:hive:src/docs/hivectl.md`, `forager:crates/forager-core/src/reason.rs`, `forager:crates/forager-core/src/hive/hivectl.rs`, `forager:src-tauri/src/setup.rs`, `forager:ui/first-run.ts`, `forager:crates/forager-core/src/settings.rs`, `forager:crates/forager-core/src/service/notify.rs`, `forager:.github/workflows/ci.yml`, `forager:scripts/credential-scan.sh`.
- Added: `20261216175747-b3f6c72e-forager-windows` now depends on `20261216175747-d26dc98f-forager-several-hives`. Both change `forager:profiles.yml`, `forager:hive:src/pkg/hivectl/profiles.go`, `forager:docs/hive-changes/README.md`, `forager:docs/design/forager/decisions-and-research.md`, `forager:crates/forager-core/src/state.rs`, `forager:crates/forager-core/src/reason.rs`, `forager:crates/forager-core/src/hive/hivectl.rs`, `forager:.github/workflows/ci.yml`.
- Added: `20261216175747-b3f6c72e-forager-windows` now depends on `20261216175747-75bced83-forager-working-hours-and-relay-limits`. Both change `forager:docs/hive-changes/hivectl-relay-control.md`, `forager:profiles.yml`, `forager:hive:src/docs/contributor-relay.md`, `forager:docs/hive-changes/README.md`, `forager:docs/design/forager/decisions-and-research.md`, `forager:crates/forager-core/src/state.rs`, `forager:crates/forager-core/src/reason.rs`, `forager:.github/workflows/release.yml`, `forager:crates/forager-core/src/hive/hivectl.rs`, `forager:crates/forager-core/src/service/quit.rs`, `forager:.github/workflows/ci.yml`.
- Added: `20261216175747-b3f6c72e-forager-windows` now depends on `20261216175747-27f203a2-forager-snooze-and-fine-grained-controls`. Both change `forager:docs/hive-changes/hivectl-relay-control.md`, `forager:hive:src/docs/contributor-relay.md`, `forager:docs/hive-changes/README.md`, `forager:docs/design/forager/decisions-and-research.md`, `forager:crates/forager-core/src/state.rs`, `forager:crates/forager-core/src/reason.rs`, `forager:crates/forager-core/src/hive/hivectl.rs`, `forager:.github/workflows/ci.yml`.
- Added: `20261216175747-b3f6c72e-forager-windows` now depends on `20261216175747-e4fb451b-forager-advanced-view-and-statistics`. Both change `forager:docs/hive-changes/README.md`, `forager:crates/forager-core/src/state.rs`, `forager:hive:src/pkg/hivectl/profiles.go`, `forager:hive:src/docs/contributor-relay.md`, `forager:crates/forager-core/src/reason.rs`, `forager:crates/forager-core/src/hive/hivectl.rs`, `forager:crates/forager-core/src/service/quit.rs`, `forager:.github/workflows/ci.yml`.
- Added: `20261216175747-b3f6c72e-forager-windows` now depends on `20261216175747-fa85783f-forager-task-needs-you-notifications`. Both change `forager:docs/hive-changes/README.md`, `forager:crates/forager-core/src/state.rs`, `forager:crates/forager-core/src/reason.rs`.
- Added: `20261216175747-b3f6c72e-forager-windows` now depends on `20261216175747-9f4a5ebb-forager-spending-caps-and-local-models`. Both change `forager:hive:src/docs/contributor-relay.md`, `forager:hive:src/pkg/hivectl/profiles.go`, `forager:docs/hive-changes/README.md`, `forager:crates/forager-core/src/state.rs`, `forager:crates/forager-core/src/reason.rs`, `forager:crates/forager-core/src/hive/hivectl.rs`, `forager:.github/workflows/ci.yml`.
- Added: `20261216175747-b3f6c72e-forager-windows` now depends on `20261216175747-d6fbd0fa-forager-more-ai-tools`. Both change `forager:docs/hive-changes/README.md`, `forager:hive:src/docs/contributor-relay.md`, `forager:docs/design/forager/decisions-and-research.md`, `forager:crates/forager-core/src/state.rs`, `forager:crates/forager-core/src/reason.rs`, `forager:crates/forager-core/src/hive/hivectl.rs`, `forager:src-tauri/src/setup.rs`, `forager:.github/workflows/ci.yml`.
- Added: `20261216175747-b3f6c72e-forager-windows` now depends on `20261216175747-3d7e6f47-forager-macos`. Both change `forager:crates/forager-core/src/platform/mod.rs`, `forager:crates/forager-core/src/platform/linux.rs`, `forager:crates/forager-core/src/service/socket.rs`, `forager:src-tauri/src/setup.rs`, `forager:src-tauri/src/autostart.rs`, `forager:crates/forager-core/tests/platform_contract.rs`, `forager:hive:src/docs/contributor-relay.md`, `forager:docs/hive-changes/hivectl-relay-control.md`, `forager:docs/hive-changes/README.md`, `forager:src-tauri/src/main.rs`, `forager:crates/forager-core/src/reason.rs`, `forager:scripts/fetch-hivectl.sh`, `forager:crates/forager-core/src/hive/hivectl.rs`, `forager:.github/workflows/ci.yml`, `forager:.github/workflows/release.yml`, `forager:quorum-companion:.github/workflows/release.yml`, `forager:docs/releasing.md`.

## 20261216171142-5c47cf1c-forager
### Approach

Planned before this run; its plan was approved in a walkthrough and its RFC is filed.
- One program, two modes in one Linux Flatpak: a service that owns policy and is the only part that talks to hive (hivectl and hive's public API), and a window that is its client.
- Pause freezes through hivectl with a hold timer and hand-back; "no new tasks" drains; quitting asks finish-first or hand back now.

### Milestones and tasks

19 tasks in 4 milestones: installs and checks the machine; joins a hive and works in the background; pause and safe stopping; first Linux release.

### Tasks a person must do

File the hive change proposals with hive; register the hivecommons GitHub OAuth app; publish the first release (Flathub or hivecommons repository, signing key).

### Out of scope

The hive changes themselves and everything owned by the later specs.

### Drafting assumptions

One binary, two modes, Unix socket; pause/resume/hand-back through hivectl; reserve passed to hive's quota guard; app ID `io.github.hivecommons.Forager`.

### Project-wide rules

Service is the only hive client; tokens stay inside hivectl; every hive feature is capability-gated with a stated fallback; release tags are never reused or deleted.

### Manual checks

- Orca and keyboard-only pass on Bluefin, Ubuntu LTS and Fedora Workstation
- Plain-language review of the consent statement and reason texts
- Review of the Flatpak permission list
- Moderated first-run study (9 of 10 unaided, median 15 minutes or less)
- Post-release check of hive's records for stranded tasks and the adoption share

## 20261216175747-d26dc98f-forager-several-hives
### Approach

- `ForagerState.hive` becomes a list; a Hives screen; joining another hive reuses core's flow with consent first.
- Hive facts (membership, enabled, repository selection, shares) stay in hive's profiles and change only through hivectl; hives joined elsewhere without consent are disabled through hivectl.
- Repository choice relies on hive's own fail-closed enforcement (`repo_scope_v1`); leaving is a resumable disable, finish-or-hand-back, remove sequence.
- Shares are a hive change (per-hive share numbers and a `shares` strategy); without it Forager shows `SharesUnavailable`.

### Milestones and tasks

9 tasks in 3 milestones: join more than one hive; choose repositories and leave; share work between hives.

### Tasks a person must do

File the share proposal with hive.

### Out of scope

Share support inside hive; several relays and overrides; per-hive controls; per-hive statistics; multi-hub joining and auto-enrolment.

### Drafting assumptions

Default share 100; one relay serves all hives; consent before the hivectl join; no approximation of shares without hive support.

### Project-wide rules

Hive facts only through hivectl; consent per hive and tool, unconsented hives kept disabled; never enable hub auto-enrolment; a capability counts only when hivectl and the relay both advertise it.

### Manual checks

- Orca and keyboard-only pass over the Hives screen, repository choice, share field and leave dialog
- Plain-language review of new reasons and the leave dialog
- Post-release check that no task is left held after pause, quit or leave with two hives

## 20261216175747-75bced83-forager-working-hours-and-relay-limits
### Approach

- A per-hive gate in the service combines global preferences, the hive's override, clock, idle and power into allow or hold.
- Every hold is hive's runtime "no new tasks" (current task finishes, rework refused), never a profile change; unmeasurable idle or power holds.
- Further relays are hive named relays on one hive; Forager stores only the limit N; all relays use hive's shared quota pool, so relays on one account run one task at a time until hive's pool-concurrency change lands.
- Idle from GNOME's idle monitor (Wayland idle fallback), battery from UPower.

### Milestones and tasks

10 tasks in 3 milestones: choose when Forager works; override preferences for one hive; run several relays.

### Tasks a person must do

File the hive change proposals with hive.

### Out of scope

Snooze and manual per-hive controls; relays serving several hives; other AI tools; spending caps; idle and battery on macOS and Windows.

### Drafting assumptions

Reason precedence pause > no new tasks > outside hours > battery > waiting for idle > quota > tier wait; relay limit default 1, maximum 32; one time range per weekday; test-only clock and environment stand-in never in release builds.

### Project-wide rules

Global quota reserve stays in the per-tool budget (core's single reserve until spending caps lands), per-hive overrides apply to subscription budgets; holds only via runtime no-new-tasks; two new Flatpak permissions (GNOME idle monitor, UPower).

### Manual checks

- Idle and battery detection on the three reference desktops
- Orca and keyboard-only pass over the Preferences screen, weekly hours editor and relay dialogs
- Plain-language review of reasons and the Preferences screen
- Review of the two new Flatpak permissions

## 20261216175747-27f203a2-forager-snooze-and-fine-grained-controls
### Approach

- Pause, Resume and "No new tasks" gain a scope (everything, one hive, one relay, one task); Snooze is a fourth control that ends itself after one hour.
- Controls persist in Forager's settings; pause and snooze freeze through core's pause verb plus "no new tasks" at the same scope.
- Three hive proposals with stricter fallbacks: task-addressed verbs, "park" (keep serving other hives while one task is paused), and holds of 65 minutes or more.

### Milestones and tasks

8 tasks in 2 milestones: snooze everything for an hour; control one hive or one task.

### Tasks a person must do

File the hive change proposals with hive.

### Out of scope

Other snooze lengths; manual abort of one task; extra relays to work around a pause; Tasks tab; snooze-end notification.

### Drafting assumptions

Precedence pause > snooze > no new tasks > working-hours order; Resume clears only its own scope; a second snooze is refused; core's 60-minute default hold kept, hive asked to allow 65 or more.

### Project-wide rules

Missing capabilities fall back to holding more work, never less, with a named reason; core's `Paused` becomes `Paused{scope}`.

### Manual checks

- Orca and keyboard-only pass over Snooze, the snoozed banner and the action menus
- A real one-hour snooze mid-task continues the same task
- Plain-language review
- Post-release check of hive's records for lease-expiry releases

## 20261216175747-e4fb451b-forager-advanced-view-and-statistics
### Approach

- A second view in core's window with tabs for hives, tasks, relays, statistics and the event log.
- History comes from `hivectl hives audit` plus a bounded journal of Forager's own actions; statistics need a hive change (`hivectl hives stats`), with the public leaderboard as fallback and missing figures stated in words, never zero.

### Milestones and tasks

9 tasks in 2 milestones: see hives, relays, tasks and history; see statistics as the hive reports them.

### Tasks a person must do

File the contributor-statistics proposal with hive.

### Out of scope

Cost figures; notices tab; command-level audit rows; teams and achievements.

### Drafting assumptions

Statistics cached per hive and refreshed after 5 minutes or a finished task; journal capped at 1000 entries and 90 days; shared accessible tab list and table components.

### Project-wide rules

Request/reply messages beside core's state stream; protocol version rises by one; `ForagerState.relays` shared with working hours.

### Manual checks

- Orca and keyboard-only pass over the view switch and all five tabs
- Plain-language review of event-log and unavailable texts
- Statistics tab matches the hive's dashboard once hive offers statistics

## 20261216175747-fa85783f-forager-task-needs-you-notifications
### Approach

- Hive lists the contributor's waiting tasks through a new hivectl command; the service checks every 5 minutes and on relay changes.
- One desktop notification per new item with "Open on GitHub"; a "Needs you" section in the Simple View; only the service opens links, and only `https` links on the hive's GitHub host.

### Milestones and tasks

6 tasks in 3 milestones: hive is asked for the list; Forager notifies; proven end to end.

### Tasks a person must do

File the waiting-list proposal with hive.

### Out of scope

Answering inside Forager; terminal-pane waits; reminders and quiet hours; a push stream.

### Drafting assumptions

Only question and review items with a GitHub link; notified ids kept in Forager's state directory.

### Project-wide rules

Credentials only through hivectl; notifications only from the service; runtime state in Forager's own state directory.

### Manual checks

- 80% of waiting tasks answered within 24 hours, from hive's records
- Orca and keyboard-only pass including the notification action
- Open on GitHub works on the three desktops with the window closed
- Plain-language review
- Compare the filed proposal with hive's implementation before enabling

## 20261216175747-9f4a5ebb-forager-spending-caps-and-local-models
### Approach

- Core's reserve becomes a budget per AI tool: subscription, pay-per-use (daily and monthly USD caps) or local model.
- Caps are checked between tasks from hive-reported per-task costs in an append-only ledger; an unknown cost stops work; a one-task permit (or closing the gate on assignment) stops the next task overrunning a cap.
- Local models run as Claude Code through hive's `litellm` backend without host networking, offered only where the hive's model check accepts them.

### Milestones and tasks

10 tasks in 2 milestones: cap spending; lend a local model.

### Tasks a person must do

File the spending and local-model proposals with hive.

### Out of scope

A hard stop mid-task; cost prediction; currencies other than USD; installing a model server; other tools and platforms for local models.

### Drafting assumptions

Day resets at local midnight, month on the 1st; the last task may exceed a cap and the window says so; a pay-per-use budget needs at least one cap.

### Project-wide rules

`SetReserve` becomes `SetBudget`; history and cost only through `hivectl hives audit --json`; Forager never sets relay networking; any limit also stops rework.

### Manual checks

- Zero tasks past a limit in user studies
- A real local model completes a task; not offered to a refusing hive
- A real API key with a low daily cap stops and resumes, matching hive's costs
- Plain-language review
- No key or token in window, logs or diagnostics

## 20261216175747-d6fbd0fa-forager-more-ai-tools
### Approach

- Core's Claude Code paths become a data-driven tool list (Claude Code, Codex, Gemini, Kiro, agy) with one start check: hivectl supports it, signed in, measurable subscription, hive accepts model and effort, consent given.
- Tools whose hive change has not shipped show as "not available yet" and never run outside a container; API-key logins wait for spending caps.

### Milestones and tasks

8 tasks in 3 milestones: see and sign in to every tool; contribute with another tool; expired-login notices and per-tool release checks.

### Tasks a person must do

File the AI tool proposals with hive.

### Out of scope

Tools hive cannot read quota for; several relays with different tools; macOS and Windows.

### Drafting assumptions

Changing a relay's tool drains first, then re-asks consent; proposed command names are working names.

### Project-wide rules

Capability-gated tools; consent per hive and tool; credential scan extended with OpenAI, Google and AWS token shapes; tool tests run for every listed tool.

### Manual checks

- Real end-to-end task with each tool
- Sign-in without a terminal for each tool
- Expired-login notification for each tool
- Orca and keyboard-only pass over the tool picker
- Plain-language review

## 20261216175747-3d7e6f47-forager-macos
### Approach

- A `Platform` layer holds every OS difference (created by whichever of macOS or Windows ships first); macOS adds `SMAppService` login start, menu-bar item, Notification Center and tool discovery.
- Bundled signed hivectl (a newer host copy preferred); Developer ID signed, notarized DMG and zip plus a Homebrew cask; built only on a pinned GitHub macOS runner.

### Milestones and tasks

10 tasks in 3 milestones: runs on a Mac; signed and notarized builds; install from a download or Homebrew.

### Tasks a person must do

File the macOS hive proposals; obtain the Apple Developer ID and add the signing secrets; publish the cask and the first macOS release.

### Out of scope

Intel Macs and macOS before 14; the App Store; automated real-relay tests on macOS; Windows.

### Drafting assumptions

Apple Silicon, macOS 14 or later; logout counts as quit; no ad-hoc signing fallback.

### Project-wide rules

OS behaviour only behind the `Platform` interface; macOS builds, tests and releases only on the pinned runner image; one SHA256SUMS for all assets.

### Manual checks

- First launch from DMG and cask shows no security warning
- On-Mac first run, pause and quit
- Moderated study on macOS
- VoiceOver and keyboard-only pass
- Entitlements and permissions review
- Upgrade from one release to the next keeps login items and leaves no stranded task

## 20261216175747-b3f6c72e-forager-windows
### Approach

- Same program with a Windows `Platform` implementation (created if macOS has not yet): owner-only named pipe, app-data with owner-only ACLs, per-user Run-key start, sign-out or shutdown hands the task back.
- Relays run in Linux containers under Docker Desktop or Podman, driven by a native Windows hivectl (a hive change); a signed per-user installer cross-built in the pinned Linux image, tested on pinned Windows runners, published on GitHub and winget.

### Milestones and tasks

10 tasks in 3 milestones: installs and checks the machine; contribute, pause and stop safely; first signed release.

### Tasks a person must do

File the hivectl-on-Windows proposal; provision the self-hosted Windows runner; set up signing and publish the first Windows release.

### Out of scope

Windows 10, arm64 and Server; MSIX, MSI, Scoop and Chocolatey; installing WSL2 or engines; handing back on sleep.

### Drafting assumptions

Windows 11 23H2 or later, x64; no Windows release until hive publishes a Windows hivectl; always signed.

### Project-wide rules

OS behaviour only behind the `Platform` interface; Windows tests run image-built artifacts on pinned Windows machines.

### Manual checks

- Moderated study on Windows
- Narrator and keyboard-only pass
- Clean install from the installer and winget without SmartScreen bypass or administrator prompt
- Podman Desktop variant
- Real shutdown hands the task back
