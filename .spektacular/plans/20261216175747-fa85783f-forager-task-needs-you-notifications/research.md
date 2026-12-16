---
created_date: "2026-12-16"
document_status: final
closed_date: "2026-12-16"
---

# Research: 20261216175747-fa85783f-forager-task-needs-you-notifications

## Alternatives considered and rejected

- **Forager reads GitHub itself (notifications API or search for review requests and mentions) with the contributor's GitHub sign-in.** Rejected: Forager would have to hold and send a GitHub token (spec constraint: never send, display or log tokens; core plan hands tokens only to hivectl over stdin), and it would re-derive what hive considers "waiting on the contributor", copying hive logic the spec forbids. GitHub also cannot tell a hive question from unrelated pings. Evidence: design decision 2 and 11; core plan "Secrets never leave their owners".
- **Forager calls a new hive HTTP endpoint directly.** Rejected: a contributor-scoped list needs the contributor's hive registration token, which lives in hive's profiles file that Forager must never read (design decision 2; core plan "Forager never opens `~/.config/hive`"). Unauthenticated public endpoints are discovery-only (`hive:src/docs/api-reference/contribute.md:10-38`).
- **The relay pushes waiting items over its WebSocket into `relay-status.json`, read through `hivectl relay status`.** Rejected as the only route: the relay only knows while it runs, and a task often waits on the contributor (a review, a question on their pull request) after the relay has moved on, paused or stopped. The relay status record today carries only subscriptions, current task and idle reason (`hive:src/pkg/hivectl/relay_status.go:17-92`). Kept as a possible later speed-up, not planned.
- **Reusing hive's stage tracker (`GET /api/stage-tracker`, `needs_human_why`, `decision_needed`).** Rejected: dashboard-session only, maintainer-facing, covers every open item of the hive rather than one contributor's (`hive:src/docs/api-reference/dashboard-misc.md:121`, `hive:src/pkg/dashboard/stage_tracker.go:515-542`). Its kinds and reason lines are the natural source for hive's implementation of the change, which the proposal points at.
- **Treating "agent blocked on input in its terminal pane" (`blocked_on_human` progress frame) as a needs-you item.** Rejected for this spec: it cannot be opened on GitHub (the acceptance criterion), and the relay already instructs agents to proceed autonomously (`hive:bin/contributor-relay.js:511-518`, `4830-4832`). Core already maps relay states to reasons.

## Chosen approach — evidence

- Hive already computes who must act and why: `needs_human_why {source, reason}` with sources including `author`, `decision-pending`, `needs-approval` (`hive:src/pkg/dashboard/stage_tracker_needs_human_why.go:25-65`), and the rework queue's "Waiting on author" group (`hive:src/pkg/dashboard/contribute_rework_queue.go:45-47`). A contributor-scoped view is a projection of what hive already knows, so the change is small for hive and keeps the logic in hive.
- Self-scoped contributor endpoints already exist as a pattern: `/api/contribute/me` and `/api/contribute/operators/message` answer only for the caller, resolved server-side (`hive:src/docs/api-reference/contribute.md:23,65`). The new list follows that pattern, authenticated by the registration token hivectl holds.
- hivectl already owns the token and offers `-o json` on read commands (design "What hive offers today"); core's hive client parses hivectl JSON with capability detection and fallbacks (core plan, Data Structures "Hive client interface", "Capabilities").
- Core already has the pieces this extends: the service's desktop notifications (`crates/forager-core/src/service/notify.rs`, expired-login task), the `NeedsAttention` mode and status surfaces (tray, window title), and the Simple View with a live region (core context, tasks "Simple View and status surfaces", "Expired-login notification").
- Hive's fake hub drives the real relay in smoke tests (`hive:bin/test_backend_smoke.sh:206-290`); core depends on it being published as a fixture, so scripted waiting items are an extension of that fixture.

## Files examined

