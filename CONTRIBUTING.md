# Contributing

Thanks for helping. This is a small project; keep changes small and focused.
By participating you agree to the [Code of Conduct](CODE_OF_CONDUCT.md).

## Development

Node 22 or newer, for both using and developing. The runtime is
**zero-dependency**; `npm install` only adds dev tools (Prettier, ESLint) and
enables the pre-push hook.

```bash
git clone https://github.com/ClydeShen/claude-code-statusline
cd claude-code-statusline
npm install            # installs dev tools and enables the pre-push hook
npm run check          # every check CI runs; run before every push
npm run format         # fix formatting
```

`npm run check` runs every check, the same one CI and the pre-push hook run; the
`commit-msg` hook checks the commit message. Never push with `--no-verify`.
The plugin checks need the `claude` CLI on your PATH. Each check, the tool behind it
and the reason it exists are listed once in [docs/RULES.md](docs/RULES.md).

Run manual checks against a throwaway config dir and without ambient settings,
so your real `~/.claude` and shell env do not leak into results:

```bash
export CLAUDE_CONFIG_DIR="$(mktemp -d)"
unset $(env | grep -o '^CLAUDE_STATUSLINE_[A-Z_]*')
echo '{"model":{"display_name":"Opus"}}' | node plugins/statusline-config/runtime/statusline.js
```

(PowerShell: set `$env:CLAUDE_CONFIG_DIR` to a temp folder and
`Remove-Item Env:CLAUDE_STATUSLINE_*`.)

To try the configurator from your clone, start a session with `claude --plugin-dir plugins/statusline-config`. If the published plugin is also installed, disable it first (`claude plugin disable statusline-config@claude-code-statusline`) and enable it again afterwards, so only one copy is loaded. While your copy is the only one loaded, it updates your installed status line files to the clone's runtime at session start, as a plugin update would.

## Making changes

What a program checks is in [docs/RULES.md](docs/RULES.md). These rules are checked in review:

- **Design first.** For any visual or behaviour change, edit
  [docs/DESIGN.md](docs/DESIGN.md) first, then the code and tests to match.
- **Trust contract.** Untrusted input (stdin JSON, config files, environment,
  child-process output) is validated once, at the boundary, and normalized to a
  known shape. Code behind the boundary trusts that shape and does not
  re-check it. The boundary never throws: bad input falls back to defaults.
- **A new rule is a check.** If a review comment would repeat, turn it into a
  lint rule or a test (reuse an existing lint rule before writing one) and add it to
  [docs/RULES.md](docs/RULES.md).
- **Changelog.** Update [CHANGELOG.md](CHANGELOG.md) under `Unreleased` for
  user-visible changes.
- **Version bump.** A push that changes `plugins/statusline-config/` for users
  raises `version` in `plugin.json` and `package.json` and moves `Unreleased`
  into a release section. Without it, `claude plugin update` reports the plugin
  as already up to date and users keep the old code.

## Writing style

Text lives on three surfaces, each with one job. Do not copy sentences between
them.

| Surface        | Job                                                                       | Precision                                            |
| -------------- | ------------------------------------------------------------------------- | ---------------------------------------------------- |
| `docs/`        | Specify: values, thresholds, schemas, algorithms                          | Exact                                                |
| `README.md`    | Explain and instruct: install, what each module tells you, configure, FAQ | Accurate, rounded; links to `docs/` for exact values |
| Gallery images | Make one idea click per image                                             | Concept only: no thresholds, flags or file names     |

Plain, direct prose; no emoji outside the product's own emoji style.

## Images

Everything in `docs/assets/` is generated. Edit `tools/render-assets/render-assets.js` or the
image copy in `tools/render-assets/gallery.json`, then run `node tools/render-assets/render-assets.js`
(needs a headless Edge, Chrome or Chromium, or `CHROME_BIN`). Commit the
regenerated WebP and PNG files with your change. `--svg <dir>` writes the SVG sources
to a folder of your choice for inspection; they are not committed. Details:
[docs/DESIGN.md](docs/DESIGN.md#721-asset-rendering).

## Commits and pull requests

Open a PR against `master`; CI (`test` workflow) must pass on Linux, macOS and Windows.
The PR template checklist lists the rest.

Bugs and ideas: open an issue. Security problems: see
[SECURITY.md](SECURITY.md).
