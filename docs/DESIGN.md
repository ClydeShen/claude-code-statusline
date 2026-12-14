# Status line design spec (v2)

The single source of truth for how the status line looks, what each module says,
which data it reads, and how the configurator behaves. Code (`plugins/statusline-config/runtime/`,
`plugins/statusline-config/hooks/`) follows this file; change this
file first.

## 1. Principles

1. **Glanceable, left to right by question.** Who am I talking to → where am I →
   is the session healthy → how much quota is left.
2. **Never color alone.** Every severity is carried by color _and_ a character
   (bar length, `!`, `!!`, `💀`), so it reads with `NO_COLOR` and for
   color-blind users.
3. **Unknown is not zero.** Missing data renders as `--` in the `unknown` color.
4. **One line, no wrap.** Modules with free-form values have a width budget and
   truncate with `…` (`...` in text style).
5. **Official data first.** Read what Claude Code puts on stdin before computing
   anything ourselves; computed fallbacks exist only for older versions.
6. **One token set.** Every color and glyph comes from the tables in §3. No
   renderer hard-codes an escape code or a character.
7. **Same output on every OS.** Windows, macOS, Linux and WSL render the same
   line from the same input (§7).
8. **Changes are live and saved.** No save step anywhere.

## 2. Layout

```
[Opus 5.5 - high] ¦ ▸ claude-code-statusline ¦ ◦ master ¦ [███░░░░░░░] 36% ¦ ◊ 98% Σ95% ¦ ▴ 38% ▾1h12m
└──── identity ──┘   └────────── location ───────────────────┘   └────────── health ─────────┘   └─── quota ──┘
```

- Default order: `model, dir, branch, context, cache, quota, account`.
- The separator follows the line's global style (§3.2). An empty module leaves no separator.

## 3. Design tokens

### 3.1 Colors

Semantic tokens only; renderers never use raw codes. All are SGR codes from the
256-color palette, which Windows Terminal, macOS Terminal, iTerm2 and every
common Linux/WSL terminal support.

| Token          | SGR          | Used for                                                                                                                                                                                                                                        |
| -------------- | ------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `fg.model`     | `38;5;111`   | model bracket                                                                                                                                                                                                                                   |
| `fg.dir`       | `38;5;214`   | directory                                                                                                                                                                                                                                       |
| `fg.branch`    | `38;5;114`   | branch                                                                                                                                                                                                                                          |
| `fg.muted`     | `2` (faint)  | separators, effort, account, labels such as `cache` / `5h`. Faint is derived from the terminal's own foreground, so it stays readable on dark _and_ light themes; a fixed gray (`38;5;240` was 2.66:1 on a dark background) cannot pass on both |
| `fg.unknown`   | `38;5;244`   | `--` placeholders                                                                                                                                                                                                                               |
| `sev.ok`       | `38;5;71`    | green                                                                                                                                                                                                                                           |
| `sev.notice`   | `38;5;178`   | yellow                                                                                                                                                                                                                                          |
| `sev.warn`     | `38;5;208`   | orange                                                                                                                                                                                                                                          |
| `sev.critical` | `1;38;5;196` | bold red (no blink: unsupported or distracting in many terminals)                                                                                                                                                                               |

