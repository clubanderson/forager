---
created_date: "2026-12-16"
document_status: final
closed_date: "2026-12-16"
---

# Plan: 20261216175747-b3f6c72e-forager-windows

<!-- Metadata -->
<!-- Created: 2026-12-16T19:16:14Z -->
<!-- Commit: ebbc3a24211f4abd8cb6ae8e6b17629e71f1a654 -->
<!-- Branch: hive-session/43be56f3b6e1 -->
<!-- Repository: hivecommons/forager -->

## Overview

Forager on Windows: the same Forager as on Linux (a background service and a window that lend a contributor's AI coding tool to a hive, show what it is doing, and pause or stop it safely without a terminal), installed and run on Windows 11. It opens hive contribution to Windows users who do not live in a terminal, with the same limits, credential rules and container isolation as on Linux. This plan adds a Windows platform layer behind Forager core's existing seams, Windows setup checks, a bundled hivectl, a signed per-user installer offered through winget, Windows CI on pinned machine images, and the hivectl-on-Windows proposal for hive.

## Conventions

No project conventions apply to this feature: the forager knowledge base holds no conventions yet (its only entry is a Spektacular publishing gotcha). The binding rules come from the spec's constraints, the referenced design document `design:forager/decisions-and-research.md` and Forager core's plan.

## Architecture & Design Decisions

Forager on Windows is the same program as on Linux, built to the settled design in `design:forager/decisions-and-research.md` and to Forager core's plan (`20261216171142-5c47cf1c-forager`): one Rust and Tauri 2 binary with a background **service** mode that owns all policy and is the only part that talks to hive (through hivectl and hive's public HTTP API), and a **window** mode that is a client of it. Nothing in the state model, policy, reasons, local protocol messages or hive client interface changes. This plan adds a thin **Windows platform layer** behind the seams core already has, all in the forager repository: the local channel becomes a named pipe whose security descriptor admits only the contributor's own account and refuses remote clients, with the window's token file in the user's local app-data folder under an owner-only ACL; the service is a per-user background process started at sign-in through the current user's Run key (not a Windows Service, which would run in another session and could not see the contributor's container runtime or hive profiles); single-instance, tray and toast notifications use Tauri's Windows support, with the installer's Start-menu shortcut carrying the app ID that toasts need. When Windows signs out or shuts down, the service treats it as a quit with "hand back now", asking Windows to wait while it does, so a shutdown never leaves a task held on the hive.

Hive is reached exactly as on Linux. The relay keeps running inside a Linux container, here under Docker Desktop or Podman on WSL2, started and controlled by a **native Windows hivectl**: the one hive change this spec lists. Its proposal covers more than file locking and signalling: hivectl's relay commands (start, stop, pause, resume, drain, hand-back, status, from core's proposals) must work on Windows with Windows paths bind-mounted into the container, secret files must be protected with owner-only ACLs because NTFS ignores the 0600 modes hive relies on today, and hive must publish a signed Windows hivectl. Forager ships a pinned, checksum-checked hivectl in its installer, so first run needs no terminal, and uses a newer hivectl found on the PATH when there is one; core's version rules still apply, so shared profiles are never written through an older hivectl than the last writer. The first-run checks gain Windows-specific fixes: whether WSL2 is enabled, whether Docker Desktop or Podman is installed and its engine running in Linux-container mode, each explained in plain language with how to get it, never installed by Forager. Unconfined local mode is never offered, and the isolation hivectl reports is shown as on Linux.

Packaging and testing follow the user's amended constraint for operating systems that cannot run in a container. Everything for Windows (the signed per-user NSIS installer, the test binaries and the interface bundle) is built inside the pinned Linux image by cross-compiling, so releases come only from that image; tests that need Windows run those image-built artifacts on pinned Windows machine images: a hosted Windows runner for unit, platform and WebView2 interface and accessibility tests on every pull request, and a self-hosted Windows runner with nested virtualisation that runs core's end-to-end scenarios with real hivectl and Docker Desktop against hive's fake hub, nightly and as a release gate. Releases are code-signed so SmartScreen does not ask the contributor to bypass a warning, published on GitHub Releases with checksums, and offered through winget, which is the channel updates arrive through. The toolkit keeps its own gate: if WebView2 fails the Narrator and keyboard-only pass, stop before release.

