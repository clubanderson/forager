---
tags: [macos, hive, hivectl, relay, ci, signing]
---

# Hive on macOS: three traps for Forager

As of hive v6 (release v6.242.1, read 2026-12-16):

- **No macOS hivectl is published.** hivectl reaches contributors only as a Linux binary extracted from hive's container images (`bin/hivectl-bootstrap.sh`, `src/docs/hivectl.md`), and the hivecommons Homebrew tap has no hivectl formula. hivectl does build on darwin (hive's CI measures it), but a Mac user cannot install it without a terminal and a hive checkout. Forager on macOS needs hive to publish a signed macOS hivectl it can bundle; do not plan on a host hivectl being present.
- **Hive stages Claude Code's login from `~/.claude/.credentials.json`** into the contributor container (`src/docs/contributor-relay.md`, container credentials). Claude Code on macOS keeps its login in the macOS Keychain instead, so that file may not exist on a Mac and the container would start signed out. Verify on a real Mac before relying on Claude Code sign-in there.
- **GitHub-hosted arm64 macOS runners have no nested virtualization**, so Docker Desktop or podman machine cannot start the Linux VM the relay's container needs. Real-relay end-to-end tests cannot run on those runners; keep them on Linux and check the macOS flow by hand or on a Mac you control.

hivectl keeps profiles at `~/.config/hive` on macOS too (it ignores platform config dirs, `src/pkg/hivectl/profiles.go`), so shared state works the same once hivectl is present.