`NO_COLOR` set to any non-empty value → no SGR codes at all (https://no-color.org).

A project slot entry (§4.5) names a color by meaning, mapped onto these tokens
in `lib/theme.js` `SLOT_COLORS`: `muted` → `fg.muted`, `ok` → `sev.ok`,
`notice` → `sev.notice`, `warn` → `sev.warn`, `error` → `sev.critical`. Any
other name leaves the entry in the terminal's own color.

### 3.2 Styles and glyphs

Three styles, defined by character repertoire, not by look:

- **`emoji`**: emoji allowed. Pretty, but double-width and font-dependent.
- **`symbol`**: single-width Unicode only, restricted to glyphs present in the
  default monospace fonts of every platform (§7.3). **Default.**
- **`text`**: 7-bit ASCII only. Works in any terminal, font or log.

| Glyph token                | emoji               | symbol     | text       |
| -------------------------- | ------------------- | ---------- | ---------- |
| `sep` (separator `auto`)   | `\|`                | `¦`        | `\|`       |
| `dir`                      | `📁 `               | `▸ `       | (none)     |
| `branch`                   | `🌿 `               | `◦ `       | (none)     |
| `ctx.level` (percent mode) | `🟢` `🟡` `🟠` `💀` | (none)     | (none)     |
| `ctx.label` (percent mode) | (none)              | `ctx `     | `ctx `     |
| `cache`                    | `♻️ `               | `◊ `       | `cache `   |
| `session`                  | `Σ`                 | `Σ`        | `s`        |
| `quota`                    | `⚡`                | `▴ `       | `5h `      |
| `reset`                    | `⏳`                | `▾`        | `~`        |
| `week`                     | `7d `               | `7d `      | `7d `      |
| `account` (icon on only)   | `👤 `               | `▫ `       | (none)     |
| `ellipsis`                 | `…`                 | `...`      | `...`      |
| `warn` / `critical` marker | `!` / `💀`          | `!` / `!!` | `!` / `!!` |

Progress bars use their own charset (§3.4), not this table.

**Separator.** Top-level `separator` field, independent of style:

| `separator`      | Renders                                                  | Under `text` style     |
| ---------------- | -------------------------------------------------------- | ---------------------- |
| `auto` (default) | the style's `sep` above                                  | `\|`                   |
| `space`          | three spaces (fixed width, same as the other separators) | same                   |
| `dot`            | `•`                                                      | `-` (`•` is not ASCII) |

`•` is East-Asian-ambiguous: in a CJK "ambiguous = wide" terminal it takes two
columns. It is present in every audited font.

The `symbol` column follows the glyph audit in `docs/GLYPHS.md` (present in
Cascadia, Consolas, DejaVu/Menlo, JetBrains Mono, Noto; East-Asian narrow except
`Σ` and `█`, which have no narrow alternative).

### 3.3 Severity

| Level    | Color          | Marker                                                               |
| -------- | -------------- | -------------------------------------------------------------------- |
| ok       | `sev.ok`       | none                                                                 |
| notice   | `sev.notice`   | none                                                                 |
| warn     | `sev.warn`     | `warn` marker after the number                                       |
| critical | `sev.critical` | `critical` marker (prefix `💀 ` for the emoji bar, suffix otherwise) |
| unknown  | `fg.unknown`   | `--`                                                                 |

| Measure         | ok         | notice | warn  | critical |
| --------------- | ---------- | ------ | ----- | -------- |
| context used %  | < 50       | 50–64  | 65–79 | ≥ 80     |
| cache hit %     | ≥ 80       | 50–79  | < 50  | none     |
| 5h quota used % | < 50       | 50–74  | 75–89 | ≥ 90     |
| 7d quota used % | same as 5h |        |       |          |

The cutoffs live in one place, `THRESHOLDS` in `lib/theme.js`: `context` (50, 65, 80), `quota` (50, 75, 90) and `cacheHit` (80, 50). `levelOfUsed` and `levelOfHitRate` apply them; modules do not repeat the numbers.

### 3.4 Progress bar charsets

A bar is `[` + fill × n + empty × (width − n) + `]`, width 10, n = floor(value / 10)
where value is the module's basis (§4.3). Each module that draws a bar has its own
`bar` field.

| `bar`             | fill / empty                   | Example (36%)  | Repertoire |
| ----------------- | ------------------------------ | -------------- | ---------- |
| `block` (default) | `█` / `░`                      | `[███░░░░░░░]` | symbol     |
| `shade`           | `▓` / `░`                      | `[▓▓▓░░░░░░░]` | symbol     |
| `dot`             | `●` / `○`                      | `[●●●○○○○○○○]` | symbol     |
| `parallelogram`   | `▰` / `▱`                      | `[▰▰▰▱▱▱▱▱▱▱]` | symbol     |
| `braille`         | `⣿` / `⣀`, partial `⣄ ⣤ ⣦ ⣶ ⣷` | `[⣿⣿⣿⣦⣀⣀⣀⣀⣀⣀]` | symbol     |
| `ascii`           | `#` / `.`                      | `[###.......]` | text       |
| `equals`          | `=` / ` `                      | `[===       ]` | text       |

`braille` is a smooth bar with sub-cell resolution: units = value × 0.6
(10 cells × 6 steps); `floor(units / 6)` full cells `⣿`, then one partial cell
from `⣀ ⣄ ⣤ ⣦ ⣶ ⣷` indexed by `floor(units mod 6)` (omitted when the bar is
full), then empty cells `⣀`. 36% → 21.6 units → 3 full + `⣦`.

Under the `text` style a symbol charset falls back to `ascii`, keeping that
style 7-bit.

Coverage (docs/GLYPHS.md): `block` and `shade` are in every audited font;
`dot` too, but `● ○` are ambiguous-width. `▰ ▱` are in Cascadia and DejaVu/Menlo,
not Consolas or JetBrains Mono; braille is only in Cascadia. Both are narrow, and
the terminal's font fallback usually supplies missing glyphs. They're opt-in
for that reason.

## 4. Modules

Every module has a **mode** (what it shows) and a **style** (§3.2, how it is
drawn). Label and description are the exact configurator copy.

| id      | Label          | Description (configurator help line)                                                                                                                                                  | Modes (first = default)                         | Budget              |
| ------- | -------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------- | ------------------- |
| model   | Model          | Active model, with reasoning effort when the model reports one.                                                                                                                       | `full`, `name`                                  | none                |
| dir     | Directory      | Current folder. Links to the git remote in terminals that support links.                                                                                                              | `name`                                          | 28                  |
| branch  | Git branch     | Checked-out branch, or the short commit when detached. Hidden outside git.                                                                                                            | `name`                                          | 24                  |
| context | Context        | How much of the context window is used (or left), measured against the auto-compact point.                                                                                            | `bar`, `percent`                                | none                |
| cache   | Cache hit rate | Share of input tokens served from the prompt cache. Turn = latest response, Σ = whole session. Higher is cheaper and faster.                                                          | `both`, `turn`, `session`                       | none                |
| quota   | Plan quota     | Your plan's rolling 5-hour limit (and optionally the weekly one), used or left, and when it resets. Hidden on API-key billing, where Claude Code reports no limits.                   | `5h+reset`, `5h`, `5h+7d`, `5h+7d+reset`, `bar` | none                |
| account | Account        | Signed-in Claude account: the email's name part, the full email, an alias you set, or the profile name, optionally with the plan or organization. Hidden without a signed-in account. | `user`, `email`, `alias`, `display`             | 16 (32 for `email`) |
| slot    | Project slot   | Text your project puts in .claude/statusline.json, one segment per entry. Hidden when the project has none.                                                                           | `project`                                       | 40 per entry        |

`model` ignores style (its brackets are ASCII in all three). `slot` has no
style and no fields: its text is the project's own.

### 4.0 Per-module fields

| Field     | Values (first = default)   | Modules                               |
| --------- | -------------------------- | ------------------------------------- |
| `enabled` | `true`, `false`            | all                                   |
| `mode`    | see table above            | model, context, cache, quota, account |
| `style`   | `symbol`, `emoji`, `text`  | all but model and slot                |
| `basis`   | `used`, `left`             | context, quota                        |
| `bar`     | §3.4 charsets              | context, quota                        |
| `extra`   | `off`, `plan`, `org`       | account                               |
| `icon`    | `false`, `true`            | account                               |
| `aliases` | `{}` (account id to alias) | account                               |

### 4.1 Examples (symbol / emoji / text)

| id · mode                | symbol                      | emoji                                              | text                         |
| ------------------------ | --------------------------- | -------------------------------------------------- | ---------------------------- |
| model · full             | `[Opus 5.5 - high]`         | same                                               | same                         |
| model · name             | `[Opus 5.5]`                | same                                               | same                         |
| dir                      | `▸ claude-code-statusline`  | `📁 claude-code-statusline`                        | `claude-code-statusline`     |
| branch                   | `◦ master`                  | `🌿 master`                                        | `master`                     |
| context · bar            | `[███░░░░░░░] 36%`          | `[███░░░░░░░] 36%`, critical `💀 [████████░░] 84%` | `[###.......] 36%`           |
| context · percent        | `ctx 36%`                   | `🟢 36%`                                           | `ctx 36%`                    |
| context · percent · left | `ctx 64% left`              | `🟢 64% left`                                      | `ctx 64% left`               |
| cache · both             | `◊ 98% Σ95%`                | `♻️ 98% Σ95%`                                      | `cache 98% s95%`             |
| cache · turn             | `◊ 98%`                     | `♻️ 98%`                                           | `cache 98%`                  |
| cache · session          | `◊ Σ95%`                    | `♻️ Σ95%`                                          | `cache s95%`                 |
| quota · 5h+reset         | `▴ 38% ▾1h12m`              | `⚡38% ⏳1h12m`                                    | `5h 38% ~1h12m`              |
| quota · 5h               | `▴ 38%`                     | `⚡38%`                                            | `5h 38%`                     |
| quota · 5h+7d            | `▴ 38% 7d 12%`              | `⚡38% 7d 12%`                                     | `5h 38% 7d 12%`              |
| quota · 5h+7d+reset      | `▴ 38% ▾1h12m 7d 12%`       | `⚡38% ⏳1h12m 7d 12%`                             | `5h 38% ~1h12m 7d 12%`       |
| quota · bar              | `▴ [███░░░░░░░] 38% ▾1h12m` | `⚡[███░░░░░░░] 38% ⏳1h12m`                       | `5h [###.......] 38% ~1h12m` |
| quota · 5h+reset · left  | `▴ 62% left ▾1h12m`         | `⚡62% left ⏳1h12m`                               | `5h 62% left ~1h12m`         |
| account · user (default) | `clyde`                     | same                                               | same                         |
| account · email          | `clyde@corp.com`            | same                                               | same                         |
| account · alias          | `work`                      | same                                               | same                         |
| account · display        | `Clyde`                     | same                                               | same                         |
| account · user · plan    | `clyde (Team)`              | same                                               | same                         |
| account · user · org     | `clyde (Acme)`              | same                                               | same                         |
| account · user · icon    | `▫ clyde`                   | `👤 clyde`                                         | `clyde`                      |
| slot · project           | `10/100`                    | same                                               | same                         |

### 4.2 Data sources

| Value         | Primary (stdin JSON)                                                                         | Fallback                                                                                                        |
| ------------- | -------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------- |
| context used  | `context_window.remaining_percentage` (auto-compact normalized, as today)                    | none                                                                                                            |
| cache turn    | `context_window.current_usage`: read / (input + creation + read); null or all-zero → unknown | none                                                                                                            |
| cache session | `prompt_cache.hit_ratio` (Claude Code ≥ 2.1.251; null → unknown)                             | when `prompt_cache` is absent: `lib/cache-stats.js` over `transcript_path`                                      |
| 5h quota      | `rate_limits.five_hour.used_percentage`, `.resets_at` (epoch s)                              | none. No `rate_limits` object → module hidden; object present but `five_hour` absent (window just reset) → `--` |
| 7d quota      | `rate_limits.seven_day.*`                                                                    | `--`                                                                                                            |
| branch        | `git` (as today)                                                                             | none                                                                                                            |
| account       | none: Claude Code does not send it                                                           | `oauthAccount` in `<CLAUDE_CONFIG_DIR or ~>/.claude.json` (§4.4)                                                |
| slot          | none: the project writes it                                                                  | `<workspace.project_dir>/.claude/statusline.json` (§4.5)                                                        |

### 4.3 Basis: used or left

- `used` shows the consumed share; `left` shows 100 − used, with the word
  `left` after the number (all styles, so the two never look alike). With
  `5h+7d`, both numbers follow the basis and `left` appears once, at the end.
- The bar fills by the basis: `used` fills with consumption, `left` drains.
- **Severity is always computed from used**, so colors and markers mean the same
  thing whichever basis is shown.

Reset countdown format: `42m`, `1h12m`, `2d3h`; `now` once past.

### 4.4 Account

Shows which Claude account is signed in. It reads only Claude Code's own
`.claude.json` (in `CLAUDE_CONFIG_DIR` when set, else the home directory), field
`oauthAccount`; no third-party tool is involved. It is read on every render (about 1 ms);
nothing about the account is written to disk.

- **Name** (`mode`): `user` is the part of `emailAddress` before the `@`;
  `email` is the whole address; `alias` is `aliases[accountUuid]`; `display`
  is `displayName`. `alias` and `display` fall back to `user` when empty.
- **Extra** (`extra`): `plan` turns `organizationType` into a label by
  dropping a leading `claude_`, replacing `_` with spaces and capitalizing each
  word (`claude_max` is `Max`). `org` is `organizationName`, treated as absent
  when it contains the email address (personal accounts get an organization
  named after the email). An absent extra is left out.
- **Join**: `<name> (<extra>)`, with the icon and a space first when
  `icon` is true. The icon is never `@`, so no combination shows two.
- **Width**: 16 columns, 32 for `email`. The extra is cut first, then the name.
- **Hidden** when there is no `oauthAccount` with an `emailAddress` (API-key
  login, or the file is missing or unreadable).
- **Aliases** are keyed by `accountUuid`, an opaque id, so the config file holds
  no email address. Aliases are set in the configurator (§5).

The default (`user`, `off`, no icon) shows the email's name part. The module
is off until the person turns it on.

### 4.5 Project slot

A place in the line that a project fills with its own text: task progress, the
target environment, a build result. The status line only shows it.

**Ownership.** The project owns the text, so the project owns where it is
stored and how long it lives. The file sits in the project, is written by the
project (or by `slot.js` on its behalf) and stays until the project changes or
clears it. The status line reads it and never writes, expires or deletes it,
so a value survives any break between sessions. Whether the file is committed
is the project's choice: a fixed label is worth sharing, run-time output is
worth ignoring in git.

**File.** `<workspace.project_dir>/.claude/statusline.json`. The project root
is `workspace.project_dir`, the same folder hooks see as
`$CLAUDE_PROJECT_DIR`, so a `cd` into a subfolder does not lose the slot.

```json
{
  "version": 1,
  "slots": {
    "message": { "text": "10/100", "color": "ok" },
    "env": { "text": "staging", "color": "warn", "link": "https://ci.example.com" }
  }
}
```

| Field   | Required | Rule                                                                                       |
| ------- | -------- | ------------------------------------------------------------------------------------------ |
| `slots` | yes      | Object; one segment per entry, in file order, joined by the separator. Keys are the names. |
| `text`  | yes      | Control and bidi characters become spaces, whitespace collapses, cut to 40 columns.        |
| `color` | no       | A §3.1 slot color name; anything else is plain.                                            |
| `link`  | no       | `http` or `https` only; wraps the text in OSC 8 when `links` is on.                        |

`version` is written as `1`; readers ignore it and every unknown key, so later
fields can be added without breaking older lines. A missing, unreadable or
over 64 KiB file, a file without a `slots` object, or an entry without text
shows nothing for that part; the rest of the line is unaffected.

**Writer.** `<stable dir>/slot.js` edits the file so nobody has to: `set <name>
<text> [--color c] [--link url]` replaces one entry (a new name goes last),
`clear <name>` or `clear --all` removes entries and deletes the file once it is
empty, `list` prints it, `--help` prints usage. The project root is
`--project`, else `$CLAUDE_PROJECT_DIR`, else the current folder. It prints
nothing on success, so it is safe in any hook, and refuses to overwrite a file
it cannot parse. A project updates the slot from its own hooks in
`.claude/settings.local.json` (or `settings.json` to share them), for example on
`SessionStart` and `Stop`; it never sets `statusLine`.

The line shows the file as of its last refresh: Claude Code decides when that
is (§6), so a change made between replies appears after the next one.

## 5. Configurator (`/statusline-config`)

### Layout

```
 Status line                                       style: symbol · separator: auto
 Preview  [Opus 5.5 - high] ¦ ▸ repo ¦ ◦ master ¦ [███░░░░░░░] 36% ¦ ◊ 98% Σ95% ¦ ▴ 38% ▾1h12m
 ──────────────────────────────────────────────────────────────────────────────
 › [x] Model           full              [Opus 5.5 - high]
   [x] Directory       symbol            ▸ claude-code-statusline
   [x] Git branch      symbol            ◦ master
   [x] Context         bar · symbol      [███░░░░░░░] 36%
   [x] Cache hit rate  both · symbol     ◊ 98% Σ95%
   [x] Plan quota      5h+reset · symbol ▴ 38% ▾1h12m
   [ ] Account         user · symbol     clyde
   [ ] Project slot    empty             press enter to see how
 ──────────────────────────────────────────────────────────────────────────────
 Your plan's rolling 5-hour limit (and optionally the weekly one), used or ...
 ↑↓ select  space show/hide  ←→ move  tab mode  enter details  s style  d separator  r reset  esc done
                                                                       Saved ✓
```

- **Preview**: the §4.1 examples of the enabled modules, in order, joined by the
  current `sep`. Updates on every key. Project slot shows this project's own
  text instead of an example, and nothing when there is none, as on the line.
- **Option column**: `mode · style`; a module with one mode shows only the
  style; `model` shows only the mode. Project slot shows its number of entries,
  `empty` or `invalid file`.
- **Cursor**: `›` in the theme's `suggestion` color (the color Claude Code's
  own menus mark their selection with, so it follows a light or dark theme), and
  the whole row bold in the theme's text color, in the list and the detail view.
  Always visible; the only focus indicator. The row text keeps the text color
  because `suggestion` on the light theme's white is 4.40:1, under WCAG AA's
  4.5:1 for text; as a marker, `›` needs 3:1, which every theme meets. Selection
  never relies on color alone: `›` and bold carry it.
