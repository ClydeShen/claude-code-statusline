'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const cp = require('child_process');
const { pathToFileURL } = require('url');

const ROOT = path.join(__dirname, '..', '..');
const PLUGIN = path.join(ROOT, 'plugins/statusline-config');
const SH = fs.readFileSync(path.join(ROOT, 'install.sh'), 'utf8');
const PS = fs.readFileSync(path.join(ROOT, 'install.ps1'), 'utf8').replace(/\r\n/g, '\n');

function available(cmd, args) {
  try {
    return cp.spawnSync(cmd, args, { stdio: 'ignore' }).status === 0;
  } catch {
    return false;
  }
}
const bashOk = available('bash', ['--version']);
const shells = [
  ...(bashOk ? [{ name: 'bash', cmd: 'bash', args: (f) => [f], file: 'install.sh' }] : []),
  ...['pwsh', 'powershell']
    .filter((c) => available(c, ['-NoProfile', '-Command', 'exit 0']))
    .map((c) => ({
      name: c,
      cmd: c,
      args: (f) => ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', f],
      file: 'install.ps1',
    })),
];

function sandbox() {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'sl-inv-'));
  const cfg = path.join(home, 'cfg');
  fs.mkdirSync(cfg);
  const env = Object.assign({}, process.env, {
    HOME: home,
    USERPROFILE: home,
    CLAUDE_CONFIG_DIR: cfg,
    STATUSLINE_NO_PLUGIN: '1',
  });
  return { home, cfg, env, settings: path.join(cfg, 'settings.json') };
}

function fakeClone(sb, edit) {
  const clone = path.join(sb.home, 'clone');
  const pdir = path.join(clone, 'plugins/statusline-config');
  fs.cpSync(path.join(PLUGIN, 'runtime'), path.join(pdir, 'runtime'), { recursive: true });
  fs.cpSync(path.join(PLUGIN, '.claude-plugin'), path.join(pdir, '.claude-plugin'), {
    recursive: true,
  });
  for (const f of ['install.sh', 'install.ps1'])
    fs.copyFileSync(path.join(ROOT, f), path.join(clone, f));
  edit(path.join(pdir, 'runtime'));
  return clone;
}

function install(sh, clone, sb, env) {
  return cp.spawnSync(sh.cmd, sh.args(path.join(clone, sh.file)), {
    env: env || sb.env,
    encoding: 'utf8',
  });
}

const ORIGINAL = '{"keep":1}';
function assertUntouched(sb) {
  assert.strictEqual(fs.readFileSync(sb.settings, 'utf8'), ORIGINAL);
  assert.ok(
    !fs.existsSync(sb.settings + '.bak-statusline'),
    'no backup is made before the smoke test passes',
  );
}

function sectionOf(text, start, end) {
  const i = text.indexOf(start);
  assert.ok(i >= 0, 'missing ' + start);
  const j = text.indexOf(end, i + start.length);
  assert.ok(j > i, 'missing ' + end);
  return text.slice(i + start.length, j);
}

for (const sh of shells) {
  test(`${sh.name}: a failing smoke test leaves settings.json and the backup untouched`, () => {
    const sb = sandbox();
    try {
      fs.writeFileSync(sb.settings, ORIGINAL);
      const clone = fakeClone(sb, (rt) =>
        fs.writeFileSync(path.join(rt, 'statusline.js'), 'process.exit(0);\n'),
      );
      const r = install(sh, clone, sb);
      assert.notStrictEqual(r.status, 0);
      assert.ok((r.stdout + r.stderr).includes('smoke test failed'));
      assertUntouched(sb);
      assert.ok(
        fs.existsSync(path.join(sb.cfg, 'statusline', 'statusline.js')),
        'files were copied before the smoke test',
      );
    } finally {
      fs.rmSync(sb.home, { recursive: true, force: true });
    }
  });

  const badManifests = {
    'no files list': (m) => delete m.files,
    'missing required entry': (m) => (m.files = m.files.filter((f) => f !== 'statusline.js')),
    'parent-directory path': (m) => m.files.push('../escape.js'),
    'absolute path': (m) => m.files.push('/etc/passwd'),
    'node minimum not an integer': (m) => (m.node = 'lots'),
  };
  for (const [label, mutate] of Object.entries(badManifests)) {
    test(`${sh.name}: manifest with ${label} is rejected before anything is copied`, () => {
      const sb = sandbox();
      try {
        fs.writeFileSync(sb.settings, ORIGINAL);
        const clone = fakeClone(sb, (rt) => {
          const mf = path.join(rt, 'manifest.json');
          const m = JSON.parse(fs.readFileSync(mf, 'utf8'));
          mutate(m);
          fs.writeFileSync(mf, JSON.stringify(m));
        });
        const r = install(sh, clone, sb);
        assert.notStrictEqual(r.status, 0);
        assertUntouched(sb);
        assert.ok(!fs.existsSync(path.join(sb.cfg, 'statusline')), 'nothing copied');
        assert.ok(!fs.existsSync(path.join(sb.cfg, '..', 'escape.js')));
      } finally {
        fs.rmSync(sb.home, { recursive: true, force: true });
      }
    });
  }

  test(`${sh.name}: a failing plugin step never aborts the install and prints the manual commands`, () => {
    const sb = sandbox();
    try {
      const bin = path.join(sb.home, 'bin');
      fs.mkdirSync(bin);
      fs.writeFileSync(path.join(bin, 'claude'), '#!/bin/sh\nexit 1\n', { mode: 0o755 });
      fs.writeFileSync(path.join(bin, 'claude.cmd'), '@exit /b 1\r\n');
      const env = Object.assign({}, sb.env);
      delete env.STATUSLINE_NO_PLUGIN;
      const pathKey = Object.keys(env).find((k) => k.toLowerCase() === 'path') || 'PATH';
      env[pathKey] = bin + path.delimiter + env[pathKey];
      const r = install(sh, ROOT, sb, env);
      assert.strictEqual(r.status, 0, r.stdout + r.stderr);
      assert.ok(r.stdout.includes('/plugin marketplace add'));
      assert.ok(fs.existsSync(sb.settings));
    } finally {
      fs.rmSync(sb.home, { recursive: true, force: true });
    }
  });
}

