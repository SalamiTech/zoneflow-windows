# ZoneFlow for Windows

**A free focus app for Windows: focus timer, tasks, Focus Score and Focus Rooms, synced with ZoneFlow on macOS.**

[Download the beta](https://github.com/SalamiTech/zoneflow-releases/releases/tag/v1.0.0-windows) ·
[Website](https://zoneflow.co) ·
[Report a bug](https://github.com/SalamiTech/zoneflow-releases/issues) ·
[Contributing](CONTRIBUTING.md)

ZoneFlow is a focus system, not just a Pomodoro timer. This repository is the Windows app, built with
[Tauri 2](https://tauri.app) (Rust) and React. It shares accounts and data with the native macOS app,
so you can start on one machine and pick up on another.

> **Status: beta.** The installer isn't code-signed yet, so Windows SmartScreen will warn on first
> install — click **More info → Run anyway**. The app updates itself after that.

## Features

- **Focus timer** — focus / break / long-break cycle, presets (Classic 25/5, Deep Work 50/10, Sprint 15/3, Extended 45/10) or custom durations, auto-start options, accurate across sleep and restarts
- **System tray** — countdown in the tray, quick controls and quick-add from the tray popover
- **Tasks and workspaces** — colour-coded workspaces, tasks and ideas; works fully offline without an account
- **Quick Capture** — jot an idea mid-session with <kbd>Ctrl</kbd>+<kbd>Shift</kbd>+<kbd>C</kbd>
- **Focus Score** — a 0–100 score from completion, consistency, quality, streaks and breaks, with trends and tips
- **Badges and challenges** — 24 badges, plus daily and weekly challenges
- **Stats** — weekly chart, daily breakdown and streaks, consistent across devices when signed in
- **Focus Rooms** — create or join a room with a code and focus with friends on a synced timer
- **Account sync** — tasks, workspaces, ideas, alerts and timer settings sync with ZoneFlow on macOS; offline changes upload later
- **Integrations** — Spotify (now playing, auto-play on focus), Discord Rich Presence, Notion, GitHub and Linear focus logs, calendar
- **Ambient sounds** — eight generated soundscapes (rain, forest, ocean, coffee shop, noise colours)
- **Privacy** — API tokens are stored in Windows Credential Manager, never in plain files

### Keyboard shortcuts

| Shortcut | Action |
|---|---|
| <kbd>Space</kbd> | Start / pause the timer |
| <kbd>Ctrl</kbd>+<kbd>1</kbd>–<kbd>6</kbd> | Switch views |
| <kbd>Ctrl</kbd>+<kbd>N</kbd> | New task |
| <kbd>Ctrl</kbd>+<kbd>Shift</kbd>+<kbd>C</kbd> | Quick Capture |

## Install

Download **ZoneFlow-Windows-Setup.exe** from the
[latest Windows release](https://github.com/SalamiTech/zoneflow-releases/releases/tag/v1.0.0-windows) and run it.
Windows 10 or 11, 64-bit.

## Development

### Prerequisites

- [Node.js](https://nodejs.org) 22.18+ and [Rust](https://rustup.rs) (stable)
- On Windows: the [Tauri prerequisites](https://tauri.app/start/prerequisites/) (WebView2, MSVC build tools)

### Run it

```bash
make setup   # npm ci
make dev     # run the app with hot reload
make check   # TypeScript, sync merge checks, cargo check
make build   # build the NSIS installer (on Windows)
```

You can also develop the UI on macOS or Linux with `make dev`. Windows-only code (such as Discord IPC) is
compiled only on Windows with `#[cfg(target_os = "windows")]`.

### Backend

The app talks to ZoneFlow's hosted [Supabase](https://supabase.com) project out of the box. You can
sign up with your own account to develop against it. Row-level security limits every user to their own data, and the
anon key in `src/lib/constants.ts` is public by design. To use your own Supabase project instead,
copy `.env.example` to `.env.local` and set `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`.

Sync works like this (see `src/services/sync.ts` and `src/services/syncMerge.ts`):

- Records are local-first, each with a client-generated UUID.
- Changes are pushed as upserts, and deletions as soft deletes.
- The server stamps `updated_at`; clients pull rows changed since a stored cursor.
- If a record has unpushed local changes, the local copy wins.
- Completed sessions go through a local outbox and are inserted idempotently. The server then derives daily stats from them.

### Project structure

```
src/
  components/   UI by feature: timer, tasks, ideas, stats, focus-score, rooms, settings, tray, integrations
  stores/       Zustand stores (timer, tasks, stats, rooms, auth, settings, alerts, focus shield)
  services/     Supabase client, sync, Spotify, Discord, Notion, GitHub/Linear, calendar, export, secrets
  lib/          Constants (presets, badges, backend config) and theme
  types/        Shared TypeScript types
src-tauri/
  src/lib.rs    Tray, secrets (OS keyring), Discord IPC, deep links, updater, autostart
scripts/
  check-sync.mjs  Runnable checks for the sync merge rules
```

### Releasing

Releases are built by `.github/workflows/release-windows.yml` on a `v<version>-windows` tag. It signs
the update artifacts and publishes to
[zoneflow-releases](https://github.com/SalamiTech/zoneflow-releases). You can also cross-compile from
macOS with `make build-cross`; see the comment in the `Makefile` for the toolchain.

## Tech stack

Tauri 2 (Rust) · React 19 · TypeScript · Tailwind CSS 4 · Vite · Zustand · Supabase · Recharts · Lucide

## Related

- [ZoneFlow releases](https://github.com/SalamiTech/zoneflow-releases): downloads, release notes and the user guide
- [zoneflow.co](https://zoneflow.co): website

## License

[MIT](LICENSE) © SalamiTech