- **Disabled rows**: dim, keep `[ ]`; the selected row is never dim, so the
  cursor stays visible on a disabled module or a muted field.
- **Help line**: the selected module's §4 description.
- **Status cell**: `Saved ✓` (muted) after a write; `Couldn't save: <reason>`
  (critical color) plus a toast on failure; `Press r again to reset` while armed.

### Keys

| Key             | Action                                                                                  | Edge                        |
| --------------- | --------------------------------------------------------------------------------------- | --------------------------- |
| ↑ / ↓           | Move the cursor                                                                         | Wraps                       |
| space           | Show or hide the selected module                                                        | none                        |
| ← / →           | Move the module one place earlier / later; cursor follows                               | No-op at the ends           |
| tab / shift+tab | Next / previous **mode** of the selected module (style for single-mode modules)         | Wraps; no-op without fields |
| enter           | Open the selected module's detail view                                                  | none                        |
| s               | Cycle the global style symbol → emoji → text: sets every module's style; modes are kept | Wraps                       |
| d               | Cycle the separator auto → space → dot                                                  | Wraps                       |
| r               | Arm reset; a second `r` within 3 s restores defaults; any other key disarms             | none                        |
| esc             | Close (everything is already saved)                                                     | none                        |

Space, `s`, `d` and `r` do nothing in the detail view.