![Windows build, test and release](images/windows-build-test-release-flow.svg)

This beats driving hivectl inside a WSL distribution (the contributor would have to own a Linux system, and Windows-side hive tools would not share its profiles), a Windows Service (wrong session, needs elevation), and quorum-companion's unsigned MSI (cannot be built in the pinned image, and SmartScreen blocks the first launch). Evidence for each is in `research.md#alternatives-considered-and-rejected`.

## Component Breakdown

Core's components (core library, hive client, service, local channel, window, status surfaces, diagnostics) are reused unchanged in their responsibilities; this plan adds Windows implementations where they touch the operating system, plus Windows packaging, CI and one hive change proposal. All of it is in the forager repository.

- **Windows platform layer (new).** The Windows side of the seams core's service and window already use: the local channel as a named pipe that only the contributor's account can open and that refuses remote clients, the token file and Forager's settings and diagnostics in the user's local app-data folder under an owner-only ACL, single instance, start at sign-in through the current user's Run key, and toast notifications under the app ID the installer registers. Used by the service and window; holds no policy.
- **Session-end handling (new, part of the service on Windows).** Listens for sign-out and shutdown and runs core's quit path with "hand back now", asking Windows to wait until hivectl reports no held task or a short deadline passes. Policy stays in core's quit logic; this only supplies the trigger.
- **Hive client on Windows (changed).** Core's hive client runs `hivectl.exe` with Windows paths, chooses between the bundled hivectl and a newer one on the PATH, and keeps core's capability and version rules (refuse below the minimum, never write profiles through an older hivectl than the last writer). Still the only code that talks to hive.
- **Windows setup checks (changed).** Core's first-run checklist gains Windows items: WSL2 enabled, Docker Desktop or Podman installed and its engine running Linux containers, and hivectl present at a usable version, each with a plain-language fix. Reported through core's `SetupChecks` and `Reason` catalogue, so the window renders them unchanged.
- **Windows installer (new).** The per-user NSIS installer cross-built in the pinned Linux image: installs Forager and the pinned hivectl without administrator rights, ensures the WebView2 runtime, creates the Start-menu shortcut with the app ID, offers start at sign-in, and is code-signed. Its uninstaller removes Forager's own files only, never hive's profiles.
- **Windows CI and release (changed).** Core's pipeline gains Windows jobs: the pinned image builds the installer, test binaries and interface bundle; a pinned hosted Windows runner runs unit, platform and WebView2 interface and accessibility tests on every pull request; a self-hosted Windows runner on a pinned machine image runs core's end-to-end scenarios against hive's fake hub nightly and before release; the release job signs, publishes with checksums and opens the winget manifest update.
- **Hive change proposal: hivectl on Windows (new document).** One proposal in core's `docs/hive-changes/` set giving the contract Forager relies on: Windows file locking, relay control through the container runtime, hivectl's relay commands working on Windows with Windows paths, owner-only ACLs for secret files, and a signed Windows hivectl in hive's releases.

## Data Structures & Interfaces

The state model, `Reason` catalogue, local protocol messages and `Hive` trait are core's, as later specs extend them (`hives: [JoinedHive]`, the per-tool `Budget`); this plan changes none of their shapes. It adds a platform interface, new setup and reason values, and the hivectl selection rule.

