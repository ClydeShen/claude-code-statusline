'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const cp = require('child_process');

const ROOT = path.join(__dirname, '..', '..');
const RUNTIME = path.join(ROOT, 'plugins/statusline-config/runtime');
const ENTRY = path.join(RUNTIME, 'statusline.js');
const SAMPLE = JSON.stringify({
  model: { display_name: 'Opus' },
  workspace: { current_dir: ROOT },
  session_id: 'install-test',
  context_window: { remaining_percentage: 62, total_tokens: 1000000 },
});

function has(cmd, args) {
  try {
    return cp.spawnSync(cmd, args, { stdio: 'ignore' }).status === 0;
  } catch {
    return false;
  }
}
const bashOk =
  process.platform !== 'win32' ? has('bash', ['--version']) : has('bash', ['--version']);
const psCmds = ['pwsh', 'powershell'].filter((c) => has(c, ['-NoProfile', '-Command', 'exit 0']));

function sandbox() {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'sl-inst-'));
  const cfg = path.join(home, 'cfg');
  fs.mkdirSync(cfg);
  const env = Object.assign({}, process.env, {
    HOME: home,
    USERPROFILE: home,
    CLAUDE_CONFIG_DIR: cfg,
    STATUSLINE_NO_PLUGIN: '1',
  });
  delete env.STATUSLINE_UNINSTALL;
  delete env.STATUSLINE_PURGE;
  delete env.STATUSLINE_REF;
  return { home, cfg, env, settings: path.join(cfg, 'settings.json') };
}
const readJson = (f) => JSON.parse(fs.readFileSync(f, 'utf8'));
const monitorCount = (s) =>
  ((s.hooks && s.hooks.PostToolUse) || []).reduce(
    (n, e) => n + (e.hooks || []).filter((h) => /context-monitor\.js/.test(h.command)).length,
    0,
  );

function exercise(run) {
  const sb = sandbox();
  try {
    const legacy = {
      statusLine: { type: 'command', command: 'node ~/.claude/statusline.js' },
      hooks: {
        PostToolUse: [
          {
            matcher: '',
            hooks: [{ type: 'command', command: 'node ~/.claude/context-monitor.js' }],
          },
        ],
      },
      keep: 1,
    };
    fs.writeFileSync(sb.settings, JSON.stringify(legacy));

    const stable = path.join(sb.cfg, 'statusline');
    fs.mkdirSync(path.join(stable, 'oldlib'), { recursive: true });
    fs.writeFileSync(path.join(stable, 'old-flat-cache-stats.js'), '//');
    fs.writeFileSync(path.join(stable, 'oldlib', 'x.js'), '//');
    fs.writeFileSync(path.join(sb.cfg, 'statusline-config.json'), '{}');
    run(sb, []);
    const manifest = readJson(path.join(RUNTIME, 'manifest.json')).files;
    for (const f of manifest.concat('VERSION')) {
      assert.ok(fs.existsSync(path.join(stable, f)), f + ' installed');
    }
    assert.ok(!fs.existsSync(path.join(stable, 'old-flat-cache-stats.js')), 'stale file pruned');
    assert.ok(!fs.existsSync(path.join(stable, 'oldlib')), 'stale dir pruned');
    assert.ok(fs.existsSync(path.join(sb.cfg, 'statusline-config.json')), 'user config untouched');
    const version = readJson(
      path.join(ROOT, 'plugins/statusline-config/.claude-plugin/plugin.json'),
    ).version;
    assert.strictEqual(fs.readFileSync(path.join(stable, 'VERSION'), 'utf8').trim(), version);

    let s = readJson(sb.settings);
    assert.match(s.statusLine.command, /^"[^"]*node[^"]*" "[^"]+\/statusline\/statusline\.js"$/i);
    assert.ok(!s.statusLine.command.includes('\\'), 'forward slashes only');
    assert.strictEqual(s.keep, 1);
    assert.strictEqual(monitorCount(s), 1, 'legacy hook migrated, not duplicated');
    const backup = sb.settings + '.bak-statusline';
    assert.deepStrictEqual(readJson(backup), legacy);

    const out = cp.execFileSync(process.execPath, [path.join(stable, 'statusline.js')], {
      input: SAMPLE,
      encoding: 'utf8',
    });
    assert.ok(out.length > 0);

    run(sb, []);
    s = readJson(sb.settings);
    assert.strictEqual(monitorCount(s), 1);
    assert.deepStrictEqual(readJson(backup), legacy, 'backup created once');

    run(sb, ['uninstall']);
    s = readJson(sb.settings);
    assert.deepStrictEqual(s.statusLine, legacy.statusLine);
    assert.strictEqual(monitorCount(s), 0);
    assert.ok(!fs.existsSync(stable));
    assert.ok(
      fs.existsSync(path.join(sb.cfg, 'statusline-config.json')),
      'config kept without purge',
    );
    run(sb, ['purge']);
    assert.ok(!fs.existsSync(path.join(sb.cfg, 'statusline-config.json')), 'purge removes config');
  } finally {
    fs.rmSync(sb.home, { recursive: true, force: true });
  }
}