### Detail view (enter)

```
 Status line › Plan quota
 Preview  ▴ [██████░░░░] 62% left ▾1h12m
 ──────────────────────────────────────────
 › Mode     ‹ bar ›
   Style    ‹ symbol ›
   Basis    ‹ left ›
   Bar      ‹ block ›   [███░░░░░░░]
 ──────────────────────────────────────────
 Show what's left (drains) or what's used (fills).
 ↑↓ field  ←→ / tab change  esc back
```

- Lists only the fields the module has (§4.0). `‹ value ›` cycles with ←/→
  (or tab / shift+tab), wrapping. The Bar row shows a sample of each charset.
- The help line describes the selected field:
  Mode "What this module shows." · Style "Characters used: symbol, emoji or
  plain text." · Basis "Show what's left (drains) or what's used (fills)." ·
  Bar "Characters the progress bar is drawn with."
- Every change saves at once; esc returns to the list with the cursor on the
  same module.

Project slot has no fields, so its detail view is read-only: the preview, each
entry's name and text, and how to set text (the `slot.js` command with its
installed path, or asking Claude). Without entries it says "This project has no
text to show yet."; a file the runtime cannot use is reported as not valid. The
file is read when the configurator opens and again on enter. Text is not edited
here, because the project owns it (§4.5) and a hook would overwrite the edit.
Only esc acts in this view.