- **`Platform`** — the operating-system seam the service and window call; core's Linux code becomes one implementation, this plan adds the Windows one.
  ```
  trait Platform {
    fn local_channel_listen() -> Listener      // Windows: named pipe, owner-only, no remote clients
    fn local_channel_connect() -> Stream
    fn token_path() -> Path                    // Windows: local app-data, owner-only ACL
    fn data_dirs() -> Dirs                     // settings, diagnostics
    fn single_instance() -> Guard
    fn set_start_at_sign_in(on: bool)          // Windows: current user's Run key
    fn on_session_end(cb: fn(SessionEnd))      // sign-out or shutdown; Linux: no-op
  }
  SessionEnd { kind: SignOut|Shutdown, deadline: Instant }
  ```
- **`SetupChecks` additions** — Windows entries in core's checklist, each `Ok | Missing{fix}`: `Wsl2`, `ContainerEngine{which: DockerDesktop|Podman, running: bool, linux_containers: bool}`. hivectl's entry gains its source (`Bundled | OnPath`).
- **`Reason` additions** — `Wsl2Missing`, `EngineNotRunning`, `EngineWindowsContainers`, `HandedBackForShutdown`; each a stable code with plain-language text and an action, as core's catalogue requires.
- **hivectl selection** — the hive client picks one hivectl at start-up and reports it in `Capabilities`:
  ```
  HivectlChoice { path, version, source: Bundled|OnPath }
  rule: highest version of {bundled, on PATH} that meets the minimum;
        never lower than the version that last wrote the profiles (core rule)
  ```
- **Installer contract** — installs per user without elevation; places Forager and the pinned hivectl side by side with a checksum manifest; registers the Start-menu shortcut and its app ID; removes only Forager's own files on uninstall.

## Implementation Detail

- **One seam for the operating system.** Core's Linux-specific pieces (socket, token file, autostart, directories, single instance) move behind one `Platform` interface with a Linux and a Windows implementation selected at compile time. Policy, state, protocol and the hive client stay platform-free, so a developer reading a Windows change sees it confined to the platform module, the installer and CI. The macOS spec can add its own implementation the same way.
- **Same tests, more places.** Core's unit tests run unchanged on Windows; the platform layer gets its own contract tests that every implementation must pass (only the owner can connect, remote clients are refused, the token file is owner-only, start at sign-in toggles). Core's interface tests and automated accessibility checks run a second time against WebView2, and core's end-to-end scenarios run a second time on the self-hosted Windows runner. Windows adds scenarios rather than forking suites.
- **Shutdown is a quit.** The Windows session-end listener feeds core's quit path a "hand back now" command with a deadline, so the shutdown behaviour has no logic of its own and is covered by core's quit tests plus a Windows-only end-to-end case.
- **hivectl comes with the app, version rules unchanged.** The installer carries a pinned hivectl whose checksum is verified at build time, and the hive client prefers a newer one on the PATH. Core's rule against writing profiles through an older hivectl decides between them, so bundling never weakens it.
- **Build where the constraint says, run where the OS is.** Windows binaries, test executables and the interface bundle come only from the pinned Linux image (cross-compiled). CI then copies them to pinned Windows machine images to run. Release signing also runs in the Linux image, so the signed installer is byte-for-byte the one the tests exercised before signing. The release follows quorum-companion's asset naming and never reuses or deletes a tag.
- **Windows differences are reasons.** Windows-only setup problems (no WSL2, engine stopped, engine in Windows-container mode) and the shutdown hand-back are new codes in core's catalogue, so the window, tray, notifications and screen readers present them like any other reason.

## Dependencies

