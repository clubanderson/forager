---
created_date: "2026-12-16"
document_status: final
closed_date: "2026-12-16"
spec: 20261216171142-5c47cf1c-forager
specs:
    - 20261216171142-5c47cf1c-forager
    - 20261216175747-d26dc98f-forager-several-hives
    - 20261216175747-75bced83-forager-working-hours-and-relay-limits
    - 20261216175747-27f203a2-forager-snooze-and-fine-grained-controls
    - 20261216175747-e4fb451b-forager-advanced-view-and-statistics
    - 20261216175747-fa85783f-forager-task-needs-you-notifications
    - 20261216175747-9f4a5ebb-forager-spending-caps-and-local-models
    - 20261216175747-d6fbd0fa-forager-more-ai-tools
    - 20261216175747-3d7e6f47-forager-macos
    - 20261216175747-b3f6c72e-forager-windows
---

# Forager: decisions and research

Background for the Forager spec and the specs in its epic. The spec states what Forager must do; this document records why, the options weighed, and the facts the decisions rest on. Hive facts are from hivecommons/hive branch v6 (release v6.242.1) as read on 2026-12-16; paths are relative to that repository. BOINC facts are from BOINC's wiki and source on GitHub.

## BOINC as the model

| BOINC | Forager |
| --- | --- |
| Project | A hive |
| Add Project wizard, project list | Browse a hub's hives and join one |
| Account manager (one login, many projects) | A hub: one sign-in for its hives |
| Task / work unit | An issue or pull request the hive assigns |
| BOINC client (daemon) | The Forager background service, which runs hive's contributor relays |
| BOINC Manager (window) | The Forager window |
| Resource share | How work is split between hives |
| Computing preferences | When to work, how many relays, how much quota or money to spend |
| Suspend, resume, snooze, "No new tasks" | The same, per task, per hive or for everything |
| Credit, statistics, teams | Tasks done, pull requests merged, trust tier, leaderboard |
| Simple View / Advanced View | The same two views |
| Event log, notices | Relay log, audit history, notifications |

What BOINC does that Forager copies (BOINC wiki: BOINC-Manager, GuiRpcProtocol, Simple-view, Advanced-view, Computing-preferences):

- The client runs without the Manager; the Manager talks to it over a password-protected local RPC port (31416) and can manage another computer; remote control is off by default.
- Simple View: current tasks with progress, projects, notices, one Pause/Resume. Advanced View: Notices, Projects, Tasks, Transfers, Statistics, Disk, plus an Event Log window.
- Preferences distinguish "in use" from "not in use", suspend on battery, and a time-of-day window per day of week. Local preferences override account-manager and project preferences.
- Status strings always say why: "Suspended - computer is in use", "on batteries", "time of day", "user request".
- Snooze is one hour; "No new tasks" lets current work finish; suspending a task normally stops it and restarts from its last checkpoint.

Where BOINC does not fit, and how Forager answers it:

- **Spending is not free.** BOINC uses spare CPU; Forager spends AI quota or money. Limits are first-class, and an unmeasurable budget means no work.
- **The work acts in public under your name.** A task runs an agent that executes commands and opens public pull requests and comments as the contributor. Consent is explicit, and tasks only run in hive's container isolation.
- **Tasks sometimes need the person.** A question, a review or an expired login. Forager notifies and explains.
- **More prerequisites.** A supported AI tool, a login and a model and effort the hive accepts, all checked and shown before starting.

## Decisions

### 1. A background service and a separate window

