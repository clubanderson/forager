---
created_date: "2026-12-16"
document_status: final
closed_date: "2026-12-16"
---

# Context: 20261216175747-b3f6c72e-forager-windows

## Current State Analysis

The forager repository holds no code yet; Forager core's plan (`20261216171142-5c47cf1c-forager`) defines the layout this plan extends (Rust workspace with `crates/forager-core` and `src-tauri`, framework-free `ui/`, `ci/Containerfile`, `.github/workflows/ci.yml`, `release.yml`, `compat.yml`, `tests/ui/`, `tests/e2e/`, `docs/hive-changes/`). Core is Linux-only: its local channel is a Unix socket under `$XDG_RUNTIME_DIR`, autostart is XDG or the Flatpak Background portal, and packaging is Flatpak. Hive has no Windows hivectl: its only Unix-only calls are `syscall.Flock` (`hive:src/pkg/hivectl/profiles_lock.go:60,70`) and `syscall.Kill` for native relays (`hive:src/pkg/hivectl/relay_control.go:20,239`); container relays are already signalled through the runtime CLI (`relay_control.go:196-221`); secret files rely on POSIX 0600 (`hive:src/pkg/hivectl/profiles.go:55-66`); hive runs on Windows only through WSL2 (`hive:src/deploy/data/wiki/getting-started.md:46`). quorum-companion ships an experimental, unsigned Windows MSI built on a `windows-2022` runner (`quorum-companion:.github/workflows/release.yml:75-127`, `scripts/build-windows.sh`).

## Per-Task Technical Notes

All paths are in the `forager` repository unless prefixed with another repository's name; "(core file)" marks a file Forager core's plan creates. Reference repositories (read-only): `hive` = hivecommons/hive branch v6, `quorum-companion` = hivecommons/quorum-companion.

### Task: Windows build from the pinned image
- `ci/Containerfile` — (core file) add the `x86_64-pc-windows-msvc` Rust target, `cargo-xwin` with the MSVC CRT and SDK pre-fetched into the image (so builds are pinned and offline), LLVM/clang, `lld`, NSIS; keep pinning by digest.
- `scripts/build-windows.sh` — new; runs inside the image: `cargo xwin build`, `tauri build --runner cargo-xwin --target x86_64-pc-windows-msvc --bundles nsis`, and `cargo xwin test --no-run` collecting test executables plus the built `ui/` bundle into `dist/windows-tests/` (pattern: `quorum-companion:scripts/build-windows.sh:1-40`, but NSIS instead of MSI).
- `src-tauri/tauri.windows.conf.json` — new (pattern: `quorum-companion:src-tauri/tauri.windows.conf.json`); `bundle.windows.nsis.installMode: "currentUser"`, WebView2 `embedBootstrapper`, `bundle.targets: ["nsis"]`.
- `.github/workflows/ci.yml` — (core file) add `windows-build` (in the image, uploads installer and test artifacts) and `windows-test` on `windows-2025` (pinned runner image; the job prints and stores the runner image version) running the downloaded test executables.
- `docs/windows.md` — new; supported versions (Windows 11 23H2+, x64), how the Windows build and test split satisfies the amended constraint.
- Complexity: Medium. Token estimate: ~35k. Agent strategy: 2 parallel agents (image and build script; CI jobs), then integrate.

