# AGENTS.md

A zero-dependency Node status line for Claude Code, shipped with a plugin
(`plugins/statusline-config`) that configures and installs it.

## Folder map

- `plugins/statusline-config/runtime/` - the status line itself (plain Node, no dependencies).
- `plugins/statusline-config/hooks/`, `test/`, `types/` - the plugin mod (TypeScript, no Node APIs).
- `test/` - runtime and installer tests. `tools/` - asset rendering. `docs/` - design docs and images.
- `.github/` - CI, issue and PR templates, check scripts. `.githooks/` - the pre-push hook.

## Before every push

Run `npm run check`. It runs the same checks as CI, and the pre-push hook runs it too. Never bypass it with `--no-verify`.
Run `npm run format` to fix formatting. Install with `npm install` to enable the hook.

Every rule a check enforces, and why, is in [docs/RULES.md](docs/RULES.md), the single source:
do not restate those rules elsewhere, and do not remove or relax one without the maintainer's approval.
Review-only rules: [CONTRIBUTING.md](CONTRIBUTING.md).
