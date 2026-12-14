---
name: statusline-help-skill
description: Help for the status line from the claude-code-statusline project. Explains it, and lets Claude change it. Use to show, hide, move or restyle its modules, to show text from a project in it (progress, environment, build result), to examine its output, or to install, update, repair or remove it.
---

# Status line

Claude Code runs the status line script. Claude Code decides when the line refreshes. A change shows after the next refresh, usually after the next reply. You do not need a restart or a refresh command.

## How to help

The person tells you what they want, or asks how to do it. Make the change for them. Do not answer only with steps.

1. If the person gives no task, ask in one sentence what they want on the status line. Give two examples, such as "hide the cache module" or "show the build status". Do not change anything yet.
2. If the request is clear, make the change. "How do I hide the cache module?" is a clear request. If two results are possible, ask one question first.
3. Make sure that the output shows the change (step 3 of "Change the modules").
4. Tell the person what you changed, and that it shows after the next reply.

If the person asks only for information, such as what a symbol means, answer and change nothing. Commands in "Install, update, repair, remove" are for the person to run.

## Files

`<config>` is the value of `$CLAUDE_CONFIG_DIR`. If this variable is empty, `<config>` is `~/.claude`.

| Item                      | Path                                                              |
| ------------------------- | ----------------------------------------------------------------- |
| Settings                  | `<config>/statusline-config.json`                                 |
| Scripts                   | `<config>/statusline/statusline.js` and `lib/`                    |
| Slot writer               | `<config>/statusline/slot.js`                                     |
| Modules and values        | `<config>/statusline/lib/catalog.js` (`MODULE_META`)              |
| Connection to Claude Code | `statusLine` and a `PostToolUse` hook in `<config>/settings.json` |

The installer owns `statusLine` and the hook. Do not change them. To change the line, change `statusline-config.json`.

## Change the modules

1. Read `statusline-config.json`. If the file does not exist, the line uses the defaults.
2. Change the file. Use only the values that `MODULE_META` gives for each `id`. The line ignores an unknown value and uses the default.
   - Top level: `style` (`symbol`, `emoji` or `text`), `separator`, `links`.
   - `modules` is a list. The order of the list is the order on the line.
   - `enabled` shows or hides a module.
3. Render a sample line. The sample has no `session_id`, thus the script writes no temporary files.

   ```bash
   echo '{"model":{"display_name":"Opus"},"workspace":{"current_dir":"'"$PWD"'","project_dir":"'"$PWD"'"}}' | node "<config>/statusline/statusline.js"
   ```

4. Make sure that the output shows the change.

The person can also use `/statusline-config` to make these changes.

## Show text from a project

The `slot` module shows the file `<project root>/.claude/statusline.json`. Each named entry in the file is one segment. The project owns this file. The status line only reads it. An entry stays until the project changes or removes it.

1. Make sure that the `slot` module is enabled in `statusline-config.json`.
2. Write the text with `slot.js`. Run it in the project root, or add `--project <dir>`.

   ```bash
   node "<config>/statusline/slot.js" set <name> "<text>" [--color muted|ok|notice|warn|error] [--link https://...]
   node "<config>/statusline/slot.js" clear <name>
   ```

   `set` replaces the full entry. To keep a color, give `--color` again. For all options, run `slot.js --help`.

3. To update the text automatically, add a hook to the project settings. Use `.claude/settings.local.json` for one person. Use `.claude/settings.json` for the team. The hook runs `slot.js set`, or a project script that runs it. Use events such as `SessionStart` or `Stop`. Hook commands get `$CLAUDE_PROJECT_DIR`, and `slot.js` uses it as the project root.
4. Do not put `statusLine` in the project settings. It replaces the full line in that project.
5. Render a sample line (step 3 of "Change the modules"). Make sure that the output shows the text.

## Install, update, repair, remove

These commands change `settings.json`. Give them to the person. The person runs them in a terminal, outside Claude Code.

| Task              | bash                                                                                                       |
| ----------------- | ---------------------------------------------------------------------------------------------------------- |
| Install or update | `curl -fsSL https://raw.githubusercontent.com/ClydeShen/claude-code-statusline/master/install.sh \| bash`  |
| Remove            | The same command, with `\| bash -s -- --uninstall`. Add `--purge` to also remove `statusline-config.json`. |
| Plugin only       | `claude plugin update statusline-config@claude-code-statusline`                                            |

In PowerShell, use `install.ps1` with `irm ... | iex`. Set the options as `$env:STATUSLINE_UNINSTALL`, `$env:STATUSLINE_PURGE` and `$env:STATUSLINE_REF`.

To repair the status line, install it again, or push `i` in `/statusline-config`. After a plugin change, restart Claude Code.