### Task: Windows platform layer
- `crates/forager-core/src/platform/mod.rs` — new `Platform` trait (plan Data Structures); `crates/forager-core/src/platform/linux.rs` — core's Linux code moved here from `crates/forager-core/src/service/socket.rs` and `src-tauri/src/autostart.rs` (core files) without behaviour change.
- `crates/forager-core/src/platform/windows.rs` — named pipe `\\.\pipe\forager-<user SID>` via tokio `ServerOptions` with `reject_remote_clients(true)` and a DACL granting only the current user SID; token file in `%LOCALAPPDATA%\Forager\` with an owner-only ACL (`windows` crate security APIs); single instance via a `Local\` named mutex or `tauri-plugin-single-instance`; Run-key autostart via `tauri-plugin-autostart`; `on_session_end` from `WM_QUERYENDSESSION`/`WM_ENDSESSION` on a hidden window with `ShutdownBlockReasonCreate`.
- `crates/forager-core/src/service/quit.rs` — (core file) accept a `SessionEnd` trigger as "hand back now" with the given deadline; add reason `HandedBackForShutdown` in `crates/forager-core/src/reason.rs` (core file).
- `src-tauri/src/main.rs` — (core file) select the platform implementation; toasts use the app ID set on the installer's Start-menu shortcut.
- `crates/forager-core/tests/platform_contract.rs` — the shared contract suite run on Linux and Windows (another account cannot connect, remote refused, token owner-only, autostart toggles, session end triggers hand-back).
- Complexity: High. Token estimate: ~55k. Agent strategy: parallel analysis (pipe and ACLs; session end and autostart), sequential integration.

### Task: Write the hivectl-on-Windows proposal
- `docs/hive-changes/hivectl-windows.md` — new, one file as core's set; contract: profile lock with `LockFileEx` replacing `syscall.Flock` (`hive:src/pkg/hivectl/profiles_lock.go:60,70`); relay control only through the container runtime on Windows, no native PID signalling (`hive:src/pkg/hivectl/relay_control.go:20,196-246`); core's relay commands (`docs/hive-changes/hivectl-relay-control.md`) launching the contributor container from Windows with Windows paths bind-mounted, staging copies if NTFS mounts fail the container's permission expectations (as for rootless Docker, `hive:src/docs/contributor-relay.md:98`); owner-only ACLs for `profiles.yml`, `contributor.env`, `gh-auth.env` because 0600 is ignored on NTFS (`hive:src/pkg/hivectl/profiles.go:55-66`); config dir stays `%USERPROFILE%\.config\hive` (`profiles.go:262`); a signed `windows/amd64` hivectl in hive's releases; krun not offered on Windows (`contributor-relay.md:247-251`). Fallback: none, Forager does not release on Windows until it lands.
- `docs/hive-changes/README.md` — (core file) add the row linking to the "hivectl on Windows" row of `docs/design/forager/decisions-and-research.md`; the design document itself is not edited (design owner only).
- Complexity: Low. Token estimate: ~20k. Agent strategy: single agent.

### Task: File the hivectl-on-Windows proposal with hive
- Person files `docs/hive-changes/hivectl-windows.md` as an issue or RFC in hivecommons/hive and adds the link at the top of the proposal.
- Checked by: the proposal file carries a hive issue link.

### Task: Windows setup checks and WebView2 interface tests
- `src-tauri/src/setup.rs` — (core file) Windows checks: WSL2 state (`wsl.exe --status`), engine presence and state (`docker info` / `podman info`, `OSType` must be `linux`), each mapped to `SetupChecks` entries `Wsl2` and `ContainerEngine`.
- `crates/forager-core/src/state.rs`, `crates/forager-core/src/reason.rs` — (core files) add `Wsl2Missing`, `EngineNotRunning`, `EngineWindowsContainers` with text and fix actions (links to the official install pages; Forager installs nothing).
- `tests/ui/` — (core directory) run the existing specs with axe-core against WebView2 through its DevTools protocol (`WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS=--remote-debugging-port`), plus `tests/ui/first-run-windows.spec.ts` for the new items.
- `.github/workflows/ci.yml` — interface test step in `windows-test`.
- Complexity: Medium. Token estimate: ~35k. Agent strategy: 2 parallel agents (checks and reasons; WebView2 test harness).

### Task: Bundled hivectl and the hive client on Windows
- `scripts/fetch-hivectl.sh` — new; downloads the pinned Windows hivectl release from hivecommons/hive and verifies its SHA-256 against `ci/hivectl.lock` (new) at build time; used by `scripts/build-windows.sh`.
- `src-tauri/tauri.windows.conf.json` — add hivectl as a bundled resource beside the app.
- `crates/forager-core/src/hive/hivectl.rs` — (core file) `hivectl.exe` invocation, Windows path quoting, CRLF-tolerant JSON parsing, secrets on stdin only; `HivectlChoice` selection (plan Data Structures) reported in `Capabilities`.
- `crates/forager-core/tests/hive_fixtures/windows/` — recorded Windows hivectl outputs (from hive's change once available; hand-built from the proposal's contract until then).
- `crates/forager-core/tests/hivectl_choice.rs` — selection rule cases.
- Complexity: Medium. Token estimate: ~35k. Agent strategy: single agent.

### Task: Provision the self-hosted Windows runner
- Person creates a Windows 11 VM or machine with nested virtualisation (e.g. a cloud VM size that supports it), from a pinned machine image with WSL2 and a pinned Docker Desktop version, signs Docker Desktop's licence terms as hivecommons requires, and registers it as a GitHub Actions runner for hivecommons/forager with label `windows-e2e`; records image and Docker Desktop versions in `docs/windows.md`.
- Checked by: the runner shows online with label `windows-e2e`, and `docker run --rm hello-world` succeeds on it.

### Task: Windows end-to-end suite
- `tests/e2e/` — (core directory) make scenarios platform-neutral (paths, process start, install step); add `tests/e2e/windows/install.rs` (silent per-user NSIS install, first run to running task) and `tests/e2e/windows/shutdown.rs` (simulated session end with a task running; asserts fake hub holds no task).
- `.github/workflows/windows-e2e.yml` — new; nightly schedule and on `v*` tags, `runs-on: [self-hosted, windows-e2e]`, uses image-built artifacts only, pulls hive's fake hub and fake AI tool fixture.
- Complexity: High. Token estimate: ~50k. Agent strategy: parallel analysis (scenario porting; Windows-only cases), sequential CI integration.

### Task: Signed Windows release workflow and winget manifest
- `.github/workflows/release.yml` — (core file) Windows stage: requires `windows-test` and `windows-e2e` green for the tag; signs inside the pinned image through Tauri `bundle.windows.signCommand` calling `jsign` (Artifact Signing or cloud-HSM certificate, credentials from secrets); fails if secrets are absent; publishes `Forager-X.Y.Z-windows-x64-setup.exe` and adds it to `SHA256SUMS` (naming pattern: `quorum-companion:.github/workflows/release.yml:103-127`); never reuses or deletes a tag.
- `packaging/winget/` — new manifest templates (installer type `nullsoft`, scope `user`) filled per release; the workflow uploads the generated manifest as a release asset for submission.
- `docs/releasing.md` — (core file) Windows section: secrets, signing, winget submission.
- Complexity: Medium. Token estimate: ~30k. Agent strategy: single agent.

### Task: Set up signing and publish the first Windows release
- Person (hivecommons owner) obtains Microsoft Artifact Signing (if eligible) or an OV code-signing certificate held in a cloud HSM, adds the credentials as repository secrets named in `docs/releasing.md`, waits for hive's Windows hivectl release and updates `ci/hivectl.lock`, pushes the first tag, and submits the generated winget manifest to microsoft/winget-pkgs.
- Checked by: installing from the GitHub Release and with `winget install` on a clean Windows 11 machine shows no SmartScreen warning requiring "Run anyway".

## Testing Strategy

- Windows build task: CI proves the pinned image produces the installer and test executables, and the hosted Windows runner runs them on every pull request.
- Platform layer task: `crates/forager-core/tests/platform_contract.rs` run on Linux and Windows (owner-only channel, remote refused, owner-only token, autostart toggle, session end triggers hand-back); core's Linux tests unchanged.
- Setup checks and WebView2 task: `tests/ui/` specs plus axe-core and keyboard traversal against WebView2; each Windows prerequisite missing in turn.
- Bundled hivectl task: hivectl-choice unit tests and Windows hivectl fixtures; credential scan over the client's errors and logs.
- End-to-end task: core's scenarios plus install and shutdown cases on the self-hosted runner, nightly and on tags; asserts pause within 10 seconds, container-only tasks, and no held task after pause, quit or shutdown.
- Release task: a test tag yields a signed installer and checksums only when all Windows checks are green; missing signing secrets fail the release.
- Manual items (Narrator and keyboard pass, clean-machine install with no SmartScreen bypass, Podman Desktop run, wording review, real shutdown check, moderated user studies) go to the implementation test plan, as plan.md's Testing Approach lists.

## Project References

- Spec: `20261216175747-b3f6c72e-forager-windows` (Forager on Windows), spec 10 of epic `20261216171142-5c47cf1c-forager`; its amended constraint allows tests on pinned machine images of operating systems that cannot run in a container.
- Upstream plan: `20261216171142-5c47cf1c-forager` (Forager core, final); later specs' changes inherited: `hives: [JoinedHive]` (several hives), per-tool `Budget` (spending caps).
- Design: `forager/decisions-and-research.md` from the `design` design source (`docs/design/` in the forager repo); row "hivectl on Windows".
- Knowledge: none applicable (the forager knowledge base holds only a Spektacular publishing gotcha).
- Repo roots: `forager` at the project root (only registered repo). Reference repositories read via shallow clones: hivecommons/hive branch v6, hivecommons/quorum-companion.

## Token Management Strategy

| Tier | Token Budget | Agent Strategy |
|------|-------------|----------------|
| Low | ~10k | Single agent, sequential |
| Medium | ~25k | 2-3 parallel agents |
| High | ~50k+ | Parallel analysis, sequential integration |

## Migration Notes

Moving core's Linux OS code behind the `Platform` trait must not change Linux behaviour; core's tests guard it. On Windows nothing is migrated: Forager writes nothing into hive's files, and its uninstaller removes only Forager's own files, leaving `%USERPROFILE%\.config\hive` untouched.

## Performance Considerations

As in core: the service stays light while idle and pause takes effect within 10 seconds, here through Docker Desktop's or Podman's freeze inside WSL2. Session-end hand-back must finish within the time Windows grants after the shutdown-block reason; if hivectl cannot confirm in time, the hive's lease rules are the backstop.