Options: the app supervises relays itself (simple, but limits and work die with the window); a Forager service plus window, as BOINC does; or a supervisor inside hive with Forager as a pure window (one shared state, but Forager's policy features would live in hive and follow its releases).

Chosen: a per-user Forager service, started at login if the contributor wants, owns policy (schedule, idle, battery, limits, pause) and supervises relays only through hive's interfaces. The window is a separate client over an authenticated local channel. One install, one program with two modes. Hive owns how a relay runs: launch, stop, drain and status become stable hivectl commands that the terminal UI can use too. Managing another machine is a later spec.

Why: limits keep holding with the window closed, a window crash loses nothing, and it keeps the BOINC feel without pushing Forager's policy into hive.

### 2. Talking to hive: hivectl plus the public API

Options: drive hivectl; import hive's Go packages; call only hive's HTTP API and read or write the profiles file directly.

Chosen: hivectl for everything local, hive's public HTTP endpoints for discovery and model checks. Forager never reads or writes hive's files itself.

Why: hivectl already writes the shared profiles safely for the CLI, terminal UI and its web UI (file lock plus revision check, `src/pkg/hivectl/profiles_lock.go`, `profiles_ops.go`). Importing the Go packages is not workable today: the module is at `src/go.mod` with path `github.com/hivecommons/hive` and no `/v6`, it needs a placeholder `crux` module resolved only by a local replace, the locking and signalling are Unix-only, and an older embedded copy would silently drop newer profile fields on save because loading is not strict (`src/pkg/hivectl/profiles.go`). Writing the profiles file directly would copy hivectl's logic.

### 3. Pause, "no new tasks" and quitting

Facts: the hive holds a task for 30 minutes from the last progress report, with a 4-hour absolute backstop, and the lease survives a disconnect (`src/docs/contributor-relay.md`, task lifecycle). The per-task GitHub token lasts 55 minutes and the relay renews it. Stopping the relay kills the agent at once and records the attempt as cancelled; there is no message to hand back a running task, so it stays held until its lease expires (`bin/contributor-relay.js`, shutdown handling). Disabling one hive already stops new work without interrupting the current task (`src/docs/hivectl.md`, hives disable).

Options: freeze in place; finish the current task; hand the task back at once.

Chosen: two verbs, as in BOINC. "No new tasks" lets the current task finish and takes nothing new. Pause (and later Snooze) freezes the task and tells the hive it is paused; the hive keeps it for up to its own maximum hold, proposed at 60 minutes by default and raisable by an operator up to the 4-hour backstop. Forager hands the task back about 5 minutes before that limit; against a hive without the paused state, before the 30-minute lease ends (about 25 minutes). A snooze longer than the hold hands the task back and the snooze continues. Closing the window never stops work; quitting asks whether to finish the current task first or hand it back now.

Why: freezing loses no work, a hold limit keeps an issue from being blocked for everyone else, and the hand-back keeps tasks from getting stuck. Snooze waits for a later spec because it is only safe once hive can hold a paused task for at least 65 minutes (an hour plus the hand-back margin); snooze freezes the task like pause, and the same task continues when the hour ends. Hive keeps its proposed 60-minute default; it is asked to allow holds of 65 minutes or more and to advertise each hive's effective hold, and on a hive with a shorter hold a snooze hands the task back and carries on.

Open: whether the AI provider's connection survives a long freeze, so the agent may need to retry on resume; untested.

### 4. What "spare capacity" means

Facts: the relay's quota guard reads the percentage left in subscription windows (session, five-hour, weekly, monthly) and keeps a 20% reserve by default; automatic readings exist for Claude, Codex, agy, Gemini and Kiro only; a tool with no reading available is admitted with a warning (`src/docs/contributor-relay.md`, quota guard). There are no money or token caps; token usage is reported per task and cost is worked out on the hive.

Chosen: a budget per AI tool, by how it is paid for. Subscription tools use the quota guard with a contributor-set reserve (first spec). Pay-per-use tools get daily and monthly spending caps checked between tasks, with an optional hard stop (later). Local models come last, offered only where a hive's model rules accept them. Forager never uses a tool whose budget it cannot measure.

### 5. Platforms

Chosen: Linux first. macOS once hivecommons has an Apple Developer ID, so builds can be notarized and open without "Open Anyway". Windows as its own spec, once hivectl supports Windows. All platforms remain the goal.

Why: quorum-companion, the other hivecommons desktop app, is ad-hoc signed and not notarized, so every macOS user must click "Open Anyway", Homebrew can no longer skip it, and privacy grants are lost on each update (quorum-companion `docs/design.md`, "Signing and permissions"). That contradicts a terminal-free first run.

### 6. Toolkit

Options: Tauri 2 (Rust, web UI); Go with Wails; Electron; native per platform.

Chosen: Tauri 2, with the service in the same program, reusing quorum-companion's stack, release pipeline and lessons. Gate: a real Orca screen-reader pass and a keyboard-only pass on the reference desktops; if the Linux web view fails it, switch before building further.

Lessons taken from quorum-companion: a packaged app has no terminal, so show errors in the window and keep a bounded diagnostics log free of personal data; never follow redirects that could carry a token to another host; never delete, reuse or re-upload a release tag, since installers pin checksums. It has no tray, autostart or accessibility work to reuse.

Risk: stock GNOME shows no tray icons without the AppIndicator extension (Ubuntu ships it; Fedora does not), so Forager's state must be visible without a tray.

### 7. Packaging

Chosen: Flatpak first on Linux, with Project Bluefin as a reference distro; no AppImage. Homebrew from the hivecommons tap is the fallback if a Flatpak cannot be made to work.

Facts: the hivecommons tap already ships `contribute` (the `hive-contribute` wrapper) as a formula and quorum-companion as a cask. `hive-contribute` uses Apptainer by default on Linux and Docker, Podman or Lima on macOS, and installs no runtime itself. Homebrew 6.0 (June 2026) supports AppImage in Linux casks.

Open, for the plan's first spike: how the Flatpak reaches the host's container runtime, hivectl and credentials (running host commands, or the runtime's socket with hivectl inside the Flatpak); which permissions that takes; whether Flathub accepts them, or a hivecommons-hosted Flatpak repository is used instead.

### 8. What "separately containerized" means

All three: relays only ever run in hive's container isolation (Forager never offers hive's unconfined local mode, and shows the isolation each relay uses, which hive records in the relay's process record); the app runs in the Flatpak sandbox and lists every extra permission with its reason; the build and tests run from a pinned container image, and releases are built only from it.

### 9. Version compatibility

Facts: the relay sends protocol version 1.4 but nothing is gated on it; features are agreed through capability tokens both sides advertise (`src/docs/contributor-relay.md`, wire protocol). hivectl has no server version check and always identifies as `hivectl/0.1`. The profiles file stays at schema version 1 as fields are added.

Chosen: ask hivectl and each hive for version and capabilities; refuse below a published minimum with a plain-language reason; enable each feature only when its capability is present, with a stated fallback; never change shared profiles through an older hivectl than the one that last wrote them; a newer hive works on the capabilities Forager knows, and Forager says when an update exists.

### 10. Testing without a live hive

Facts: hive's backend smoke test already drives the real relay against a fake in-process hub; a keyless subset gates every pull request, and a live run with real AI tools runs every 6 hours (`src/docs/backend-smoke.md`, `bin/test_backend_smoke.sh`).

Chosen: hive publishes that fake hub, and a fake AI tool that makes scripted progress, as a supported, versioned test fixture. Forager tests in three layers: unit and interface tests with automated accessibility checks; end-to-end tests on every pull request with the real hivectl and relay against the fake hub; a scheduled run against the oldest and newest supported real hive releases. The manual Orca and keyboard pass is a release gate.

### 11. Sign-in and consent

Facts: contributor sign-in relies on the GitHub CLI (`gh auth login --web` with `repo`, `read:org` and `workflow` scopes; token kept in `~/.config/hive/gh-auth.env`); registering with a hive sends only a username; the long-lived secret is the hive's registration token in the profiles file (`Justfile` contribute-setup, `src/pkg/hivectl/contribute.go`).

Chosen: reuse an existing GitHub CLI sign-in; otherwise Forager runs GitHub's browser sign-in through a hivecommons OAuth app and hands it to hivectl to store where hive already keeps it. One sign-in serves all hives on a hub. Before the first task, and again on joining another hive or changing AI tool, the contributor confirms a plain-language statement: an agent runs commands in a container on their machine; it opens public pull requests and comments under their GitHub name; which credentials stay local; how to stop.

### 12. AI tools

Chosen: Claude Code only in the first spec; Codex, Gemini, Kiro and agy later, being the tools hive can read quota for. Claude Code's handling is the most developed: the container receives a short-lived access token without the refresh token (`src/docs/contributor-relay.md`, container credentials).

## What hive offers today, in brief

- **The relay** is a Node program that connects to each hive over a WebSocket, runs the AI tool in a terminal session or as a one-shot process, by default inside Docker or Podman with all capabilities dropped. It has no local control interface: status is in `relay-status.json` (readiness per hive, current task, idle reason), history in `relay-activity.jsonl` and a capped log; control is by signal (reload or stop).
- **hivectl** never launches relays itself: the terminal UI runs `just contribute-hive-instance <name>`, which needs a hive source checkout. Read commands accept `-o json`; commands that change things print text only.
- **Hub listing** (`GET /api/hives`) gives each hive's name, organisation and URLs, with no description or model rules. Per hive: `/api/contribute/repositories`, `/api/contribute/status` (open work, API version, announcement) and `/api/contribute/check` (accepted models, minimum effort; undocumented in the API reference).
- **Trust tiers**: newcomer, contributor (automatic after 5 completed tasks with pull requests), trusted (operator grant), merger and advisor (owner grants); tiers set concurrency limits of 1, 2 or 5 relays (`src/docs/contributor-trust-and-roles.md`). The contributor's own statistics (`/api/contribute/me`) need a dashboard session, not the registration token.
- **A human is needed** when the agent waits for input (reported as blocked on a human), when a login expires (the relay stops taking work but does not tell the hive), and for questions asked on GitHub. Today these show only in terminal output and status files; there are no desktop notifications.

## Hive changes Forager depends on

"Needed by" names the spec in the Forager epic that first needs the change. Each change is written up as a proposal under `docs/hive-changes/` in the forager repository and filed with hivecommons/hive by a person; until it lands, Forager uses the fallback its plan states, and a change with no fallback keeps the feature switched off.

| Change | Why Forager needs it | Needed by |
| --- | --- | --- |
| hivectl relay start, stop, pause, resume, drain, hand-back and status without a hive checkout, with versioned machine-readable output; launching works with podman and docker on Linux, Docker Desktop, podman machine and Lima on macOS, and Docker Desktop or Podman on Windows | Forager drives relays only through hivectl | Forager core (other platforms: macOS, Windows) |
| Machine-readable output from hivectl commands that change things (including `hives repos`, `remove`, `disable`/`enable`, shares and `strategy`), relays in its listings, `hives audit --json`, and a version and capabilities command | Reliable control, history and version checks | Forager core |
| A "paused" task state that keeps the lease up to a hive-set maximum hold | Pause without losing or stranding work | Forager core (fallback: hand back by about 25 minutes) |
| An explicit message to hand a running task back | Quit and long pauses release work at once | Forager core |
| The relay telling the hive about an expired login, detected for every supported AI tool and reported in its machine-readable status | The hive stops counting on a stalled contributor; Forager can say which login expired | Forager core (Claude Code); more AI tools (the others) |
| Holding work by default when no quota reading is available | "When unsure, stop" | Forager core |
| A hivectl input for a GitHub sign-in made by Forager | Sign-in without the GitHub CLI | Forager core |
| A profiles schema policy so older tools never drop newer fields | Safe sharing with the CLI and terminal UI | Forager core |
| Hive's fake hub and a fake AI tool as a supported, versioned test fixture; later specs extend it (two hives with repositories, scripted costs, waiting items, statistics, a scriptable clock, and the fake tool answering as each AI tool) | End-to-end tests without a live hive or AI quota | Forager core (extensions: each later spec) |
| AI tool sign-in from inside the contributor container with a browser link, and a hivectl command reporting each tool's sign-in state and whether it is a subscription or API-key login | Terminal-free AI tool sign-in; never running an unmeasured budget | Forager core (Claude Code); more AI tools (the others) |
| A short description of each hive, and how much open work it has, in the hub's listing | Choosing a hive to join | Forager core |
| Hive recording which client a contributor registered through | Measuring how many contributors join through Forager | Forager core |
| Per-hive share numbers on profiles and a `shares` relay strategy, advertised as a capability by both hivectl and the relay | Sharing work between hives by the contributor's numbers | Several hives |
| A reversible, runtime-only "no new tasks" on a running relay, relay-wide and per hive, that also refuses rework | Working-hours, idle and battery holds without touching shared profiles | Working hours and relay limits |
| A per-hive quota reserve applied by the relay's guard, and several concurrent tasks on one shared quota pool while the reading stays above the reserve | Per-hive reserve overrides; several relays on one AI account without overspending | Working hours and relay limits |
| `hivectl hives relay edit` with machine-readable output | Changing a named relay's model and effort without the terminal UI | Working hours and relay limits |
| Hive allows a maximum hold for paused tasks of 65 minutes or more and advertises each hive's effective hold (core's proposed default stays 60) | A one-hour snooze must not force a hand-back, since Forager hands back about 5 minutes early | Snooze and fine-grained controls |
| Relay pause, resume, hand-back and "no new tasks" addressed to one task (including a parallel rework session), and relay status listing every task a relay holds | Pausing, snoozing or resuming one task while the relay's other work continues | Snooze and fine-grained controls |
| A relay serving several hives keeps taking work from its other hives while one of its tasks is paused ("park"), and resumes that task in its own session | Pausing or snoozing one hive while the other hives on the shared relay keep working | Snooze and fine-grained controls |
| Contributor statistics readable with the registration token through `hivectl hives stats`: pull requests opened and merged, tier with the next tier's requirement, and standing | The statistics view | Advanced View and statistics |
| Hive telling a contributor, through a hivectl command with versioned output, which of their tasks are waiting on them: stable id, kind (question or review), what is needed, GitHub link, repository, number and when the wait began, dropped once answered; hive keeps when each wait began and was answered | Task-needs-you notifications and their 24-hour metric | Task-needs-you notifications |
| Each finished task's cost in USD, or "unknown" with hive's reason, on the terminal rows of `hivectl hives audit --json` | Spending caps | Spending caps and local models |
| A hivectl input giving a named relay a model server on the contributor's machine, reached from the container without host networking | Local models | Spending caps and local models |
| A budget declaration for a relay, so pay-per-use and local-model relays are not held by "hold when no quota reading is available" | Running relays whose budget Forager measures itself | Spending caps and local models |
| A one-task permit: hivectl exposes the relay's `HIVE_MAX_NEW_TASKS` and can let a running relay take one more task | A spending cap cannot be overrun by the next task starting | Spending caps and local models (fallback: close the gate on assignment) |
| Gemini CLI as a relay backend, installed in the contributor image | Contributing with Gemini | More AI tools |
| Kiro running in the contributor container, with its sign-in there and a quota reading from a `kiro-cli` login | Contributing with Kiro inside a container | More AI tools |
| Checkout-free hivectl commands to run the backend check and to set a relay's AI tool, model and effort | Choosing and checking tools without the terminal UI | More AI tools |
| A signed macOS arm64 hivectl published as a versioned release asset with a checksum | Forager on macOS bundles hivectl | macOS |
| Staging Claude Code's login (access token only) from the macOS Keychain, if confirmed | Claude Code on macOS keeps its login in the Keychain, not in a file | macOS |
| hivectl on Windows: file locking and signals, relay commands with Docker Desktop or Podman and Windows paths, owner-only ACLs for secret files (NTFS ignores POSIX modes), and a signed Windows hivectl in hive's releases | Windows support | Windows |

## Open questions

- How the Flatpak reaches the host's container runtime, hivectl and credentials, and whether Flathub accepts it.
- Whether the Linux web view passes the Orca screen-reader gate.
- Whether the AI provider's connection survives a long freeze.
- Whether hive's contributor image can run Claude Code's sign-in with a browser link.
- When hivecommons can obtain an Apple Developer ID.
