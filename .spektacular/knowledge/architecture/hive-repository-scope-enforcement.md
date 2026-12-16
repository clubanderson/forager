---
tags: [hive, relay, repositories, consent]
---

# Hive's relay enforces a contributor's repository selection, fail-closed

In hive v6 (release v6.242.1) a repository selection saved with `hivectl hives repos` is enforced by the contributor relay, not only stored: the relay sends `repo_scope` to each hive that advertises the `repo_scope_v1` capability, declines any offered task outside the selection (`task_declined`, local activity outcome `scope-refused`) and takes no work at all from a hive that cannot enforce a selection (relay status readiness `scope-unsupported`). See `bin/contributor-relay.js` (`negotiateRepoScope`, `assignmentInScope`).

Three consequences for Forager:
- Never filter repositories in Forager; edit the selection through `hivectl hives repos` and read the result from relay status.
- An absent selection means "unrestricted (legacy)", which works with every hive; an explicit selection, even "all current", stops all work from a hive without `repo_scope_v1`. Convert to an explicit selection only when the contributor narrows it.
- `hivectl hives repos` takes one selection operation per call, and "all except one" first needs `--select all-current`, then `--exclude`.
