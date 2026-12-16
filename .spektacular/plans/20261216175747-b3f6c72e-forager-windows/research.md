---
created_date: "2026-12-16"
document_status: final
closed_date: "2026-12-16"
---

# Research: 20261216175747-b3f6c72e-forager-windows

## Alternatives considered and rejected

### Option A: hivectl and the relay inside a WSL2 distribution, driven with `wsl.exe`

Would avoid a Windows hivectl, but the spec names "hivectl on Windows" as the hive change this depends on; it makes the contributor own and maintain a Linux distribution (terminal territory), and puts the shared profiles in a WSL home that Windows-side hive tools would never see.

**Rejected**: contradicts the spec's named dependency and the terminal-free goal. Evidence: hive supports Windows only via WSL2 today (`hive:src/deploy/data/wiki/getting-started.md:46`, `hive:src/docs/quickstart-docker-compose.md:22`).

### Option B: A Windows Service (SCM) for Forager's background mode

Runs as a different account in session 0, cannot see the contributor's Docker Desktop context, credentials or hive profiles, and needs an elevated installer.

**Rejected**: in favour of a per-user background process started at sign-in (core design decision 1: "a per-user Forager service").

### Option C: MSI built with WiX, as quorum-companion does

WiX only runs on Windows, so the MSI cannot come out of the pinned Linux build image the spec requires releases to be built in; Tauri's MSI is per-machine and asks for elevation.

**Rejected**: in favour of Tauri's NSIS installer in per-user mode, which Tauri can cross-build from Linux (`quorum-companion:scripts/build-windows.sh:1-40` builds the MSI on a `windows-2022` runner, outside any image).

### Option D: Microsoft Store (MSIX) as the first channel

Gives signing and auto-update, but adds a Partner Center account, MSIX packaging rules for a full-trust app that launches `docker` and `hivectl`, and store review before every release.

**Rejected**: Deferred, not needed for the first Windows release.

### Option E: Shipping unsigned, as quorum-companion does

SmartScreen blocks the first launch until "More info, Run anyway" (`quorum-companion:docs/verify-windows.md:14`, `quorum-companion:README.md:60`), the same kind of bypass the design rejects for macOS (design decision 5) and a likely failure point for the 9-of-10 unaided-install metric.

**Rejected**: Windows releases are code-signed.

### Option F: A Unix-domain socket for the local channel on Windows

AF_UNIX exists on Windows 10 1803+, but its access control rests on NTFS ACLs of a path and is less established in Rust's async stack.

**Rejected**: in favour of a named pipe with an owner-only security descriptor and remote clients refused.

## Chosen approach — evidence

- hivectl's only Unix-only calls are the profile lock (`hive:src/pkg/hivectl/profiles_lock.go:60,70`, `syscall.Flock`) and native-process signalling (`hive:src/pkg/hivectl/relay_control.go:20,239`, `syscall.Kill`/`SIGUSR1`); container-mode relays are already signalled through the runtime (`docker|podman kill --signal USR1`, `relay_control.go:196-221`), which Docker Desktop and Podman Desktop accept on Windows. The TUI's detach is behind a `_unix.go` build tag (`hive:src/pkg/tui/hives_relays_unix.go:12`). So a Windows hivectl is a bounded hive change.
- Secret files are protected only by POSIX modes 0600/0700 (`hive:src/pkg/hivectl/profiles.go:55-66`), which NTFS ignores: a Windows hivectl must apply owner-only ACLs, a contract the proposal must state.
- hive's config dir is `~/.config/hive` from `os.UserHomeDir` (`hive:src/pkg/hivectl/profiles.go:262`), i.e. `%USERPROFILE%\.config\hive` on Windows; Forager still never opens it (core rule).
- The relay's launcher today is the `just contribute-hive` recipe (bash, Unix) (`hive:src/docs/contributor-relay.md:88-100`); core's "relay start without a checkout" hive change must therefore also work on Windows, bind-mounting Windows paths into the Linux container. krun microVM mode is unavailable under WSL2 without nested virtualisation (`hive:src/docs/contributor-relay.md:247-251`), so Windows relays run in Docker Desktop's or Podman's ordinary container isolation.
- quorum-companion already ships a Tauri 2 Windows build (`quorum-companion:src-tauri/tauri.windows.conf.json`, `.github/workflows/release.yml:75-127`, `ci.yml:75-164`) and keeps secrets in Windows Credential Manager (`quorum-companion:README.md:19`): the per-platform config file pattern and release-asset naming carry over.
- Tauri 2 documents cross-building the NSIS installer from Linux with `cargo-xwin`, LLVM and NSIS, and a custom `bundle.windows.signCommand` for signing outside Windows (external reference below).

## Files examined

