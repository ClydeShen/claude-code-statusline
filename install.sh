#!/usr/bin/env bash
set -euo pipefail

REPO="ClydeShen/claude-code-statusline"
MARKETPLACE="claude-code-statusline"
PLUGIN="statusline-config"
RAW_BASE="${STATUSLINE_RAW_BASE:-https://raw.githubusercontent.com/$REPO}"
REF="${STATUSLINE_REF:-master}"
NO_PLUGIN="${STATUSLINE_NO_PLUGIN:-}"
UNINSTALL="${STATUSLINE_UNINSTALL:-}"
PURGE="${STATUSLINE_PURGE:-}"

die() { echo "ERROR: $*" >&2; exit 1; }
say() { echo "$*"; }
usage() {
  cat <<'USAGE'
Claude Code status line installer (macOS, Linux, WSL, Git Bash).

  curl -fsSL https://raw.githubusercontent.com/ClydeShen/claude-code-statusline/master/install.sh | bash
  curl -fsSL .../install.sh | bash -s -- --ref v1.0.0 --no-plugin

Options: --no-plugin  --ref <tag|branch>  --uninstall  --purge  -h
Env: STATUSLINE_REF, STATUSLINE_NO_PLUGIN=1, STATUSLINE_UNINSTALL=1,
     STATUSLINE_PURGE=1, CLAUDE_CONFIG_DIR
USAGE
}
is_on() { case "${1:-}" in ""|0|false|no|off) return 1 ;; *) return 0 ;; esac; }

run_tool() {
  node - "$@" <<'TOOL_JS'
'use strict';
const fs = require('fs');
const path = require('path');
const mode = process.argv[2];
const args = process.argv.slice(3);
const BACKSLASH = String.fromCharCode(92);
const fwd = (p) => p.split(BACKSLASH).join('/');
const q = (p) => '"' + p + '"';

function fail(msg) {
  console.error('ERROR: ' + msg);
  process.exit(2);
}

function readJson(file, what) {
  let raw = fs.readFileSync(file, 'utf8');
  if (raw.charCodeAt(0) === 0xfeff) raw = raw.slice(1);
  if (!raw.trim()) return {};
  let obj = null;
  try {
    obj = JSON.parse(raw);
  } catch {
    obj = null;
  }
  if (obj && typeof obj === 'object' && !Array.isArray(obj)) return obj;
  return fail(what + ' (' + file + ') is not a valid JSON object; refusing to continue. Fix or move it, then re-run.');
}

function writeJson(file, obj) {
  const tmp = file + '.tmp-statusline';
  fs.writeFileSync(tmp, JSON.stringify(obj, null, 2) + '\n');
  fs.renameSync(tmp, file);
}

function readManifest(runtimeDir) {
  const file = path.join(runtimeDir, 'manifest.json');
  if (!fs.existsSync(file)) fail('manifest.json not found in ' + runtimeDir);
  const manifest = readJson(file, 'manifest.json');
  const files = manifest.files;
  if (!Number.isInteger(manifest.node) || manifest.node < 1) fail('manifest.json must set "node" to a positive integer');
  const ok = Array.isArray(files) && files.length > 0 && files.every((f) =>
    typeof f === 'string' && f.length > 0 && !f.includes(BACKSLASH) && !f.startsWith('/') &&
    !/^[A-Za-z]:/.test(f) && !f.split('/').some((seg) => seg === '..' || seg === '' || seg === '.'));
  if (!ok) fail('manifest.json must list relative runtime file paths in "files"');
  for (const entry of ['statusline.js', 'context-monitor.js']) {
    if (!files.includes(entry)) fail('manifest.json does not list ' + entry);
  }
  return { files, node: manifest.node };
}

function walk(dir, rel) {
  let out = [];
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const r = rel ? rel + '/' + e.name : e.name;
    if (e.isDirectory()) out = out.concat(walk(path.join(dir, e.name), r));
    else out.push(r);
  }
  return out;
}

function pruneEmptyDirs(dir) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (!e.isDirectory()) continue;
    const sub = path.join(dir, e.name);
    pruneEmptyDirs(sub);
    if (fs.readdirSync(sub).length === 0) fs.rmdirSync(sub);
  }
}

function isMonitor(h) {
  return h && typeof h.command === 'string' && h.command.includes('context-monitor.js');
}

