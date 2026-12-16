---
created_date: "2026-12-16"
document_status: final
closed_date: "2026-12-16"
---

# Research: 20261216175747-3d7e6f47-forager-macos

## Alternatives considered and rejected

### Option A: Ad-hoc or self-signed macOS builds, as quorum-companion ships today

**Rejected**: Gatekeeper blocks first launch until "Open Anyway", Homebrew can no longer skip it, and privacy grants reset on update (`quorum-companion:docs/design.md:128-141`); the spec's first requirement forbids any security bypass, and the spec's last constraint makes the Apple Developer ID a precondition.

### Option B: Homebrew cask as the only install route

**Rejected** as the only route: `brew install --cask` needs a terminal, which a non-terminal user cannot be assumed to have. The cask stays (spec Technical Approach) and a notarized DMG on the GitHub release is added beside it, as quorum-companion already publishes both (`quorum-companion:.github/workflows/release.yml:61-68`, `docs/design.md:143-146`).

### Option C: Relying on a host-installed hivectl only

**Rejected** as the only route: hive publishes no macOS hivectl; the only distribution is a Linux binary extracted from hive's images by `bin/hivectl-bootstrap.sh` (`hive:src/docs/hivectl.md:42`), and the tap has no hivectl formula (`homebrew-hive:README.md:85-91`). A Mac user would need a terminal and a hive checkout. Chosen instead: bundle a pinned, signed macOS hivectl in the app (needs a new hive release artifact), preferring a newer host hivectl when one exists.

### Option D: Cross-compiling the macOS app inside the pinned Linux build image (osxcross plus rcodesign)

**Rejected** by the user: Tauri does not support cross-compiling macOS bundles, Apple's SDK licence limits SDK use to Apple hardware, and macOS-specific tests still need a Mac. The user chose a pinned GitHub-hosted macOS runner instead (option A of the build-environment question), and the spec now carries the matching constraint.

### Option E: A macOS VM image pinned by digest on a hivecommons Mac runner

**Rejected** by the user: closest to the original constraint, but it needs a Mac runner that hivecommons provisions and maintains, and a self-hosted runner on a public repository carries fork-PR risk. The user chose a pinned GitHub-hosted macOS runner image with pinned Xcode, Rust and Node.

### Option F: Running real-relay end-to-end tests on GitHub-hosted macOS runners

**Rejected**: GitHub's arm64 macOS runners do not support nested virtualization, so Docker Desktop or podman machine cannot start the relay's Linux VM there. macOS CI covers the platform layer and interface; the real-relay flow on macOS is a manual release check, and shared behaviour stays covered by core's Linux end-to-end suite.

### Option G: A plain LaunchAgent plist written into `~/Library/LaunchAgents` for start at login

**Rejected** in favour of `SMAppService` with an agent plist inside the bundle (macOS 13+): it shows under System Settings > Login Items with the app's signed identity, and the contributor can see and revoke it there.

### Option H: Universal (Intel plus Apple Silicon) build

**Rejected** for the first macOS release: quorum-companion and hive's macOS guidance target Apple Silicon and macOS 14+ (`homebrew-hive:Casks/quorum-companion.rb:15-16`, `hive:src/docs/contributor-relay.md:460`).

## Chosen approach — evidence

