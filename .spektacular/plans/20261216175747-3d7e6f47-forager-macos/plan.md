---
created_date: "2026-12-16"
document_status: final
closed_date: "2026-12-16"
---

# Plan: 20261216175747-3d7e6f47-forager-macos

<!-- Metadata -->
<!-- Created: 2026-12-16T19:13:38Z -->
<!-- Commit: ebbc3a24211f4abd8cb6ae8e6b17629e71f1a654 -->
<!-- Branch: hive-session/43be56f3b6e1 -->
<!-- Repository: hivecommons/forager -->

## Overview

Forager on macOS: brings the Forager desktop app, already planned for Linux in Forager core, to Apple Silicon Macs once hivecommons holds an Apple Developer ID. Mac contributors can install it from a notarized download or the hivecommons Homebrew tap and open it without overriding a security warning, then do everything the Linux release offers without a terminal: first run, contributing in the background, pause and resume, and quitting with finish or hand back. The plan adds a platform layer under core's unchanged service and window, the macOS bundle with its own hivectl, a pinned macOS build and notarized release, the cask, and the hive change proposals macOS needs.

## Conventions

No project conventions apply to this feature: the forager knowledge base holds no conventions entries. The binding rules come from the spec's constraints (including the added pinned-machine-image rule for macOS) and the design document `design:forager/decisions-and-research.md`; the gotcha `gotchas/hive-on-macos-gaps.md` (repo store `forager`) shapes the hivectl, Claude Code sign-in and CI choices.

## Architecture & Design Decisions

Forager on macOS is the same program as Forager core (plan `20261216171142-5c47cf1c-forager`), built to the same design, `design:forager/decisions-and-research.md`. It is one Tauri 2 binary with a background **service** mode and a **window** mode, a local socket between them, and the hive client as the only code that talks to hive. Nothing about policy, state, the local protocol or the hive boundary changes. The macOS work fills the places where core assumed Linux, behind a small **platform layer** with a Linux and a macOS implementation:
- where the local socket and settings live;
- how the service starts at login;
- how state shows outside the window (the menu bar);
- how notifications are raised;
- how hivectl, the container runtime and Claude Code are found on the machine.

Everything lands in the `forager` repository (the only registered repo). The hivecommons tap (`hivecommons/homebrew-hive`) receives a new cask by pull request, which is a person's action outside this repo.

Opening without a security bypass rests on a **Developer ID signed, notarized and stapled** app bundle, with the hardened runtime. Two ways to install it:
- **A DMG on each GitHub release**, so a contributor never needs a terminal.
- **A Homebrew cask** in the hivecommons tap, as the spec asks, modelled on `quorum-companion` but without its "Open Anyway" caveat.

hive publishes no macOS hivectl today, so the app **bundles a pinned, signed macOS hivectl** as a sidecar and uses a host hivectl instead only when one is installed and newer. Core's version and capability check still refuses an hivectl older than the one that last wrote the shared profiles. The service starts at login through **`SMAppService`**, as a launch agent declared inside the bundle, so it is listed and can be turned off under System Settings > Login Items. The service also opts out of App Nap, so the 10-second pause and the hand-back timer are not delayed.

A packaged Mac app starts with a minimal `PATH`, so the platform layer looks for docker, podman, Lima and Claude Code in their usual install locations and passes that `PATH` to hivectl. Tasks still run only in hive's container (Docker Desktop, podman machine or Lima), and Forager offers no unconfined mode.

Quitting from the menu bar, with Cmd-Q or from the Dock offers core's finish-or-hand-back choice. Closing the window leaves the service working, as on Linux.

![macOS release flow from version tag to install](images/macos-release-flow.svg)

