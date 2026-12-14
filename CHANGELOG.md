# Changelog

All notable changes to this project are documented here. The format follows
[Keep a Changelog 1.1.0](https://keepachangelog.com/en/1.1.0/), and the project
aims to follow [Semantic Versioning](https://semver.org/spec/v2.0.0.html) once
versions are tagged.

## [Unreleased]

## [1.2.1] - 2026-12-14

### Changed

- The configurator's Project slot row and preview show the current project's own text instead of a fixed `10/100`, and the row shows the number of entries, `empty` or `invalid file`.
- Enter on the Project slot row opens a read-only view with the project's entries and how to set them; before, it did nothing.
- The plugin's skill is now `/statusline-config:statusline-help-skill` (was `/statusline-config:statusline`), so it is not mistaken for the `/statusline-config` settings screen. Ask it how to set something up and Claude makes the change for you.

## [1.2.0] - 2026-12-14

### Added

- Project slot module (off by default): shows the entries of the project's `.claude/statusline.json`, one segment each. `slot.js` (`set`, `clear`, `list`) writes the file and is safe to run from hooks.
- The plugin ships a `statusline` skill, so Claude can configure the status line and the project slot.

### Fixed

- Per-session state files no longer pile up in the temp folder. They go into one `claude-statusline` folder, pruned at most once a day to files from the last 7 days and at most 500 files; uninstall removes it. Files that older versions left in the temp folder are not removed.

## [1.1.2] - 2026-12-05

### Changed

- The configurator marks the selected row with a `›` in the theme's `suggestion` color and the whole row bold in the text color, so the selection is easier to see; the row text keeps the text color to meet WCAG AA contrast on the light theme.

## [1.1.1] - 2026-12-05

### Fixed

- Enter on the Account Alias row now moves the keyboard into the field: the account file is read after the key is answered, so typing no longer lands in the prompt.
- The Account detail preview shows the signed-in account's own name, plan and organization instead of the sample `Team` and `Acme`; a personal organization shows nothing, as on the status line.

## [1.1.0] - 2026-12-05

### Added

- The configurator checks the status line's health when it opens (not installed, pointing elsewhere, Node path missing, runtime files differing from the plugin's, an invalid config file, a second copy of the plugin) and shows the first problem; pressing `i` fixes the first four. Runtime files are compared by content, not by version.
- Config-driven modules: `~/.claude/statusline-config.json` (config file v2)
  sets order, enablement, mode and style per module; read on every render.
  v1 files are migrated automatically.
- `/statusline-config` plugin (`plugins/statusline-config`) with a Claude Code
  marketplace entry, for editing the config with a live preview.
- Cache hit rate for the latest turn and the whole session, using
  `prompt_cache` when Claude Code provides it, with a transcript-scan fallback
  (`cache-stats.js`).
- Plan quota module from `rate_limits` (5-hour, optionally 7-day, with reset
  countdown).
- `used` / `left` basis for context and quota; bar charsets (`block`, `shade`,
  `dot`, `parallelogram`, `braille`, `ascii`, `equals`); separator choices.
- `NO_COLOR` support; severity is also shown by markers (`!`, `!!`).
- Design tokens (colors and glyphs), [docs/DESIGN.md](docs/DESIGN.md) and the
  glyph audit [docs/GLYPHS.md](docs/GLYPHS.md).
- `npm run check`, the one command CI and the pre-push hook both run (JSON,
  no CJK, Prettier, ESLint with `off`/`error` rules only, tests, strict plugin
  validation).
- Test suites (`node --test`), GitHub Actions CI on Linux, macOS and Windows,
  `.gitattributes`, and community files (license, contributing, code of
  conduct, security policy).
- When Claude Code updates the plugin, the plugin updates the status line files at the start of the next session, without a message and without any network request. It never edits `settings.json`, never downgrades a newer install and skips the update while a second copy of the plugin is loaded.

### Changed

- Re-running the installers updates an already installed plugin
  (`claude plugin update`) instead of skipping it; a failure is reported with
  the manual command and does not stop the install.
- Uninstall restores or removes `statusLine` only while it still points at this
  status line, otherwise leaves it and says so, and deletes the settings backup
  so a later install backs up that day's settings.
- The installers uninstall any `statusline-config` plugin installed from another
  marketplace (for example before the repository was renamed), so
  `/statusline-config` is never registered twice; marketplaces are left alone.
- The old context-remaining segment is replaced by Plan quota; context is shown
  as a used-share bar relative to the auto-compact point.
- Installers (`install.sh`, `install.ps1`) are re-runnable and double as the
  update path. They copy every file listed in `runtime/manifest.json` and
  remove files an older layout left behind.
- **Node.js 22 or newer is required** (was 18). Node 18 and 20 are end of
  life. The minimum lives in `runtime/manifest.json`, and the installers
  refuse an older Node before changing anything.
- Code layout: the status line runtime lives in
  `plugins/statusline-config/runtime/` (entries plus `lib/` and
  `lib/modules/`), tests in `test/` and `plugins/statusline-config/test/`.
- Symbol style uses single-width glyphs that ship in default terminal fonts.
- The account module reads the account Claude Code itself is signed in to
  (`oauthAccount` in `.claude.json`), so claude-swap is no longer needed and
  `CLAUDE_SWAP_DIR` is gone. New options: mode `user`, `email`, `alias` or
  `display`; `extra` `off`, `plan` or `org`; an optional icon; and per-account
  aliases set in `/statusline-config`.

### Removed

- The GSD workflow segment and the emoji on the account segment.
- The `line` bar charset (old configs fall back to `block`).

### Fixed

- Cross-platform issues: git is invoked without a shell and hidden on Windows,
  absolute quoted paths in the Windows installer, LF scripts for WSL.

## Earlier

History before the config-driven rewrite, from `git log` (no tagged releases):

- Initial status bar configuration, font setup, and cross-platform setup scripts.
- Node.js statusline with accurate context calculation, plus a PostToolUse
  context-monitor hook and a Node-based installer.
- Clickable repository link on the directory name, reasoning-effort display,
  and display toggles.
- Opt-in account segment from claude-swap.
- Model segment opt-out; lean README and a fixed Windows installer.