test(
  'install.sh: install, update from an old flat layout (stale files pruned, user config kept), re-run without duplicate hook or second backup, uninstall, purge',
  { skip: !bashOk && 'bash not available' },
  () => {
    exercise((sb, mode) => {
      const flag = { uninstall: ['--uninstall'], purge: ['--purge'] }[mode[0]] || [];
      cp.execFileSync('bash', [path.join(ROOT, 'install.sh'), ...flag], {
        env: sb.env,
        stdio: 'pipe',
      });
    });
  },
);

for (const ps of psCmds) {
  test(`install.ps1 (${ps}): install, re-run, uninstall`, () => {
    exercise((sb, mode) => {
      const flag = { uninstall: ['-Uninstall'], purge: ['-Purge'] }[mode[0]] || [];
      cp.execFileSync(
        ps,
        [
          '-NoProfile',
          '-ExecutionPolicy',
          'Bypass',
          '-File',
          path.join(ROOT, 'install.ps1'),
          ...flag,
        ],
        { env: sb.env, stdio: 'pipe' },
      );
    });
  });
}

test(
  'install.sh: refuses to clobber invalid settings.json',
  { skip: !bashOk && 'bash not available' },
  () => {
    const sb = sandbox();
    try {
      fs.writeFileSync(sb.settings, '{ not json');
      assert.throws(() =>
        cp.execFileSync('bash', [path.join(ROOT, 'install.sh')], { env: sb.env, stdio: 'pipe' }),
      );
      assert.strictEqual(fs.readFileSync(sb.settings, 'utf8'), '{ not json');
    } finally {
      fs.rmSync(sb.home, { recursive: true, force: true });
    }
  },
);

test(
  'install.ps1: uninstall without a config file prints no "kept" line',
  { skip: !psCmds.length && 'no PowerShell' },
  () => {
    const sb = sandbox();
    try {
      const run = (...a) =>
        cp.execFileSync(
          psCmds[psCmds.length - 1],
          [
            '-NoProfile',
            '-ExecutionPolicy',
            'Bypass',
            '-File',
            path.join(ROOT, 'install.ps1'),
            ...a,
          ],
          { env: sb.env, encoding: 'utf8' },
        );
      run();
      assert.doesNotMatch(run('-Uninstall'), /kept .*statusline-config\.json/);
    } finally {
      fs.rmSync(sb.home, { recursive: true, force: true });
    }
  },
);

const BOM = String.fromCharCode(0xfeff);

test('BOM-prefixed stdin renders ', () => {
  const cfg = fs.mkdtempSync(path.join(os.tmpdir(), 'sl-bom-'));
  const env = Object.assign({}, process.env, { CLAUDE_CONFIG_DIR: cfg });
  try {
    const plain = cp.execFileSync(process.execPath, [ENTRY], {
      input: SAMPLE,
      encoding: 'utf8',
      env,
    });
    const bom = cp.execFileSync(process.execPath, [ENTRY], {
      input: BOM + SAMPLE,
      encoding: 'utf8',
      env,
    });
    assert.ok(bom.length > 0);
    assert.strictEqual(bom, plain);
  } finally {
    fs.rmSync(cfg, { recursive: true, force: true });
  }
});

test('BOM-prefixed statusline-config.json is honoured', () => {
  const cfg = fs.mkdtempSync(path.join(os.tmpdir(), 'sl-bom-'));
  const env = Object.assign({}, process.env, { CLAUDE_CONFIG_DIR: cfg });
  const run = () =>
    cp.execFileSync(process.execPath, [ENTRY], { input: SAMPLE, encoding: 'utf8', env });
  try {
    const defaults = run();
    const conf = JSON.stringify({
      version: 2,
      style: 'text',
      modules: [{ id: 'model', on: true }],
    });
    fs.writeFileSync(path.join(cfg, 'statusline-config.json'), conf);
    const plain = run();
    fs.writeFileSync(path.join(cfg, 'statusline-config.json'), BOM + conf);
    assert.notStrictEqual(
      plain,
      defaults,
      'config must change the output for this test to mean anything',
    );
    assert.strictEqual(run(), plain);
  } finally {
    fs.rmSync(cfg, { recursive: true, force: true });
  }
});