- hive:src/docs/api-reference/contribute.md:10-110 — contributor endpoints; self-scoped pattern (`/me`, operator messages); `/api/v1` needs a GitHub PAT, so not usable by Forager.
- hive:src/docs/api-reference/dashboard-misc.md:121 — stage tracker payload: `needs_human_why`, `decision_needed{question, asked_by, since}`; dashboard auth only.
- hive:src/pkg/dashboard/stage_tracker.go:515-542 — `NeedsHuman`, `HumanAttention`, `NeedsHumanWhy` semantics.
- hive:src/pkg/dashboard/stage_tracker_needs_human_why.go:25-65 — needs-human sources and plain reason lines.
- hive:src/pkg/dashboard/contribute_rework_queue.go:45-47 — "Waiting on author" grouping of returned PRs.
- hive:src/pkg/hivectl/relay_status.go:17-92 — relay status fields; nothing about waiting items.
- hive:bin/contributor-relay.js:511-518,3312-3330,4830-4832 — agents told to proceed autonomously; `blocked_on_human` progress frames; login hold.
- hive:src/docs/contributor-relay.md:1104,1403 — blocked-on-human tasks stay with their hub; lifecycle events.
- hive:bin/test_backend_smoke.sh:206-290 — the fake hub the fixture is built from.
- quorum-companion (grep) — no notification or URL-opening code to reuse.

## External references

- xdg-desktop-portal Notification portal (`org.freedesktop.portal.Notification`): buttons and default action delivered as `ActionInvoked` to the running app — why the service, not the window, handles the "Open on GitHub" action.
- xdg-desktop-portal OpenURI portal (`org.freedesktop.portal.OpenURI`): how a Flatpak opens a link in the contributor's browser without extra permissions.
- WAI-ARIA live regions — how a new needs-you item is announced to Orca.

## Prior plans / specs consulted

- Plan `20261216171142-5c47cf1c-forager` (Forager core, final): architecture, `ForagerState`, `Reason`, `Capabilities`, local protocol, hive client trait, notify.rs, Simple View, e2e suite, hive-change proposal format under `docs/hive-changes/`. This plan extends those; it scoped question and review notifications out to this spec.
- Spec `20261216175747-fa85783f-forager-task-needs-you-notifications` — the requirement, acceptance criterion and metrics.
- Design `forager/decisions-and-research.md` (source `design`) — decision 2 (hivectl plus public API), 9 (capabilities and fallbacks), 10 (fake hub fixture), and the hive-change row "Hive telling a contributor which of their tasks are waiting on them, and for what".

## Open assumptions

- Hive will expose the list through hivectl with machine-readable output, authenticated by the registration token, rather than only as an HTTP endpoint Forager would need a token for. If hive offers it only over HTTP with a token Forager must hold, STOP and ask.
- Each waiting item carries a stable id, kind (`question` or `review`), a one-line plain-language "what is needed", the GitHub URL of the comment or review, the hive, repository, issue or PR number and the time the wait began; an item disappears from the list once answered.
- The URL hive gives is an `https` link on the hive's forge host (github.com); Forager refuses to open anything else.
- Polling every 5 minutes (and on each relay status change) is light enough for hive; if hive asks for less, the interval is a constant to change.

## Drafting assumptions

### Waiting list reached through hivectl, not HTTP (discovery)
- **Decision**: Forager reads the contributor's waiting tasks through a new hivectl read command with JSON output, which calls a self-scoped hive endpoint with the registration token hivectl already holds.
- **Rationale**: The list is contributor-scoped and needs a credential; only hivectl may hold it (design decision 2, spec credentials constraint).
- **Rejected**: Forager calling hive or GitHub directly (needs a token Forager must never hold); relay status file only (gone when the relay stops).

### Only questions and reviews on GitHub count (discovery)
- **Decision**: Needs-you items are the kinds hive reports as `question` or `review`, each with a GitHub link; an unknown kind from a newer hive is shown with hive's own text and link. An agent waiting for input in its terminal pane is not a needs-you item here.
- **Rationale**: The spec's acceptance criterion requires opening the item on GitHub; terminal-pane waits have no GitHub link and core already reports relay state.
- **Rejected**: Including terminal-pane waits (no link to open; would need a terminal attach Forager does not offer).

