Core's three layers and conventions apply unchanged: Rust tests in the core library against the fake hive client and recorded hivectl outputs; interface tests with an automated accessibility check per screen; end-to-end tests on every pull request with the real hivectl and relay against hive's fake hub; and a scheduled run against the oldest and newest supported hive releases. This plan adds cases to each, plus the test-only environment stand-in.

- **Unit tests (most coverage: the gate and preference resolution).** These are the rules that decide whether work may start, so they get table tests:
  - inside and outside each day's hours, ranges that cross midnight, daylight-saving days and a time-zone change;
  - the idle threshold reached and lost;
  - on battery and on mains;
  - each of working hours, idle, battery and quota reserve overridden for one hive while another follows the global value;
  - an unmeasurable idle or power source always holding;
  - reason precedence.

  The service's supervision is tested against the fake hive client:
  - holds are applied when an input changes, not when a task ends;
  - a hold never stops the task in progress;
  - the relay limit refuses an (N+1)th relay, and lowering it drains the newest relays;
  - every capability fallback is chosen correctly and is never looser;
  - Pause, "No new tasks" and Quit reach every relay;
  - leaving a hive drops its override.

  The hive client is tested on recorded outputs for relay listings, per-relay status with tier waits, and older hivectl without the new verbs.
- **Interface tests.** The Preferences screen against a scripted service: global and per-hive editing with "Same as all hives", the weekly hours editor, the relay list with add, edit, start, stop and remove, the relay-limit refusal, and the Simple View's per-relay rows and hold reasons. All are keyboard-only, with an automated accessibility check and hold-reason announcements.
- **End-to-end tests on every pull request (fake hub, real hivectl and relay, scripted environment).** These carry the spec's acceptance criteria:
  - working hours end mid-task: the task completes, no further task starts, and "outside working hours" is shown;
  - "only when idle" with P minutes: no task starts before P minutes without input, a running task continues when input resumes, and "waiting for the computer to be idle" is shown;
  - switching to battery mid-task: the task completes, no further task starts, and "on battery" is shown;
  - with the relay limit N, N relays run with distinct models and efforts and an (N+1)th is refused;
  - for each of the four rules, an override on one of two hives applies only to that hive. These scenarios are skipped, with their reason, against a hive without per-hive no-new-tasks or per-hive reserve; against such a hive the fallback is asserted to hold more, never less;
  - a newcomer tier with two relays shows "waiting for a free slot".

  After every scenario the fake hub's records are checked: no task was assigned or accepted, rework included, while a hold was in force or a rule was unmeasurable.
- **Scheduled compatibility run.** Adds the scenarios above against real hive releases, expecting the stated fallbacks where capabilities are missing.
- **Deliberate gaps:**
  - no test of how a hive schedules relays within a tier; that is hive's job.
  - idle and power detection on real desktops is checked by hand, because CI has no GNOME session or battery.

Success metrics:
- Zero tasks started while a contributor's limit was reached or could not be measured — **Behavioural test**: the unit layer asserts the gate holds for every reached or unmeasurable rule, and every end-to-end scenario asserts from the fake hub's records that no task or rework started under a hold. Across moderated user studies: **Manual — captured in the implementation test plan**.
- Every release passes the keyboard-only and Orca screen-reader pass with no blocking issue — **Manual — captured in the implementation test plan** (now including the Preferences screen, relay dialogs and the Simple View's relay rows).

Manual reviews:
- Idle and battery detection on Project Bluefin, Ubuntu LTS and Fedora Workstation: a laptop unplugged and replugged, and the keyboard left alone for the set period and then touched, with the shown reason checked each time — **Manual — captured in the implementation test plan**.
- Orca and keyboard-only pass over the Preferences screen, weekly hours editor, relay dialogs and hold reasons — **Manual — captured in the implementation test plan**.
- Plain-language review of the new reason texts and the Preferences screen wording — **Manual — captured in the implementation test plan**.
- Review of the two new Flatpak permissions and their stated reasons — **Manual — captured in the implementation test plan**.
