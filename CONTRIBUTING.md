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

`npm run check` runs no-CJK, shell comments, names, prose, links, format, lint (which also parses every JSON file), tests and plugin validation.
CI and the pre-push hook only call these npm scripts; the `commit-msg` hook checks the commit message. Never push with `--no-verify`.
The plugin checks need the `claude` CLI on your PATH.

Dev tools (all pinned in `package.json`):

- **Prettier**: formatting.
- **ESLint** with `@eslint/js`, `typescript-eslint`, `globals`: code rules.
- **`eslint-plugin-import-x`**: runtime dependency and layer boundaries.
- **`@eslint/json`**: every JSON file parses and has no duplicate keys.
- **ls-lint**: kebab-case file and folder names.
- **remark** with `remark-validate-links`: local markdown links and headings resolve.
- **commitlint** with `@commitlint/config-conventional`: conventional commit messages.
- **TypeScript**: type information for `typescript-eslint`.

Run manual checks against a throwaway config dir and without ambient settings,
so your real `~/.claude` and shell env do not leak into results:

```bash
export CLAUDE_CONFIG_DIR="$(mktemp -d)"
unset $(env | grep -o '^CLAUDE_STATUSLINE_[A-Z_]*')
echo '{"model":{"display_name":"Opus"}}' | node plugins/statusline-config/runtime/statusline.js
```

(PowerShell: set `$env:CLAUDE_CONFIG_DIR` to a temp folder and
`Remove-Item Env:CLAUDE_STATUSLINE_*`.)

## Making changes

Every rule below is enforced by the named check, except the two marked "review".

- **Design first** (review). For any visual or behaviour change, edit
  [docs/DESIGN.md](docs/DESIGN.md) first, then the code and tests to match.
- **Cross-platform.** DESIGN.md section 7. No shell in child processes:
  `no-restricted-syntax` (no `exec`, no `shell: true`). Platform differences: the OS matrix in CI.
- **Glyphs.** `symbol` style uses only glyphs from [docs/GLYPHS.md](docs/GLYPHS.md), and the
  `text` style is 7-bit ASCII: `test/repo/glyph-audit.test.js`.
- **No runtime dependencies, no build step:** `import-x/no-extraneous-dependencies`
  in the runtime and `test/repo/package-contract.test.js`.
- **Line endings** are set by `.gitattributes` and Prettier; do not override them.
- **Names.** A folder is a role; file and folder names are kebab-case:
  `npm run check:names` (ls-lint).
- **Docs.** Links resolve: `npm run check:links` (remark-validate-links). Plain punctuation, no em dashes, straight
  quotes: `npm run check:prose`.
- **Commits** are conventional (`feat:`, `fix:`, `docs:`, `test:`, `refactor:`, `style:`,
  `chore:`): commitlint in the `commit-msg` hook.
- **Changelog** (review). Update [CHANGELOG.md](CHANGELOG.md) under `Unreleased` for
  user-visible changes.

## Code rules

- **Trust contract.** Untrusted input (stdin JSON, config files, environment,
  child-process output) is validated once, at the boundary, and normalized to a
  known shape. Code behind the boundary trusts that shape and does not
  re-check it. The boundary never throws: bad input falls back to defaults.
- **No comments.** Code has no comments; shebang lines are not comments.
  `local/no-comments` and `npm run check:shell-comments` enforce it, and
  `eslint-disable` directives are not allowed (`noInlineConfig`). Put the explanation in
  [docs/DESIGN.md](docs/DESIGN.md) (design and contracts), a test name (test
  intent), a well-named function or constant, or a lint rule or test for anything
  that must not regress.
- **Lint severities.** Every ESLint rule is `off` or `error`, never `warn`:
  `npm run check:lint`. `no-control-regex` is off because the status line emits
  ANSI escape sequences.
- **Code style** is the Prettier config, applied by `npm run format`:
  `npm run check:format`.
- **Dependency boundaries** inside the runtime (`lib/` never requires the entry points; modules
  require neither `render.js` nor each other): `import-x/no-restricted-paths`.
- **JSON.parse** appears only in the boundary files listed in `eslint.config.js`: `no-restricted-syntax`.
- **Plugin.** The mod has no Node: `no-restricted-globals`. `$` is passed only to top-level
  `function` declarations: `npm run check:plugin`. An atom is declared in the file that reads it: also `npm run check:plugin`.

## Language

All repository content is **English only**: code, comments, docs, commit
messages, issue and PR templates, and any text inside images. CI rejects CJK
text with `npm run no-cjk`.

## Writing style

Text lives on three surfaces, each with one job. Do not copy sentences between
them.

| Surface        | Job                                                                       | Precision                                            |
| -------------- | ------------------------------------------------------------------------- | ---------------------------------------------------- |
| `docs/`        | Specify: values, thresholds, schemas, algorithms                          | Exact                                                |
| `README.md`    | Explain and instruct: install, what each module tells you, configure, FAQ | Accurate, rounded; links to `docs/` for exact values |
| Gallery images | Make one idea click per image                                             | Concept only: no thresholds, flags or file names     |

Plain, direct prose (`npm run check:prose`); no emoji outside the product's own emoji style.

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