### Polling interval (discovery)
- **Decision**: The service asks hivectl every 5 minutes per joined hive, and at once when relay status changes or the window opens.
- **Rationale**: Hive's own records drive the 24-hour response metric; minutes of latency are fine and keep load low.
- **Rejected**: A push stream (needs a further hive change; can come later).

### Chosen direction (architecture)
- **Decision**: Hive-sourced, contributor-scoped waiting list read through a new hivectl JSON command; the service polls, diffs, notifies once per new item through the notification portal, opens links through the OpenURI portal, and keeps items until hive drops them. Key trade-offs: minutes of latency instead of a push stream; feature off (with a plain note) on hives or hivectl versions without the capability.
- **Rationale**: Keeps credentials in hivectl, keeps the judgement of "who must act" in hive, and reuses core's hive client, notify module, status surfaces and Simple View.
- **Rejected**: GitHub read by Forager; relay status file; hive stage tracker (dashboard-only). See research.md.

### Notification batching and persistence (architecture)
- **Decision**: One notification per new item; several new at once become one summary; notified ids are stored in Forager's own state directory (not the settings file, not hive's files) and pruned when hive drops the item.
- **Rationale**: Avoids floods and repeats after restart while staying out of hive's files.
- **Rejected**: Re-notifying on every start (noisy); reminders for long waits (not in the spec; left for later).

### Links opened only on the hive's GitHub host (architecture)
- **Decision**: Forager opens only `https` links whose host is the forge host of the hive that listed the item (github.com today); anything else is shown as text, not opened.
- **Rationale**: Hive-provided links reach the contributor's browser; core already refuses redirects that could leak a token to another host.
- **Rejected**: Opening any URL hive sends.

### Conventions (architecture)
- **Decision**: No knowledge-base conventions apply (the store has none); core plan's established practices are followed.
- **Rationale**: `knowledge always-applied` returned no entries.
- **Rejected**: n/a.

### Window opens links through the service (components)
- **Decision**: The window sends an open-item command to the service; the service validates and opens the link, for both notification actions and the Simple View button.
- **Rationale**: One place validates links; the window stays policy-free, as in core.
- **Rejected**: The window opening links itself (a second validation site).

### Unknown kinds shown, not dropped (data structures)
- **Decision**: A kind Forager does not know is kept as `Other(text)` and shown with hive's own "what is needed" line and link.
- **Rationale**: A newer hive keeps working on the capabilities Forager knows (design decision 9) without hiding a task that needs the contributor.
- **Rejected**: Dropping unknown kinds (a stuck task could go unnoticed).

### Core tasks referenced, not depended on (tasks)
- **Decision**: Core plan tasks this plan extends are named in Dependencies and context, not in tasks' "Depends on" (which must name tasks in this plan); the whole core plan is a must-land-first dependency.
- **Rationale**: The plan format only allows in-plan dependencies.
- **Rejected**: Duplicating core work as tasks here.

### End-to-end task depends on filing, landing is external (tasks)
- **Decision**: The end-to-end task depends on the filing task; its context notes it is blocked until hive ships the change and fixture.
- **Rationale**: Hive's release is outside this plan; core treats its own hive changes the same way.
- **Rejected**: A human task to "wait for hive" (not work that makes a change exist).

## Rehydration cues

- `spektacular spec file read 20261216175747-fa85783f-forager-task-needs-you-notifications`
- `spektacular plan file read 20261216171142-5c47cf1c-forager plan` and `... context` (core architecture and file layout).
- `spektacular design read --data '{"source":"design","path":"forager/decisions-and-research.md"}'` (hive-change table).
- In the hive reference clone: `src/pkg/dashboard/stage_tracker_needs_human_why.go`, `src/docs/api-reference/contribute.md`.