- quorum-companion builds macOS with `npx tauri build --target aarch64-apple-darwin --bundles app,dmg` and signs through Tauri's `APPLE_CERTIFICATE`/`APPLE_SIGNING_IDENTITY` environment (`quorum-companion:scripts/build-macos.sh`, `.github/workflows/release.yml:21-73`); Tauri notarizes when `APPLE_ID`/`APPLE_PASSWORD`/`APPLE_TEAM_ID` or an App Store Connect API key are set.
- quorum-companion keeps per-platform config in `src-tauri/tauri.macos.conf.json`, plus `Entitlements.plist` and `Info.plist` (`quorum-companion:src-tauri/`); core's plan created `tauri.linux.conf.json` only ("Linux only for now"), so macOS adds its sibling.
- The tap's cask precedent: `Casks/quorum-companion.rb` (zip asset, sha256, `depends_on arch: :arm64`, `macos: :sonoma`, `zap trash` paths) and its CI: `brew style`, `brew audit --cask --strict`, `brew fetch` on macOS (`homebrew-hive:.github/workflows/ci.yml:57-79`), plus a weekly upstream-version check that opens a tracking issue (`homebrew-hive:.github/workflows/quorum-companion.yml`). Casks are hand-maintained by pull request (`homebrew-hive:CONTRIBUTING.md:17-18`).
- Core's architecture is reused unchanged: one binary, service and window modes, local socket with token, hive client as the only hive boundary, capabilities and fallbacks (core plan, Architecture and Data Structures). macOS only swaps platform adapters: socket directory, autostart, status surface, notifications, tool discovery, packaging.
- hivectl keeps profiles at `$HOME/.config/hive` on every OS, deliberately ignoring XDG and platform config dirs (`hive:src/pkg/hivectl/profiles.go:247-267`), so Forager on macOS shares state with the CLI exactly as on Linux, through hivectl.
- The relay on macOS runs under Docker, Podman (machine) or Lima (`hive:src/docs/contributor-relay.md:249,333-336`), so container isolation is preserved on macOS by hive.
- hive stages Claude Code's login from `~/.claude/.credentials.json` into the container (`hive:src/docs/contributor-relay.md:620-644`); Claude Code on macOS keeps its login in the Keychain, so on macOS that file may be absent.

## Files examined

- `quorum-companion:docs/design.md:128-150` — ad-hoc signing, Open Anyway, privacy-grant loss, DMG/zip/cask distribution, Apple Silicon and Sonoma+ only.
- `quorum-companion:.github/workflows/release.yml:1-210` — macOS job on `macos-15`, toolchain installed per run (not pinned by digest), signing via env, DMG and zip, publish job with SHA256SUMS.
- `quorum-companion:scripts/build-macos.sh` — Tauri build command and target.
- `quorum-companion:src-tauri/tauri.macos.conf.json`, `Entitlements.plist` — per-platform config and hardened-runtime entitlements pattern.
- `homebrew-hive:Casks/quorum-companion.rb` — cask shape to copy.
- `homebrew-hive:README.md:1-120`, `CONTRIBUTING.md` — tap ownership; casks hand-maintained by PR; no hivectl formula.
- `homebrew-hive:.github/workflows/ci.yml:57-79`, `quorum-companion.yml` — cask audit/fetch CI and upstream-behind tracking issue.
- `hive:src/pkg/hivectl/profiles.go:247-267` — profiles at `~/.config/hive` on all platforms.
- `hive:src/docs/hivectl.md:42` — hivectl distributed by extracting a Linux binary from hive images; no macOS release.
- `hive:src/docs/contributor-relay.md:249,333-336,460,620-644` — macOS runtimes, Apple Silicon note, Claude credential staging from `.credentials.json`.
- `forager:docs/design/forager/decisions-and-research.md` — decisions 5 (macOS after Developer ID), 6 (toolkit gate), 7 (packaging), 8 (pinned build image), hive-change table.

## External references

- Apple, "Notarizing macOS software before distribution" — hardened runtime, Developer ID Application certificate, `notarytool`, stapling; why Gatekeeper then opens the app without a bypass.
- Apple, `SMAppService` (macOS 13+) — registering a login item or launch agent shown in Login Items.
- Tauri 2 docs, "macOS Code Signing" and "macOS Application Bundle" — `signingIdentity`, notarization env vars, `externalBin` sidecars signed with the bundle, `macOS.minimumSystemVersion`.
- GitHub Actions docs, "About GitHub-hosted runners" — arm64 macOS runners do not support nested virtualization.
- Anthropic Claude Code docs, identity and access — on macOS, credentials are stored in the encrypted macOS Keychain.
- Homebrew Cask Cookbook — `depends_on`, `zap`, `livecheck`; notarized casks need no quarantine caveat.

## Prior plans / specs consulted

