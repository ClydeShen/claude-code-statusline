# Security Policy

## Supported versions

Only the latest `master` (and the latest release, if one is tagged) is
supported. Please update before reporting.

## Reporting a vulnerability

Do **not** open a public issue. Report privately through GitHub:
<https://github.com/ClydeShen/claude-code-statusline/security/advisories/new>

Include what you found, how to reproduce it, and the impact you expect.

## Scope

The scripts run on every status-line refresh (and `context-monitor.js` after
tool calls) with your user's privileges. In scope:

- Code execution or command injection via crafted input: the JSON Claude Code
  pipes in, transcript contents, git branch/remote names, or the config file.
- Reading transcripts and git state beyond what the status line needs.
- Unsafe writes: temp files, `~/.claude/statusline-config.json`, or
  `settings.json` edits made by `install.sh` / `install.ps1`.
- Installer behaviour that downloads or runs something unexpected.

Out of scope: issues that require an attacker who already controls your
`~/.claude` directory or Claude Code itself, and terminal-emulator bugs.

## Response

This is a hobby project maintained on a best-effort basis. I aim to
acknowledge reports within about a week and will credit reporters who want it.
