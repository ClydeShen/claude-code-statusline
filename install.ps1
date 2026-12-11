param(
    [switch]$NoPlugin,
    [switch]$Uninstall,
    [switch]$Purge,
    [switch]$Help,
    [string]$Ref
)

$ErrorActionPreference = 'Stop'
try { [Net.ServicePointManager]::SecurityProtocol = [Net.ServicePointManager]::SecurityProtocol -bor [Net.SecurityProtocolType]::Tls12 } catch { }

$Repo = 'ClydeShen/claude-code-statusline'
$Marketplace = 'claude-code-statusline'
$Plugin = 'statusline-config'
$RawBase = if ($env:STATUSLINE_RAW_BASE) { $env:STATUSLINE_RAW_BASE } else { "https://raw.githubusercontent.com/$Repo" }

function Test-Flag($Value) { return ($Value -and $Value -notmatch '^(0|false|no|off)$') }
function Stop-Install($Message) { Write-Host "ERROR: $Message" -ForegroundColor Red; exit 1 }
function Write-Info($Message) { Write-Host $Message }

function Show-Usage {
    @'
Claude Code status line installer for Windows (PowerShell 5.1 and 7+, no admin needed).

  irm https://raw.githubusercontent.com/ClydeShen/claude-code-statusline/master/install.ps1 | iex

iex cannot take arguments, so options are also read from environment variables:
  $env:STATUSLINE_REF = 'v1.0.0'      git tag or branch to install (default master)
  $env:STATUSLINE_NO_PLUGIN = '1'     skip the Claude Code plugin step
  $env:STATUSLINE_UNINSTALL = '1'     uninstall
  $env:STATUSLINE_PURGE = '1'         uninstall and delete statusline-config.json

From a clone: .\install.ps1 [-NoPlugin] [-Ref v1.0.0] [-Uninstall] [-Purge] [-Help]
Config dir: $env:CLAUDE_CONFIG_DIR, else ~\.claude
'@
}
$ToolJs = @'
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
'@
$ToolPath = Join-Path ([IO.Path]::GetTempPath()) "statusline-tool-$PID.js"
$Tmp = $null

if ($Help) { Show-Usage; return }
function Assert-NodeVersion($RuntimeDir) {
    $min = [int](& node $ToolPath node-min $RuntimeDir)
    if ($LASTEXITCODE -ne 0) { Stop-Install 'invalid manifest.json (see message above)' }
    $have = [int](((& node -v) | Select-Object -First 1).TrimStart('v').Split('.')[0])
    if ($have -lt $min) { Stop-Install "Node.js $min+ is required (found $(& node -v)). Install it with: winget install OpenJS.NodeJS.LTS   (or https://nodejs.org), then re-run." }
}

function Invoke-Tool {
    & node $ToolPath @args
    if ($LASTEXITCODE -ne 0) { Stop-Install "step failed: $($args[0]) (see message above)" }
}

