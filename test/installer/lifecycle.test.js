'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const cp = require('child_process');

const ROOT = path.join(__dirname, '..', '..');
const CANONICAL = 'statusline-config@claude-code-statusline';
const PWSH_OWN_DIR = '.dotnet';

function available(cmd, args) {
  try {
    return cp.spawnSync(cmd, args, { stdio: 'ignore' }).status === 0;
  } catch {
    return false;
  }
}

const shells = [
  ...(available('bash', ['--version'])
    ? [
        {
          name: 'bash',
          run: (env, flag) => run('bash', [path.join(ROOT, 'install.sh'), ...flag], env),
        },
      ]
    : []),
  ...['pwsh', 'powershell']
    .filter((c) => available(c, ['-NoProfile', '-Command', 'exit 0']))
    .map((c) => ({
      name: c,
      run: (env, flag) =>
        run(
          c,
          [
            '-NoProfile',
            '-ExecutionPolicy',
            'Bypass',
            '-File',
            path.join(ROOT, 'install.ps1'),
            ...flag.map((f) => ({ '--uninstall': '-Uninstall' })[f] || f),
          ],
          env,
        ),
    })),
];

function run(cmd, args, env) {
  const r = cp.spawnSync(cmd, args, { env, encoding: 'utf8' });
  return { status: r.status, out: r.stdout + r.stderr };
}

const FAKE_CLAUDE = `'use strict';
const fs = require('fs');
const statePath = process.env.FAKE_CLAUDE_STATE;
const state = JSON.parse(fs.readFileSync(statePath, 'utf8'));
const args = process.argv.slice(2);
state.calls.push(args.join(' '));
const save = () => fs.writeFileSync(statePath, JSON.stringify(state));
const cmd = args.slice(0, 2).join(' ');
let code = 0;
if (cmd === 'plugin marketplace') {
  if (args[2] === 'list') console.log(state.marketplaces.join('\\n'));
  else if (args[2] === 'add') state.marketplaces.push('claude-code-statusline');
} else if (cmd === 'plugin list') {
  if (args.includes('--json')) console.log(JSON.stringify(state.plugins));
  else console.log(state.plugins.map((p) => p.id).join('\\n'));
} else if (cmd === 'plugin install') {
  state.plugins.push({ id: args[2], scope: 'user' });
} else if (cmd === 'plugin update') {
  if (state.failUpdate.includes(args[2])) code = 1;
} else if (cmd === 'plugin uninstall') {
  if (state.failUninstall.includes(args[2])) code = 1;
  else state.plugins = state.plugins.filter((p) => p.id !== args[2]);
}
save();
process.exitCode = code;
`;

function sandbox(state) {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'sl-life-'));
  const cfg = path.join(home, 'cfg');
  const bin = path.join(home, 'bin');
  fs.mkdirSync(cfg);
  fs.mkdirSync(bin);
  fs.writeFileSync(path.join(bin, 'fake-claude.js'), FAKE_CLAUDE);
  fs.writeFileSync(
    path.join(bin, 'claude'),
    '#!/bin/sh\nexec node "$(dirname "$0")/fake-claude.js" "$@"\n',
    { mode: 0o755 },
  );
  fs.writeFileSync(path.join(bin, 'claude.cmd'), '@node "%~dp0fake-claude.js" %*\r\n');
  const statePath = path.join(home, 'state.json');
  fs.writeFileSync(
    statePath,
    JSON.stringify({
      marketplaces: [],
      plugins: [],
      failUninstall: [],
      failUpdate: [],
      calls: [],
      ...state,
    }),
  );
  const env = Object.assign({}, process.env, {
    HOME: home,
    USERPROFILE: home,
    CLAUDE_CONFIG_DIR: cfg,
    FAKE_CLAUDE_STATE: statePath,
  });
  const pathKey = Object.keys(env).find((k) => k.toLowerCase() === 'path') || 'PATH';
  env[pathKey] = bin + path.delimiter + env[pathKey];
  for (const k of ['STATUSLINE_NO_PLUGIN', 'STATUSLINE_UNINSTALL', 'STATUSLINE_PURGE'])
    delete env[k];
  return { home, cfg, env, settings: path.join(cfg, 'settings.json'), statePath };
}