Account adds an **Alias** row after its fields. Enter edits it in place: the
row itself becomes a text field, so the configurator stays two levels deep
(list, detail) and enter keeps one meaning, "act on the selected item". The
other rows keep their released keys.

```
 › Alias    work  for clyde              enter edit
 › Alias    [work▏          ]            enter save · esc cancel
```

- On the row, the value is the current alias of the account signed in now (its
  `accountUuid` read from `.claude.json`), or "not set" (muted), followed by
  `for <name>`, the email's name part, so the person sees which account it is
  for. Enter turns the row into the field; tab does nothing on this row; esc
  returns to the list as on any row.
- In the field, typing, ← and → edit the text, and the preview shows the typed
  alias as it changes. Enter saves it, trimmed, at most 32 characters with
  control characters removed, and returns to the row; an empty value removes
  the alias. Esc returns to the row without saving.
- The first save of an alias also switches Mode from `user` to `alias` and
  shows the module if it was hidden, so the alias appears without more steps; a
  Mode the person chose (`email`, `display`) is kept. The status cell then reads
  `Saved ✓ · now showing alias`.
- With Icon off, the Style row is drawn muted and its help line reads "Used
  only when Icon is on." With Mode `alias` and no alias set, the Mode help line
  adds "No alias yet: showing the email's name part."
- Without a signed-in account the row reads "No signed-in account" and enter does
  nothing.
- With a signed-in account, the detail view's preview uses that account's own
  name, email, profile name, plan and organization, by the runtime's rules (a
  personal organization shows nothing), instead of the §4.1 examples; the list
  view's preview keeps the examples.
- The signed-in account is read again each time the detail view opens and
  when the focus enters the field, so a switch made elsewhere (claude-swap,
  `/login`, an edited file) shows up. Enter opens the field and moves the focus
  first, from the account already shown, and reads the account file only after
  the key is answered: the engine lets a key go on after 50 ms, and the file is
  large, so reading it first would send the typing to the prompt. If the account
  read then differs, the field closes. If the account changed between entering
  the field and enter, nothing is saved and the status cell reads "Account
  changed: reopen to set its alias".
- Help lines: Mode "Which name to show: the email's name part, the full email,
  your alias or the profile name." · Extra "Add the plan or organization after
  the name." · Icon "Show an icon before the name." · Alias "A name for this
  account. Enter to edit; empty clears it."

The command is `/statusline-config`; Claude Code already ships `/statusline`.

### Code

The mod lives in `plugins/statusline-config/hooks/`. Untrusted input is checked
once, at a boundary; code past it takes typed, valid values. The invariants are
enforced by tests in `plugins/statusline-config/test/`, not by this text.

| File                      | Job                                                                                                                                                                                                                              | Boundary                                                                      |
| ------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------- |
| `register.tsx`            | Registers `/statusline-config` (`/statusline` ships with Claude Code) and wires `ui.key` and `ui.render` to the configurator. A hidden `key <name> [shift]` argument feeds the pane one key, because tests cannot raise `ui.key` |                                                                               |
| `config-dir.ts`           | Finds Claude Code's config dir; shared by the configurator and the installer, so it sits at the root of `hooks/`                                                                                                                 |                                                                               |
| `configurator/model.ts`   | Config model and the module catalog of §4; mirrors `runtime/lib/config.js` and `runtime/lib/catalog.js`                                                                                                                          | `normalize()`: config text to a valid `Config`                                |
| `configurator/samples.ts` | Sample text for previews, the example column and bars                                                                                                                                                                            |                                                                               |
| `configurator/slots.ts`   | The project's own slot text for the Project slot row, preview and detail view; mirrors `runtime/lib/modules/slot.js`                                                                                                             | `slotsOf()`: slot file text to entries                                        |
| `configurator/actions.ts` | State atoms and key handling: a key is at most one pure model edit plus a save                                                                                                                                                   |                                                                               |
| `configurator/view.tsx`   | Draws the list and detail views from state                                                                                                                                                                                       |                                                                               |
| `installer/install.ts`    | Installs `runtime/` into `<config dir>/statusline/` and points `settings.json` at it                                                                                                                                             | `readManifest()`: `runtime/manifest.json`; `parseSettings()`: `settings.json` |
| `types/index.d.ts`        | Shapes of the configurator state                                                                                                                                                                                                 |                                                                               |

Checked by tests: `normalize()` agrees with the runtime's normalization and the
catalog with the runtime's (`test/parity-golden.ts`, shared with
`test/runtime/parity.test.js`); an atom whose stored shape changes gets a new
shape tag (`test/shape.test.tsx`); nothing is written to `settings.json` until
every read has succeeded; chords are never consumed.

## 6. Config file

Path: `<CLAUDE_CONFIG_DIR or ~/.claude>/statusline-config.json`.

```json
{
  "version": 2,
  "style": "symbol",
  "separator": "auto",
  "links": true,
  "modules": [
    { "id": "model", "enabled": true, "mode": "full" },
    { "id": "dir", "enabled": true, "style": "symbol" },
    { "id": "branch", "enabled": true, "style": "symbol" },
    {
      "id": "context",
      "enabled": true,
      "mode": "bar",
      "style": "symbol",
      "basis": "used",
      "bar": "block"
    },
    { "id": "cache", "enabled": true, "mode": "both", "style": "symbol" },
    {
      "id": "quota",
      "enabled": true,
      "mode": "5h+reset",
      "style": "symbol",
      "basis": "used",
      "bar": "block"
    },
    {
      "id": "account",
      "enabled": false,
      "mode": "user",
      "style": "symbol",
      "extra": "off",
      "icon": false,
      "aliases": {}
    }
  ]
}
```

- `style` (top level): the default for modules without their own `style`, and
  the style of the `auto` separator. `separator`: §3.2. `links`: OSC-8 hyperlink on the directory.
