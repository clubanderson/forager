# Working context: forager spec (20261216171142-5c47cf1c-forager)

Source: the user's pasted brief in the session (no stable link). Session is a hive Inception session; output is an RFC.

## Problem / motivation
- "Forager is BOINC for Hive." Install, pick hives, set limits, and it lends your AI coding tool to projects that need help. BOINC is the model for both feel and functionality.
- Today contributing needs a terminal: hive checkout, just recipes, env files, tmux, container runtime. Shuts out people who "would happily donate AI time but don't live in a terminal."
- Standalone desktop app, client to hive (hivecommons/hive), own repo hivecommons/forager, tested/packaged/released separately. Delivery "probably Homebrew".

## BOINC -> hive mapping (user's)
Project->hive; Add-project wizard->browse hub's hives & join; account manager->hub (one sign-in, many hives); task->issue/PR the hive assigns; BOINC client->contributor relay; Manager->Forager window; resource share->work split between hives; computing prefs->when to work, #relays, quota spend; suspend/resume/snooze per task/hive/all; "No new tasks"; credit/stats/teams->PRs merged, trust tier, leaderboard; Simple/Advanced view; event log->relay log + audit history.

## Where BOINC doesn't fit (spec must handle)
- AI quota / money is not free: spending limits matter more than CPU limits.
- Hive task runs an AI agent that executes commands and opens public PRs under contributor identity: isolation and consent must be clear.
- Hive tasks sometimes need the human (question, review, expired login).
- Needs a supported AI tool, a login, a model the hive accepts.

## Existing things to reuse, not reinvent
hive v6: src/docs/contributor-relay.md, src/docs/hivectl.md, src/docs/api-reference/contribute.md, src/docs/contributor-trust-and-roles.md, src/pkg/tui, src/pkg/hivectl, bin/contributor-relay.js. Also hivecommons/homebrew-hive (hive-contribute), hivecommons/quorum-companion (desktop app: stack/packaging lessons), BOINC.