const readJson = (f) => JSON.parse(fs.readFileSync(f, 'utf8'));
const withSandbox = (state, fn) => {
  const sb = sandbox(state);
  try {
    fn(sb);
  } finally {
    fs.rmSync(sb.home, { recursive: true, force: true });
  }
};
const noPlugin = (sb) => Object.assign({}, sb.env, { STATUSLINE_NO_PLUGIN: '1' });

for (const sh of shells) {
  test(`${sh.name}: uninstall leaves a statusLine that points elsewhere and says so`, () => {
    withSandbox({}, (sb) => {
      fs.writeFileSync(sb.settings, JSON.stringify({ keep: 1 }));
      assert.strictEqual(sh.run(noPlugin(sb), []).status, 0);
      const other = { type: 'command', command: 'node /somewhere/else.js' };
      const s = readJson(sb.settings);
      s.statusLine = other;
      fs.writeFileSync(sb.settings, JSON.stringify(s));

      const r = sh.run(noPlugin(sb), ['--uninstall']);
      assert.strictEqual(r.status, 0, r.out);
      assert.match(r.out, /statusLine left unchanged: it points elsewhere/);
      const after = readJson(sb.settings);
      assert.deepStrictEqual(after.statusLine, other);
      assert.strictEqual(after.keep, 1);
      assert.ok(!JSON.stringify(after).includes('context-monitor.js'), 'our hook is removed');
    });
  });

  test(`${sh.name}: uninstall deletes the backup, so the next cycle restores the newer settings`, () => {
    withSandbox({}, (sb) => {
      const backup = sb.settings + '.bak-statusline';
      const first = { type: 'command', command: 'node /first.js' };
      const second = { type: 'command', command: 'node /second.js' };
      fs.writeFileSync(sb.settings, JSON.stringify({ statusLine: first }));
      sh.run(noPlugin(sb), []);
      assert.ok(fs.existsSync(backup));
      sh.run(noPlugin(sb), ['--uninstall']);
      assert.ok(!fs.existsSync(backup), 'backup removed');
      assert.deepStrictEqual(readJson(sb.settings).statusLine, first);

      fs.writeFileSync(sb.settings, JSON.stringify({ statusLine: second }));
      sh.run(noPlugin(sb), []);
      assert.deepStrictEqual(readJson(backup).statusLine, second, 'new backup of that day');
      sh.run(noPlugin(sb), ['--uninstall']);
      assert.deepStrictEqual(readJson(sb.settings).statusLine, second);
      assert.ok(!fs.existsSync(backup));
    });
  });

  test(`${sh.name}: uninstall without a settings file still removes the backup`, () => {
    withSandbox({}, (sb) => {
      const backup = sb.settings + '.bak-statusline';
      fs.writeFileSync(backup, '{}');
      assert.strictEqual(sh.run(noPlugin(sb), ['--uninstall']).status, 0);
      assert.ok(!fs.existsSync(backup));
    });
  });

  test(`${sh.name}: install leaves no state files, uninstall removes the state folder`, () => {
    withSandbox({}, (sb) => {
      const tmp = path.join(sb.home, 'tmp');
      fs.mkdirSync(tmp);
      const env = { ...noPlugin(sb), TMPDIR: tmp, TEMP: tmp, TMP: tmp };
      assert.strictEqual(sh.run(env, []).status, 0);
      const left = fs.readdirSync(tmp).filter((name) => name !== PWSH_OWN_DIR);
      assert.deepStrictEqual(left, [], 'the smoke test writes no state');
      const state = path.join(tmp, 'claude-statusline');
      fs.mkdirSync(state);
      fs.writeFileSync(path.join(state, 'ctx-s1.json'), '{}');
      const r = sh.run(env, ['--uninstall']);
      assert.strictEqual(r.status, 0, r.out);
      assert.ok(!fs.existsSync(state), r.out);
    });
  });

  test(`${sh.name}: a statusline-config from another marketplace is uninstalled and reported`, () => {
    const state = {
      marketplaces: ['claude-code-statusline', 'old-market'],
      plugins: [
        { id: 'statusline-config@old-market', scope: 'user' },
        { id: 'statusline-config@claude-code-statusbar-setting', scope: 'local' },
        { id: 'other-plugin@old-market', scope: 'user' },
        { id: CANONICAL, scope: 'user' },
      ],
    };
    withSandbox(state, (sb) => {
      const r = sh.run(sb.env, []);
      assert.strictEqual(r.status, 0, r.out);
      assert.match(r.out, /removed duplicate plugin statusline-config@old-market \(user\)/);
      assert.match(
        r.out,
        /removed duplicate plugin statusline-config@claude-code-statusbar-setting \(local\)/,
      );
      const after = readJson(sb.statePath);
      assert.deepStrictEqual(after.plugins.map((p) => p.id).sort(), [
        'other-plugin@old-market',
        CANONICAL,
      ]);
      assert.deepStrictEqual(after.marketplaces, ['claude-code-statusline', 'old-market']);
      assert.ok(!after.calls.some((c) => /marketplace (remove|rm)/.test(c)));
    });
  });

  test(`${sh.name}: a duplicate that cannot be removed is reported and the install goes on`, () => {
    const state = {
      marketplaces: ['claude-code-statusline'],
      plugins: [{ id: 'statusline-config@old-market', scope: 'user' }],
      failUninstall: ['statusline-config@old-market'],
    };
    withSandbox(state, (sb) => {
      const r = sh.run(sb.env, []);
      assert.strictEqual(r.status, 0, r.out);
      assert.match(r.out, /could not remove duplicate plugin statusline-config@old-market/);
      assert.match(r.out, /Installed\. Restart Claude Code/);
      assert.match(readJson(sb.settings).statusLine.command, /statusline\.js/);
      const ids = readJson(sb.statePath).plugins.map((p) => p.id);
      assert.ok(ids.includes(CANONICAL), 'plugin install still ran');
    });
  });

  test(`${sh.name}: no duplicate, nothing removed`, () => {
    withSandbox(
      { marketplaces: ['claude-code-statusline'], plugins: [{ id: CANONICAL, scope: 'user' }] },
      (sb) => {
        const r = sh.run(sb.env, []);
        assert.strictEqual(r.status, 0, r.out);
        assert.doesNotMatch(r.out, /duplicate/);
        assert.ok(!readJson(sb.statePath).calls.some((c) => c.startsWith('plugin uninstall')));
      },
    );
  });
}

