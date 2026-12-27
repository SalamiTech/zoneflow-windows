# Contributing to ZoneFlow for Windows

Thanks for helping! Bug reports, fixes and small focused improvements are all welcome.

## Reporting bugs

Open an issue on [zoneflow-releases](https://github.com/SalamiTech/zoneflow-releases/issues) with:

- your Windows version and ZoneFlow version (Settings → About)
- what you did, what you expected, and what happened
- a screenshot if it's visual

## Making changes

1. Fork and clone, then `make setup` and `make dev`.
2. Keep pull requests small and focused on one change. Open an issue first for anything large, so we can agree on the approach.
3. Run `make check` before pushing (TypeScript, sync merge checks, `cargo check`).
4. If you change sync behaviour, add a case to `scripts/check-sync.mjs`.

## Code style

- TypeScript strict mode; prefer small pure functions for logic you can test without the UI.
- State lives in Zustand stores (`src/stores`). Network and OS access lives in `src/services` or Rust commands.
- Secrets never go in `localStorage`. Use the `secret_*` commands (OS credential store).
- Match the existing theme tokens in `src/lib/theme.ts` rather than adding new colours.
- No new dependencies without a clear reason. A few lines of code usually beat a package.

## Commits

Write a short, imperative subject ("Fix tray tooltip after sleep") with an optional body explaining why.

By contributing you agree your contributions are licensed under the [MIT License](LICENSE).