- Normalization: a file that isn't valid JSON, isn't an object, or has no
  `modules` array → the defaults (never a blank line); unknown ids dropped; known ids missing → appended disabled in
  default order; unknown mode/style → the default; duplicate ids → first wins;
  missing `enabled` → true; `aliases` keeps only non-empty string values, trimmed
  and cut to 32 characters.
- **Migration from v1** (read, rewritten as v2 on the next configurator save):
  `remaining` → `quota` (keeps `enabled`); presets map as
  `model: full|name → mode`; `dir/branch/account: emoji|symbol|text → style`;
  `context: bar → bar·symbol·block, emoji → percent·emoji, text → percent·text`;
  `cache: both|turn|session → mode·emoji, *-text → mode·text`;
  `remaining: emoji|symbol|text → quota 5h+reset·same style`.
- **No file**: defaults above, with legacy env vars:
  `CLAUDE_STATUSLINE_MODEL` falsy → model off;
  `CLAUDE_STATUSLINE_ASCII_BAR` falsy → context `percent`;
  `CLAUDE_STATUSLINE_ACCOUNT` truthy → account on.

## 7. Platforms

Supported: Windows 10/11 (Windows Terminal, VS Code), macOS (Terminal, iTerm2,
VS Code), Linux and WSL (any VT-compatible terminal). Node 22 or newer.

### 7.1 Runtime rules

- Paths only through `path.join`, `os.homedir()`, `os.tmpdir()`; never a
  hard-coded `/` or `\`, never `~` inside the script.
- Child processes: `execFileSync` with argument arrays,
  `windowsHide: true` (no console flash on Windows), `timeout: 1000` ms, stderr
  ignored; a missing `git` hides the branch module silently.
- Output: one line, no trailing newline, UTF-8. Never throw; any error renders
  what it can or nothing. Ignore `EPIPE` on stdout.
- Width: count emoji as 2 columns when applying budgets.
- Files between runs: only through `lib/state-files.js`, in one temp folder
  with a 7-day, 500-file bound, so nothing grows without limit. Session state
  is a cache: losing it costs at most one repeated warning or one transcript
  rescan. `slot.js` is the one other writer, and only of the project's own
  slot file.

### 7.2 Install (one command per platform)

**Layout.** The plugin is the single distributable unit. The runtime lives in
`plugins/statusline-config/runtime/`, so a plugin install carries everything.
`manifest.json` is `{"node": 22, "files": [...]}`: the minimum Node major and
every runtime file, relative to `runtime/`, sorted. This table is where each
file's contract lives.

| File                        | Job                                                               | Accepts                                                  | Guarantees                                                                                                                                                                                                                                                                        |
| --------------------------- | ----------------------------------------------------------------- | -------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `statusline.js`             | Entry and public API                                              | status JSON on stdin (3 s timeout)                       | One line on stdout or nothing; a BOM is stripped; bad input prints nothing; EPIPE ignored. Exported `render` normalizes the config it is given, once.                                                                                                                             |
| `context-monitor.js`        | Entry of the PostToolUse hook                                     | hook JSON on stdin                                       | Warns when the context bridge file says remaining is low; silent otherwise. Its debounce lives in the `ctx-warned` state file.                                                                                                                                                    |
| `slot.js`                   | Entry of the project slot writer (§4.5)                           | a command and options on argv                            | Edits only `<project>/.claude/statusline.json`, atomically; silent on success; exit 1 on a file it cannot parse (left untouched), 2 on bad usage.                                                                                                                                 |
| `lib/config.js`             | Config location, loading, v1 migration, legacy env, normalization | Anything `JSON.parse` returns, or no file                | The canonical v2 shape: known ids only, no duplicates, `mode` when the module has several, `style`/`basis`/`bar` when it has them, every value from the catalogue. A config without a `modules` array becomes the defaults. Read synchronously on every run, so edits apply live. |
| `lib/catalog.js`            | The module list and the values each field accepts                 | nothing                                                  | Pure data.                                                                                                                                                                                                                                                                        |
| `lib/theme.js`              | Colors, styles, glyphs, separators, severity markup, `applyStyle` | a style in `STYLES`, a token in the tables               | Pure. `paint` emits no SGR when `NO_COLOR` is non-empty. `applyStyle` keeps modes, bases and bars and returns an unknown style's config unchanged.                                                                                                                                |
| `lib/bars.js`               | Bar charsets and drawing                                          | 0..100 (clamped) or `null`, a charset, a style           | Always `[` + 10 cells + `]`. Braille uses integer arithmetic (`floor(value * 6 / 10)` steps) so no float drift. Symbol charsets fall back to `ascii` under `text`.                                                                                                                |
| `lib/text.js`               | BOM, display width, truncation, countdown                         | strings and numbers                                      | Pure; emoji count 2 columns, VS16/ZWJ/combining 0; truncation keeps the ellipsis inside the budget.                                                                                                                                                                               |
| `lib/context-usage.js`      | Context usage from stdin and the hook's bridge file               | the parsed stdin object                                  | `null` without a remaining percentage, else `{used, remaining}` with `used` in 0..100. The bridge is the `ctx` state file; its write is best-effort and reports success as a boolean.                                                                                             |
| `lib/state-files.js`        | The only place the runtime keeps files between runs               | a kind, a session id, a JSON value                       | Files live in `<os temp>/claude-statusline/` as `<kind>-<session>.json`, written atomically; an empty or path-like session id is refused. Every write prunes at most once a day: files untouched for 7 days go, then the oldest beyond 500. Never throws.                         |
| `lib/git.js`                | One git invocation                                                | a directory and an argument array                        | No shell, no console window on Windows, 1 s timeout, stderr discarded; throws when git is missing or fails.                                                                                                                                                                       |
| `lib/cache-stats.js`        | Prompt-cache hit rates                                            | the stdin object                                         | `{rate, read, creation, input}`; `rate` is `null` when unknown. Session scans keep their offset in the `cache-stats` state file and never throw.                                                                                                                                  |
| `lib/render.js`             | Composes the line                                                 | stdin object, a normalized config, optional `{env, now}` | Enabled modules in order, joined by the separator; empty segments leave no separator; the only place a throwing module is isolated (its segment is omitted).                                                                                                                      |
| `lib/modules/model.js`      | Model                                                             | `{mode}`                                                 | Bracketed name, plus effort in `full` mode when reported.                                                                                                                                                                                                                         |
| `lib/modules/directory.js`  | Directory                                                         | `{style}`, cwd, links                                    | Name cut to 28 columns, linked (OSC 8) to the `origin` URL when links are on. Owns the remote lookup.                                                                                                                                                                             |
| `lib/modules/git-branch.js` | Git branch                                                        | `{style}`, cwd                                           | Branch, or short commit when detached, cut to 24 columns; `null` outside git. Owns the branch lookup.                                                                                                                                                                             |
| `lib/modules/context.js`    | Context                                                           | `{mode, style, basis, bar}`                              | Used or left share; severity always from used; gray `--%` when unknown.                                                                                                                                                                                                           |
| `lib/modules/cache.js`      | Cache                                                             | `{mode, style}`                                          | Turn and/or session hit rate, `!` marker below 50%, gray `--` when unknown. Session uses `prompt_cache.hit_ratio` when the object exists, the transcript scan only when it is absent.                                                                                             |
| `lib/modules/quota.js`      | Plan quota                                                        | `{mode, style, basis, bar}`                              | `null` without `rate_limits`; gray `--` for an absent window; `left` follows the number, or ends the segment when 7d is shown.                                                                                                                                                    |
| `lib/modules/account.js`    | Account                                                           | `{mode, style, extra, icon, aliases}`, config dir        | §4.4: name, extra and icon from `.claude.json` `oauthAccount`, cut to the budget; `null` without a signed-in account. Owns that lookup and its cache.                                                                                                                             |
| `lib/modules/slot.js`       | Project slot                                                      | project dir, style, separator, links                     | §4.5: one cleaned, cut, optionally colored and linked segment per valid entry, joined by the separator; `null` when none. Reads, never writes.                                                                                                                                    |

A module is `(data, moduleConfig, ctx) -> string | null`; `null` or `''` means
nothing to show. `ctx` is `{paint, env, links, style, separator, now, cwd,
projectDir, contextUsage}`; `separator` is already painted.

**Trust.** Input is validated once at each boundary: `statusline.js` parses
stdin, and `lib/config.js` normalizes the config so every module entry is
complete and valid. Everything else trusts its inputs.

**Stable path.** `${CLAUDE_PLUGIN_ROOT}` changes on every plugin update, so the
status line never points there. Installed scripts go to a stable directory:
`<CLAUDE_CONFIG_DIR or ~/.claude>/statusline/` (every file in
`runtime/manifest.json`, subpaths preserved, plus `VERSION`).

**Node.** The status line needs Node 22 or newer on the machine; Claude Code's native
installer does not provide one. Installers resolve an absolute path
(`command -v node` / `Get-Command node`) and write it into the command, so the
status line works even when Claude Code's shell has a different PATH. No Node →
the installer stops with a per-OS install hint (nodejs.org, `brew install node`,
`winget install OpenJS.NodeJS.LTS`, distro package / nvm).

**Route 1: one command in a terminal** (installs scripts, status line and plugin):

| Platform             | Command                                                                                                   |
| -------------------- | --------------------------------------------------------------------------------------------------------- |
| macOS, Linux, WSL    | `curl -fsSL https://raw.githubusercontent.com/ClydeShen/claude-code-statusline/master/install.sh \| bash` |
| Windows (PowerShell) | `irm https://raw.githubusercontent.com/ClydeShen/claude-code-statusline/master/install.ps1 \| iex`        |