function dropMonitor(cfg) {
  const post = cfg.hooks && cfg.hooks.PostToolUse;
  if (!Array.isArray(post)) return;
  cfg.hooks.PostToolUse = post
    .map((e) => (e && Array.isArray(e.hooks) ? Object.assign({}, e, { hooks: e.hooks.filter((h) => !isMonitor(h)) }) : e))
    .filter((e) => !(e && Array.isArray(e.hooks) && e.hooks.length === 0));
  if (cfg.hooks.PostToolUse.length === 0) delete cfg.hooks.PostToolUse;
  if (Object.keys(cfg.hooks).length === 0) delete cfg.hooks;
}

if (mode === 'manifest') {
  console.log(readManifest(args[0]).files.join('\n'));
} else if (mode === 'node-min') {
  console.log(String(readManifest(args[0]).node));
} else if (mode === 'sync') {
  const [runtimeDir, stableDir, pluginJson] = args;
  const files = readManifest(runtimeDir).files;
  for (const f of files) {
    const dest = path.join(stableDir, f);
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    fs.copyFileSync(path.join(runtimeDir, f), dest);
  }
  const keep = new Set(files.concat('VERSION'));
  for (const f of walk(stableDir, '')) {
    if (!keep.has(f)) {
      fs.unlinkSync(path.join(stableDir, f));
      console.log('removed stale ' + f);
    }
  }
  pruneEmptyDirs(stableDir);
  const version = readJson(pluginJson, 'plugin.json').version || 'unknown';
  fs.writeFileSync(path.join(stableDir, 'VERSION'), version + '\n');
  console.log('installed v' + version + ' (' + files.length + ' files) to ' + stableDir);
} else if (mode === 'install') {
  const [file, stableDir, backup] = args;
  const exists = fs.existsSync(file);
  const cfg = exists ? readJson(file, 'settings.json') : {};
  if (!fs.existsSync(backup)) {
    fs.mkdirSync(path.dirname(backup), { recursive: true });
    fs.writeFileSync(backup, exists ? fs.readFileSync(file) : '{}\n');
    console.log('backup: ' + backup);
  }
  const node = fwd(process.execPath);
  const script = (n) => fwd(path.join(stableDir, n));
  cfg.statusLine = Object.assign({}, cfg.statusLine, { type: 'command', command: q(node) + ' ' + q(script('statusline.js')) });
  dropMonitor(cfg);
  cfg.hooks = cfg.hooks || {};
  cfg.hooks.PostToolUse = (cfg.hooks.PostToolUse || []).concat({
    matcher: '',
    hooks: [{ type: 'command', command: q(node) + ' ' + q(script('context-monitor.js')) }],
  });
  fs.mkdirSync(path.dirname(file), { recursive: true });
  writeJson(file, cfg);
  console.log('settings: statusLine + context-monitor hook set');
} else if (mode === 'uninstall') {
  const [file, stableDir, backup] = args;
  const entry = fwd(path.join(stableDir, 'statusline.js'));
  if (!fs.existsSync(file)) {
    console.log('settings: none, nothing to restore');
  } else {
    const cfg = readJson(file, 'settings.json');
    const ours = cfg.statusLine && String(cfg.statusLine.command || '').includes(entry);
    if (!cfg.statusLine) {
      console.log('settings: no statusLine set, nothing to restore');
    } else if (!ours) {
      console.log('settings: statusLine left unchanged: it points elsewhere, not at ' + entry);
    } else if (fs.existsSync(backup)) {
      const prev = readJson(backup, 'settings backup');
      if (prev.statusLine) cfg.statusLine = prev.statusLine;
      else delete cfg.statusLine;
      console.log('settings: statusLine restored from backup');
    } else {
      delete cfg.statusLine;
      console.log('settings: statusLine removed (no backup)');
    }
    dropMonitor(cfg);
    writeJson(file, cfg);
  }
  if (fs.existsSync(backup)) {
    fs.unlinkSync(backup);
    console.log('removed backup ' + backup);
  }
  const stateDir = path.join(require('os').tmpdir(), 'claude-statusline');
  if (fs.existsSync(stateDir)) {
    fs.rmSync(stateDir, { recursive: true, force: true });
    console.log('removed state ' + stateDir);
  }
} else if (mode === 'duplicates') {
  const [listFile, plugin, marketplace] = args;
  let list = [];
  try {
    let raw = fs.readFileSync(listFile, 'utf8');
    if (raw.charCodeAt(0) === 0xfeff) raw = raw.slice(1);
    list = JSON.parse(raw);
  } catch {
    list = [];
  }
  for (const p of Array.isArray(list) ? list : []) {
    const id = p && typeof p.id === 'string' ? p.id : '';
    const at = id.indexOf('@');
    if (at > 0 && id.slice(0, at) === plugin && id.slice(at + 1) !== marketplace) {
      console.log(id + ' ' + (typeof p.scope === 'string' && p.scope ? p.scope : 'user'));
    }
  }
} else {
  fail('unknown mode ' + mode);
}
TOOL_JS
}

