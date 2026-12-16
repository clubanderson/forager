---
tags: [windows, hive, hivectl, relay, ci, signing]
---

# Hive on Windows: four traps for Forager

As of hive v6 (release v6.242.1, read 2026-12-16):

- **hivectl does not build for Windows.** The profile lock uses `syscall.Flock` (`src/pkg/hivectl/profiles_lock.go`) and native relays are signalled with `syscall.Kill`/`SIGUSR1` (`src/pkg/hivectl/relay_control.go`). Container-mode relays are already signalled through `docker|podman kill --signal`, which works from Windows against Docker Desktop or Podman, so the port is bounded, but no Windows hivectl is published. Forager must bundle a signed Windows hivectl from hive's releases once hive ships one.
- **hive protects its secrets only with POSIX modes.** `profiles.yml`, `contributor.env` and `gh-auth.env` are written 0600 in a 0700 directory (`src/pkg/hivectl/profiles.go`); NTFS ignores those modes, so a Windows hivectl must set owner-only ACLs. Do not assume the token files are private on Windows until it does.
- **The relay launcher is a bash `just` recipe** (`just contribute-hive`), and hive supports Windows only through WSL2 today. krun microVM isolation is unavailable under WSL2 without nested virtualization, so Windows relays run in Docker Desktop's or Podman's ordinary container isolation.
- **GitHub-hosted Windows runners cannot run Linux containers** (no WSL2 or nested virtualization), so real-relay end-to-end tests on Windows need a self-hosted runner with nested virtualization; hosted runners suit unit and WebView2 interface tests only.

hivectl keeps profiles at `~/.config/hive` (`%USERPROFILE%\.config\hive`) on Windows too, since it builds the path from the home directory (`src/pkg/hivectl/profiles.go`).