- `hive:src/pkg/hivectl/profiles_lock.go:40-72` — flock-based profile lock, the first Unix-only call.
- `hive:src/pkg/hivectl/relay_control.go:14-21,150-250` — `signalRelayPID = syscall.Kill`; container relays signalled via runtime CLI; krun refusal.
- `hive:src/pkg/hivectl/profiles.go:45-66,262` — file modes for secrets; config dir under the home directory.
- `hive:src/pkg/hivectl/session.go:94-110` — dashboard session dir via `os.UserConfigDir` (differs from profiles dir on Windows).
- `hive:src/pkg/tui/hives_relays_unix.go:7-12`, `attach_remote_unix.go:8,73` — TUI already split by build tag.
- `hive:src/docs/contributor-relay.md:80-130,235-260` — container launch via `just contribute-hive`, docker-then-podman detection, krun limits under WSL2.
- `quorum-companion:.github/workflows/release.yml:75-127,182-206` — Windows job on `windows-2022`, unsigned MSI + zip, SHA256SUMS.
- `quorum-companion:.github/workflows/ci.yml:75-164` — Windows CI builds and smoke-tests the MSI.
- `quorum-companion:scripts/build-windows.sh:1-40` — Tauri Windows build, MSI only, unsigned.
- `quorum-companion:docs/verify-windows.md:14`, `docs/design.md:83,145` — SmartScreen prompt; Windows build is experimental.

## External references

- Tauri 2 docs, "Windows Installer" (cross-compiling NSIS from Linux/macOS with cargo-xwin; `signCommand`; per-user `installMode`; WebView2 install modes) — decides the installer format and that the pinned Linux image can build Windows releases.
- Tauri plugins `autostart` (HKCU Run key on Windows), `single-instance`, `notification` (toasts need the app's AppUserModelID on a Start-menu shortcut, which the installer creates) — Windows platform layer.
- tokio `net::windows::named_pipe::ServerOptions` (`reject_remote_clients`, security attributes) — the local channel on Windows.
- Microsoft Artifact Signing (formerly Trusted Signing) and OV code-signing certificates — options for signing in CI from Linux (via jsign or the Tauri sign command).
- winget-pkgs manifest format (installer type `nullsoft`, scope `user`) — the update channel the spec's non-goal requires ("updates arrive through the channel it was installed from").
- Docker Desktop and Podman Desktop on Windows require WSL2 (or Hyper-V); GitHub-hosted Windows runners cannot run WSL2 Linux containers — drives the self-hosted runner question.

## Prior plans / specs consulted

- Plan `20261216171142-5c47cf1c-forager` (core, final) — architecture, components, `ForagerState`/`Reason`/`SetupChecks`/`Capabilities`, local protocol, hive client trait, task list, testing layers; this plan adds Windows implementations behind the same interfaces and reuses its e2e scenarios.
- Spec `20261216171142-5c47cf1c-forager` via the epic — sibling scope; Windows spec depends only on core.
- Design `design:forager/decisions-and-research.md` — decisions 1, 5, 6, 7, 8, 9 and the hive-change table row "hivectl on Windows".

## Open assumptions

- Tauri's NSIS cross-build from the pinned Linux image produces a working per-user installer that includes or bootstraps WebView2; if it does not, the fallback is a pinned Windows container image building on a Windows runner (still "from a pinned image").
- Docker Desktop and Podman Desktop accept `pause`/`unpause` and `kill --signal` on Linux containers from a Windows CLI, so core's freeze-based pause meets the 10-second target on Windows.
- Files bind-mounted from NTFS into the relay container are readable by the container's `dev` user without POSIX-mode checks failing; if not, the hivectl-on-Windows change must stage copies as hive does for rootless Docker.
- WebView2 exposes core's semantic HTML and live regions to Narrator well enough to pass the gate.
- hivecommons can obtain a Windows code-signing route usable from CI (Artifact Signing eligibility or an OV certificate in a cloud HSM).
- The fake hub and fake AI tool fixtures hive publishes (core hive change) run as Linux containers under Docker Desktop on Windows.

## Drafting assumptions

### Chosen direction: Windows platform layer behind core's seams (architecture)
- **Decision**: Keep core's program, state model, protocol and hive client unchanged; add a Windows platform layer (named-pipe local channel with owner-only DACL, per-user Run-key autostart, local app-data paths, session-end hand-back, toast app ID) plus a native Windows hivectl (hive change), relays in Docker Desktop or Podman Linux containers, a signed per-user NSIS installer cross-built in the pinned Linux image, and Windows tests run on pinned Windows machine images (user's answer, option a).
- **Key design decisions**: session end (sign-out, shutdown) is treated as quit with hand-back now; Forager bundles a pinned hivectl and prefers a newer one on PATH; winget is the update channel; the hivectl-on-Windows proposal spells out relay commands on Windows, owner-only ACLs and a signed Windows hivectl release.
- **Rejected**: WSL-hosted hivectl via wsl.exe; a Windows Service; unsigned MSI as in quorum-companion (see research.md alternatives).

