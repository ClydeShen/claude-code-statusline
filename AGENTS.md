# AGENTS.md

A zero-dependency Node status line for Claude Code, shipped with a plugin
(`plugins/statusline-config`) that configures and installs it.

## Folder map

- `plugins/statusline-config/runtime/` - the status line itself (plain Node, no dependencies).
- `plugins/statusline-config/hooks/`, `test/`, `types/` - the plugin mod (TypeScript, no Node APIs).
- `test/` - runtime and installer tests. `tools/` - asset rendering. `docs/` - design docs and images.
- `.github/` - CI, issue and PR templates, check scripts. `.githooks/` - the pre-push hook.

## Before every push

Run `npm run check`. It runs the same checks as CI (no CJK, names, prose, links, format, lint, tests,
plugin validation), and the pre-push hook runs it too. Never bypass it with `--no-verify`.
Run `npm run format` to fix formatting. Install with `npm install` to enable the hook.

Everything committed is English only. Code has no comments; lint rules are `off` or `error`.

Rules and conventions: see [CONTRIBUTING.md](CONTRIBUTING.md).
