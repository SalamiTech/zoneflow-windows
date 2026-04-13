# ZoneFlow for Windows

Focus timer for deep work — built with Tauri 2.0.

ZoneFlow helps you stay in the zone with Pomodoro-style focus sessions, task management, focus scoring, collaborative focus rooms, and integrations with Spotify, Discord, and more.

This is the Windows version of [ZoneFlow](https://zoneflow.co), sharing the same Supabase backend and user accounts as the macOS and iOS apps.

## Features

- **Timer** — Focus / Break / Long Break cycle with 4 presets (Classic, Deep Work, Sprint, Extended) and custom durations
- **Tasks** — Create, complete, and organize tasks by workspace
- **Ideas** — Quick Capture during focus sessions, convert to tasks later
- **Statistics** — Weekly chart, daily breakdown, streaks, totals
- **Focus Score** — Weighted 0–100 score (completion, consistency, quality, streak, breaks) with trend detection and personalized tips
- **Badges** — 24 achievements across 5 categories (milestones, streaks, time, quality, special)
- **Challenges** — 3 daily + 2 weekly challenges, auto-refreshing
- **Focus Rooms** — Create/join rooms with codes, real-time timer sync via Supabase Realtime, member list
- **Auth & Sync** — Email/password sign in, cloud sync across macOS, iOS, and Windows
- **Spotify** — OAuth connect, Now Playing widget, auto-play on focus / auto-pause on break, playlist picker with curated focus playlists
- **Discord** — Rich Presence showing timer state via Windows named pipe IPC
- **Ambient Sounds** — 8 procedural soundscapes (rain, thunder, coffee shop, forest, ocean, white/brown/pink noise) via Web Audio API
- **System Tray** — Timer countdown in tooltip, show/quit menu
- **Notifications** — Windows toast notifications on session complete
- **Auto-start** — Optional launch on login
- **Keyboard Shortcuts** — Space (play/pause), Escape (reset), Ctrl+1–6 (navigate), Ctrl+Shift+C (quick capture)

## Tech Stack

| Layer | Technology |
|-------|------------|
| Framework | [Tauri 2.0](https://tauri.app) |
| Backend | Rust |
| Frontend | React 19 + TypeScript |
| Styling | Tailwind CSS v4 |
| Bundler | Vite 7 |
| State | Zustand |
| Database | Supabase (PostgreSQL + Realtime + Auth) |
| Charts | Recharts |
| Icons | Lucide React |

## Prerequisites

- [Node.js](https://nodejs.org) >= 20
- [Rust](https://rustup.rs) (stable)
- Windows 10/11 (for building the installer)

## Development

```bash
# Install dependencies
npm install

# Run in dev mode (opens app with hot reload)
npm run tauri dev
```

## Build

```bash
# Build Windows installer (MSI + NSIS)
npm run tauri build
```

Installers will be at:
- `src-tauri/target/release/bundle/msi/ZoneFlow_1.0.0_x64_en-US.msi`
- `src-tauri/target/release/bundle/nsis/ZoneFlow_1.0.0_x64-setup.exe`

## CI/CD

Push a version tag to trigger the GitHub Actions build:

```bash
git tag v1.0.0
git push origin v1.0.0
```

The workflow at `.github/workflows/build.yml` builds on `windows-latest` and creates a draft GitHub Release with the installer attached.

## Project Structure

```
src/
  components/
    auth/           Auth modal (sign in / sign up)
    focus-score/    Focus Score dashboard + Badges grid
    ideas/          Ideas list + Quick Capture overlay
    integrations/   Spotify widget, Ambient sounds, Discord presence
    layout/         Sidebar + App layout shell
    rooms/          Focus Rooms lobby + live room view
    settings/       Settings page (timer, sound, integrations, system)
    stats/          Statistics with weekly bar chart
    tasks/          Task list with workspace filtering
    timer/          Timer ring, controls, preset picker
  lib/
    constants.ts    Supabase config, presets, badges, challenges, sounds
    theme.ts        Color palette matching macOS Theme.swift
  services/
    deeplink.ts     zoneflow:// protocol handler (Spotify OAuth callback)
    discord.ts      Discord Rich Presence via Tauri commands
    github-linear.ts  GitHub/Linear focus time logging
    notion.ts       Notion API integration
    spotify.ts      Spotify Web API (OAuth, Now Playing, playlists)
    supabase.ts     Supabase client
  stores/
    appStore.ts     Navigation, sidebar, quick capture state
    authStore.ts    Supabase auth + profile
    roomStore.ts    Focus Rooms + Realtime subscriptions
    settingsStore.ts  Persisted app settings
    statsStore.ts   Daily stats, focus score, badges, challenges
    taskStore.ts    Tasks, ideas, workspaces
    timerStore.ts   Timer state machine (focus/break/longBreak cycle)
  types/
    index.ts        All TypeScript type definitions
src-tauri/
  src/
    lib.rs          System tray, Discord IPC, deep link handler
    main.rs         Entry point
```

## Design

Matches the macOS app's dark theme:

| Token | Value |
|-------|-------|
| Background | `#07090F` |
| Surface | `#0D1117` |
| Surface Light | `#161B22` |
| Accent (Focus) | `#4F8CFF` |
| Break | `#40FFB0` |
| Long Break | `#C77DFF` |
| Warning | `#FFD93D` |
| Danger | `#FF6B6B` |

Timer uses monospaced font. Sidebar layout with main content + info panel on the timer page.

## Supabase Backend

Connects to the shared Supabase project at `aexkudlfzcinlvrpzgmn.supabase.co`. Same database tables used by macOS and iOS:

`profiles` · `workspaces` · `tasks` · `focus_sessions` · `daily_stats` · `focus_rooms` · `room_members`

Edge functions: `group-session`, `push-notify`

## Related

- [ZoneFlow macOS/iOS](https://github.com/SalamiTech/zoneflow) — Native Swift app
- [ZoneFlow Website](https://github.com/SalamiTech/zoneflow-website) — Landing page at [zoneflow.co](https://zoneflow.co)

## License

MIT