From a clone, `./install.sh` / `.\install.ps1` do the same using local files.
Steps, identical on both: check Node → copy every `runtime/manifest.json` file
to the stable dir and remove stable-dir files no longer listed (download the
manifest and then each file from the same git ref when piped) → back up `settings.json` once to
`settings.json.bak-statusline` → set `statusLine` to
`"<node>" "<stable dir>/statusline.js"` (forward slashes, both quoted) and add the
context-monitor hook without duplicating it → if the `claude` CLI is on PATH:
`claude plugin marketplace add ClydeShen/claude-code-statusline` (or the
clone path) and `claude plugin install statusline-config@claude-code-statusline`,
skipping either when already present; otherwise print the two `/plugin`
commands → render a sample line (no session id, so no state file) through the installed script as a smoke test →
print "restart Claude Code" and how to open `/statusline-config`.
Re-running updates in place. Flags: `--no-plugin` / `-NoPlugin`,
`--ref <tag>` / `-Ref <tag>`.

**Installer contract.** Inputs are validated once, at the start; later steps
trust each other. The order (copy, smoke test, settings, plugin) exists so a
broken install never edits `settings.json`. Both installers embed one helper
program so the JSON and manifest logic cannot diverge between shells. The
smoke test feeds stdin as raw bytes through a child process because Windows
PowerShell 5.1 prepends a BOM, which the runtime strips. `iex` takes no
arguments, so `install.ps1` also reads `STATUSLINE_*` env vars. A failed plugin
step is reported with the manual `/plugin` commands instead of aborting.
`test/installer/` enforces all of this: step order, validate-once rejection of
bad manifests, untouched `settings.json` on failure, identical helper programs,
bash 3.2 compatibility of `install.sh`, plugin-failure tolerance and the
`curl | bash` download path.

**Route 2: inside Claude Code** (plugin first):

```
/plugin marketplace add ClydeShen/claude-code-statusline
/plugin install statusline-config@claude-code-statusline
/statusline-config
```

When the configurator opens, the list view shows the health line below. `i` copies every file listed in the plugin's `runtime/manifest.json` into the stable dir (and removes files the manifest no longer lists), writes
`VERSION`, backs up and patches `settings.json` exactly like Route 1, then shows
`Installed ✓. The status line appears on its next refresh`. It never edits
`settings.json` without that key press. The configurator locates Node the same
way (`$.process` if available, else asks the person to run Route 1).

**Health line.** The list view's banner reports the first problem found, in
this order, and nothing when all is well (no "OK" line, no toast, no prompt
outside the configurator):