- **Design documents this plan was built on:** `forager/decisions-and-research.md` from the `design` design source — the settled decisions (service and window, hivectl plus public API, pause and quit, platforms, toolkit, isolation, version rules) and the hive-change table whose "hivectl on Windows" row this plan depends on. **Row-level note for the design owner:** that row should be read as also covering hivectl's relay commands from core's first row working on Windows with Docker Desktop or Podman and Windows paths, owner-only ACLs for secret files (NTFS ignores the 0600 modes hive uses), and a signed Windows hivectl in hive's releases. This plan does not edit the design document.
- **Forager core plan `20261216171142-5c47cf1c-forager` — must land first.** Provides the program, service, window, state model, reason catalogue, local protocol, hive client, e2e scenarios and release pipeline this plan extends; no changes beyond moving its Linux OS code behind the `Platform` seam. Later specs' extensions (several hives, per-tool `Budget`) are inherited without change.
- **Core's hive changes** (checkout-free relay control, version and capabilities, paused state, hand-back, fake hub and fake AI tool fixture, and the rest of core's rows) — needed on Windows exactly as on Linux, with the same fallbacks.
- **hivecommons/hive: hivectl on Windows — needs a change, must land before the Windows end-to-end tests and release.** Windows file locking, relay control through the container runtime, relay commands working on Windows, owner-only ACLs, and a signed Windows build published with hive's releases.
- **hive's contributor container image and fake hub fixture** — used as-is under Docker Desktop or Podman on Windows; assumed to run there unchanged (to verify in the end-to-end task).
- **Docker Desktop or Podman Desktop with WSL2 on the contributor's machine** — required, detected, never installed by Forager.
- **Windows 11 (23H2 or later, x64) and the WebView2 runtime** — the supported platform; the installer ensures WebView2 is present.
- **Tauri 2 Windows support (NSIS bundler, autostart, single-instance, notification, tray) and cross-building with cargo-xwin, LLVM and NSIS** — added to core's pinned Linux build image; no changes to Tauri.
- **A Windows code-signing route usable from CI (Microsoft Artifact Signing or an OV certificate in a cloud HSM)** — must be obtained by a hivecommons owner before the first Windows release.
- **A self-hosted Windows runner with nested virtualisation on a pinned machine image** — must be provisioned by a person before the Windows end-to-end job can run.
- **winget (microsoft/winget-pkgs)** — the update channel; each release opens a manifest pull request there.
- **quorum-companion** — reference for the per-platform Tauri configuration, Windows release job and asset naming; nothing is imported.

## Testing Approach

Core's three layers carry over to Windows unchanged in intent; Windows adds a platform contract suite and runs core's suites a second time on Windows. All test executables and the interface bundle are built in the pinned Linux image; Windows execution happens on pinned Windows machine images, as the spec's amended constraint allows.

- **Unit tests on Windows (every pull request, hosted Windows runner).** Core's policy, state, protocol and hive-client tests run unchanged as Windows binaries, so Windows path, process and line-ending differences surface. The hive client is also tested on recorded Windows hivectl output and on the hivectl-selection rule: the newer of bundled and PATH copies is chosen, and neither is used when older than the profiles' last writer.
- **Platform contract tests (most new coverage).** Every `Platform` implementation must pass the same suite: another account's process cannot open the local channel, remote clients are refused, the token file is readable only by its owner, start at sign-in turns on and off, and a simulated session end triggers core's quit with hand-back now.
- **Interface and accessibility tests against WebView2 (every pull request).** Core's screen tests and automated accessibility checks run against the real Windows web view, plus the new Windows setup items (WSL2 missing, engine stopped, engine in Windows-container mode), each showing its fix and blocking start.
- **End-to-end on Windows (nightly and as a release gate, self-hosted Windows runner).** Core's scenarios run with the installed Forager, the real Windows hivectl and the relay in Docker Desktop against hive's fake hub and fake AI tool, plus Windows cases: install and first run to a running task, pause freezes within 10 seconds and resume continues, both quit choices, and shutdown during a task. The load-bearing assertion, as in core: after every pause, hand-back, quit and shutdown path, the fake hub holds no task for the contributor, and no task ever runs outside a container.
- **Release checks.** The signed installer installs per user without elevation on the Windows runner; core's credential scan also covers Windows logs, diagnostics and interface snapshots.
- **Deliberate gaps:** no automated Narrator test (Narrator cannot be driven reliably in CI, so it is a manual release gate); no arm64 or Windows 10 coverage (unsupported); no Podman Desktop end-to-end run in CI (Docker Desktop only, Podman checked by hand before release).