Builds follow the spec's added constraint for an OS that cannot build in a container:
- macOS builds, macOS-only tests and macOS releases run only on a **fixed GitHub-hosted macOS runner image** (`macos-15`). Xcode, Rust and Node are pinned by version, and dependencies are locked.
- The Linux build and the platform-independent tests stay in core's pinned container image.
- The release follows the flow above. Signing and notarization use repository secrets added by a person once hivecommons holds an Apple Developer ID. A release that fails notarization publishes nothing.
- GitHub's macOS runners cannot start the relay's container VM. macOS CI therefore covers the platform layer, the signed bundle and the interface in WKWebView. The real-relay flow on a Mac is a manual release check, while core's Linux end-to-end suite keeps covering the shared behaviour.

The toolkit gate repeats on macOS: a **VoiceOver** and keyboard-only pass over WKWebView before release, with fix-or-switch as the spec says.

This beats shipping a separate native macOS helper or scattering `cfg(target_os)` branches through core, for three reasons:
- It keeps one program and one policy.
- The macOS-specific surface is small and testable on its own.
- It reuses quorum-companion's proven Tauri macOS build, adding only Developer ID notarization.

Rejected options and their evidence are in `research.md#alternatives-considered-and-rejected`.

## Component Breakdown

Core's components (core library, hive client, service, local channel, window, status surfaces, diagnostics, build pipeline, hive change proposals) are reused unchanged in behaviour. This plan adds a small platform layer under them and the macOS packaging and release around them.