test(
  'installer patcher accepts a BOM-prefixed settings.json and writes it back without one',
  { skip: !bashOk && 'bash not available' },
  () => {
    const sb = sandbox();
    try {
      fs.writeFileSync(sb.settings, BOM + JSON.stringify({ keep: 1 }));
      cp.execFileSync('bash', [path.join(ROOT, 'install.sh')], { env: sb.env, stdio: 'pipe' });
      const raw = fs.readFileSync(sb.settings, 'utf8');
      assert.notStrictEqual(raw.charCodeAt(0), 0xfeff);
      assert.strictEqual(JSON.parse(raw).keep, 1);
      cp.execFileSync('bash', [path.join(ROOT, 'install.sh'), '--uninstall'], {
        env: sb.env,
        stdio: 'pipe',
      });
      assert.strictEqual(JSON.parse(fs.readFileSync(sb.settings, 'utf8')).keep, 1);
    } finally {
      fs.rmSync(sb.home, { recursive: true, force: true });
    }
  },
);

for (const ps of psCmds) {
  test(`install.ps1 (${ps}): BOM-prefixed settings.json`, () => {
    const sb = sandbox();
    try {
      fs.writeFileSync(sb.settings, BOM + JSON.stringify({ keep: 1 }));
      cp.execFileSync(
        ps,
        ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', path.join(ROOT, 'install.ps1')],
        { env: sb.env, stdio: 'pipe' },
      );
      const raw = fs.readFileSync(sb.settings, 'utf8');
      assert.notStrictEqual(raw.charCodeAt(0), 0xfeff);
      assert.strictEqual(JSON.parse(raw).keep, 1);
    } finally {
      fs.rmSync(sb.home, { recursive: true, force: true });
    }
  });
}

function fakeClone(sb, nodeMin) {
  const clone = path.join(sb.home, 'clone');
  const pdir = path.join(clone, 'plugins/statusline-config');
  fs.cpSync(RUNTIME, path.join(pdir, 'runtime'), { recursive: true });
  fs.cpSync(
    path.join(ROOT, 'plugins/statusline-config/.claude-plugin'),
    path.join(pdir, '.claude-plugin'),
    { recursive: true },
  );
  const mf = path.join(pdir, 'runtime/manifest.json');
  const m = readJson(mf);
  m.node = nodeMin;
  fs.writeFileSync(mf, JSON.stringify(m));
  for (const f of ['install.sh', 'install.ps1'])
    fs.copyFileSync(path.join(ROOT, f), path.join(clone, f));
  return clone;
}
function refuses(sb, cmd, args, nodeMin) {
  fs.writeFileSync(sb.settings, '{"keep":1}');
  const r = cp.spawnSync(cmd, args, { env: sb.env, encoding: 'utf8' });
  assert.notStrictEqual(r.status, 0);
  assert.ok(
    (r.stdout + r.stderr).includes('Node.js ' + nodeMin + '+ is required'),
    r.stdout + r.stderr,
  );
  assert.strictEqual(fs.readFileSync(sb.settings, 'utf8'), '{"keep":1}');
  assert.ok(!fs.existsSync(path.join(sb.cfg, 'statusline')));
}
test(
  'install.sh: refuses when Node is older than the manifest minimum',
  { skip: !bashOk && 'bash not available' },
  () => {
    const sb = sandbox();
    try {
      refuses(sb, 'bash', [path.join(fakeClone(sb, 999), 'install.sh')], 999);
    } finally {
      fs.rmSync(sb.home, { recursive: true, force: true });
    }
  },
);
for (const ps of psCmds) {
  test(`install.ps1 (${ps}): refuses when Node is older than the manifest minimum`, () => {
    const sb = sandbox();
    try {
      refuses(
        sb,
        ps,
        [
          '-NoProfile',
          '-ExecutionPolicy',
          'Bypass',
          '-File',
          path.join(fakeClone(sb, 999), 'install.ps1'),
        ],
        999,
      );
    } finally {
      fs.rmSync(sb.home, { recursive: true, force: true });
    }
  });
}

test('installers name the same repo and marketplace as the manifests', () => {
  const marketplace = JSON.parse(
    fs.readFileSync(path.join(ROOT, '.claude-plugin/marketplace.json'), 'utf8'),
  ).name;
  const repoUrl = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8')).repository
    .url;
  const repo = repoUrl.match(/github\.com\/(.+?)\.git$/)[1];
  const sh = fs.readFileSync(path.join(ROOT, 'install.sh'), 'utf8');
  const ps = fs.readFileSync(path.join(ROOT, 'install.ps1'), 'utf8');
  assert.strictEqual(sh.match(/^REPO="(.+)"$/m)[1], repo);
  assert.strictEqual(sh.match(/^MARKETPLACE="(.+)"$/m)[1], marketplace);
  assert.strictEqual(ps.match(/^\$Repo = '(.+)'\r?$/m)[1], repo);
  assert.strictEqual(ps.match(/^\$Marketplace = '(.+)'\r?$/m)[1], marketplace);
});