Success metrics:
- At least 9 of 10 non-terminal users on Windows get from a fresh install to a running task unaided, median 15 minutes or less — **Manual — captured in the implementation test plan**. The end-to-end install-to-running-task scenario is a behavioural precondition, not a substitute.
- Every release passes a keyboard-only and Narrator pass on Windows with no blocking issue — **Manual — captured in the implementation test plan**; the automated accessibility checks and keyboard traversal on WebView2 are its behavioural floor.

Spec acceptance criteria:
- Windows install (installs, opens, completes a task) — **Behavioural test** in the Windows end-to-end layer; confirmed on a clean Windows 11 machine as **Manual — captured in the implementation test plan**.
- Core behaviour on Windows (no terminal, pause within 10 seconds, resume, quit with finish or hand-back, no held task once stopped) — **Behavioural test** in the Windows end-to-end layer; the on-screen-steps-only part is **Manual — captured in the implementation test plan**.

Manual reviews:
- Narrator and keyboard-only pass over every screen on Windows 11 — **Manual — captured in the implementation test plan**.
- Clean-machine install from the signed installer and from winget: no SmartScreen bypass, no administrator prompt, first run to a running task by on-screen steps only — **Manual — captured in the implementation test plan**.
- Podman Desktop instead of Docker Desktop: setup checks pass and a task runs, pauses and is handed back — **Manual — captured in the implementation test plan**.
- Plain-language review of the new Windows setup and shutdown reason texts — **Manual — captured in the implementation test plan**.
- Shutdown with a task running on a real machine: the hive holds no task afterwards — **Manual — captured in the implementation test plan**.

## Milestones & Tasks

### Milestone 1: Forager installs on Windows and checks your machine

**What changes**: A Windows 11 user can run a Forager installer built from the project's pinned image, without administrator rights, and open it to the same first-run screen as on Linux, now also checking for WSL2 and a running Docker Desktop or Podman engine and explaining any fix in plain language. Behind the window, the service runs per user with a local channel only the contributor can open, starts at sign-in if they choose, and every screen is tested by keyboard and with automated accessibility checks on the Windows web view. The hivectl-on-Windows change Forager depends on is written up and filed with hive.

**Validation point**: On every pull request the Windows unit, platform and interface jobs pass on the hosted Windows runner; on a clean Windows 11 machine the installer installs without elevation and the first-run checks name each missing prerequisite correctly; the hive proposal is filed.

#### - [ ] Task: Windows build from the pinned image
**Id:** 9d03169b-83c2-4313-975d-89c7872fd3c3
**Repo:** forager
**Depends on:** none
**Execution:** agent

Extend core's pinned Linux build image to cross-build Forager for Windows x64: the per-user NSIS installer, the Windows test executables and the interface bundle. Add the Windows Tauri configuration and a CI job that runs the image-built Windows tests on a pinned hosted Windows runner on every pull request.