- **Platform layer (new).** A narrow interface, used by the service and the window, with a Linux implementation (moved from core's Linux-only code) and a macOS one. It owns:
  - per-user directories for the local socket, the token and Forager's settings;
  - registering and removing the start-at-login agent;
  - finding hivectl, the container runtime and Claude Code, and the search path handed to hivectl.

  Policy, state and the hive boundary stay in the core library; the platform layer only answers "where" and "how on this OS".
- **Hive client (changed).** On macOS it chooses between the bundled hivectl and a newer host hivectl, and runs it with the search path the platform layer supplies. Version and capability checks are unchanged.
- **Service (changed).** On macOS it runs as a launch agent registered through `SMAppService`. It shows no Dock icon, stays out of App Nap while a task is held or paused, and answers a system logout like a quit: core's finish-or-hand-back rules apply, and a task the service cannot finish before exit is handed back.
- **Window and status surfaces (changed).** A menu-bar item shows working, paused, idle or needs-attention (macOS always has a menu bar, so core's no-tray fallback is not needed there). Cmd-Q, the Dock's Quit and the menu bar's Quit all open core's quit choice. Notifications go through macOS Notification Center. The window's first-run checks name the macOS fixes, such as installing Docker Desktop or Podman Desktop and starting its machine, or signing in to Claude Code.
- **macOS bundle (new).** The app bundle configuration, the entitlements for the hardened runtime, the in-bundle launch-agent declaration, the bundled hivectl sidecar, and the DMG. The bundle identifier and install path never change between releases.
- **macOS build, test and release pipeline (new).** A CI job on the pinned GitHub macOS runner. It builds the bundle and runs the macOS platform, interface and accessibility tests, and checks the signature. A tagged release job builds, signs with the Developer ID, notarizes, staples, verifies the Gatekeeper assessment, and publishes the DMG, zip and checksums with core's release rules. The Linux pipeline is unchanged.
- **Homebrew cask (new).** A cask for the hivecommons tap, kept in this repository as the source a person submits to the tap. It points at the release zip with its checksum, requires Apple Silicon and macOS 14, and lists Forager's files for removal. Its bump checklist matches the tap's existing quorum-companion cask.
- **Hive change proposals (extended).** New proposals for the macOS hive changes: a published, signed macOS hivectl; Claude Code login staging from the macOS Keychain if the spike confirms it is needed; and macOS container runtimes in checkout-free relay start. They are written the same way as core's, one file each.

## Data Structures & Interfaces

Core's state model and protocol are unchanged. That covers `ForagerState` (with `hives: [JoinedHive]` and the per-tool `Budget`, as the sibling plans set them), `Reason`, `Capabilities` and the local protocol. Window and service from the same release keep speaking the same protocol version on every OS. New or changed contracts:

- **`Platform`**: the one interface the service and window use for anything that differs by OS. It has a Linux and a macOS implementation, and a fake for tests.
  ```
  trait Platform {
    fn runtime_dir() -> Path      // socket + token; owner-only; short enough for a Unix socket path
    fn settings_dir() -> Path     // Forager's own settings; never hive's profiles
    fn autostart() -> Autostart   // set(on|off), state() -> On | Off | NeedsApproval
    fn tool_search_path() -> [Path]   // where hivectl, docker/podman/limactl and claude are looked for
    fn notify(reason: Reason)
  }
  ```
  `NeedsApproval` covers macOS's "allow in the background" switch in Login Items. The window shows it as a reason with an action, and the service never treats it as "on".
- **`HivectlSource`**: which hivectl the hive client runs. It is `Bundled{version} | Host{path, version}`. The client picks the newer of the two that passes the minimum version. It never picks one older than the hivectl that last wrote the shared profiles, which the profiles-schema hive change reports. The choice appears in diagnostics and the permissions screen.
- **`SetupChecks` (extended)**: the container runtime check distinguishes `Missing{fix}` from `NotRunning{fix}`. On a Mac, Docker Desktop or the podman machine may be installed but stopped. Each fix text is chosen per platform. New reason codes: `RuntimeNotRunning` and `BackgroundNotAllowed`. Each has plain-language text, as in core's reason catalogue.
- **macOS bundle contract**: the bundle identifier stays fixed for the life of the app, because Login Items, notification permission and the Keychain tie to it. The bundle carries the in-bundle launch-agent declaration, which starts the same binary in service mode, plus the hivectl sidecar. The hardened-runtime entitlements are kept to the minimum the build needs, with each one's reason documented.
- **Release assets (macOS)**: `Forager-<version>-macos-arm64.dmg` and `Forager-<version>-macos-arm64.zip`, both covered by the release's shared `SHA256SUMS`. The cask pins the zip by version and checksum.

## Implementation Detail

- **Extract, then add.** The first code change moves core's Linux-specific code behind the `Platform` interface without changing behaviour: socket directory, XDG or portal autostart, notification portal, and tool lookup. Core's Linux tests must stay green. Only then is the macOS implementation added. A reader finds every OS difference in one module per platform, with the rest of the code free of `cfg(target_os)` branches. Windows can later add a third implementation the same way.
- **Per-platform Tauri configuration, as quorum-companion does it.** A macOS configuration file sits beside core's Linux one. It covers the minimum macOS version, the signing identity, the entitlements, the hivectl sidecar and the in-bundle launch agent. The shared configuration stays platform-neutral.
- **A sidecar hivectl fetched by checksum.** The build fetches hive's signed macOS hivectl release asset at a pinned version and checksum. The Developer ID signs it with the bundle. A mismatch fails the build. Bumping the version is a one-line, reviewed change.
- **The service process takes no Dock icon.** The same binary in service mode runs as an accessory process, while window mode is a regular app. The menu-bar item belongs to the service, so state stays visible with the window closed, just as core's tray does.
- **Pinned macOS environment.** The runner image label and the Xcode, Rust and Node versions are pinned in one place, which the macOS CI and release jobs both read. Dependencies come only from the lockfiles. The spec's added constraint lets macOS release artifacts be built only by that release job.
- **Notarization as a release gate.** Signing, notarization, stapling and a Gatekeeper assessment of the stapled app and DMG all run inside the release job. Any failure stops the release before anything is published, following core's rule never to reuse a tag.
- **Tests that do not need a container VM.** macOS CI exercises the macOS `Platform` implementation for real: socket permissions and path length, `SMAppService` registration states, and tool discovery with a planted fake runtime and Claude Code. It also runs core's interface and accessibility tests in WebKit on macOS against a scripted service, and core's unit tests. The real-relay flow is not run there, because GitHub's macOS runners cannot start the container VM.

## Dependencies

- **Design documents this plan was built on:** `forager/decisions-and-research.md` from the `design` design source. It provides decisions 5 (macOS once there is a Developer ID), 6 (Tauri 2 with an accessibility gate), 7 (packaging), 8 (pinned build environment) and the hive-change table.
- **Plan `20261216171142-5c47cf1c-forager` (Forager core) — must land first.** It supplies the workspace, service, window, local channel, hive client, state model, interface and accessibility tests, credential scan and release rules this plan extends. This plan's first task refactors core's Linux-specific code, so it starts after core's Milestone 3.
- **An Apple Developer ID held by hivecommons — must exist before any macOS release (spec constraint).** It provides the Developer ID Application certificate and the notarization credentials, added as repository secrets by a person.
- **hivecommons/hive — needs changes not yet in the design document's table.** These row-level notes are for the design owner to add, needed by this spec:
  - **A signed macOS arm64 hivectl published as a versioned release asset with a checksum.** Forager bundles it, because hive ships hivectl only as a Linux binary inside its images. This must land before the macOS release.
  - **Claude Code login staging from the macOS Keychain into the contributor container**, access token only, as on Linux. hive stages `~/.claude/.credentials.json`, which Claude Code on macOS does not use. The spike confirms whether it is needed; if it is, it must land before the macOS release.
  - The existing row "hivectl relay start, stop, status and drain without a hive checkout" must also cover macOS container runtimes: Docker Desktop, podman machine and Lima. This is a note on that row, not a new one.
- **Core's hive changes**, unchanged: relay control, paused state and hand-back, profiles schema policy, and the fake hub and fake AI tool. They are reused as core lists them, and the profiles schema policy is what makes the bundled-versus-host hivectl choice safe.
- **A container runtime on the Mac (Docker Desktop, Podman Desktop/podman machine or Lima)**: required and detected, never installed by Forager.
- **Claude Code for macOS**: the one AI tool, signed in on the host.
- **Tauri 2 and the Rust toolchain on a pinned GitHub-hosted macOS runner image** (`macos-15`, with Xcode, Rust and Node pinned). No changes are needed. Tauri's built-in signing and notarization are used.
- **hivecommons/homebrew-hive**: receives the Forager cask by pull request, with CI like the quorum-companion cask's. The change is made by a person, outside this repository.
- **quorum-companion**: the reference for the macOS Tauri configuration, build script and release job. Nothing is imported from it.
- **Upstream specs**: only Forager core. Sibling specs (several hives, budgets, notifications and so on) work on macOS through the platform layer without further work here, as long as they put any new OS-specific behaviour behind it.

## Testing Approach

The plan follows core's test layers and conventions: Rust unit and integration tests in the core library, interface tests with an automated accessibility check per screen, and the credential scan. It adds a macOS lane on the pinned GitHub macOS runner. Core's Linux end-to-end suite against hive's fake hub stays the guarantee for shared behaviour, because the service, policy and hive client do not change on macOS.

- **Platform layer (most new coverage).** Contract tests run the same assertions against the Linux and the macOS `Platform` implementations:
  - the socket directory is owner-only, and its path fits the Unix-socket limit even for a long home directory;
  - start at login moves between off, on and needs-approval, and never reports on when macOS has not allowed it;
  - tool discovery finds a planted runtime, `claude` and a host hivectl in the usual macOS locations with a minimal search path, and reports `NotRunning` for an installed but stopped runtime.

  The refactor that moves Linux code behind the interface must leave core's existing tests green, unchanged.
- **Hive client on macOS.** Unit tests check the bundled-versus-host hivectl choice: the newer valid one wins, one below the minimum is refused, and one older than the profiles' last writer is refused. No token appears in a command line or log on either path.
- **Quit paths.** Unit tests drive Cmd-Q, Dock Quit, menu-bar Quit and logout through core's quit choice. They check that no path exits the service while the fake hive still holds a task.
- **Interface and accessibility on macOS.** Core's interface tests and automated accessibility checks also run in WebKit on the macOS runner, including keyboard-only traversal of every screen and the new `RuntimeNotRunning` and `BackgroundNotAllowed` reasons.
- **Bundle and release checks.** Every macOS CI run builds the bundle and verifies its structure and the sidecar's checksum. The release job fails unless the code signature is valid, notarization succeeds, the ticket is stapled and the Gatekeeper assessment accepts the app and the DMG. The credential scan also runs over macOS test logs and diagnostics.
- **Deliberate gap:** no automated real-relay run on macOS. GitHub's macOS runners cannot start the container VM, so this run is a manual release check below.

Spec acceptance criteria and success metrics:
- Installs and opens on a supported Mac without overriding a security warning: **Behavioural test** (the Gatekeeper assessment in the release job) plus a first-launch check from the DMG and the cask on a clean Mac (**Manual — captured in the implementation test plan**).
- On a Mac, a tester following only on-screen steps gets a task running with no terminal; pause freezes it within 10 seconds and resume continues it; quitting offers finish-or-hand-back, and the hive holds no task afterwards: **Manual — captured in the implementation test plan**. Shared behaviour is also covered by core's Linux end-to-end suite.
- At least 9 of 10 non-terminal users reach a running task on macOS unaided, median 15 minutes or less: **Manual — captured in the implementation test plan** (moderated study).
- Every release passes a keyboard-only and VoiceOver pass on macOS with no blocking issue: **Manual — captured in the implementation test plan**.

Manual reviews:
- VoiceOver and keyboard-only pass over every screen in WKWebView before the first macOS release; a failure means fix or switch toolkit: **Manual — captured in the implementation test plan**.
- Review of the hardened-runtime entitlements and the permissions screen's macOS entries (each with its reason): **Manual — captured in the implementation test plan**.
- Plain-language review of the macOS fix texts (installing or starting a runtime, allowing Forager in Login Items): **Manual — captured in the implementation test plan**.
- Upgrade check: install release N, then N+1 over it from the DMG and with a Homebrew upgrade. Login Items, notification permission and the running service must survive, and the hive must hold no stranded task: **Manual — captured in the implementation test plan**.

## Milestones & Tasks

### Milestone 1: Forager runs on a Mac

**What changes**: A developer build of Forager runs on an Apple Silicon Mac with the same behaviour as on Linux. A contributor can:
- go through first run, with Mac-specific advice when Docker Desktop or podman is missing or stopped, or when Claude Code is signed out;
- start at login from Login Items, with state shown in the menu bar and notifications in Notification Center;
- pause and resume;
- quit with the finish-or-hand-back choice, from Cmd-Q, the Dock or the menu bar.

The app carries its own hivectl, so no terminal is needed. Behind this, core's Linux-specific code moves behind one platform layer with no change on Linux, and the hive changes macOS needs are written up for hive.

**Validation point**: On a Mac with Docker Desktop or podman, a developer build goes from first run to a running task without a terminal, pauses within 10 seconds, and quits both ways with no task left on the hive. Core's Linux tests are still green.

#### - [ ] Task: Move Linux-specific code behind a platform layer
**Id:** 5921fb19-cd34-47ab-9722-8fc4b89a3d6c
**Repo:** forager
**Depends on:** none
**Execution:** agent

Introduce the platform interface and move core's Linux-specific pieces behind it as the Linux implementation, without changing behaviour. The pieces are the socket and settings locations, start at login, notifications and tool lookup. This gives macOS, and later Windows, one place to plug in.

*Technical detail:* [context.md#task-move-linux-specific-code-behind-a-platform-layer](./context.md#task-move-linux-specific-code-behind-a-platform-layer)

**Acceptance criteria**:
- [ ] Forager on Linux behaves exactly as before, and core's existing tests pass unchanged.
- [ ] Outside the platform layer, no code branches on the operating system.

#### - [ ] Task: Write the macOS hive change proposals
**Id:** 78cf5e5d-9fd7-4950-891f-7cec9e4a08b2
**Repo:** forager
**Depends on:** none
**Execution:** agent

Write one proposal for each hive change macOS needs. The first is a signed macOS hivectl published as a versioned release asset. The second is staging the Claude Code login from the macOS Keychain into the container, after confirming it is needed. The third is macOS container runtimes in checkout-free relay start. Each is written the same way as core's proposals, with the contract Forager relies on and its fallback.

*Technical detail:* [context.md#task-write-the-macos-hive-change-proposals](./context.md#task-write-the-macos-hive-change-proposals)

**Acceptance criteria**:
- [ ] Each macOS hive change in the plan's Dependencies has a proposal that can be filed with hive as it stands.
- [ ] Whether Claude Code's macOS login reaches the container today is recorded with evidence.

#### - [ ] Task: File the macOS hive change proposals with hive
**Id:** 322e6e38-8fbd-4a2a-a983-bbef51cd8cd7
**Repo:** forager
**Depends on:**
- 78cf5e5d-9fd7-4950-891f-7cec9e4a08b2 — Write the macOS hive change proposals
**Execution:** human — action outside the repo: filing issues in hivecommons/hive and asking the design owner to add the rows to the design document's table

File each macOS proposal with hive, link the issue from the proposal, and ask the design owner to add the new rows to the design document's hive-change table.

*Technical detail:* [context.md#task-file-the-macos-hive-change-proposals-with-hive](./context.md#task-file-the-macos-hive-change-proposals-with-hive)

**Acceptance criteria**:
- [ ] Each macOS proposal links to its hive issue, and the design document's table lists each change as needed by macOS.

#### - [ ] Task: macOS platform implementation
**Id:** c7832d66-7870-4c88-8ccd-1472b0c231b1
**Repo:** forager
**Depends on:**
- 5921fb19-cd34-47ab-9722-8fc4b89a3d6c — Move Linux-specific code behind a platform layer
**Execution:** agent

Add the macOS side of the platform layer. It covers:
- owner-only socket and settings locations;
- start at login through Login Items, with App Nap turned off for the service;
- finding Docker, podman, Lima and Claude Code with a packaged app's minimal search path;
- a menu-bar status item and Notification Center notifications;
- Mac-specific first-run fixes;
- Cmd-Q, Dock Quit and logout all leading to core's quit rules.

*Technical detail:* [context.md#task-macos-platform-implementation](./context.md#task-macos-platform-implementation)

**Acceptance criteria**:
- [ ] On a Mac, closing the window leaves work running, and every way of quitting offers finish-or-hand-back and leaves the hive holding no task.
- [ ] A stopped Docker Desktop or podman machine is reported as not running, with how to start it, rather than as missing.
- [ ] Start at login appears under Forager's name in Login Items, and the app never shows it as on when macOS has not allowed it.
- [ ] Working, paused, idle and needs-attention can be told apart in the menu bar with the window closed.

#### - [ ] Task: Bundle hivectl and choose between bundled and host
**Id:** 8c4912f1-7835-4d8d-b564-37b085d5aaa8
**Repo:** forager
**Depends on:**
- 5921fb19-cd34-47ab-9722-8fc4b89a3d6c — Move Linux-specific code behind a platform layer
**Execution:** agent

Ship a pinned macOS hivectl inside the app, fetched by version and checksum. Have the hive client run the newer of the bundled and a host hivectl, never one older than the hivectl that last wrote the shared profiles. This keeps first run free of a terminal while keeping hive's profiles safe.

*Technical detail:* [context.md#task-bundle-hivectl-and-choose-between-bundled-and-host](./context.md#task-bundle-hivectl-and-choose-between-bundled-and-host)

**Acceptance criteria**:
- [ ] On a Mac with no hivectl installed, Forager joins a hive and starts the relay using its own hivectl.
- [ ] With a newer hivectl installed on the host, Forager uses that one, and it refuses a hivectl older than the one that last wrote the profiles.
- [ ] A bundled hivectl whose checksum does not match fails the build.

### Milestone 2: Signed and notarized macOS builds

**What changes**: Every pull request builds and tests Forager on the pinned macOS runner. A version tag produces a Developer ID signed, notarized and stapled app, as a DMG and a zip on the GitHub release, which opens on any supported Mac without a security warning. Nothing is published if notarization or the Gatekeeper check fails.

**Validation point**: A test tag publishes a DMG and zip that pass the Gatekeeper assessment in CI and open on a clean Mac with no "Open Anyway" step.

#### - [ ] Task: macOS build and CI lane
**Id:** 3c0b45f4-e2fe-4d92-a879-7263b2c4c6d1
**Repo:** forager
**Depends on:**
- c7832d66-7870-4c88-8ccd-1472b0c231b1 — macOS platform implementation
- 8c4912f1-7835-4d8d-b564-37b085d5aaa8 — Bundle hivectl and choose between bundled and host
**Execution:** agent

Add the macOS bundle configuration and a CI job on the pinned GitHub macOS runner, with Xcode, Rust and Node pinned in one place. The job builds the app and runs the unit, platform-contract, interface and accessibility tests and the credential scan on every pull request.

*Technical detail:* [context.md#task-macos-build-and-ci-lane](./context.md#task-macos-build-and-ci-lane)

**Acceptance criteria**:
- [ ] Every pull request builds the macOS app and runs the macOS test suites on the pinned runner, and a failure blocks the merge.
- [ ] The macOS toolchain versions are defined once and are the same for CI and release.

#### - [ ] Task: Notarized macOS release workflow
**Id:** c79b50bc-d538-4390-995d-aced1a3b93c6
**Repo:** forager
**Depends on:**
- 3c0b45f4-e2fe-4d92-a879-7263b2c4c6d1 — macOS build and CI lane
**Execution:** agent

Extend the tagged release so that, on the pinned macOS runner, it signs the app with the Developer ID and the hardened runtime, notarizes and staples it, and checks it passes Gatekeeper. It then publishes the DMG and zip with the release checksums. Nothing is published if any step fails.

*Technical detail:* [context.md#task-notarized-macos-release-workflow](./context.md#task-notarized-macos-release-workflow)

**Acceptance criteria**:
- [ ] A test tag with signing secrets present publishes a DMG and zip that pass the Gatekeeper assessment.
- [ ] Without the secrets, or with a notarization failure, the release publishes nothing and says why.

#### - [ ] Task: Obtain the Apple Developer ID and add the signing secrets
**Id:** aad89973-af5e-464f-874c-b8ffc581b227
**Repo:** forager
**Depends on:**
- c79b50bc-d538-4390-995d-aced1a3b93c6 — Notarized macOS release workflow
**Execution:** human — needs the hivecommons Apple Developer Program membership, signing certificate and repository secret access

Enrol hivecommons in the Apple Developer Program and create the Developer ID Application certificate and notarization credentials. Add them as the repository secrets the release workflow documents.

*Technical detail:* [context.md#task-obtain-the-apple-developer-id-and-add-the-signing-secrets](./context.md#task-obtain-the-apple-developer-id-and-add-the-signing-secrets)

**Acceptance criteria**:
- [ ] A test tag's release job signs and notarizes with the hivecommons Developer ID.

### Milestone 3: Mac users install Forager from a download or Homebrew

**What changes**: Mac users can install Forager by downloading the DMG, or as a Homebrew cask from the hivecommons tap, and keep it current through the same route. The first macOS release ships once the VoiceOver and keyboard-only pass is clean.

**Validation point**: The cask passes the tap's audit and fetch checks, and both install routes give a working Forager on a clean Mac.

#### - [ ] Task: Homebrew cask for Forager
**Id:** 691f7ffe-518b-4a6e-b956-3d3706a987db
**Repo:** forager
**Depends on:**
- c79b50bc-d538-4390-995d-aced1a3b93c6 — Notarized macOS release workflow
**Execution:** agent

Write the Forager cask for the hivecommons tap, modelled on the quorum-companion cask but with no "Open Anyway" caveat. Add the tap CI job to check it, and a bump checklist tied to each release. These are kept in this repository as the source a person submits to the tap.

*Technical detail:* [context.md#task-homebrew-cask-for-forager](./context.md#task-homebrew-cask-for-forager)

**Acceptance criteria**:
- [ ] The cask installs Forager from a release's zip on Apple Silicon with macOS 14 or later, and removing it with zap leaves none of Forager's files behind.
- [ ] Each release's notes include the cask version and checksum to submit.

#### - [ ] Task: Publish the cask and the first macOS release
**Id:** 0d49e580-3999-4f42-8b99-3e1dee0f9d8a
**Repo:** forager
**Depends on:**
- 691f7ffe-518b-4a6e-b956-3d3706a987db — Homebrew cask for Forager
- aad89973-af5e-464f-874c-b8ffc581b227 — Obtain the Apple Developer ID and add the signing secrets
- 322e6e38-8fbd-4a2a-a983-bbef51cd8cd7 — File the macOS hive change proposals with hive
**Execution:** human — action outside the repo: pushing the release tag and opening the cask pull request in hivecommons/homebrew-hive

Once hive has published the macOS hivectl and the VoiceOver pass is clean, push the first macOS release tag. Then open the cask pull request in the hivecommons tap with its CI job.

*Technical detail:* [context.md#task-publish-the-cask-and-the-first-macos-release](./context.md#task-publish-the-cask-and-the-first-macos-release)

**Acceptance criteria**:
- [ ] Forager installs from the DMG and from the hivecommons Homebrew tap on a clean Mac, and opens without a security warning.

## Open Questions

- **Does WKWebView pass the VoiceOver and keyboard-only gate?** This depends on the manual pass over Forager's screens on macOS. If it fails and cannot be fixed within the web view, STOP and ask the user. The spec says fix or switch toolkit before release, and a switch affects every spec.
- **Does Claude Code's macOS login reach the contributor container today?** This depends on running hive's launch on a Mac where Claude Code keeps its login in the Keychain. If it does not, and hive declines the Keychain-staging change, STOP and ask the user: there is no terminal-free fallback.
- **Will hive publish a signed macOS hivectl?** This depends on hive's maintainers. If hive refuses, or publishes it in a shape Forager cannot bundle and notarize, STOP and ask the user before the first macOS release. A host-installed hivectl would need a terminal.
- **Does freezing a task under Docker Desktop or podman machine behave like Linux?** This depends on how hive's pause works inside a macOS runtime's VM, including when the Mac sleeps. If pause does not stop agent activity within 10 seconds, or resume fails, STOP and ask the user. Do not change the hold limit on your own.

## Out of Scope

- Implementing the hive changes themselves (a macOS hivectl release, Keychain login staging, macOS runtimes in relay start). This plan writes the proposals, and hive's maintainers build them in hivecommons/hive.
- Intel Macs and macOS versions older than 14. This first macOS release targets Apple Silicon only.
- The Mac App Store. Its sandbox does not allow driving hivectl and the container runtime.
- Automated real-relay end-to-end tests on macOS. GitHub's macOS runners cannot start the container VM, so this stays a manual release check. Core's Linux suite covers the shared behaviour.
- A release job that opens the tap's cask pull request automatically. For now a person submits the cask, as the tap's other casks are handled.
- Any change to Forager's policy, state model, local protocol or screens beyond Mac-specific wording. Those stay as core and the sibling specs define them, and they reach macOS through the platform layer.
- Windows: spec `20261216175747-b3f6c72e-forager-windows`, which can add a third implementation of the same platform layer.
- From the spec's non-goals:
  - running or administering a hive;
  - replacing hivectl or the relay;
  - changing how hives schedule work;
  - BOINC compatibility;
  - managing another machine;
  - installing a container runtime or AI tool;
  - Forager updating itself (updates come from a new DMG or a Homebrew upgrade);
  - usage telemetry.