test(
  'install.sh via curl|bash downloads the manifest files from STATUSLINE_RAW_BASE at the ref',
  { skip: !bashOk && 'bash not available' },
  () => {
    const sb = sandbox();
    try {
      const env = Object.assign({}, sb.env, {
        STATUSLINE_RAW_BASE: pathToFileURL(path.dirname(ROOT)).href,
        STATUSLINE_REF: path.basename(ROOT),
      });
      const r = cp.spawnSync('bash', [], { input: SH, cwd: sb.home, env, encoding: 'utf8' });
      assert.strictEqual(r.status, 0, r.stdout + r.stderr);
      const manifest = JSON.parse(
        fs.readFileSync(path.join(PLUGIN, 'runtime/manifest.json'), 'utf8'),
      ).files;
      for (const f of manifest) assert.ok(fs.existsSync(path.join(sb.cfg, 'statusline', f)), f);
    } finally {
      fs.rmSync(sb.home, { recursive: true, force: true });
    }
  },
);

test('install.sh and install.ps1 embed the same helper program', () => {
  const fromSh = sectionOf(SH, "<<'TOOL_JS'\n", '\nTOOL_JS');
  const fromPs = sectionOf(PS, "$ToolJs = @'\n", "\n'@");
  assert.strictEqual(fromSh, fromPs);
});

test('installer steps keep the order copy, smoke test, settings, plugin', () => {
  const orders = {
    'install.sh': [
      SH,
      [
        'run_tool sync ',
        'statusline.js" 2>/dev/null',
        'run_tool install ',
        'claude plugin install',
      ],
    ],
    'install.ps1': [
      PS,
      ['Invoke-Tool sync ', "'statusline.js'", 'Invoke-Tool install ', 'claude plugin install'],
    ],
  };
  for (const [name, [text, marks]] of Object.entries(orders)) {
    const at = marks.map((m) => {
      const i = text.lastIndexOf(m);
      assert.ok(i >= 0, name + ' lacks ' + m);
      return i;
    });
    const firstInstallCall = text.indexOf(marks[2]);
    const firstSync = text.indexOf(marks[0]);
    assert.ok(
      firstSync < at[1] && at[1] < firstInstallCall && firstInstallCall < at[3],
      name + ' step order',
    );
  }
});

test('install.sh stays compatible with bash 3.2', () => {
  const body = SH.replace(/<<'([A-Z_]+)'\n[\s\S]*?\n\1\n/g, '\n');
  const bash4Only = {
    'associative arrays': /\b(declare|local|typeset)\s+-[a-zA-Z]*A\b/,
    'case-modifying expansion': /\$\{[A-Za-z_][A-Za-z_0-9]*(,,|,|\^\^|\^)[^}]*\}/,
    'mapfile / readarray': /\b(mapfile|readarray)\b/,
    'pipe-stderr shorthand': /\|&/,
    coproc: /\bcoproc\b/,
    'case fall-through terminators': /;;&|;&/,
    'globstar / lastpipe': /shopt\s+-s\s+(globstar|lastpipe)/,
    'negative substring offsets or transforms': /\$\{[A-Za-z_][A-Za-z_0-9]*@[A-Za-z]\}/,
    'ampersand redirect append': /&>>/,
  };
  for (const [label, re] of Object.entries(bash4Only)) assert.doesNotMatch(body, re, label);
});