*Technical detail:* [context.md#task-windows-build-from-the-pinned-image](./context.md#task-windows-build-from-the-pinned-image)

**Acceptance criteria**:
- [ ] A pull request produces a Windows installer and test executables from the pinned image, and the Windows test job runs them on a hosted Windows runner whose image version is recorded.
- [ ] The installer installs Forager for the current user without asking for administrator rights.

#### - [ ] Task: Windows platform layer
**Id:** 74664d5f-0fde-4ecc-ad71-45d34f65be6e
**Repo:** forager
**Depends on:**
- 9d03169b-83c2-4313-975d-89c7872fd3c3 — Windows build from the pinned image
**Execution:** agent

Create the platform interface if it does not exist yet (the macOS spec may have created it first), moving core's operating-system pieces behind it, and add the Windows implementation: an owner-only named pipe for the local channel, the token and data files in local app-data, single instance, start at sign-in, and toast notifications. On sign-out or shutdown the service runs core's quit with "hand back now", so a task is never left held.

*Technical detail:* [context.md#task-windows-platform-layer](./context.md#task-windows-platform-layer)

**Acceptance criteria**:
- [ ] A process of another Windows account, or from another machine, cannot connect to the service.
- [ ] Closing the window leaves the service working; with start at sign-in on, signing in starts the service without the window.
- [ ] A sign-out or shutdown during a task hands the task back before the service exits, and the contributor is told on next start.
- [ ] The Linux build behaves as before.

#### - [ ] Task: Write the hivectl-on-Windows proposal
**Id:** a5991d8e-2ded-486b-897a-376a0b5d81d2
**Repo:** forager
**Depends on:** none
**Execution:** agent

Write the hive change proposal for the design table's "hivectl on Windows" row, in core's set of proposals, stating the contract Forager relies on: Windows file locking, relay control through the container runtime, hivectl's relay commands working on Windows, owner-only ACLs for secret files and a signed Windows hivectl in hive's releases.

*Technical detail:* [context.md#task-write-the-hivectl-on-windows-proposal](./context.md#task-write-the-hivectl-on-windows-proposal)

**Acceptance criteria**:
- [ ] The proposal can be filed with hive as it stands and names each Unix-only behaviour it replaces.
- [ ] It states what Forager does until the change lands (no Windows release).

#### - [ ] Task: File the hivectl-on-Windows proposal with hive
**Id:** 6135dd33-6c59-40ef-94a5-0e0490579a2a
**Repo:** forager
**Depends on:**
- a5991d8e-2ded-486b-897a-376a0b5d81d2 — Write the hivectl-on-Windows proposal
**Execution:** human — action outside the repo: filing an issue or RFC in hivecommons/hive

File the proposal with hive and link the resulting issue from it.

*Technical detail:* [context.md#task-file-the-hivectl-on-windows-proposal-with-hive](./context.md#task-file-the-hivectl-on-windows-proposal-with-hive)

**Acceptance criteria**:
- [ ] The proposal links to its hive issue.

#### - [ ] Task: Windows setup checks and WebView2 interface tests
**Id:** b53d34c4-38a5-4c40-8822-82e695e2336e
**Repo:** forager
**Depends on:**
- 74664d5f-0fde-4ecc-ad71-45d34f65be6e — Windows platform layer
**Execution:** agent

Add the Windows first-run checks (WSL2 enabled, Docker Desktop or Podman installed and running Linux containers) with their plain-language reasons and fixes, and run core's interface tests and automated accessibility checks against WebView2 on the Windows runner.

*Technical detail:* [context.md#task-windows-setup-checks-and-webview2-interface-tests](./context.md#task-windows-setup-checks-and-webview2-interface-tests)

**Acceptance criteria**:
- [ ] With each Windows prerequisite missing in turn, the first-run screen names it and how to fix it, and offers no way to start.
- [ ] Every screen passes the automated accessibility check and keyboard-only traversal on WebView2.

### Milestone 2: Contribute, pause and stop safely on Windows

**What changes**: Using the bundled hivectl (or a newer one already installed), a Windows contributor joins a hive, runs tasks in a container, pauses and resumes them, and quits with the choice to finish or hand back, exactly as on Linux; signing out or shutting down Windows hands the current task back so it is never left held. A self-hosted Windows runner proves this end to end against hive's fake hub every night.

**Validation point**: The Windows end-to-end suite passes on the self-hosted runner, including pause within 10 seconds and no task held by the fake hub after every pause, quit and shutdown path.

#### - [ ] Task: Bundled hivectl and the hive client on Windows
**Id:** e690dc3a-c8e5-40dc-869f-3a3d34bed8a7
**Repo:** forager
**Depends on:**
- 9d03169b-83c2-4313-975d-89c7872fd3c3 — Windows build from the pinned image
- a5991d8e-2ded-486b-897a-376a0b5d81d2 — Write the hivectl-on-Windows proposal
**Execution:** agent

Ship a pinned, checksum-verified Windows hivectl in the installer and make core's hive client run hivectl on Windows, choosing the newer of the bundled copy and one on the PATH under core's version rules. Fixtures recorded from Windows hivectl output keep the client tested before hive's change is released.

*Technical detail:* [context.md#task-bundled-hivectl-and-the-hive-client-on-windows](./context.md#task-bundled-hivectl-and-the-hive-client-on-windows)

**Acceptance criteria**:
- [ ] A fresh install finds a working hivectl without the contributor installing anything else.
- [ ] A newer hivectl on the PATH is used instead of the bundled one; neither is used if older than the one that last wrote the profiles, and the reason says why.
- [ ] No token appears in any command line, log line or error the client produces on Windows.

#### - [ ] Task: Provision the self-hosted Windows runner
**Id:** 08016743-d526-449a-897a-7500c3060d50
**Repo:** forager
**Depends on:**
- 9d03169b-83c2-4313-975d-89c7872fd3c3 — Windows build from the pinned image
**Execution:** human — needs hivecommons organisation access and a machine or cloud VM with nested virtualisation

Provision a Windows 11 runner with nested virtualisation from a pinned machine image with WSL2 and a pinned Docker Desktop, and register it with the forager repository under the label the end-to-end task uses.

*Technical detail:* [context.md#task-provision-the-self-hosted-windows-runner](./context.md#task-provision-the-self-hosted-windows-runner)

**Acceptance criteria**:
- [ ] The repository has an online Windows runner with that label whose machine image and Docker Desktop versions are recorded.

#### - [ ] Task: Windows end-to-end suite
**Id:** 5294972c-062b-4073-976c-7eecf91b7c83
**Repo:** forager
**Depends on:**
- b53d34c4-38a5-4c40-8822-82e695e2336e — Windows setup checks and WebView2 interface tests
- e690dc3a-c8e5-40dc-869f-3a3d34bed8a7 — Bundled hivectl and the hive client on Windows
- 08016743-d526-449a-897a-7500c3060d50 — Provision the self-hosted Windows runner
**Execution:** agent

Run core's end-to-end scenarios on the self-hosted Windows runner, nightly and on release tags: the installed Forager with the real Windows hivectl and the relay in Docker Desktop against hive's fake hub and fake AI tool, plus install-to-running-task and shutdown-during-a-task cases.

*Technical detail:* [context.md#task-windows-end-to-end-suite](./context.md#task-windows-end-to-end-suite)

**Acceptance criteria**:
- [ ] Every scenario in the plan's Testing Approach end-to-end layer runs on Windows nightly.
- [ ] The suite fails if pause takes longer than 10 seconds, if a task runs outside a container, or if the fake hub holds a task after any pause, quit or shutdown path.

### Milestone 3: First signed Windows release

**What changes**: Forager for Windows is published as a code-signed installer on GitHub Releases with checksums and offered through winget, built only from the pinned image and released only when every Windows check and the manual reviews have passed. Windows users install it without a SmartScreen bypass and get updates through winget.

**Validation point**: A tagged release produces the signed installer and checksums only when all checks are green, and the winget manifest for that version is submitted.

#### - [ ] Task: Signed Windows release workflow and winget manifest
**Id:** c86c425e-6aeb-48d5-ad9c-e29239f9f59f
**Repo:** forager
**Depends on:**
- 5294972c-062b-4073-976c-7eecf91b7c83 — Windows end-to-end suite
**Execution:** agent

Extend core's tagged release so that, after every Windows check is green, the pinned image signs the Windows installer, publishes it with checksums on the GitHub Release, and prepares the winget manifest for that version, following quorum-companion's asset naming and never reusing a tag.

*Technical detail:* [context.md#task-signed-windows-release-workflow-and-winget-manifest](./context.md#task-signed-windows-release-workflow-and-winget-manifest)

**Acceptance criteria**:
- [ ] A test tag produces a signed installer and checksums only when every Windows check is green, and a release without signing credentials fails rather than publishing unsigned.
- [ ] The release produces a winget manifest that installs that version per user.

#### - [ ] Task: Set up signing and publish the first Windows release
**Id:** d59ebf45-0763-4e51-9702-752206d69d8b
**Repo:** forager
**Depends on:**
- c86c425e-6aeb-48d5-ad9c-e29239f9f59f — Signed Windows release workflow and winget manifest
- 6135dd33-6c59-40ef-94a5-0e0490579a2a — File the hivectl-on-Windows proposal with hive
**Execution:** human — needs a code-signing account or certificate, repository secrets, and a submission to microsoft/winget-pkgs

Obtain hivecommons' Windows code-signing route, add its credentials as release secrets, cut the first Windows release once hive has released a Windows hivectl, and submit the winget manifest.

*Technical detail:* [context.md#task-set-up-signing-and-publish-the-first-windows-release](./context.md#task-set-up-signing-and-publish-the-first-windows-release)

**Acceptance criteria**:
- [ ] Forager installs from the GitHub Release and through winget on a clean Windows 11 machine with no SmartScreen bypass.

## Open Questions

- **Does the cross-built NSIS installer from the pinned Linux image work on Windows?** Depends on cargo-xwin and Tauri's Linux-hosted NSIS bundling for this app's dependencies. If it cannot be made to work, build the release in a pinned Windows container image on a Windows runner instead (the amended constraint allows a pinned image of the target OS) and note it in `docs/windows.md`; do not build releases outside a pinned image.
- **Does WebView2 pass the Narrator and keyboard-only gate?** Depends on the manual pass over the Windows screens. If it fails and cannot be fixed in the interface, STOP and ask the user before release: the spec calls for fixing or switching the toolkit.
- **Do relays started by Windows hivectl run, freeze and resume correctly under Docker Desktop and Podman?** Depends on hive's Windows hivectl and on NTFS bind mounts in the contributor container. If pause cannot meet 10 seconds or bind-mounted secrets are unreadable, report it on the hive issue and STOP and ask the user; do not work around it in Forager.
- **Will hive accept the hivectl-on-Windows change, and when?** Depends on hive's maintainers. If it lands in a different shape, adapt the hive client; if it is refused, STOP and ask the user: the design gives no fallback.
- **Does a signed installer still trigger SmartScreen while the certificate has no reputation?** Depends on the signing route hivecommons obtains and Microsoft's reputation scoring. If a clean machine still asks for "Run anyway" after signing, STOP and ask the user whether to ship, wait or change the signing route.

## Out of Scope

- Implementing hivectl on Windows itself: this plan writes and files the proposal; hive's maintainers build it in hivecommons/hive.
- Anything Forager core or the other epic specs deliver (several hives, schedules, snooze, Advanced View, notifications, spending caps, more AI tools): they reach Windows through the shared code, each planned in its own spec of epic `20261216171142-5c47cf1c-forager`.
- macOS: spec `20261216175747-3d7e6f47-forager-macos`.
- Windows 10, Windows on arm64 and Windows Server: not supported in the first Windows release.
- Microsoft Store (MSIX), an MSI installer, Scoop or Chocolatey packages: not offered now; GitHub Releases and winget only.
- Running relays in hive's unconfined local mode, or in a krun microVM, on Windows: never offered (local mode) or not available under WSL2 (krun).
- Installing WSL2, Docker Desktop, Podman or an AI tool for the contributor: Forager detects and explains (spec non-goal).
- Forager updating itself: updates arrive through winget or a new installer; Forager only says when a newer release exists (spec non-goal).
- Keeping a task across Windows sleep or hibernation: as on Linux, the hive's lease rules apply; only sign-out and shutdown hand the task back.
- From the spec's other non-goals: running or administering a hive, replacing hivectl or the relay, changing how hives schedule work, BOINC compatibility, managing another machine, and usage telemetry.