## Starting scope (draft, to challenge)
1 first run no terminal; 2 projects browse/join/leave/choose repos; 3 Simple View + big pause; 4 Advanced View tabs (hives, tasks, relays, stats, event log); 5 preferences (days/hours, idle only, not on battery, #relays, spend/quota cap, share between hives; global + per-hive overrides); 6 controls suspend/resume/snooze 1h/no new tasks per task/hive/all; 7 background running, login start, tray icon state; 8 plain-language status incl. accepted models/min effort shown before starting; 9 statistics; 10 notifications when task needs me.

## Constraints (user's)
- Provider credentials stay on machine. Never send, display or log tokens or keys.
- "Respect the limits I set, always. When unsure whether a limit is reached, stop taking work."
- Suspending or quitting must not lose work in progress or leave a task stuck on the hive.
- Work alongside existing CLI and TUI, same profiles and state.
- Don't fork the relay or copy its logic; missing hive capability -> listed as a change to hive.
- Don't weaken container isolation.
- Accessible: keyboard + screen reader from the start.

## Non-goals
Running/administering a hive; replacing hivectl/relay; changing hive scheduling; running BOINC projects / BOINC protocol compat.

## Decisions to settle (options, trade-offs, recommendation each)
1 client/manager split & what the background part is; 2 how Forager talks to hive & stable interface; 3 suspend semantics & hold time; 4 meaning of spare capacity; 5 platforms & order; 6 language/GUI toolkit; 7 packaging (brew formula/cask, Flatpak; sandbox vs podman/docker); 8 meaning of "separately containerized"; 9 version compatibility; 10 testing without a live hive (fake hive server in CI).

## How to run
- One question at a time; user makes product calls.
- Verify claims against hive code/docs and BOINC docs; flag guesses.
- After agreement, propose an epic split; first spec = smallest useful version: join one hive, run one relay in background, see what it is doing, pause it.
- Requirements about what users can do; implementation detail to the plan.
- No app code; don't publish issues until user says so.

## Answers / decisions so far
(none yet)

## Publishing size budget (user, binding; a past spec failed on this)
- Hive refuses publish if rfc.body + embedded plan > 60 KiB (61,440 B). Other limits: 48 KiB per body, 20 tasks/plan, 200 chars/title, 1 MiB file.
- Budget 45 KiB for body+plan. Over 50,000 by the jq estimate counts as too big.
- Don't write one giant spec: once scope agreed, split Forager into an epic of smaller specs, each its own plan and own RFC within budget.
- First spec = smallest useful version: join one hive, run one relay in background, see what it is doing, pause it.
- RFC body = problem, requirements, constraints, acceptance criteria, decisions. Long material (BOINC comparison, research, alternatives, mockups, API detail) -> design docs in repo, linked.
- Tasks: don't repeat spec text; each stands alone (what, acceptance, link for detail).
- Check size after spec drafted, after plan, before handover. Command:
  f=.hive/outbound/publish-<name>.json; echo "body: $(jq -j '.rfc.body' "$f" | wc -c)  plan: $(jq -c '.plan' "$f" | wc -c)"  -> report the sum to user.
- If too big: split or move detail to linked doc. Never cut requirements/acceptance criteria or drop anything without asking.

## Decisions (user)
- D1 client/manager split: option B accepted. Per-user Forager background service (starts at login) owns policy (schedule, idle, battery, caps, pause); supervises relays only via hive's interfaces. Window = separate client over authenticated local channel. Hive owns how a relay runs (launch/stop/drain/status) via new stable hivectl commands that work without a checkout -> hive change list. First spec: service + window ship as one install/executable in two modes. Remote/headless manager = later spec (not first).
- D2 hive interface: option A accepted. Drive hivectl for everything local + hive HTTP for discovery/model checks. Go import rejected (module path no /v6, crux placeholder, unix-only, silent field drop). HTTP-only + own profiles.yml writes rejected (copies logic). Forager needs a compatible hivectl (bundled vs dependency: settle in packaging). Hive change list: JSON on mutating cmds + relays in list JSON, versioned output contract, version/capabilities cmd, relay start/stop/status/drain w/o checkout. Forager never reads hive files directly.
- Delivery: user says "eventually we would provide this app via brew" (hivecommons/homebrew-hive tap presumably). Feeds D7 packaging; brew is the target channel, not necessarily first-release channel ("eventually").
- D3 suspend: user agreed. Two verbs: "No new tasks" = finish current then take nothing; Suspend/Snooze/big Pause = freeze in place + tell hive "paused", hive keeps lease up to max hold; on hold expiry or quit-with-frozen-task, hand back cleanly + tell user. Closing window never stops work. Quitting Forager asks: finish current task first, or hand back now. Hive changes: "paused" progress state extending lease up to a max; explicit release/hand-back frame.
- D3 hold time (user asked for my rec; I recommended, pending implicit acceptance): hive-set max hold, default 60 min (covers 1h snooze), operator-configurable up to the 4h backstop. Forager hands back with ~5 min margin before the hive's limit. Against a hive without "paused" support: hand back before the ordinary 30-min lease runs out (~25 min). Snooze longer than the hold -> task handed back at hold end, snooze itself continues (no new work).
- D3 hold numbers presented as recorded (60 min hive default, ≤4h, 5-min margin, ~25 min fallback); user did not object (said "yes, agree" to D4 right after).
- D4 spare capacity: user agreed D across epic, only A in first spec. First spec: subscription-window reserve via existing quota guard. Forager never uses a tool whose budget it can't measure (does NOT inherit relay's "unprovisioned admits with warning") -> hive change: make that default hold / configurable. Later specs: $ cap per day/month for pay-per-use (stop between tasks, optional hard stop); then local models (C), offered only where hive model rules accept them.
- D5 platforms: user: "Ideally I want to support all platforms, but ... Linux first, then macOS after getting a Developer ID, and then a separate spek for Windows." => First spec = Linux only. macOS = later spec gated on Apple Developer ID + notarization. Windows = separate spec (needs hive Windows support for hivectl: hive change). Long-term goal: all platforms.
- D6 toolkit: A accepted "with your caveats": Tauri 2 (Rust), service in same binary, reuse quorum-companion pipeline/lessons. Gate: first spec acceptance includes real Orca screen-reader pass + keyboard-only pass on target Linux desktops; if WebKitGTK fails, switch before building further. Must show state without a tray (stock GNOME/Fedora has no tray without AppIndicator ext).
- D7 packaging: user: "I don't think bluefin (projectbluefin) supports appimage. I like the flatpak idea if we can make it work. Let's target flatpak first, then brew if we can't do it." => First spec: Flatpak is the Linux package. Fallback: Homebrew (homebrew-hive tap) if Flatpak can't be made to work. No AppImage. Project Bluefin (immutable Fedora atomic, GNOME, Flatpak + brew are its app channels) is a named reference distro. Flatpak must reach host container runtime (podman) and host hivectl/creds: needs host access (flatpak-spawn --host or podman socket) — feasibility is an early plan spike; must document what permission it takes and why; Flathub may refuse host-command permission -> my default: aim Flathub, fallback hivecommons-hosted Flatpak repo (stated to user as default). Homebrew 6.0 supports AppImage in Linux casks (verified via brew.sh) — moot now.
- D8 "separately containerized": D accepted. Rules: (1) relays only ever started in hive's container isolation, never hive's unconfined local mode; show isolation per relay (isolation_class). (2) app runs in Flatpak sandbox, lists every non-default permission with reason in docs + first run. (3) build + tests from pinned container image; releases built only from it. Flathub target with hivecommons-hosted repo fallback: stated as default, user did not object.
- D9 version compat: B accepted. Capability negotiation + minimum floor for both hivectl and each hive server; below floor refuse with plain-language reason; above floor each feature gated on capability with stated degradation (e.g., no "paused" -> hand back ~25 min). Rules: never modify shared profiles via a hivectl older than the last writer (hive change: schema bump policy / refuse unknown fields); newer hive works on known capabilities + "update available". Flatpak likely bundles hivectl, so hive servers are the drift.
- D10 testing: C accepted. Hive publishes its fake hub (exists in-process in bin/test_backend_smoke.sh, keyless subset already merge-gating in hive) + a fake AI tool as a supported, versioned test fixture (hive change). Layers: (1) unit/UI tests + automated a11y checks; (2) every-PR e2e: real hivectl + relay in containers vs fake hub with scripted fake AI tool: join, run, pause/freeze/hold, hand-back, no new tasks, quota hold, version/capability downgrade; (3) scheduled run vs oldest + newest supported real hive releases with fake tool (no AI quota). Manual Orca + keyboard pass = release gate.
- Q11 sign-in: C accepted + consent step. Reuse existing gh sign-in if found, else Forager runs GitHub browser/device sign-in itself (hivecommons OAuth app) and hands token to hivectl via a new hivectl input (hive change) so it's stored where hive expects. One sign-in covers all hives on a hub. Consent step before first task (explicit action): agent runs commands in a container on your machine; opens PUBLIC PRs/comments under your GitHub name; which creds stay local; how to stop. Re-shown when joining another hive or changing AI tool. GitHub token never shown/logged/sent except to GitHub and hive's existing sign-in exchange.
- Q12 AI tools: A accepted. First spec = Claude Code only (detect signed in, sign in without terminal, show hive accepted models + min effort before start, plain-language "login expired" status + notification). Later spec: other measurable tools (Codex, Gemini, Kiro, agy). Unverified: whether contributor image can run Claude/Codex login giving a browser link -> hive change if not. Hive change: report login hold to the hive.
- Interview considered complete after Q12. Plan: draft full Forager spec (whole starting scope), then at split step propose epic with MVP first. Design source: none declared yet -> ask at technical-approach step (long material goes to linked design docs per size budget).
- Overview: user asked to say "inspired by BOINC" (not "the way BOINC lets ..."). Saved.
- 2026-12-16: user OKed a checkpoint commit before a hive upgrade (~1pm). Committed .spektacular/ only as 12ce06d on hive-session/43be56f3b6e1 (not pushed). Pending at that time: requirements draft awaiting user confirmation + whether Snooze/No new tasks join the first spec.
- Requirements (43) confirmed "looks good". First-spec (MVP) set = 27: First run without a terminal; GitHub sign-in; Consent; AI tool sign-in; Hive requirements shown up front; Join a hive; Keeps working with window closed; Start at login; State at a glance; Isolated work only; Simple View; Why nothing is running; Pause and resume; No new tasks (added: Quitting's finish-first path needs it); Paused tasks not held too long; Quitting; Quota reserve; No unmeasured spending; Expired login notification; Works alongside CLI/TUI; Hive version differences; Linux install; Sandbox permissions explained; Claude Code; Keyboard and screen reader. Snooze -> later controls spec (with per-hive/per-task controls) because safe only once hive holds a paused task ≥1h.
- User (during AC step): "we should record somewhere stuff that we need to do for later in some sort of a tracking issue so that later speks can read it." My proposal: the Forager EPIC (created at split step) is the tracking record later specs read (spek interviews read the epic + its specs first): each deferred piece becomes a spec in the epic; plus a "Hive changes needed" list and a "Later / open questions" list in the epic (or a linked design doc). On publish, the epic's RFC can also be the GitHub tracking issue. Awaiting user's confirmation of the mechanism; act on it at split step.
- AC (45) confirmed "yes". Applied my suggested defaults: pause stops agent within 10 seconds; reference Linux desktops = Project Bluefin, stock Ubuntu LTS, Fedora Workstation (named in Constraints). User's "yes" also taken as OK for tracking deferred work in the epic (specs + "Hive changes needed" + "Later/open questions").
- Constraints (12) confirmed. D1/D2/D6/D3/D10 go to Technical Approach as direction (user agreed).
- Technical Approach confirmed ("yes"). User wants the design doc "Forager decisions and research" (BOINC mapping + misfits, 12 decisions w/ options/trade-offs/why, research findings w/ hive citations, hive-change detail). Needs a design source: config.yaml `design.sources` entry {name, provider: file, config.location}; relative location resolves from .spektacular/. Proposed: name `design`, location `../docs/design`. Not mine to edit config -> asked user to add it. Once declared: write via spek-design (design author), `design ref add`, and add pointer bullet to constraints.md.
- Success metrics (6) confirmed incl. 25% adoption target. User asked for another snapshot commit after metrics.
- Non-goals (9) confirmed incl. my 5 (remote manager, installing runtime/AI tool, other Linux packages, self-update, telemetry).
- Design source declared by me with user approval ("go with your recommendation"): config.yaml design.sources name=design provider=file location=../docs/design (docs/design/ created). Next: write "Forager decisions and research" via spek-design, design ref add, pointer bullet in constraints.md.
- Verification review: 30 findings; triaged (dropped: title=scaffold, phasing/macOS/Windows/versions=resolved by split, a11y constraint & replacing-hivectl non-goal & TA direction = user-deliberate, credential-store constraint = not user-imposed). Design doc draft staged at .spektacular/tmp/forager-decisions-and-research.md (16.6 KB), to present after triage.
- Review fixes 1-14 applied + proportional shares (share number / total; AC: within 10 pts over 20 tasks); idle default 3 min; hive change added: record registering client (adoption metric).
- Design doc written: source design, forager/decisions-and-research.md (status final, authored with --spec), ref added; pointer bullet appended to constraints.md. Staged spec re-assembled (28.5 KB, 43 req + 45 AC). Awaiting user OK to commit spec to store, then split step.
- Spec written to store (28.7 KB); work dir removed (research+interview preserved in design doc). Now at split step.
- Split agreed (10 specs): 1 Forager core (keeps name), 2 Several hives, 3 Working hours/idle/relay limits, 4 Snooze + per-hive/per-task controls, 5 Advanced View/event log/statistics, 6 Task-needs-you notifications, 7 Spending caps + local models, 8 More AI tools, 9 macOS, 10 Windows. Deps: 2,5,6,7,8,9,10 on 1; 3 on 1,2; 4 on 2,3. Epic overview carries tracking lists. Design doc fix: hub description row -> First spec.
- Split review: 35 findings. Dropped: #6 a11y dup (user-deliberate), #11 version-floor constraint (not decided), #13 non-goal trims (user-confirmed), #22 tabs (user brief), #34 mac/win versions (later spec). Questions to user: #18 running task when hours end/battery/user returns; #25 notification metric numbers.
- Split triage: user approved fixes 1-17, Q-A (hours end/battery -> drain like no new tasks; user returns -> current task continues, new wait), Q-B metric (80% of waiting tasks answered within 24h, hive records).
- SNAPSHOT before hive upgrade (user, 1pm): spec workflow at `split` step. Approved split fixes applied to .spektacular/tmp/epic_split.json (built by .spektacular/tmp/build_split.py then patched; do NOT rebuild from the script, the JSON is the source of truth). Full pre-split spec copy: .spektacular/tmp/forager-full.md. NEXT: run `spektacular epic split --from .spektacular/tmp/epic_split.json`, then revise design doc (hub-description row -> First spec; "Needed by" column -> real spec names; snooze hold ≥65 min; new hive changes: tasks waiting on contributor, per-task cost, AI tool sign-in per tool), then `spec goto finished`, size check, then Step 2 plan for core spec.
- Epic split DONE: epic 20261216171142-5c47cf1c-forager; core spec keeps name 20261216171142-5c47cf1c-forager; new specs 20261216175747-{d26dc98f several-hives, 75bced83 working-hours, 27f203a2 snooze, e4fb451b advanced-view, fa85783f notifications, 9f4a5ebb spending-caps, d6fbd0fa more-ai-tools, 3d7e6f47 macos, b3f6c72e windows}. NEXT: design doc revision, spec goto finished, size check, plan.
- Spec workflow finished. Design doc revised + referenced by all 10 specs. Size check 1 (core spec body): 21.5 KB with template comments, 18.9 KB without -> ~26 KB left for plan within 45 KB. Note: `spektacular publish <name>` resolves the bare name to the EPIC (same name as core spec); epic is draft. Next: Step 2 plan core spec.
- PLAN workflow started for core spec 20261216171142-5c47cf1c-forager (plan name same).
- Plan: architecture drafted (1 binary 2 modes; service sole hive driver; hivectl also needs pause/resume/hand-back commands -> flag to user at walkthrough + update design doc row 1). 3 images stored (forager-components, pause-and-hand-back-flow, simple-view-mockup).
- Plan tasks drafted: 19 tasks (3 human), 4 milestones; size check 2 estimate: plan embed ~9.2 KB + body ~19 KB = ~28 KB.
- Plan verification: added update-available notice to task "Run the relay within the quota reserve" (spec Hive version differences). Flag at walkthrough: hivectl relay pause/resume/hand-back added to hive-change row 1 (design doc update in task "Write the hive change proposals").
- Plan documents written to store (plan, context, research); work dir removed; at walkthrough step awaiting user sign-off.
- HANDOFF: plan approved+final. Handover file .hive/outbound/publish-20261216171142-5c47cf1c-forager.json (kind rfc, 19 tasks t1-t19, no labels: publish.github.labels not configured). Size: body 20618 + plan 16285 = 36903 B. Knowledge gotcha written: repo/forager gotchas/epic-and-first-spec-share-a-name.md. User to use hive "Publish spec…" action.
- User asked: publish all URLs to associated research/plans/etc. Added "Associated documents" section to rfc.body linking spec, design doc, plan/context/research, 3 plan images, epic, 9 later specs, knowledge gotcha (all verified to exist in git). New size: body 23168 + plan 16285 = 39453 B.

## CHECKPOINT (user waiting for hive upgrade) — resume here
- DONE: core RFC published by user (handover .hive/outbound/publish-20261216171142-5c47cf1c-forager.json: core spec + 19 tasks + "Associated documents" links; 39,453 B).
- USER GOAL: "everything filed so hive can pick it up without me having to come back here."
- PROPOSED, NOT YET APPROVED (awaiting user go-ahead after upgrade):
  1. Plan the remaining 9 specs with spek-plan-epic (orchestrated agents, dependency order); present ONE combined summary for approval; size-check each.
  2. Write ONE more handover: epic RFC named e.g. `forager-epic-remaining-specs` (distinct marker name/artifact to avoid clash with the core RFC's name=20261216171142-5c47cf1c-forager), `children` = 9 specs (scope + acceptance summary + links to spec & plan), `blocked_by` mirrors deps; bodies say "starts after Forager core lands".
  3. User clicks Publish spec… once.
- Caveats told to user: human tasks still wait for a person (core t5/t11/t19, likely Apple Developer ID, hivectl Windows); hive changes go through hivecommons/hive approval; unverified whether hive accepts a second handover from the session.
- Recommended next spec order if one at a time: Several hives -> Working hours/relay limits -> Snooze; hold platform/later specs until core gates t2 (Flatpak spike) and t3 (Orca) pass.
- spek-plan-epic run STARTED (user said proceed after upgrade paused). Children launched for 7 ready specs.
- Epic planning children running (background): several-hives span 19ecfa16..f980dca4c80ebca0; advanced-view 2ba7e72f..76f81d9140884fa4; notifications 50736997..73a79850c792e0d9; spending-caps af682c5b..a721fefd82c9c9a3; more-ai-tools c37b16bc..1ebc5cd782f01e05; macos 2bac04fc..f31d292d55cd9625; windows 463037d2..dfd628af922856a4. Waiting: working-hours (needs several-hives), snooze (needs several-hives + working-hours).
- QUESTION from windows child (at discovery): how to honour "build+tests from pinned container image" on Windows/macOS. Options a (build in pinned Linux image, run tests on pinned Windows/mac machines; self-hosted runner human task), b (strict: container-only tests, manual rest), c (amend constraint). Child recommends a. Pending user.
- QUESTION from macos child (at discovery): macOS cannot be built in a container (Apple SDK licence; Tauri no cross-compile). Options A hosted macos runner w/ pinned toolchain (rec), B Tart VM digest on self-hosted Apple Silicon (human task), C osxcross (unsupported). Knowledge written by macos child: repo/forager gotchas/hive-on-macos-gaps.md. Combined question to user pending (supersedes windows-only phrasing).
- DONE notifications (summary saved .spektacular/tmp/epic-summaries/).
- DONE advanced-view (summary saved). CROSS-PLAN DISAGREEMENT to settle at step 6: local protocol versioning — notifications says "version +1 per change", advanced-view says "minor version rises" (core defines single protocol: u32). Also several plans extend docs/hive-changes/ + design row notes (design doc updates needed by orchestrator via design author after review).
- DONE several-hives (summary saved). Protocol versioning: several-hives says "bumped" (3 plans touch protocol: notifications, advanced-view, several-hives).
- working-hours child launched (span b9ddf699..29d2c0148626bc98).
- User approved (proceed): Windows/macOS pinned-machine approach; constraint line added to macos + windows specs via spec file write.
- DONE spending-caps (summary saved). Answers sent to windows + macos children (resumed). CROSS-PLAN: spending-caps makes reserve a per-tool Budget + SetBudget; working-hours (running) per-hive quota-reserve overrides must use Budget kinds -> check at step 6. Protocol-version rule now touched by 4 plans.
- DONE more-ai-tools (summary saved). CROSS-PLAN: who adds design-table rows — more-ai-tools: its agent proposals task via `spektacular design`; notifications: human asks design owner; several-hives/advanced/spending: "orchestrator or design workflow". Settle at step 6 (I can add all new rows now via design author).
- DONE macos (summary saved). Note: macOS plan refactors core Linux code behind Platform layer -> shared files with core; epic order step will add deps.
- DONE windows (summary saved). CROSS-PLAN: macOS AND Windows both plan the core->Platform refactor task (duplicate) -> settle at step 6.
- DONE working-hours (summary saved). CONFLICT: quota reserve location — working-hours `preferences.quota_reserve_pct` vs spending-caps per-tool Budget (SetBudget). Starting snooze child.
- snooze child launched (span 5db18be1..7ed8ab1abe3f519a). After it: step 6 (settle cross-plan disagreements w/ user), write epic summary sections, epic order, step 7 review, then write epic handover file (name forager-epic-remaining-specs).
- DONE snooze. ALL 9 PLANNED. Now step 6: present 5 cross-plan items to user (protocol version rule; design-table row ownership; duplicate Platform refactor macOS/Windows; quota reserve location working-hours vs spending-caps Budget; snooze 65-min reading).
- User approved all 5 cross-plan proposals. Applying.
- Step 6 done: plans edited, design doc rows added (32 rows), epic summary sections + decisions written, epic order added deps -> strict chain core>several>working>snooze>advanced>notifications>spending>ai-tools>macos>windows (shared files). NEXT: step 7 review with user (closing question), then epic handover file `forager-epic-remaining-specs` with 9 children.
- User APPROVED epic review (9 plans + chain order). Writing epic handover forager-epic-remaining-specs.
- Epic handover written: .hive/outbound/publish-forager-epic-remaining-specs.json (kind rfc, 9 children chain-blocked; body 7745 + children 20280 = 28025 B; 66 links verified committed). Next: final report + user clicks Publish spec….
