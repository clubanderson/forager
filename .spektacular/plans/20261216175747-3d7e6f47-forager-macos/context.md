---
created_date: "2026-12-16"
document_status: final
closed_date: "2026-12-16"
---

# Context: 20261216175747-3d7e6f47-forager-macos

## Current State Analysis

The forager repository holds no code yet. Forager core's plan (`20261216171142-5c47cf1c-forager`, final) defines the layout this plan extends:
- the Rust workspace, with `crates/forager-core` and `src-tauri`;
- the framework-free `ui/`;
- the pinned `ci/Containerfile`;
- `.github/workflows/ci.yml` and `release.yml`.

Core's Linux-specific pieces are the socket under `$XDG_RUNTIME_DIR/forager/`, XDG or portal autostart, the notification portal, the tray with window-title fallback, and Flatpak host access. They sit in its service, setup, autostart and tray modules, which this plan moves behind a platform layer. Sibling plans already changed core's model: `ForagerState.hives: [JoinedHive]` (several hives) and a per-tool `Budget` (spending caps). This plan leaves both untouched.

On the hive side (v6, release v6.242.1):
- hivectl is published only as a Linux binary extracted from hive's images (`hive:src/docs/hivectl.md:42`).
- Profiles live at `~/.config/hive` on every OS (`hive:src/pkg/hivectl/profiles.go:247-267`).
- Claude Code's login is staged into the container from `~/.claude/.credentials.json` (`hive:src/docs/contributor-relay.md:620-644`).

quorum-companion is the macOS Tauri precedent (`quorum-companion:scripts/build-macos.sh`, `src-tauri/tauri.macos.conf.json`, `.github/workflows/release.yml:21-73`). It is ad-hoc signed today (`quorum-companion:docs/design.md:128-141`). Its cask is `homebrew-hive:Casks/quorum-companion.rb`.

Requirement-to-repo resolution: both spec requirements (macOS install without bypass; core behaviour on macOS) are carried out in the `forager` repo. The cask also lands in `hivecommons/homebrew-hive` by a person's pull request. The hive changes are filed in `hivecommons/hive`.

## Per-Task Technical Notes

All paths are in the `forager` repository unless prefixed with another repository's name. Reference repositories are read-only: `hive` = hivecommons/hive branch v6, `quorum-companion` = hivecommons/quorum-companion, `homebrew-hive` = hivecommons/homebrew-hive.