while [ $# -gt 0 ]; do
  case "$1" in
    --no-plugin) NO_PLUGIN=1 ;;
    --uninstall) UNINSTALL=1 ;;
    --purge) PURGE=1; UNINSTALL=1 ;;
    --ref) [ $# -ge 2 ] || die "--ref needs a value"; REF="$2"; shift ;;
    --ref=*) REF="${1#--ref=}" ;;
    -h|--help) usage; exit 0 ;;
    *) die "unknown option: $1 (try -h)" ;;
  esac
  shift
done
is_on "$PURGE" && UNINSTALL=1

CONFIG_DIR="${CLAUDE_CONFIG_DIR:-$HOME/.claude}"
STABLE_DIR="$CONFIG_DIR/statusline"
SETTINGS="$CONFIG_DIR/settings.json"
BACKUP="$CONFIG_DIR/settings.json.bak-statusline"
CONFIG_FILE="$CONFIG_DIR/statusline-config.json"

node_hint() {
  case "$(uname -s 2>/dev/null)" in
    Darwin) echo "brew install node   (or https://nodejs.org)" ;;
    MINGW*|MSYS*|CYGWIN*) echo "winget install OpenJS.NodeJS.LTS   (or https://nodejs.org)" ;;
    *) echo "your package manager (apt/dnf/pacman install nodejs), nvm, or https://nodejs.org" ;;
  esac
}
command -v node >/dev/null 2>&1 || die "Node.js is required for the status line but was not found. Install it with: $(node_hint)"

require_node() {
  local min have
  min="$(run_tool node-min "$1")"
  have="$(node -p 'process.versions.node.split(".")[0]')"
  [ "$have" -ge "$min" ] || die "Node.js $min+ is required (found $(node -v)). Install it with: $(node_hint)"
}

if is_on "$UNINSTALL"; then
  say "Uninstalling Claude Code status line from $CONFIG_DIR"
  run_tool uninstall "$SETTINGS" "$STABLE_DIR" "$BACKUP"
  rm -rf "$STABLE_DIR"
  say "removed $STABLE_DIR"
  if [ -f "$CONFIG_FILE" ]; then
    if is_on "$PURGE"; then
      rm -f "$CONFIG_FILE"
      say "removed $CONFIG_FILE"
    else
      say "kept $CONFIG_FILE (use --purge to delete it)"
    fi
  fi
  say "If the plugin is installed, remove it inside Claude Code:  /plugin uninstall $PLUGIN@$MARKETPLACE"
  say "Done. Restart Claude Code."
  exit 0
fi

SRC=""
SELF="${BASH_SOURCE[0]:-}"
if [ -n "$SELF" ] && [ -f "$SELF" ]; then
  here="$(cd "$(dirname "$SELF")" && pwd)"
  [ -f "$here/plugins/$PLUGIN/runtime/manifest.json" ] && SRC="$here"
fi

TMP=""
cleanup() { if [ -n "$TMP" ]; then rm -rf "$TMP"; fi; return 0; }
trap cleanup EXIT

if [ -n "$SRC" ]; then
  RUNTIME_SRC="$SRC/plugins/$PLUGIN/runtime"
  PLUGIN_JSON="$SRC/plugins/$PLUGIN/.claude-plugin/plugin.json"
  require_node "$RUNTIME_SRC"
  say "Using local files from $SRC"
