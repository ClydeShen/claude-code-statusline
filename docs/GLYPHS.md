# Glyph audit

Audit of every candidate `symbol`-style character (DESIGN.md §3.2, §7.3), run
2026-12-04 with Python fontTools (cmap lookup) and `unicodedata.east_asian_width`.

## Method and limits

- Fonts checked (regular weight): Cascadia Code (`CascadiaCode.ttf`, a user-installed copy;
  Windows Terminal's bundled Cascadia Mono was not tested directly), Consolas and Lucida Console
  (`C:\Windows\Fonts`), DejaVu Sans Mono 2.37, Ubuntu Mono 0.83 (Ubuntu font family 0.83 zip),
  JetBrains Mono 2.304, Noto Sans Mono (notofonts repo, hinted TTF). Downloaded fonts were parsed
  only, never installed.
- Menlo and SF Mono cannot be redistributed, so they were not checked. Menlo is based on Bitstream
  Vera and DejaVu (Wikipedia, "Menlo (typeface)"), so DejaVu Sans Mono coverage is the best proxy
  for it. SF Mono: no proxy; unverified.
- Per-glyph font fallback (CoreText, DirectWrite, fontconfig) was not tested and no primary source
  was fetched for it. Treat a missing glyph as "may render from another font, with possibly
  different width", not as "renders as a box".
- Ubuntu Mono 0.83 is old and has a small repertoire; Lucida Console is the legacy conhost font.
  "Core" below means Cascadia, Consolas, DejaVu, JetBrains Mono, Noto Sans Mono.
  "Legacy" means Lucida Console and Ubuntu Mono 0.83.

## East Asian Width (EAW)

Per Unicode UAX #11, `A` (ambiguous) characters are narrow in non-East-Asian contexts and wide in
East Asian legacy contexts; `W`/`F` are always wide. `N`, `Na`, `H` are single-width everywhere.
Terminals in CJK locales, or with an "ambiguous = wide" option, may draw `A` as two cells, which
misaligns the line. Prefer `N`/`Na`.

## Table (Y present, - absent)

| Char | U+   | EAW | Cascadia | Consolas | Lucida | DejaVu | Ubuntu | JetBrains | Noto | Role       |
| ---- | ---- | --- | -------- | -------- | ------ | ------ | ------ | --------- | ---- | ---------- |
| `│`  | 2502 | A   | Y        | Y        | Y      | Y      | Y      | Y         | Y    | sep        |
| `┃`  | 2503 | A   | Y        | Y        | -      | Y      | -      | Y         | Y    | sep alt    |
| `▏`  | 258F | A   | Y        | -        | -      | Y      | -      | Y         | Y    | sep alt    |
| `¦`  | 00A6 | Na  | Y        | Y        | Y      | Y      | Y      | Y         | Y    | sep alt    |
| `▸`  | 25B8 | N   | Y        | Y        | -      | Y      | -      | Y         | Y    | dir        |
| `›`  | 203A | N   | Y        | Y        | Y      | Y      | Y      | Y         | Y    | dir alt    |
| `»`  | 00BB | N   | Y        | Y        | Y      | Y      | Y      | Y         | Y    | dir alt    |
| `▪`  | 25AA | N   | Y        | Y        | -      | Y      | -      | Y         | Y    | dir alt    |
| `⎇`  | 2387 | N   | -        | -        | -      | -      | -      | -         | -    | branch     |
| `⑂`  | 2442 | N   | -        | -        | -      | -      | -      | -         | -    | branch alt |
| `ᚴ`  | 16B4 | N   | -        | -        | -      | -      | -      | -         | -    | branch alt |
| `±`  | 00B1 | A   | Y        | Y        | Y      | Y      | Y      | Y         | Y    | branch alt |
| `⌥`  | 2325 | N   | -        | -        | -      | Y      | -      | Y         | -    | branch alt |
| `█`  | 2588 | A   | Y        | Y        | Y      | Y      | Y      | Y         | Y    | bar fill   |
| `░`  | 2591 | N   | Y        | Y        | Y      | Y      | Y      | Y         | Y    | bar empty  |
| `↺`  | 21BA | N   | -        | -        | -      | Y      | -      | -         | -    | cache      |
| `⟲`  | 27F2 | N   | -        | -        | -      | -      | -      | -         | -    | cache alt  |
| `♺`  | 267A | N   | -        | -        | -      | Y      | -      | -         | -    | cache alt  |
| `≋`  | 224B | N   | -        | -        | -      | Y      | -      | Y         | Y    | cache alt  |
| `◈`  | 25C8 | A   | Y        | -        | -      | Y      | -      | Y         | Y    | cache alt  |
| `Σ`  | 03A3 | A   | Y        | Y        | Y      | Y      | Y      | Y         | Y    | session    |
| `↯`  | 21AF | N   | -        | -        | -      | Y      | -      | -         | -    | quota      |
| `ϟ`  | 03DF | N   | -        | Y        | -      | Y      | -      | -         | Y    | quota alt  |
| `◔`  | 25D4 | N   | Y        | -        | -      | Y      | -      | Y         | Y    | quota alt  |
| `⌁`  | 2301 | N   | -        | -        | -      | Y      | -      | -         | -    | quota alt  |
| `↻`  | 21BB | N   | -        | -        | -      | Y      | -      | -         | -    | reset      |
| `⟳`  | 27F3 | N   | -        | -        | -      | -      | -      | -         | -    | reset alt  |
| `⧗`  | 29D7 | N   | -        | -        | -      | -      | -      | -         | -    | reset alt  |
| `…`  | 2026 | A   | Y        | Y        | Y      | Y      | Y      | Y         | Y    | ellipsis   |
| `@`  | 0040 | Na  | Y        | Y        | Y      | Y      | Y      | Y         | Y    | account    |

Single-width characters present in all five core fonts (found by intersecting cmaps, then
filtering to EAW N/Na/H): `▸ ▪ ▫ ▴ ▾ ► ◂ ◄ ◊ ◦ ░ ∙ ∆ ‹ › « » ¦ ‼` plus Latin-1 letters. No arrow
(U+2190-21FF), no math operator other than `∆ − ∙`, and no branch or cycle symbol is in all core
fonts. Of the original `symbol` column only `│ ▸ █ ░ Σ … @` are in all core fonts; `⎇ ↺ ↯ ↻` are
not (`↺ ↯ ↻` only in DejaVu Sans Mono, `⎇` in none).

## Recommended `symbol` set

Rule: present in all core fonts; EAW N/Na where an equally usable choice exists. The aim is that
no glyph depends on font fallback in a default terminal.

| Token                    | Recommended | EAW   | Core fonts | Legacy fonts           | Note                                                                                                 |
| ------------------------ | ----------- | ----- | ---------- | ---------------------- | ---------------------------------------------------------------------------------------------------- |
| `sep`                    | `¦`         | Na    | all        | all                    | CJK-safe. `│` (A) looks better and is in all fonts; use it only if you accept the A risk.            |
| `dir`                    | `▸ `        | N     | all        | not Lucida/Ubuntu 0.83 | Fallback `›` (all fonts).                                                                            |
| `branch`                 | `◦ `        | N     | all        | not Lucida/Ubuntu 0.83 | `⎇` is in no font; no branch glyph exists in the core set. Neutral marker; consider an empty prefix. |
| `bar.fill` / `bar.empty` | `█` / `░`   | A / N | all        | all                    | No N-width solid block exists in all fonts. `CLAUDE_STATUSLINE_ASCII_BAR` is the CJK-safe escape.    |
| `cache`                  | `◊ `        | N     | all        | not Lucida/Ubuntu 0.83 | `↺` only in DejaVu. Weak mnemonic; pair with the percent.                                            |
| `session`                | `Σ`         | A     | all        | all                    | Accepted trade-off: no N alternative. ASCII `s` is the text style.                                   |
| `quota`                  | `▴ `        | N     | all        | not Lucida/Ubuntu 0.83 | `↯` only in DejaVu. Weak mnemonic; the `5h` label carries the meaning.                               |
| `reset`                  | `▾`         | N     | all        | not Lucida/Ubuntu 0.83 | `↻` only in DejaVu. Reads as "counts down".                                                          |
| `week`                   | `7d `       | ASCII | all        | all                    | unchanged                                                                                            |
| `account` (icon on only) | `▫ `        | N     | all        | not Lucida/Ubuntu 0.83 | Neutral marker, shown only when the icon is on. `@` would double the one in an email.                |
| `ellipsis`               | `...`       | Na    | all        | all                    | `…` is A. 2 extra cells.                                                                             |
| `warn` / `critical`      | `!` / `!!`  | Na    | all        | all                    | unchanged                                                                                            |

## Changes to DESIGN.md §3.2 `symbol` column

| Token      | Old | New   | Reason                     |
| ---------- | --- | ----- | -------------------------- |
| `sep`      | `│` | `¦`   | EAW A -> Na                |
| `branch`   | `⎇` | `◦`   | `⎇` in none of the 7 fonts |
| `cache`    | `↺` | `◊`   | `↺` only in DejaVu         |
| `quota`    | `↯` | `▴`   | `↯` only in DejaVu         |
| `reset`    | `↻` | `▾`   | `↻` only in DejaVu         |
| `ellipsis` | `…` | `...` | EAW A -> Na                |

`dir ▸`, `bar █ ░`, `session Σ` are kept; `account` is `▫`, shown only when its icon is on. `█` and `Σ` stay EAW-ambiguous because no
single-width alternative exists in every font.

## Bar charsets (DESIGN.md §3.4)

Same method and font set as above (Y present, - absent).

| Char              | U+                                 | EAW | Cascadia | Consolas | Lucida | DejaVu | Ubuntu | JetBrains | Noto | Used by                      |
| ----------------- | ---------------------------------- | --- | -------- | -------- | ------ | ------ | ------ | --------- | ---- | ---------------------------- |
| `█`               | 2588                               | A   | Y        | Y        | Y      | Y      | Y      | Y         | Y    | block fill                   |
| `░`               | 2591                               | N   | Y        | Y        | Y      | Y      | Y      | Y         | Y    | block/shade empty            |
| `▓`               | 2593                               | A   | Y        | Y        | Y      | Y      | Y      | Y         | Y    | shade fill                   |
| `━`               | 2501                               | A   | Y        | Y        | -      | Y      | -      | Y         | Y    | line fill (charset dropped)  |
| `─`               | 2500                               | A   | Y        | Y        | Y      | Y      | Y      | Y         | Y    | line empty (charset dropped) |
| `●`               | 25CF                               | A   | Y        | Y        | -      | Y      | -      | Y         | Y    | dot fill                     |
| `○`               | 25CB                               | A   | Y        | Y        | Y      | Y      | -      | Y         | Y    | dot empty                    |
| `▪`               | 25AA                               | N   | Y        | Y        | -      | Y      | -      | Y         | Y    | alt dot fill                 |
| `▫`               | 25AB                               | N   | Y        | Y        | -      | Y      | -      | Y         | Y    | alt dot empty, account icon  |
| `▰`               | 25B0                               | N   | Y        | -        | -      | Y      | -      | -         | Y    | parallelogram fill           |
| `▱`               | 25B1                               | N   | Y        | -        | -      | Y      | -      | -         | Y    | parallelogram empty          |
| `⣀ ⣄ ⣤ ⣦ ⣶ ⣷ ⣿`   | 28C0 28C4 28E4 28E6 28F6 28F7 28FF | N   | Y        | -        | -      | -      | -      | -         | -    | braille                      |
| `•`               | 2022                               | A   | Y        | Y        | Y      | Y      | Y      | Y         | Y    | sep alt                      |
| `·`               | 00B7                               | A   | Y        | Y        | Y      | Y      | Y      | Y         | Y    | sep alt                      |
| `#` `.` `=` space | -                                  | Na  | Y        | Y        | Y      | Y      | Y      | Y         | Y    | ascii, equals                |

Findings:

- All seven §3.4 glyphs exist in all five core fonts (Cascadia, Consolas, DejaVu, JetBrains Mono,
  Noto). `━ ●` are missing from Lucida Console and Ubuntu Mono 0.83, and `○` from Ubuntu Mono 0.83.
- East Asian Width: only `░` is narrow. `█ ▓ ━ ─ ● ○` are all ambiguous, so in a CJK or
  "ambiguous = wide" terminal each bar cell may take two columns and the 10-cell bar doubles in
  width. As this is the same in every charset except `ascii`/`equals`, the real choice is
  "accept A" versus ASCII.

Recommendation:

- `block` (default): keep `█`/`░`. Best coverage (all seven fonts) and only half ambiguous.
- `shade`: keep `▓`/`░`. Same coverage as `block`.
- `line`: charset dropped; no recommendation.
- `parallelogram` (`▰▱`): narrow, but only in Cascadia, DejaVu and Noto. Missing from Consolas,
  JetBrains Mono, Lucida and Ubuntu Mono 0.83. Not safe as a default.
- `braille`: only in Cascadia of the seven fonts. Narrow, but depends on font fallback elsewhere.
  Not safe as a default.
- `dot`: coverage is fine in core fonts, but `● ○` are ambiguous and the pair is the most likely to
  look uneven across fonts. If a narrow dot bar is wanted, use `▪`/`▫` (narrow, in all core fonts,
  absent from Lucida and Ubuntu 0.83).
- `ascii`, `equals`: safe everywhere; the fallback for `text` style and for CJK users.
- Keep the existing `symbol` -> `ascii` fallback under `text` style. No charset needs to be dropped.

Separators `•` and `·` are in all seven fonts but are EAW ambiguous, the same trade-off as `│`.
`¦` remains the only all-font narrow separator.