### Task: Move Linux-specific code behind a platform layer
- `crates/forager-core/src/platform/mod.rs` — new: `Platform` trait, `Autostart` states, and the fake for tests (shape as in plan.md's Data Structures).
- `crates/forager-core/src/platform/linux.rs` — new: moves `$XDG_RUNTIME_DIR/forager/` socket dir and token (from core's `crates/forager-core/src/service/socket.rs`), the settings dir (from `crates/forager-core/src/settings.rs`), and tool lookup (from `src-tauri/src/setup.rs`).
- `src-tauri/src/autostart.rs` — XDG autostart or Background portal becomes the Linux `Autostart` implementation.
- `crates/forager-core/src/service/notify.rs` — calls `Platform::notify` instead of the portal directly.
- `crates/forager-core/tests/platform_contract.rs` — new: one contract suite run against each implementation (owner-only dir, socket path ≤ 104 bytes on macOS / 108 on Linux, autostart state transitions, discovery with a minimal `PATH`).
- Complexity: Medium. Token estimate: ~35k. Agent strategy: single agent, sequential (refactor then contract tests).

### Task: Write the macOS hive change proposals
- `docs/hive-changes/hivectl-macos-release.md` — new: signed, notarizable darwin/arm64 hivectl as a versioned release asset with SHA-256. Today hivectl is distributed only as a Linux binary extracted from images (`hive:src/docs/hivectl.md:42`, `bin/hivectl-bootstrap.sh`), and the tap has no hivectl formula (`homebrew-hive:README.md:85-91`). Fallback: none for terminal-free first run; if refused, STOP and ask.
- `docs/hive-changes/claude-login-from-macos-keychain.md` — new: stage the access token only (no refresh token) from Claude Code's macOS Keychain item, as the Linux path does from `~/.claude/.credentials.json` (`hive:src/docs/contributor-relay.md:620-644`). First confirm on a Mac whether the file is absent; record the evidence in the proposal.
- `docs/hive-changes/hivectl-relay-control.md` — core's proposal: add a "macOS runtimes" section covering Docker Desktop, podman machine and Lima (`hive:src/docs/contributor-relay.md:249,333-336`).
- `docs/hive-changes/README.md` — index entries for the two new proposals, marked "needed by macOS" and "not yet in the design table".
- Complexity: Low. Token estimate: ~20k. Agent strategy: single agent.

### Task: File the macOS hive change proposals with hive
- Person files `docs/hive-changes/hivectl-macos-release.md` and, if confirmed, `docs/hive-changes/claude-login-from-macos-keychain.md` as issues in hivecommons/hive, adds each link at the top of the proposal, and asks the design owner to add the rows to `design:forager/decisions-and-research.md` ("Hive changes Forager depends on", needed by macOS) through `spektacular design`. Nobody edits that table by hand.
- Checked by: each macOS proposal carries a hive issue link, and the design table lists the rows.

### Task: macOS platform implementation
- `crates/forager-core/src/platform/macos.rs` — new:
  - runtime dir `~/Library/Application Support/<bundle id>/run` (0700), falling back to a short per-user path when the socket path would exceed 104 bytes; the settings dir beside it;
  - tool search path: `/opt/homebrew/bin`, `/usr/local/bin`, `~/.docker/bin`, `/opt/podman/bin`, `~/.orbstack/bin`, `~/.local/bin`, `~/.claude/local`;
  - `NotRunning` detection through `docker info` / `podman machine inspect`.
- `src-tauri/src/platform/macos_autostart.rs` — new: `SMAppService.agent(plistName:)` register, unregister and status (`requiresApproval` → `NeedsApproval`).
- `src-tauri/macos/io.github.hivecommons.Forager.service.plist` — new: launch agent for `--service`, `ProcessType` `Interactive`, `KeepAlive` on crash only.
- `src-tauri/src/main.rs` — service mode sets the activation policy to Accessory (no Dock icon); `applicationShouldTerminate` and the menu-bar Quit route to `Quit` through the local channel; SIGTERM at logout runs core's hand-back path.
- `src-tauri/src/tray.rs` — macOS menu-bar status item per mode; no fallback needed on macOS.
- `crates/forager-core/src/reason.rs` — add `RuntimeNotRunning` and `BackgroundNotAllowed` with plain-language text and actions.
- `ui/first-run.ts` — per-platform fix text (Docker Desktop or Podman Desktop, Login Items).
- `crates/forager-core/tests/quit.rs` — add the Cmd-Q, Dock, menu-bar and logout cases.
- Complexity: High. Token estimate: ~55k. Agent strategy: parallel analysis (paths and discovery; autostart and lifecycle; menu bar and notifications), sequential integration.

### Task: Bundle hivectl and choose between bundled and host
- `scripts/fetch-hivectl.sh` — new: downloads the pinned darwin/arm64 hivectl release asset and checks its SHA-256 (pattern: `quorum-companion:scripts/fetch-smart-turn.sh`); writes `src-tauri/binaries/hivectl-aarch64-apple-darwin`.
- `hivectl.lock` — new: pinned version and checksum, the one line bumped per update.
- `crates/forager-core/src/hive/hivectl.rs` — `HivectlSource` selection: bundled next to the executable, or host via `Platform::tool_search_path`; the newer valid one wins; refuse one older than the profiles' last writer (from core's profiles-schema capability).
- `crates/forager-core/tests/hive_fixtures/` — version fixtures for bundled-older, host-newer, below-minimum and older-than-writer.
- Until hive publishes the asset, CI uses a hivectl built from the pinned hive tag in the macOS job; the release refuses to build without the published, checksummed asset.
- Complexity: Medium. Token estimate: ~30k. Agent strategy: single agent.

### Task: macOS build and CI lane
- `src-tauri/tauri.macos.conf.json` — new: `macOS.minimumSystemVersion` `14.0`, `entitlements`, `externalBin` hivectl, launch-agent plist placed in `Contents/Library/LaunchAgents`, bundles `app,dmg` (pattern: `quorum-companion:src-tauri/tauri.macos.conf.json`).
- `src-tauri/Entitlements.plist` — new: hardened runtime; no entitlement without a documented reason (`docs/permissions.md` gains a macOS section).
- `scripts/build-macos.sh` — new: fetch hivectl, `tauri build --target aarch64-apple-darwin --bundles app,dmg` (pattern: `quorum-companion:scripts/build-macos.sh`).
- `ci/macos-toolchain.env` — new: runner label `macos-15`, Xcode, Rust and Node versions; read by CI and release.
- `.github/workflows/ci.yml` — add a `macos` job: select the pinned Xcode, install the pinned Rust and Node, `npm ci` and `cargo` with `--locked`, run the unit, platform-contract and interface/a11y tests in WebKit, the bundle structure check and `scripts/credential-scan.sh`.
- Complexity: Medium. Token estimate: ~35k. Agent strategy: single agent.

### Task: Notarized macOS release workflow
- `.github/workflows/release.yml` — add a `macos` job on the pinned runner. Steps:
  - import the Developer ID certificate into a temporary keychain from `APPLE_CERTIFICATE`/`APPLE_CERTIFICATE_PASSWORD`, with `APPLE_SIGNING_IDENTITY`;
  - notarize through Tauri with an App Store Connect API key (`APPLE_API_KEY`, `APPLE_API_ISSUER`, `APPLE_API_KEY_PATH`);
  - staple and run `spctl --assess` on the app and the DMG;
  - zip with `ditto`;
  - publish `Forager-<v>-macos-arm64.dmg` and `.zip` into the existing publish job's `SHA256SUMS`.

  Missing secrets fail the job with a clear message. There is no ad-hoc fallback, unlike `quorum-companion:.github/workflows/release.yml:44-59`. A tag is never reused or deleted.
- `docs/releasing.md` — macOS section: the secrets, how to rotate them, and the cask bump step.
- Complexity: Medium. Token estimate: ~30k. Agent strategy: single agent.

### Task: Obtain the Apple Developer ID and add the signing secrets
- A hivecommons owner enrols the organisation in the Apple Developer Program, creates a Developer ID Application certificate (exported as .p12, never committed) and an App Store Connect API key for notarization, and adds the secrets named in `docs/releasing.md` to hivecommons/forager.
- Checked by: a test tag's macOS release job signs, notarizes and passes `spctl --assess`.

### Task: Homebrew cask for Forager
- `packaging/homebrew/forager.rb` — new cask: `url` to the release zip, `sha256`, `depends_on arch: :arm64`, `depends_on macos: :sonoma`, `app "Forager.app"`, `livecheck` github_latest, and `zap trash` for `~/Library/Application Support/<bundle id>`, Caches, WebKit and Preferences. No quarantine caveat. Pattern: `homebrew-hive:Casks/quorum-companion.rb`.
- `packaging/homebrew/forager.yml` — new tap CI job mirroring `homebrew-hive:.github/workflows/quorum-companion.yml` (`brew style`, `brew audit --cask --strict`, `brew fetch`, weekly upstream check).
- `packaging/homebrew/README.md` — bump checklist matching `homebrew-hive:Formula/README.md`.
- `.github/workflows/release.yml` — the publish job prints the cask `version` and `sha256` into the release notes.
- Complexity: Low. Token estimate: ~15k. Agent strategy: single agent.

### Task: Publish the cask and the first macOS release
- The person checks three preconditions:
  - hive's macOS hivectl asset is published and pinned in `hivectl.lock`;
  - the VoiceOver and keyboard-only pass is clean (Testing Approach);
  - the hand-check of the macOS acceptance flow has passed.

  They then push the release tag and open a pull request in hivecommons/homebrew-hive adding `Casks/forager.rb` and `.github/workflows/forager.yml` from `packaging/homebrew/`, with a README line and a `Formula/README.md` checklist entry.
- Checked by: installing from the DMG and from the tap on a clean Mac opens Forager without a security warning.

## Testing Strategy

- Platform layer tasks (refactor and macOS implementation): the contract suite in `crates/forager-core/tests/platform_contract.rs` runs against the Linux implementation in the pinned container image and against the macOS one on the pinned macOS runner. Core's existing tests must pass unchanged after the refactor.
- Hive client task (bundled vs host hivectl): unit tests on version fixtures for each selection rule and a token-free command line.
- Quit and logout paths: unit tests in `crates/forager-core/tests/quit.rs` with the fake hive client, asserting the service never exits while a task is held.
- Interface tasks: core's `tests/ui/` suites, with automated accessibility checks and keyboard traversal, also run in WebKit on macOS; the new reasons get their own cases.
- Build, release and cask tasks: CI checks the bundle structure and sidecar checksum. The release job requires a valid signature, notarization, stapling and `spctl --assess`. The tap CI job runs `brew style`, `brew audit --cask --strict` and `brew fetch`.
- No real-relay end-to-end tests on macOS, because GitHub's macOS runners cannot start the container VM. Core's Linux suite covers the shared behaviour.
- Manual items go to the implementation test plan, as plan.md's Testing Approach lists: first launch from the DMG and the cask, the acceptance flow on a Mac, the moderated study, the VoiceOver and keyboard pass, the entitlement and permission review, the wording review and the upgrade check.

## Project References

- Spec: `20261216175747-3d7e6f47-forager-macos` (Forager on macOS), in epic `20261216171142-5c47cf1c-forager`. Its constraints include the added rule: "Where a target OS cannot build or run in a container, builds and tests run on a pinned machine image of that OS, and releases for it are built only there."
- Plan built on: `20261216171142-5c47cf1c-forager` (Forager core).
- Design: `forager/decisions-and-research.md` from the `design` design source (decisions 5-8 and the hive-change table).
- Knowledge: `gotchas/hive-on-macos-gaps.md` (repo store `forager`).
- Repo roots: `forager` at the project root (the only registered repo). The reference repositories hive, quorum-companion and homebrew-hive were read through shallow clones.

## Token Management Strategy

| Tier | Token Budget | Agent Strategy |
|------|-------------|----------------|
| Low | ~10k | Single agent, sequential |
| Medium | ~25k | 2-3 parallel agents |
| High | ~50k+ | Parallel analysis, sequential integration |

## Migration Notes

There is no data migration. The platform-layer refactor must keep Linux behaviour and file locations identical, so existing Linux installs see no change. Forager never writes hive's files, so a contributor's hivectl profiles are shared as they are. The macOS bundle identifier and install path are fixed from the first release, so Login Items, notification permission and settings survive updates.

## Performance Considerations

The service must stay out of App Nap while a task is held or paused, so the 10-second pause and the hand-back timer stay on time. It should otherwise stay light when idle, as core requires. The bundled hivectl adds roughly its binary size to the download.
