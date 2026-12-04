# Fonts

What each output style needs from your terminal font. The style comparison is in the [README](../README.md#status-line-styles-bar-characters-and-fonts); the per-glyph width audit is in [GLYPHS.md](GLYPHS.md).

## Emoji font (emoji style only)

- Windows: Segoe UI Emoji ships with the OS.
- macOS: Apple Color Emoji ships with the OS.
- Linux: install Noto Color Emoji, then restart the terminal.

```bash
sudo apt install fonts-noto-color-emoji      # Debian, Ubuntu
sudo dnf install google-noto-color-emoji-fonts   # Fedora
sudo pacman -S noto-fonts-emoji              # Arch
```

If emoji show as boxes, the font is missing or the terminal does not fall back to it. Switch to
the `symbol` style.

## CJK locales and ambiguous width

Some characters (for example `│ █ Σ …`) are "East Asian Ambiguous": terminals in Chinese,
Japanese or Korean locales, or with an "ambiguous characters are wide" option, may draw them two
cells wide. The line then looks misaligned or truncates early. The `symbol` set avoids ambiguous
characters except `█` and `Σ`. If a bar still looks wrong, set that module's bar to `ascii`, or use the `text`
style. [GLYPHS.md](GLYPHS.md) lists the width of each character.

## Troubleshooting

- A glyph shows as a box or from a different font: your terminal font lacks it. Use a font listed
  above, or the `text` style.
- Characters misaligned: use a monospace font and check the ambiguous-width setting above.
