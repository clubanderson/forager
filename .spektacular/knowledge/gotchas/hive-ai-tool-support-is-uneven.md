---
tags: [hive, relay, hivectl, ai-tools, codex, gemini, kiro, agy]
---

# Hive's support for AI tools other than Claude Code is uneven (hive v6)

The quota guard can read Claude, Codex, agy, Gemini and Kiro, which makes the five look equally supported. They are not, as read from hivecommons/hive branch v6 (2026-12-16):

- **Gemini CLI is not a relay backend.** `config/backends.conf` `KNOWN_BACKENDS` lists claude, codex, agy and kiro only, and `src/docs/contributor-relay.md` says Gemini "has no relay launch wiring". Gemini quota readings actually come from the agy CLI (`agy --print /usage`).
- **agy is Google Antigravity CLI**, not an alias for Gemini. It signs in inside the container; the host home is never read.
- **Kiro runs only in local mode on the host**, unconfined (`Justfile` refuses container mode), and its quota reading needs `KIRO_API_KEY`; a `kiro-cli login` alone gives no reading.
- **A Codex API-key login** reads as `auth_mode: api_key` with no windows, and the relay *admits* work with a metered-credits warning.
- **Login-expiry detection** (the relay's login hold) matches Claude Code's pane text only; Codex and headless Kiro have none. `relay-status.json` never names the backend or records a login hold, and no hivectl command reports any tool's sign-in state.
- **Model rules are hive-wide**: `/api/contribute/check` ignores the backend for the model allow-list; only effort is per backend (claude, codex, agy have vocabularies; kiro and gemini none).

What to do: do not assume a tool works in Forager because hive can read its quota. Forager must never run Kiro unconfined or admit unmeasured API-key work; each gap is a hive change, and Forager enables a tool only when hivectl advertises the matching capability (plan `20261216175747-d6fbd0fa-forager-more-ai-tools`).
