---
tags: [hive, relay, quota, concurrency, hivectl]
---

# Several hive relays share the quota reserve and the tier's concurrency, and the reserve is relay-wide (hive v6)

Facts that shape any Forager feature running more than one relay, or applying a different limit to one hive (hive v6, release v6.242.1, read 2026-12-16):

- **The quota reserve is per relay process, not per hive.** `HIVE_CONTRIBUTOR_QUOTA_MIN_REMAINING_PCT` (and its window variants) are read once by the relay (`bin/contributor-relay.js:1132-1139`). A relay that serves several hives holds them all to one reserve; a per-hive reserve needs a hive change. A named relay serves one hive, so its own reserve is effectively that hive's.
- **Relays sharing a quota pool run one task at a time.** The shared pool (`HIVE_CONTRIBUTOR_QUOTA_POOL_DIR`, opt-in) stops several relays on one provider account from each keeping their own reserve and together overspending it, but a peer's in-flight reservation makes every other relay on the pool hold (`pool_reserved`, `bin/contributor-relay.js:1741-1749`). Without the pool, they run concurrently and can spend past the reserve. Choose safety (the pool) and treat concurrency on one account as a hive change.
- **The trust tier caps concurrent tasks across all of an account's relays on a hive**: 1 newcomer, 2 contributor, 5 trusted (`src/docs/contributor-relay.md:899-920`). Extra relays do not fail; they queue until a slot frees, reported as a `concurrency_limit` refusal (`filter: quota`).
- **hivectl cannot edit a named relay.** `UpdateRelay` (`src/pkg/hivectl/relays.go:146`) is called only by the terminal UI (`src/pkg/tui/hives_relays.go:408`); from the command line a relay can only be added (`hives add <hive> --relay`) or removed, and the TUI refuses edits while it runs.
- **Named relays need their own config dir for separate status.** Only the PID record is per instance; `relay-status.json` is per config dir, which the instance recipe provides (`src/docs/contributor-relay.md:1165-1195`).

What to do: give every relay on one AI account the shared pool, propose per-hive reserves and pool concurrency to hive rather than computing them in Forager, show a tier wait as its own reason, and add or change relays only through hivectl (plan `20261216175747-75bced83-forager-working-hours-and-relay-limits`).