for (const sh of shells) {
  test(`${sh.name}: an installed plugin is updated, not skipped`, () => {
    const state = {
      marketplaces: ['claude-code-statusline'],
      plugins: [{ id: CANONICAL, scope: 'user' }],
    };
    withSandbox(state, (sb) => {
      const r = sh.run(sb.env, []);
      assert.strictEqual(r.status, 0, r.out);
      assert.match(r.out, /updated plugin statusline-config/);
      const calls = readJson(sb.statePath).calls;
      assert.ok(calls.includes(`plugin update ${CANONICAL}`), calls.join(' | '));
      assert.ok(!calls.some((c) => c.startsWith('plugin install')));
    });
  });

  test(`${sh.name}: a failed plugin update is reported with the manual command and is not fatal`, () => {
    const state = {
      marketplaces: ['claude-code-statusline'],
      plugins: [{ id: CANONICAL, scope: 'user' }],
      failUpdate: [CANONICAL],
    };
    withSandbox(state, (sb) => {
      const r = sh.run(sb.env, []);
      assert.strictEqual(r.status, 0, r.out);
      assert.match(
        r.out,
        /could not update plugin statusline-config; run: claude plugin update statusline-config@claude-code-statusline/,
      );
      assert.doesNotMatch(r.out, /updated plugin/);
      assert.match(r.out, /Installed\. Restart Claude Code/);
    });
  });

  test(`${sh.name}: a fresh plugin install does not call update`, () => {
    withSandbox({ marketplaces: ['claude-code-statusline'] }, (sb) => {
      const r = sh.run(sb.env, []);
      assert.strictEqual(r.status, 0, r.out);
      assert.match(r.out, /installed plugin statusline-config/);
      assert.ok(!readJson(sb.statePath).calls.some((c) => c.startsWith('plugin update')));
    });
  });

  test(`${sh.name}: --no-plugin does not touch the plugin`, () => {
    const state = {
      marketplaces: ['claude-code-statusline'],
      plugins: [{ id: CANONICAL, scope: 'user' }],
    };
    withSandbox(state, (sb) => {
      assert.strictEqual(sh.run(noPlugin(sb), []).status, 0);
      assert.deepStrictEqual(readJson(sb.statePath).calls, []);
    });
  });
}