try {
    if (-not $Ref) { $Ref = if ($env:STATUSLINE_REF) { $env:STATUSLINE_REF } else { 'master' } }
    $PurgeOn = $Purge.IsPresent -or (Test-Flag $env:STATUSLINE_PURGE)
    $UninstallOn = $Uninstall.IsPresent -or $PurgeOn -or (Test-Flag $env:STATUSLINE_UNINSTALL)
    $NoPluginOn = $NoPlugin.IsPresent -or (Test-Flag $env:STATUSLINE_NO_PLUGIN)

    $HomeDir = if ($env:USERPROFILE) { $env:USERPROFILE } else { $HOME }
    $ConfigDir = if ($env:CLAUDE_CONFIG_DIR) { $env:CLAUDE_CONFIG_DIR } else { Join-Path $HomeDir '.claude' }
    $StableDir = Join-Path $ConfigDir 'statusline'
    $Settings = Join-Path $ConfigDir 'settings.json'
    $Backup = Join-Path $ConfigDir 'settings.json.bak-statusline'
    $ConfigFile = Join-Path $ConfigDir 'statusline-config.json'

    $NodeCmd = Get-Command node -ErrorAction SilentlyContinue
    if (-not $NodeCmd) {
        Stop-Install 'Node.js is required for the status line but was not found. Install it with: winget install OpenJS.NodeJS.LTS   (or https://nodejs.org), then re-run.'
    }

    [IO.File]::WriteAllText($ToolPath, $ToolJs, (New-Object Text.UTF8Encoding($false)))
    if ($UninstallOn) {
        Write-Info "Uninstalling Claude Code status line from $ConfigDir"
        Invoke-Tool uninstall $Settings $StableDir $Backup
        if (Test-Path $StableDir) { Remove-Item $StableDir -Recurse -Force }
        Write-Info "removed $StableDir"
        if (Test-Path $ConfigFile) {
            if ($PurgeOn) {
                Remove-Item $ConfigFile -Force
                Write-Info "removed $ConfigFile"
            } else {
                Write-Info "kept $ConfigFile (use -Purge / `$env:STATUSLINE_PURGE=1 to delete it)"
            }
        }
        Write-Info "If the plugin is installed, remove it inside Claude Code:  /plugin uninstall $Plugin@$Marketplace"
        Write-Info 'Done. Restart Claude Code.'
        exit 0
    }
    $Src = $null
    $ScriptRoot = $null
    try { $ScriptRoot = Split-Path -Parent $MyInvocation.MyCommand.Path } catch { }
    if ($ScriptRoot -and (Test-Path (Join-Path $ScriptRoot "plugins/$Plugin/runtime/manifest.json"))) { $Src = $ScriptRoot }

    if ($Src) {
        $RuntimeSrc = Join-Path $Src "plugins/$Plugin/runtime"
        $PluginJson = Join-Path $Src "plugins/$Plugin/.claude-plugin/plugin.json"
        Assert-NodeVersion $RuntimeSrc
        Write-Info "Using local files from $Src"
    } else {
        $Tmp = Join-Path ([IO.Path]::GetTempPath()) "statusline-dl-$PID"
        $RuntimeSrc = Join-Path $Tmp 'runtime'
        $PluginJson = Join-Path $Tmp 'plugin.json'
        $RuntimeUrl = "$RawBase/$Ref/plugins/$Plugin/runtime"
        New-Item -ItemType Directory -Force -Path $RuntimeSrc | Out-Null
        Write-Info "Downloading from $Repo@$Ref"
        try {
            Invoke-WebRequest -UseBasicParsing "$RuntimeUrl/manifest.json" -OutFile (Join-Path $RuntimeSrc 'manifest.json')
            Invoke-WebRequest -UseBasicParsing "$RawBase/$Ref/plugins/$Plugin/.claude-plugin/plugin.json" -OutFile $PluginJson
            Assert-NodeVersion $RuntimeSrc
            $Files = @(& node $ToolPath manifest $RuntimeSrc)
            if ($LASTEXITCODE -ne 0) { Stop-Install 'invalid manifest.json (see message above)' }
            foreach ($f in $Files) {
                $dest = Join-Path $RuntimeSrc $f
                New-Item -ItemType Directory -Force -Path (Split-Path -Parent $dest) | Out-Null
                Invoke-WebRequest -UseBasicParsing "$RuntimeUrl/$f" -OutFile $dest
            }
        } catch {
            Stop-Install "download failed from $RuntimeUrl (check network and -Ref): $($_.Exception.Message)"
        }
    }
    New-Item -ItemType Directory -Force -Path $StableDir | Out-Null
    Invoke-Tool sync $RuntimeSrc $StableDir $PluginJson
    $Sample = '{"model":{"display_name":"Opus"},"workspace":{"current_dir":"."},"context_window":{"remaining_percentage":62,"total_tokens":1000000}}'
    $Entry = Join-Path $StableDir 'statusline.js'
    $psi = New-Object Diagnostics.ProcessStartInfo
    $psi.FileName = $NodeCmd.Source
    $psi.Arguments = '"' + $Entry + '"'
    $psi.RedirectStandardInput = $true; $psi.RedirectStandardOutput = $true; $psi.RedirectStandardError = $true
    $psi.UseShellExecute = $false; $psi.CreateNoWindow = $true
    $proc = [Diagnostics.Process]::Start($psi)
    $bytes = (New-Object Text.UTF8Encoding($false)).GetBytes($Sample)
    $proc.StandardInput.BaseStream.Write($bytes, 0, $bytes.Length)
    $proc.StandardInput.Close()
    $null = $proc.StandardError.ReadToEndAsync()
    $Out = $proc.StandardOutput.ReadToEnd().Trim()
    $proc.WaitForExit()
    if (-not $Out) { Stop-Install "smoke test failed: $Entry produced no output (settings.json was not modified)" }
    Write-Info "smoke test: $Out"
    Invoke-Tool install $Settings $StableDir $Backup
    $PluginNote = ''
    if ($NoPluginOn) {
        $PluginNote = 'skipped (-NoPlugin)'
    } elseif (Get-Command claude -ErrorAction SilentlyContinue) {
        $MarketplaceSrc = if ($Src) { $Src } else { $Repo }
        $prev = $ErrorActionPreference; $ErrorActionPreference = 'Continue'
        try {
            $mlist = (& claude plugin marketplace list 2>&1 | Out-String)
            if ($mlist -match [regex]::Escape($Marketplace)) {
                Write-Info "marketplace $Marketplace already added"
            } else {
                & claude plugin marketplace add $MarketplaceSrc *> $null
                if ($LASTEXITCODE -eq 0) { Write-Info "added marketplace $Marketplace" } else { $PluginNote = 'marketplace add failed' }
            }
            if (-not $PluginNote) {
                $dupFile = Join-Path ([IO.Path]::GetTempPath()) "statusline-plugins-$PID.json"
                [IO.File]::WriteAllText($dupFile, ((& claude plugin list --json 2>$null) | Out-String), (New-Object Text.UTF8Encoding($false)))
                $dupes = @(& node $ToolPath duplicates $dupFile $Plugin $Marketplace 2>$null)
                Remove-Item $dupFile -Force -ErrorAction SilentlyContinue
                foreach ($dup in $dupes) {
                    if (-not $dup) { continue }
                    $dupId, $dupScope = $dup -split ' ', 2
                    & claude plugin uninstall $dupId --scope $dupScope *> $null
                    if ($LASTEXITCODE -eq 0) { Write-Info "removed duplicate plugin $dupId ($dupScope)" } else { Write-Info "could not remove duplicate plugin $dupId ($dupScope); remove it inside Claude Code: /plugin uninstall $dupId" }
                }
                $plist = (& claude plugin list 2>&1 | Out-String)
                if ($plist -match [regex]::Escape("$Plugin@$Marketplace")) {
                    & claude plugin update "$Plugin@$Marketplace" *> $null
                    if ($LASTEXITCODE -eq 0) { Write-Info "updated plugin $Plugin" } else { Write-Info "could not update plugin $Plugin; run: claude plugin update $Plugin@$Marketplace" }
                    $PluginNote = 'already installed'
                } else {
                    & claude plugin install "$Plugin@$Marketplace" *> $null
                    if ($LASTEXITCODE -eq 0) { Write-Info "installed plugin $Plugin"; $PluginNote = 'installed' } else { $PluginNote = 'plugin install failed' }
                }
            }
        } finally { $ErrorActionPreference = $prev }
    } else {
        $PluginNote = 'claude CLI not found'
    }
    if ($PluginNote -notin 'installed', 'already installed') {
        Write-Info "Plugin step: $PluginNote. To get /statusline-config, run inside Claude Code:"
        Write-Info "  /plugin marketplace add $Repo"
        Write-Info "  /plugin install $Plugin@$Marketplace"
    }

    Write-Info ''
    Write-Info 'Installed. Restart Claude Code to see the status line.'
    Write-Info 'Configure it with /statusline-config (needs the plugin). Update: re-run this command. Uninstall: .\install.ps1 -Uninstall'
} finally {
    Remove-Item $ToolPath -Force -ErrorAction SilentlyContinue
    if ($Tmp) { Remove-Item $Tmp -Recurse -Force -ErrorAction SilentlyContinue }
}
