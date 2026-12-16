---
tags: [hive, publish, handover, rfc]
---

# Hive handover: put the work in `plan`, never in `children`

A hive handover file at `.hive/outbound/publish-<name>.json` can carry its work items either in `plan` or in `children`. For Forager, always use `plan`:

- **`children` skip the maintainer.** The hive files them as soon as the handover is published, without waiting for an RFC's approval.
- **The hive refuses an `id` on a child.**

Use one handover file per spec, with `"kind": "rfc"` and that spec's own tasks in `plan`:
- Each task has only `id`, `title`, `body`, `acceptance` and `depends_on`, and is small enough for one pull request. There are at most 20 tasks.
- `depends_on` can only name tasks in the same file.
- Order between specs goes in prose: `rfc.body` starts with a "Depends on" line naming the specs that must land first.
- Each `rfc.body` carries its own umbrella marker: `<!-- spek:publish name=<spec name> artifact_id=forager/spec/<spec name> target=github -->`, with no `task=`.
- A task that needs a person says so in its body.
- Limits: `rfc.body` under 48 KB, and `rfc.body` plus `plan` under 60,000 bytes.