- Plan `20261216171142-5c47cf1c-forager` (Forager core, final) — layout (`Cargo.toml` workspace, `crates/forager-core`, `src-tauri`, `ui/`, `ci/Containerfile`, `.github/workflows/ci.yml`, `release.yml`), the hive client and capabilities, service, local socket (`$XDG_RUNTIME_DIR/forager/`), autostart, tray fallback, accessibility prototype and gate, credential scan, release rules (never reuse a tag). This plan extends those files with macOS adapters and does not re-plan them.
- Epic `20261216171142-5c47cf1c-forager` — macOS depends only on core; open question "when hivecommons can obtain an Apple Developer ID".
- Spec `20261216171142-5c47cf1c-forager` was not re-read: core's plan carries what is needed.

## Open assumptions

- Claude Code on macOS keeps its login in the Keychain, so hive's credential staging finds no `~/.claude/.credentials.json`; to verify in the macOS spike. If confirmed, a hive change is needed (listed in the plan's Dependencies); if hive declines, STOP and ask.
- hive will publish a signed macOS arm64 hivectl as a versioned release artifact Forager can bundle; if refused, STOP and ask (the alternative is a host-installed hivectl, which needs a terminal).
- hive's checkout-free relay start (core's proposal) works with Docker Desktop and podman machine on macOS; verify in the spike.
- The service's hold timer and 10-second pause are not delayed by App Nap once the launch agent opts out (`ProcessType` Interactive/Adaptive); verify on a real Mac.
- WKWebView with VoiceOver passes the gate; if not, STOP and ask (spec: fix or switch before release).

## Drafting assumptions

### Notarized DMG on the GitHub release beside the Homebrew cask (discovery)
- **Decision**: Publish a notarized, stapled DMG (and the zip the cask points at) on each GitHub release, and ship the hivecommons tap cask as the spec asks.
- **Rationale**: `brew install --cask` needs a terminal; the DMG gives a terminal-free install for the user studies, and quorum-companion already publishes both.
- **Rejected**: Cask only (needs a terminal); Mac App Store (sandbox forbids driving hivectl and the container runtime).

### Bundle a pinned macOS hivectl in the app (discovery)
- **Decision**: Ship hive's signed macOS hivectl inside the app bundle as a sidecar, signed and notarized with the app; use a host hivectl instead when one is installed and newer.
- **Rationale**: hive publishes no macOS hivectl today, and installing one needs a terminal; bundling keeps first run terminal-free. Core's capability check and the profiles schema policy keep an older bundled hivectl from writing profiles a newer one wrote.
- **Rejected**: Host hivectl only (needs a terminal and a hive checkout today); a hivectl formula as a cask dependency only (DMG users still need a terminal).

