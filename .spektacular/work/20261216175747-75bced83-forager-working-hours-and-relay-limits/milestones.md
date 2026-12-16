### Milestone 1: Choose when Forager works

**What changes**: A contributor can open a Preferences screen and set the days and hours Forager may work, choose to work only when the computer has been idle for a set number of minutes (3 by default), and choose not to work on battery. When any of these says stop, the task in progress finishes, no new task starts, and Forager says why in plain language: "outside working hours", "waiting for the computer to be idle" or "on battery". It also says so when it cannot tell whether the computer is idle or on battery, and then takes no work. The hive changes this needs are written up and filed with hive.

**Validation point**: Against hive's fake hub with the scripted environment, a task running when working hours end or the computer switches to battery completes and no further task starts; with "only when idle" on, no task starts until the idle period passes, and a running task continues when input resumes.

### Milestone 2: Override preferences for one hive

**What changes**: For any joined hive, the contributor can override working hours, idle, battery or quota reserve, leaving the rest to follow the settings for all hives. The overridden hive follows its own rule while every other hive keeps the global one. Until hive can stop one hive on a shared relay, or hold one hive to its own reserve, Forager is stricter instead and says which hive's rule is holding the others.

**Validation point**: With two hives on hive's fake hub, an override of each of the four settings on one hive applies only to that hive when hive supports the per-hive changes, and the stated stricter fallback is shown when it does not.

### Milestone 3: Run several relays

**What changes**: The contributor can add relays to a hive, each with its own model and effort (and AI tool, once Forager supports more than one), start and stop them, and set how many may run at once. Forager never starts more than that number. When a hive's trust tier allows fewer at once, the extra relays wait and Forager says so. Pause, "No new tasks" and Quit act on every relay, and relays on the same AI account never together spend past the quota reserve.

**Validation point**: With the relay limit set to N, a tester runs N relays with different models and efforts and Forager refuses an (N+1)th; the full end-to-end suite, including every acceptance criterion of the spec, passes on each pull request.