else
  command -v curl >/dev/null 2>&1 || die "curl is required to download the scripts (or clone the repo and run ./install.sh)."
  TMP="$(mktemp -d 2>/dev/null || mktemp -d -t statusline)"
  RUNTIME_SRC="$TMP/runtime"
  PLUGIN_JSON="$TMP/plugin.json"
  RUNTIME_URL="$RAW_BASE/$REF/plugins/$PLUGIN/runtime"
  say "Downloading from $REPO@$REF"
  mkdir -p "$RUNTIME_SRC"
  curl -fsSL "$RUNTIME_URL/manifest.json" -o "$RUNTIME_SRC/manifest.json" \
    || die "download failed: $RUNTIME_URL/manifest.json (check network and --ref)"
  curl -fsSL "$RAW_BASE/$REF/plugins/$PLUGIN/.claude-plugin/plugin.json" -o "$PLUGIN_JSON" \
    || die "download failed: plugin.json at ref $REF"
  require_node "$RUNTIME_SRC"
  run_tool manifest "$RUNTIME_SRC" > "$TMP/files.txt"
  while IFS= read -r f; do
    mkdir -p "$RUNTIME_SRC/$(dirname "$f")"
    curl -fsSL "$RUNTIME_URL/$f" -o "$RUNTIME_SRC/$f" || die "download failed: $RUNTIME_URL/$f"
  done < "$TMP/files.txt"
fi

mkdir -p "$STABLE_DIR"
run_tool sync "$RUNTIME_SRC" "$STABLE_DIR" "$PLUGIN_JSON"

SAMPLE='{"model":{"display_name":"Opus"},"workspace":{"current_dir":"."},"context_window":{"remaining_percentage":62,"total_tokens":1000000}}'
OUT="$(printf '%s' "$SAMPLE" | node "$STABLE_DIR/statusline.js" 2>/dev/null || true)"
[ -n "$OUT" ] || die "smoke test failed: $STABLE_DIR/statusline.js produced no output (settings.json was not modified)"
say "smoke test: $OUT"

run_tool install "$SETTINGS" "$STABLE_DIR" "$BACKUP"

PLUGIN_NOTE=""
if is_on "$NO_PLUGIN"; then
  PLUGIN_NOTE="skipped (--no-plugin)"
elif command -v claude >/dev/null 2>&1; then
  MARKETPLACE_SRC="$REPO"
  if [ -n "$SRC" ]; then MARKETPLACE_SRC="$SRC"; fi
  if claude plugin marketplace list </dev/null 2>/dev/null | grep -q "$MARKETPLACE"; then
    say "marketplace $MARKETPLACE already added"
  elif claude plugin marketplace add "$MARKETPLACE_SRC" </dev/null >/dev/null 2>&1; then
    say "added marketplace $MARKETPLACE"
  else
    PLUGIN_NOTE="marketplace add failed"
  fi
  if [ -z "$PLUGIN_NOTE" ]; then
    DUP_FILE="$(mktemp 2>/dev/null || mktemp -t statusline)"
    claude plugin list --json </dev/null >"$DUP_FILE" 2>/dev/null || true
    DUPES="$(run_tool duplicates "$DUP_FILE" "$PLUGIN" "$MARKETPLACE" 2>/dev/null || true)"
    rm -f "$DUP_FILE"
    if [ -n "$DUPES" ]; then
      printf '%s
' "$DUPES" | while read -r dup_id dup_scope; do
        if claude plugin uninstall "$dup_id" --scope "$dup_scope" </dev/null >/dev/null 2>&1; then
          say "removed duplicate plugin $dup_id ($dup_scope)"
        else
          say "could not remove duplicate plugin $dup_id ($dup_scope); remove it inside Claude Code: /plugin uninstall $dup_id"
        fi
      done
    fi
    if claude plugin list </dev/null 2>/dev/null | grep -q "$PLUGIN@$MARKETPLACE"; then
      if claude plugin update "$PLUGIN@$MARKETPLACE" </dev/null >/dev/null 2>&1; then
        say "updated plugin $PLUGIN"
      else
        say "could not update plugin $PLUGIN; run: claude plugin update $PLUGIN@$MARKETPLACE"
      fi
      PLUGIN_NOTE="already installed"
    elif claude plugin install "$PLUGIN@$MARKETPLACE" </dev/null >/dev/null 2>&1; then
      say "installed plugin $PLUGIN"
      PLUGIN_NOTE="installed"
    else
      PLUGIN_NOTE="plugin install failed"
    fi
  fi
else
  PLUGIN_NOTE="claude CLI not found"
fi
case "$PLUGIN_NOTE" in
  installed|"already installed") ;;
  *)
    say "Plugin step: $PLUGIN_NOTE. To get /statusline-config, run inside Claude Code:"
    say "  /plugin marketplace add $REPO"
    say "  /plugin install $PLUGIN@$MARKETPLACE"
    ;;
esac

say ""
say "Installed. Restart Claude Code to see the status line."
say "Configure it with /statusline-config (needs the plugin). Update: re-run this command. Uninstall: install.sh --uninstall"