### Session end hands the task back (architecture)
- **Decision**: On Windows sign-out or shutdown the service runs core's quit path with "hand back now", using Windows' shutdown-block reason to get time to finish.
- **Rationale**: Shutdown is how most Windows users "quit"; without it the task would stay held until the 30-minute lease expires, against the spec's no-stuck-task constraint.
- **Rejected**: Leaving it to lease expiry (strands work for others); "finish first" at shutdown (Windows will not wait that long).

### Conventions (architecture)
- **Decision**: No knowledge conventions apply; the knowledge base has none.
- **Rationale**: The always-applied load returned no entries.
- **Rejected**: n/a.

### Native Windows hivectl, relay in Docker Desktop or Podman (discovery)
- **Decision**: Forager on Windows drives a native Windows hivectl (the hive change the spec lists); the relay runs in a Linux container under Docker Desktop or Podman Desktop (WSL2 or Hyper-V backed).
- **Rationale**: The spec names "hivectl on Windows" as the dependency; profiles stay in the Windows home where Windows-side hive tools see them.
- **Rejected**: hivectl and relay inside a WSL2 distro via `wsl.exe` (contributor must own a Linux distro; contradicts the spec's named dependency).

### Per-user NSIS installer, signed, GitHub Releases plus winget (discovery)
- **Decision**: Tauri's NSIS installer in per-user mode, code-signed, published on GitHub Releases with checksums, with a winget manifest as the update channel.
- **Rationale**: NSIS can be cross-built in the pinned Linux image; per-user needs no admin; signing avoids the SmartScreen bypass the design rejects for macOS; winget gives an install-channel update path matching the self-update non-goal.
- **Rejected**: WiX MSI (Windows-only build, per-machine); Microsoft Store MSIX first (account, packaging and review overhead); unsigned (SmartScreen "Run anyway").

### Supported Windows versions (discovery)
- **Decision**: Windows 11 (23H2 or later) on x64; arm64 and Windows 10 are out of scope for the first Windows release.
- **Rationale**: Windows 10 consumer support (including ESU) ended in October 2026; x64 is what the reference app and runners cover.
- **Rejected**: Windows 10 22H2 (out of support); arm64 now (no test hardware in CI).

### hivectl bundled with Forager, newer PATH copy preferred (discovery)
- **Decision**: The installer carries a pinned, checksum-verified Windows hivectl; Forager uses a newer hivectl on PATH when one exists, and core's version rules (never write profiles through an older hivectl than the last writer) still apply.
- **Rationale**: A terminal-free first run cannot ask the contributor to install hivectl by hand, and hivectl is not among the things the spec's non-goal says Forager must not install.
- **Rejected**: Requiring a separate hivectl install (needs a terminal or a second installer).

### Ten tasks, three of them human (tasks)
- **Decision**: Session-end hand-back folded into the platform layer task; filing the proposal, provisioning the e2e runner and signing/publishing are separate human tasks.
- **Rationale**: Keeps the plan within the ~10-task budget; each human task is access or action outside the repo.
- **Rejected**: A separate session-end task (small, and its logic is core's quit path).

### Release refuses to publish unsigned (tasks)
- **Decision**: The Windows release job fails when signing credentials are missing rather than falling back to unsigned, unlike quorum-companion.
- **Rationale**: An unsigned installer forces the SmartScreen bypass the plan avoids.
- **Rejected**: quorum-companion's fall-back-to-unsigned behaviour.

### Windows release waits for hive's Windows hivectl (tasks)
- **Decision**: No Windows release until hive publishes a Windows hivectl; development and tests proceed against fixtures built from the proposal's contract.
- **Rationale**: The design gives no fallback for hivectl on Windows, and the constraints forbid copying hivectl's logic.
- **Rejected**: Shipping with a Forager-built hivectl fork (forbidden by the spec).

### Sleep and hibernation left to lease rules (out_of_scope)
- **Decision**: Only sign-out and shutdown trigger a hand-back; sleep and hibernation follow the hive's lease rules as on Linux.
- **Rationale**: Windows gives no reliable time to act before sleep, and core does not handle suspend on Linux either; keeps platforms consistent.
- **Rejected**: Handing back on every sleep (would discard work for short sleeps).

## Rehydration cues

- `spektacular spec file read 20261216175747-b3f6c72e-forager-windows`
- `spektacular plan file read 20261216171142-5c47cf1c-forager plan` and `... context`
- `spektacular design read --data '{"source":"design","path":"forager/decisions-and-research.md"}'` — table "Hive changes Forager depends on", decisions 5-8.
- Re-read `hive:src/pkg/hivectl/profiles_lock.go`, `relay_control.go`, `profiles.go:45-66`; `quorum-companion:.github/workflows/release.yml`, `scripts/build-windows.sh`.