### Apple Silicon and macOS 14 or later only (discovery)
- **Decision**: Build for `aarch64-apple-darwin` with a minimum of macOS 14.
- **Rationale**: Matches quorum-companion's cask and hive's macOS guidance; halves the build and test matrix.
- **Rejected**: Universal binary (Intel Macs are a shrinking share and hive's macOS notes target Apple Silicon).

### Real-relay macOS end-to-end flow is a manual release check (discovery)
- **Decision**: macOS CI runs unit, platform and interface tests and verifies the signed bundle; the first-run-to-task, pause and quit flow with a real relay on a Mac is a manual pre-release check.
- **Rationale**: GitHub's arm64 macOS runners have no nested virtualization, so the relay's container VM cannot start there; core's Linux end-to-end suite already covers the shared service behaviour.
- **Rejected**: A self-hosted Mac runner (new infrastructure and fork-PR risk for a public repository).

### Start at login with SMAppService (discovery)
- **Decision**: Register the service as a launch agent through `SMAppService` with the plist inside the bundle, opting out of App Nap.
- **Rationale**: Visible and revocable in System Settings > Login Items under the signed app's name; App Nap would delay the 10-second pause and the hand-back timer.
- **Rejected**: Writing `~/Library/LaunchAgents` directly (shows as an unnamed background item, left behind on uninstall).

### macOS build environment (discovery — user decision, not an assumption)
- **Decision**: User chose option A: a fixed GitHub-hosted macOS runner image with Xcode, Rust and Node pinned and dependencies locked; macOS releases built only there. Recorded in the spec's constraints.
- **Rationale**: User answer to the plan's question.
- **Rejected**: Digest-pinned macOS VM on a hivecommons Mac runner; cross-compiling in the Linux image.

### Chosen direction: a platform layer under core, macOS adapters only (architecture)
- **Decision**: Keep core's program, policy, protocol and hive client unchanged; add a platform layer (socket and settings paths, autostart, menu bar status, notifications, tool discovery) with Linux and macOS implementations; package as a Developer ID signed, notarized DMG plus a tap cask, with a bundled signed hivectl sidecar.
- **Key design decisions**: SMAppService launch agent with App Nap opted out; PATH discovery for docker/podman/Lima/Claude Code; Cmd-Q, Dock and menu-bar Quit all route to core's finish-or-hand-back choice; macOS CI on a pinned GitHub macOS runner without real-relay e2e.
- **Rejected**: A separate native Swift helper or menu-bar app (two programs, duplicated policy); `cfg(target_os)` branches spread through core (untestable, hard to extend for Windows).

### Conventions (architecture)
- **Decision**: No conventions apply; the knowledge base has none.
- **Rationale**: `knowledge always-applied` returned no entries.
- **Rejected**: n/a.

### Logout treated as quit on macOS (components)
- **Decision**: On logout or shutdown the service applies core's quit rules and hands back any task it cannot finish before exit.
- **Rationale**: launchd terminates agents at logout; the spec forbids leaving a task stuck on the hive.
- **Rejected**: Blocking logout until the task finishes (macOS forces termination after a timeout anyway).

### Cask kept as a source file in the forager repo (components)
- **Decision**: The cask lives in the forager repo as the source a person submits to the tap by pull request; casks there are hand-maintained.
- **Rationale**: The tap is not a registered repo and accepts casks only by pull request.
- **Rejected**: A release job that opens tap PRs automatically (needs a cross-repo token; can follow later).

### Runtime "installed but not running" as its own check (data structures)
- **Decision**: Split the runtime check into Missing and NotRunning, with new `RuntimeNotRunning` and `BackgroundNotAllowed` reason codes.
- **Rationale**: On macOS Docker Desktop and podman machine are commonly installed but stopped; the fix differs from installing one, and the spec needs plain-language reasons.
- **Rejected**: Folding it into `RuntimeMissing` (wrong advice to the contributor).

### No ad-hoc signing fallback in the release (tasks)
- **Decision**: The macOS release job fails without the Developer ID secrets rather than falling back to ad-hoc signing as quorum-companion does.
- **Rationale**: The spec forbids security bypasses and makes the Developer ID a precondition; an ad-hoc build would ship a broken first run.
- **Rejected**: quorum-companion's optional-signing fallback.

### CI uses a hivectl built from a pinned hive tag until hive publishes one (tasks)
- **Decision**: Until hive's macOS hivectl asset exists, the macOS CI job builds hivectl from a pinned hive tag; the release refuses to build without the published, checksummed asset.
- **Rationale**: Lets milestones 1-2 proceed without waiting on hive, while releases ship only hive's own signed binary.
- **Rejected**: Blocking all macOS work on the hive change.

## Rehydration cues

- `spektacular spec file read 20261216175747-3d7e6f47-forager-macos`
- `spektacular plan file read 20261216171142-5c47cf1c-forager plan` and `... context`
- `spektacular design read --data '{"source":"design","path":"forager/decisions-and-research.md"}'` (decisions 5-8, hive-change table)
- Read `quorum-companion:docs/design.md` (Signing and permissions), `.github/workflows/release.yml`, `scripts/build-macos.sh`; `homebrew-hive:Casks/quorum-companion.rb`, `.github/workflows/quorum-companion.yml`.
- `hive:src/docs/contributor-relay.md:620-644` (Claude credential staging), `hive:src/docs/hivectl.md:42` (hivectl distribution).
