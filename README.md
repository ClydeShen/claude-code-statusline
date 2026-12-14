# Claude Code Status Line

A zero-dependency Node.js status line for Claude Code that shows how full your context is, whether the prompt cache is hitting, and when your 5-hour plan limit resets. The folder name is a link: Ctrl+click (Cmd+click on macOS) opens the repo in your browser.

[![test](https://github.com/ClydeShen/claude-code-statusline/actions/workflows/test.yml/badge.svg)](https://github.com/ClydeShen/claude-code-statusline/actions/workflows/test.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](./LICENSE)
![Platforms: Windows, macOS, Linux, WSL](https://img.shields.io/badge/platforms-Windows%20%7C%20macOS%20%7C%20Linux%20%7C%20WSL-blue)
![Node.js 22+](https://img.shields.io/badge/node-%3E%3D22-brightgreen)

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/assets/hero-dark.webp">
  <source media="(prefers-color-scheme: light)" srcset="docs/assets/hero-light.webp">
  <img alt="A terminal showing a single colored status line with model, folder, branch, context bar, cache hit rate and plan quota." src="docs/assets/hero-dark.webp">
</picture>

```
[Opus - high] ¦ ▸ my-project ¦ ◦ main ¦ [⣿⣿⣿⣿⣦⣀⣀⣀⣀⣀] 46% ¦ ◊ 98% Σ95% ¦ ▴ 38% ▾1h12m
```

**macOS, Linux, WSL:**

```bash
curl -fsSL https://raw.githubusercontent.com/ClydeShen/claude-code-statusline/master/install.sh | bash
```

**Windows (PowerShell):**

```powershell
irm https://raw.githubusercontent.com/ClydeShen/claude-code-statusline/master/install.ps1 | iex
```

Restart Claude Code afterwards. Both installers need Node.js 22 or newer.

---

## Install the Claude Code status line

| Platform                      | Command                                      |
| ----------------------------- | -------------------------------------------- |
| macOS, Linux, WSL             | the `curl` line above                        |
| Windows (PowerShell 5.1 or 7) | the `irm` line above, no admin rights needed |
| Inside Claude Code            | the plugin route below                       |

![Two terminal panes, one running a bash install command and one a PowerShell command, each ending with a rendered status line.](docs/assets/gallery/09-install.webp)

The installer copies the runtime files listed in `plugins/statusline-config/runtime/manifest.json` to `~/.claude/statusline/`, backs up `settings.json` once, points `statusLine` at the script, adds a context-warning hook, and installs the `/statusline-config` plugin if the `claude` CLI is on your PATH.

Running Claude Code inside WSL? Run the bash command inside WSL. A Windows-side install does not apply there.

**Plugin route.** Inside Claude Code, add the marketplace and install the plugin. Then run `/statusline-config`; it offers to install the status line itself when it is missing.

```
/plugin marketplace add ClydeShen/claude-code-statusline
/plugin install statusline-config@claude-code-statusline
```

From a local clone, the terminal equivalent is:

```bash
claude plugin marketplace add ./
claude plugin install statusline-config@claude-code-statusline
```

<details>
<summary>Installer options, environment variables and uninstall</summary>

Flags for `install.sh` (after `bash -s --`) and `install.ps1` (from a clone):

| bash                    | PowerShell             | Effect                                                                           |
| ----------------------- | ---------------------- | -------------------------------------------------------------------------------- |
| `--no-plugin`           | `-NoPlugin`            | Skip the plugin step.                                                            |
| `--ref <tag or branch>` | `-Ref <tag or branch>` | Install that git ref instead of `master`.                                        |
| `--uninstall`           | `-Uninstall`           | Restore your previous `statusLine`, remove the hook, the scripts and the backup. |
| `--purge`               | `-Purge`               | Uninstall and also delete `statusline-config.json`.                              |

`iex` cannot take arguments, so PowerShell also reads `$env:STATUSLINE_REF`, `$env:STATUSLINE_NO_PLUGIN`, `$env:STATUSLINE_UNINSTALL` and `$env:STATUSLINE_PURGE`. The bash installer reads the same variables. `CLAUDE_CONFIG_DIR` moves the config directory away from `~/.claude`.

Example, pinning a release without the plugin:

```bash
curl -fsSL https://raw.githubusercontent.com/ClydeShen/claude-code-statusline/master/install.sh | bash -s -- --ref <tag> --no-plugin
```

Uninstall:

```bash
curl -fsSL https://raw.githubusercontent.com/ClydeShen/claude-code-statusline/master/install.sh | bash -s -- --uninstall
```

```powershell
$env:STATUSLINE_UNINSTALL = '1'; irm https://raw.githubusercontent.com/ClydeShen/claude-code-statusline/master/install.ps1 | iex
```

`--uninstall` / `-Uninstall` is the full removal. It restores your previous `statusLine` only while it still points at this status line (if you set another one since, it is left alone and the installer says so), removes the hook and the scripts, and deletes the backup. Then remove the configurator inside Claude Code with `/plugin uninstall statusline-config@claude-code-statusline`. That command removes only the configurator: the status line keeps running until you run the uninstaller. Install steps are specified in [docs/DESIGN.md](docs/DESIGN.md) section 7.2.

</details>

### Update

Re-run the same install command. It updates the status line files and, if the plugin is already installed, updates the plugin too. If the plugin update fails, the installer prints the command to run. To update only the plugin, run `claude plugin update statusline-config@claude-code-statusline`. Restart Claude Code after a plugin update for it to take effect.

When Claude Code updates the plugin on its own, the plugin also updates the status line files at the start of the next session, without a message. Neither the plugin nor the status line checks the network for updates.

---

## What the status line shows

Each module is one segment. Enabled modules are joined by a separator, and a module with nothing to show leaves no gap.

![A terminal with one status line showing the model, folder, branch, a context bar, cache hit rates and plan quota.](docs/assets/gallery/01-overview.webp)

```
[Opus - high] ¦ ▸ my-project ¦ ◦ main ¦ [▰▰▰▰▱▱▱▱▱▱] 46% ¦ ◊ 98% Σ95% ¦ ▴ 38% ▾1h12m
```

| Module         | Example            | What it tells you                                                                                                             | Data source                                    |
| -------------- | ------------------ | ----------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------- |
| Model          | `[Opus - high]`    | Active model, plus reasoning effort when the model reports one                                                                | `model`                                        |
| Directory      | `▸ my-project`     | Current folder; Ctrl+click or Cmd+click opens the git remote, where the terminal supports links                               | `workspace`                                    |
| Git branch     | `◦ main`           | Checked-out branch; hidden outside a repository                                                                               | local `git`                                    |
| Context        | `[████░░░░░░] 46%` | Context window used, measured against the auto-compact point                                                                  | `context_window`                               |
| Cache hit rate | `◊ 98% Σ95%`       | Share of input tokens served from the prompt cache: latest turn, then whole session (`Σ`)                                     | `context_window.current_usage`, `prompt_cache` |
| Plan quota     | `▴ 38% ▾1h12m`     | Rolling 5-hour plan limit used, and time until it resets                                                                      | `rate_limits`                                  |
| Account        | `clyde`            | Signed-in Claude account: name, email, alias or profile name, optionally with plan or organization; off by default            | `oauthAccount` in `.claude.json`               |
| Project slot   | `10/100`           | Whatever the current project wants to show; off by default (see [Show your project's own text](#show-your-projects-own-text)) | `.claude/statusline.json` in the project       |

Exact fields, thresholds and fallbacks are in [docs/DESIGN.md](docs/DESIGN.md) sections 3 and 4.

Color is never the only signal. A segment turns orange and gets a `!` as it gets worse, then red with `!!`, and an unknown value shows as `--`.

---

## Why track cache hit rate, quota and context

**Cache hit rate is a cost and speed signal.** When most input tokens come from the prompt cache, replies are cheaper and faster. A drop usually means something invalidated the cache, and you see it on the next line instead of on the bill.

![Status line cache readings of 98% for the latest turn and 95% for the session, next to a low-reuse example with a warning mark.](docs/assets/gallery/02-cache.webp)

```
◊ 98% Σ95%
◊ 42%! Σ91%
```

**The 5-hour quota removes surprise cutoffs.** Pro, Max and Ultra plans cap usage in a rolling five-hour window. The segment shows how much you have spent and how long until it resets, so you can pace a long task instead of hitting the wall in the middle of it.

![Three status lines showing plan quota as a percentage used, with a countdown to reset and a weekly figure.](docs/assets/gallery/03-quota.webp)

```
▴ 38% ▾1h12m
▴ 38% ▾1h12m 7d 12%
▴ 62% left ▾1h12m
```

**Context used tells you when compaction is near.** The bar fills toward the auto-compact point, turns orange, then red with `!!` as it gets close. That gives you time to wrap up or run `/compact` on your terms. A bundled hook also adds a warning for Claude itself when context runs low.

![Three context bars at rising fill levels, changing from green to orange to red and gaining warning marks.](docs/assets/gallery/04-context.webp)

```
[⣿⣿⣿⣦⣀⣀⣀⣀⣀⣀] 36%
[⣿⣿⣿⣿⣿⣿⣿⣀⣀⣀] 70%!
[⣿⣿⣿⣿⣿⣿⣿⣿⣦⣀] 86%!!
```

---

## Configure the Claude Code status line

Run `/statusline-config` (from the `statusline-config` plugin) to change modules with live preview. Everything saves as you go. Claude Code reruns the status line on its own schedule, so a change shows up the next time it does, usually after the next reply.

![A terminal panel listing status line modules with checkboxes, and a live preview of the line above the list.](docs/assets/gallery/07-configure.webp)

| Key         | Action                                                                    |
| ----------- | ------------------------------------------------------------------------- |
| up, down    | Move between modules                                                      |
| space       | Show or hide the module                                                   |
| left, right | Move the module earlier or later                                          |
| tab         | Next mode of the module                                                   |
| enter       | Open the module's detail view                                             |
| `s`         | Cycle symbol, emoji and text for every module                             |
| `d`         | Cycle the separator                                                       |
| `r` twice   | Restore defaults                                                          |
| `i`         | Install or repair the status line when the configurator reports a problem |
| esc         | Close                                                                     |

![A detail screen for the plan quota module with options for the number basis, bar look and display mode.](docs/assets/gallery/08-details.webp)

In a detail view, up and down pick a field, left, right or tab change it, and esc goes back to the list. The Account detail view also has an Alias row: press enter, type a name for the signed-in account, and press enter to save it. Its preview uses your own account's name, plan and organization.

The configurator edits a plain JSON file. You can edit it by hand too; changes apply on the next refresh, with no restart.

```
~/.claude/statusline-config.json      # or $CLAUDE_CONFIG_DIR/statusline-config.json
```

```json
{
  "version": 2,
  "style": "symbol",
  "modules": [
    { "id": "context", "enabled": true, "mode": "bar", "basis": "used", "bar": "block" },
    { "id": "quota", "enabled": true, "mode": "5h+reset", "basis": "left" }
  ]
}
```

Array order is display order. `basis` is `used` or `left`, and severity colors always follow the used share, so they mean the same either way. The full schema, every mode and the migration from older files are in [docs/DESIGN.md](docs/DESIGN.md) section 6.

### Show your project's own text

The Project slot module shows text that the current project writes, such as task progress, the target environment or a build result. Turn it on once in `/statusline-config`, and every project can fill it. Press enter on its row there to see the current project's entries and the command that sets them.

A project fills it with `slot.js`, installed next to the status line:

```bash
node ~/.claude/statusline/slot.js set message "10/100" --color ok
node ~/.claude/statusline/slot.js set env staging --color warn --link https://ci.example.com
node ~/.claude/statusline/slot.js clear message
node ~/.claude/statusline/slot.js --help
```

It writes `.claude/statusline.json` in the project root, one segment per name, in order. The name (`message` and `env` here) is any name you choose; it identifies the entry and is not shown. The text stays until the project changes or clears it. To update it automatically, call your own script or `slot.js` from hooks in the project's `.claude/settings.local.json` (or `.claude/settings.json` to share them with the team). Leave `statusLine` alone.

```json
{
  "hooks": {
    "Stop": [
      {
        "hooks": [
          {
            "type": "command",
            "command": "node ~/.claude/statusline/slot.js set message \"$(node \"$CLAUDE_PROJECT_DIR/scripts/progress.js\")\""
          }
        ]
      }
    ]
  }
}
```

Here `scripts/progress.js` stands for any script of yours that prints the text. `Stop` runs after the reply, so the new text can show up one refresh later; use `UserPromptSubmit` to write it before the reply. Colors are `muted`, `ok`, `notice`, `warn` and `error`. The file format is in [docs/DESIGN.md](docs/DESIGN.md) section 4.5.

If the text changes often, add `.claude/statusline.json` to the project's `.gitignore`. Commit the file only when its text is fixed and meant for the whole team.

<details>
<summary>Environment variables</summary>

| Variable                      | Effect                                                                                       |
| ----------------------------- | -------------------------------------------------------------------------------------------- |
| `NO_COLOR`                    | Any non-empty value removes every color code. Markers like `!` keep the line readable.       |
| `CLAUDE_CONFIG_DIR`           | Where Claude Code and this tool keep their files. Defaults to `~/.claude`.                   |
| `CLAUDE_STATUSLINE_MODEL`     | `0` hides the model module. Used only when no config file exists.                            |
| `CLAUDE_STATUSLINE_ASCII_BAR` | `0` switches the context module to a plain percentage. Used only when no config file exists. |
| `CLAUDE_STATUSLINE_ACCOUNT`   | `1` enables the account module. Used only when no config file exists.                        |

When the config file exists, it wins over the `CLAUDE_STATUSLINE_*` toggles.

</details>

---

## Status line styles, bar characters and fonts

Three styles draw the same data. Pick one globally with `s` in the configurator, or per module in the config file.

![The same status line drawn three times, once with symbols, once with emoji and once in plain ASCII text.](docs/assets/gallery/05-styles.webp)

```
[Opus] ¦ ▸ my-project ¦ [▰▰▰▰▱▱▱▱▱▱] 48% ¦ ◊ 98% Σ95% ¦ ▴ 38% ▾1h13m
[Opus] | 📁 my-project | [████░░░░░░] 48% | ♻️ 98% Σ95% | ⚡38% ⏳1h13m
[Opus] | my-project | [####......] 48% | cache 98% s95% | 5h 38% ~1h13m
```

| Style              | Characters                                                 | Needs                      |
| ------------------ | ---------------------------------------------------------- | -------------------------- |
| `symbol` (default) | Single-width Unicode audited against common terminal fonts | Any default monospace font |
| `emoji`            | Emoji icons                                                | A color emoji font         |
| `text`             | 7-bit ASCII only                                           | Nothing                    |

Context and quota bars have seven character sets: `block` (the default), `shade`, `dot`, `parallelogram`, `braille`, `ascii` and `equals`. How even the Unicode bars look depends on your terminal font.

![A column of progress bars at the same fill level, each drawn with a different character set.](docs/assets/gallery/06-bars.webp)

```
[████░░░░░░] 48%
[▓▓▓▓░░░░░░] 48%
[●●●●○○○○○○] 48%
[▰▰▰▰▱▱▱▱▱▱] 48%
[⣿⣿⣿⣿⣶⣀⣀⣀⣀⣀] 48%
[####......] 48%
[====      ] 48%
```

Separators are `auto` (the style's own), `space` and `dot`. If icons show as boxes, see [docs/FONTS.md](docs/FONTS.md) for font setup and [docs/GLYPHS.md](docs/GLYPHS.md) for the glyph audit. Wide characters, such as CJK text in a folder name, can throw off column counting; the width limits count emoji as two columns.

---

## FAQ

### How do I customize the Claude Code status line?

Install this tool, then run `/statusline-config` to toggle, reorder and restyle modules with a live preview. The settings live in `~/.claude/statusline-config.json`. See [Configure](#configure-the-claude-code-status-line).

### How do I show context window usage in the Claude Code status line?

The Context module is on by default. It shows a bar and a percentage of the context window used, measured against the auto-compact point, so it reaches 100% when compaction triggers. Set `"mode": "percent"` for a plain number instead of a bar.

### How do I show prompt cache hit rate in the Claude Code status line?

The Cache module is on by default and shows `◊ 98% Σ95%`: the latest response, then the whole session. Claude Code reports the session figure itself in recent versions. On older ones, the tool falls back to scanning the session transcript.

### How do I see my Claude Code 5-hour usage limit and when it resets?

The Plan quota module shows `▴ 38% ▾1h12m`: percent of the 5-hour window used and time until it resets. Use mode `5h+7d+reset` to add the weekly limit, and `"basis": "left"` to count down instead of up.

### How do I show the current git branch in the Claude Code status line?

The Git branch module is on by default and reads the branch from `git`. It shows the short commit when HEAD is detached and hides itself outside a repository.

### How do I install a Claude Code status line plugin?

Run `/plugin marketplace add ClydeShen/claude-code-statusline`, then `/plugin install statusline-config@claude-code-statusline`. The [install section](#install-the-claude-code-status-line) also has one-line terminal installers.

### Does this work on Windows, macOS and Linux?

Yes, on Windows 10 and 11, macOS, Linux and WSL, with Node.js 22 or newer. CI runs the tests on all three operating systems. Git is called without a shell and without a console flash on Windows.

### Does it need npm or any dependencies?

No. It uses only Node.js built-ins and has no `npm install` step. It does need Node.js 22+ on your machine, because Claude Code's native installer does not provide one.

### Why is the quota segment missing?

Claude Code only sends rate-limit data on Pro, Max and Ultra plans. With API-key billing there is nothing to show, so the module hides itself. Right after a window resets it can show `--` until the next response.

### Why does my project's text not update right away?

Claude Code decides when the status line runs, usually after a reply. Writing `.claude/statusline.json`, by hand or from a timer, does not trigger a run, so new text waits for the next one. This tool does not turn on Claude Code's timed refresh.

### Are slot names like `message` fixed?

No. Choose any name that starts with a letter and uses letters, digits, dots, dashes or underscores. The name is not shown. Setting the same name again replaces that entry, and a new name adds a segment.

### Can I add my own fields to `.claude/statusline.json`?

You can, but the status line ignores every field except `text`, `color` and `link`, and `slot.js set` replaces the whole entry, so extra fields in it are lost. Keep other data in a file of your own.

### Can I use the project slot to resume a long task?

No, use it only to show progress. Keep the state of each step in the task's own file, resume from that file, and write a short summary such as `27/100` to the slot.

### Why does /statusline-config say two copies are loaded?

The health banner reads "Two copies of statusline-config are loaded: see README". A copy from another marketplace, for example one installed before the repository was renamed, is loaded alongside this one. Re-run the install command, which removes other copies, or run `/plugin` and uninstall the one that is not `statusline-config@claude-code-statusline`.

### Why do I see boxes or odd characters instead of icons?

Your terminal font lacks a glyph. Switch to the `text` style, which is plain ASCII, or install a color emoji font for the `emoji` style. Details are in [docs/FONTS.md](docs/FONTS.md).

### How do I uninstall it or go back to the default status line?

Run the installer with `--uninstall` (bash) or `-Uninstall` (PowerShell). It restores your previous `statusLine` setting from the backup (unless you have changed it since), removes the hook and deletes the scripts. `/plugin uninstall` alone removes only the configurator; the status line keeps running. See the options under [Install](#install-the-claude-code-status-line).

### Is the directory link clickable in my terminal?

The folder name is an OSC 8 hyperlink to your repo's `origin`. It is clickable, usually with Ctrl or Cmd held, in Windows Terminal, VS Code, iTerm2, WezTerm, Kitty, GNOME Terminal and Konsole. Elsewhere, such as JetBrains terminals, Warp and Terminal.app, it shows as plain text. Set `"links": false` to turn it off.

### Does it send any data anywhere?

No. The scripts read the JSON Claude Code passes in, your session transcript when the cache fallback needs it, local `git` and the project's `.claude/statusline.json`. They make no network requests. Per-session state stays in one temp folder, `claude-statusline`, and files there are deleted after 7 days. The installer downloads the scripts from GitHub once, when you run it.

---

## Claude Code `/statusline` vs this status line vs writing your own

|                                             | Built-in `/statusline`                                                                 | This project                            | Your own script                        |
| ------------------------------------------- | -------------------------------------------------------------------------------------- | --------------------------------------- | -------------------------------------- |
| What it is                                  | A Claude Code command that has Claude write a status line script from your description | A ready-made script plus a configurator | Whatever you write                     |
| Setup                                       | Describe what you want in plain language                                               | One install command                     | Write, test, wire into `settings.json` |
| Cache hit rate, plan quota, severity colors | Only if you ask for them and Claude gets them right                                    | Built in and tested                     | You implement and maintain them        |
| Changing it later                           | Ask Claude again                                                                       | Keyboard configurator or a JSON file    | Edit your code                         |
| Windows, macOS, Linux                       | Depends on the generated script                                                        | Tested in CI on all three               | Yours to verify                        |
| Full control                                | Yes, it is your script                                                                 | Within the modules and styles offered   | Total                                  |

The built-in command is the better pick when you want something unusual and one-off. Writing your own makes sense if you need data this project does not read. This project fits if you want the usual cache, quota and context readings working today and a way to tweak them without editing code. You can also fork it: the runtime is a handful of dependency-free files, one per module.

---

## Contributing

Issues and pull requests are welcome. Read [CONTRIBUTING.md](CONTRIBUTING.md) and the [Code of Conduct](CODE_OF_CONDUCT.md) first. Release notes are in [CHANGELOG.md](CHANGELOG.md).

## Security

Report vulnerabilities privately, as described in [SECURITY.md](SECURITY.md).

## License

[MIT](./LICENSE)

Not affiliated with Anthropic. "Claude Code" is named only to say what this works with.