| Check                                                                     | Banner                                                                  |
| ------------------------------------------------------------------------- | ----------------------------------------------------------------------- |
| `statusLine` absent                                                       | `Status line not installed: press i to install`                         |
| `statusLine` set, but not to `<stable dir>/statusline.js`                 | `Status line points elsewhere: press i to use this one`                 |
| The Node path in the `statusLine` command no longer exists                | `Node at <path> not found: press i to fix`                              |
| A manifest file in the stable dir is missing or differs from the plugin's | `Status line files are outdated: press i to update`                     |
| The config file exists but is not valid JSON or not an object             | `Config file is invalid, defaults in use: any change saves a valid one` |
| Another `statusline-config` plugin is loaded (engine state `plugins`)     | `Two copies of statusline-config are loaded: see README`                |

"Outdated" compares file contents, not `VERSION`, so a release that forgets to
bump the version is still detected; `VERSION` is only displayed. `i` fixes the
first four the same way: it installs the plugin's runtime and points
`statusLine` at it with the Node the configurator finds. The checks only read
files; nothing is written until a key is pressed.

**Updates.** Neither the plugin nor the runtime makes network requests or
shows update prompts. Claude Code updates a plugin only when the `version` in
`plugin.json` differs from the installed one; new commits under the same
version are reported as already up to date. Two paths keep an install current:

- **Re-running the install command** updates everything: the runtime files,
  and, when the plugin is already installed, `claude plugin update
statusline-config@claude-code-statusline` (a failure is reported with the
  manual command, not fatal).
- **Silent sync.** When Claude Code updates the plugin, the plugin brings the
  runtime along at the next `session.start`, without a message. It copies every
  manifest file into the stable dir, writes `VERSION` and removes files the
  manifest no longer lists, only when all of these hold: `statusLine` points at
  `<stable dir>/statusline.js`; the runtime is outdated by content (as in the
  health line); the plugin's version is not lower than `<stable dir>/VERSION`,
  so a newer install made by the script is never downgraded; and no other
  `statusline-config` plugin is loaded, so two copies never overwrite each
  other. It never edits `settings.json`. A failed sync is silent; the health
  line shows the state when the configurator opens.

**Uninstall.** `install.sh --uninstall` / `install.ps1 -Uninstall` undoes only
what this project wrote:

- `statusLine` is restored from the backup (or removed if the backup had none)
  only while it still points at `<stable dir>/statusline.js`. If the person has
  since set another status line, it is left as it is and the installer says so.
- The context-monitor hook is removed; other hooks are kept.
- The state folder `<os temp>/claude-statusline` is deleted.
- The stable dir is deleted, and so is the backup, so a later install backs up
  the settings of that day instead of restoring an old copy on the next
  uninstall.
- The `/plugin uninstall` command is printed. The config file is kept unless
  `--purge` / `-Purge`.

Removing only the plugin (`/plugin uninstall`) removes the configurator, not
the status line: the runtime and `settings.json` are independent of it. The
README says so and names `--uninstall` for a full removal. The configurator
has no uninstall action.

**One copy of the plugin.** The plugin step lists installed plugins and
uninstalls any `statusline-config@<marketplace>` whose marketplace is not
`claude-code-statusline`, for example one installed before the repository was
renamed, and prints each removal, so `/statusline-config` is never registered
twice. Marketplaces themselves are left alone.

**WSL** is Linux: Claude Code inside WSL reads the WSL home's `~/.claude`, so
run the bash command inside WSL; a Windows-side install does not apply to it.

`.gitattributes` keeps `*.sh` and `*.js` LF and `*.ps1` CRLF, so a checkout on
Windows still runs under bash in WSL. `install.ps1` runs on Windows PowerShell
5.1 and PowerShell 7 and must not need admin rights or a changed execution policy
when piped through `iex`.

### 7.2.1 Asset rendering

`tools/render-assets/render-assets.js` regenerates every README image from the
real renderer; it has no dependencies and needs Node 22 or newer.

- **Honest data.** Status lines come from `runtime/statusline.js` `render()` with
  fixed data and a fixed clock; the branch comes from a throwaway git repo in the
  OS temp dir. Configurator screens come from the configurator's own pure helpers
  (`hooks/configurator/model.ts`, `samples.ts`), imported with Node's type
  stripping. Those files import each other without extensions, so the script
  registers a resolver hook that retries with `.ts`.
- **Colors.** ANSI SGR becomes SVG `<tspan fill>` runs using the xterm 256-color
  formula; SGR 2 (dim) is mixed toward the window color. Colors that fail the
  contrast minimum against the window are moved toward black or white in 1% steps.
- **Grid.** Fonts are JetBrains Mono (OFL 1.1, `tools/render-assets/fonts/`),
  embedded as base64. Every glyph sits on a fixed grid (column x 0.6 em), so
  callouts land on exact characters. Glyphs the font lacks (braille, U+25AE to
  U+25B1, emoji) are placed individually in a fallback font; VS16 and ZWJ ride on
  the previous glyph.
- **Raster.** A headless Edge, Chrome or Chromium (`CHROME_BIN` overrides
  discovery) screenshots the SVG. WebP is produced by drawing the PNG on a canvas
  and encoding at the lowest compression that stays under the size cap
  (`canvas.toDataURL` only offers lossy WebP). Emoji come from the system emoji
  font of the machine running it.
- **Outputs.** `docs/assets/`: `gallery/01..09-*.webp` (1600x900 at 2x, up to
  250 KB), `hero-dark|light.webp`, `social-preview.png` (1280x640; GitHub needs
  PNG or JPG). SVG is an intermediate; `--svg <dir>` writes the sources there and
  needs no browser.

### 7.3 Fonts and glyph audit

`symbol` glyphs must exist in: Cascadia Mono/Code (Windows Terminal default),
Consolas (Windows legacy default), Menlo and SF Mono (macOS defaults), DejaVu Sans
Mono (most Linux defaults; Ubuntu Mono on Ubuntu). The audit result lives in
`docs/GLYPHS.md`; `docs/FONTS.md` points there.

### 7.4 CI

`.github/workflows/test.yml`: `node --test` (no arguments: default discovery is identical on every Node version and OS) on `ubuntu-latest`,
`macos-latest` and `windows-latest`, Node 22 (from `.nvmrc`).
