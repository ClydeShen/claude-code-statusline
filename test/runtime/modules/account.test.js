'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const {
  render,
  normalizeConfig,
  DEFAULT_CONFIG,
} = require('../../../plugins/statusline-config/runtime/statusline.js');

const ROOT = path.join(__dirname, '../../..');
const strip = (s) => s.replace(/\x1b\[[0-9;]*m/g, '');
const fixture = require('../../fixtures/status.json');
const data = { ...fixture, workspace: { current_dir: ROOT } };

const UUID = '11111111-2222-3333-4444-555555555555';
const ACCOUNT = {
  emailAddress: 'clyde@corp.com',
  accountUuid: UUID,
  displayName: 'Clyde',
  organizationType: 'claude_max',
  organizationName: 'Acme',
};

const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'sl-account-'));
const home = (body) => {
  const dir = tmp();
  fs.writeFileSync(
    path.join(dir, '.claude.json'),
    typeof body === 'string' ? body : JSON.stringify(body),
  );
  return dir;
};
const homeWith = (account) => home({ oauthAccount: account });

function show(dir, over = {}) {
  const cfg = normalizeConfig(DEFAULT_CONFIG);
  cfg.modules = cfg.modules.map((m) => ({
    ...m,
    enabled: m.id === 'account',
    ...(m.id === 'account' ? over : {}),
  }));
  return strip(render(data, cfg, { env: { CLAUDE_CONFIG_DIR: dir } }));
}

test('every mode shows the documented name', () => {
  const dir = homeWith(ACCOUNT);
  const aliases = { [UUID]: 'work' };
  assert.strictEqual(show(dir, { mode: 'user' }), 'clyde');
  assert.strictEqual(show(dir, { mode: 'email' }), 'clyde@corp.com');
  assert.strictEqual(show(dir, { mode: 'alias', aliases }), 'work');
  assert.strictEqual(show(dir, { mode: 'display' }), 'Clyde');
});

test('alias and display fall back to the email name part when empty', () => {
  const dir = homeWith({ ...ACCOUNT, displayName: '' });
  assert.strictEqual(show(dir, { mode: 'alias' }), 'clyde');
  assert.strictEqual(show(dir, { mode: 'alias', aliases: { other: 'x' } }), 'clyde');
  assert.strictEqual(show(dir, { mode: 'display' }), 'clyde');
  assert.strictEqual(show(homeWith({ emailAddress: 'solo' }), { mode: 'user' }), 'solo');
});

test('extra plan turns the organization type into a label', () => {
  const plan = (organizationType) =>
    show(homeWith({ ...ACCOUNT, organizationType }), { extra: 'plan' });
  assert.strictEqual(plan('claude_max'), 'clyde (Max)');
  assert.strictEqual(plan('claude_team'), 'clyde (Team)');
  assert.strictEqual(plan('claude_enterprise'), 'clyde (Enter...)');
  assert.strictEqual(plan('some_new_plan'), 'clyde (Some ...)');
  assert.strictEqual(plan(''), 'clyde');
  assert.strictEqual(plan(7), 'clyde');
});

test('extra org shows the organization name and leaves out a personal one', () => {
  assert.strictEqual(show(homeWith(ACCOUNT), { extra: 'org' }), 'clyde (Acme)');
  const personal = { ...ACCOUNT, organizationName: "clyde@corp.com's Organization" };
  assert.strictEqual(show(homeWith(personal), { extra: 'org' }), 'clyde');
  const upper = { ...ACCOUNT, organizationName: "CLYDE@CORP.COM's Organization" };
  assert.strictEqual(show(homeWith(upper), { extra: 'org' }), 'clyde');
  assert.strictEqual(
    show(homeWith({ ...ACCOUNT, organizationName: undefined }), { extra: 'org' }),
    'clyde',
  );
});

test('every mode x extra x style combination renders without throwing', () => {
  const dir = homeWith(ACCOUNT);
  const aliases = { [UUID]: 'work' };
  for (const mode of ['user', 'email', 'alias', 'display']) {
    for (const extra of ['off', 'plan', 'org']) {
      for (const style of ['symbol', 'emoji', 'text']) {
        for (const icon of [false, true]) {
          const out = show(dir, { mode, extra, style, icon, aliases });
          assert.ok(out.length > 0, `${mode}/${extra}/${style}/${icon}`);
          assert.ok((out.match(/@/g) || []).length <= 1, out);
        }
      }
    }
  }
});

test('the icon is shown only when on: symbol, emoji, nothing in text', () => {
  const dir = homeWith(ACCOUNT);
  assert.strictEqual(show(dir, { icon: false, style: 'symbol' }), 'clyde');
  assert.strictEqual(show(dir, { icon: true, style: 'symbol' }), '▫ clyde');
  assert.strictEqual(show(dir, { icon: true, style: 'emoji' }), '\u{1F464} clyde');
  assert.strictEqual(show(dir, { icon: true, style: 'text' }), 'clyde');
  assert.strictEqual(show(dir, { icon: true, extra: 'plan', style: 'symbol' }), '▫ clyde (Max)');
});

test('the email is never doubled by an at sign in any combination', () => {
  const dir = homeWith(ACCOUNT);
  assert.strictEqual(show(dir, { mode: 'email', icon: true, style: 'symbol' }), '▫ clyde@corp.com');
  assert.strictEqual(
    show(dir, { mode: 'email', icon: true, style: 'emoji' }),
    '\u{1F464} clyde@corp.com',
  );
});

test('budget is 16 columns, 32 for email; the extra is cut before the name', () => {
  const long = 'a'.repeat(30);
  const dir = homeWith({
    ...ACCOUNT,
    emailAddress: `${long}@corp.com`,
    organizationName: 'Acme Industries',
  });
  assert.strictEqual(show(dir, { mode: 'user' }), 'a'.repeat(13) + '...');
  assert.strictEqual(show(dir, { mode: 'email' }), 'a'.repeat(29) + '...');
  assert.strictEqual(show(dir, { mode: 'user', extra: 'org' }), 'a'.repeat(13) + '...');

  const mid = homeWith({
    ...ACCOUNT,
    emailAddress: 'clyde@corp.com',
    organizationName: 'Acme Industries',
  });
  assert.strictEqual(show(mid, { extra: 'org' }), 'clyde (Acme ...)');
  assert.strictEqual(show(mid, { extra: 'org', style: 'emoji' }), 'clyde (Acme In…)');
  assert.strictEqual(show(mid, { extra: 'org', icon: true }), '▫ clyde (Acme ...)');

  const tight = homeWith({ ...ACCOUNT, emailAddress: 'a'.repeat(12) + '@corp.com' });
  assert.strictEqual(show(tight, { extra: 'plan' }), 'a'.repeat(12));

  const wide = homeWith({ ...ACCOUNT, emailAddress: 'a'.repeat(15) + '@corp.com' });
  assert.strictEqual(
    show(wide, { mode: 'email', extra: 'plan' }),
    'a'.repeat(15) + '@corp.com (Max)',
  );
});

test('hidden without a signed-in account', () => {
  const none = (dir) => assert.strictEqual(show(dir), '');
  none(tmp());
  none(home('{ not json'));
  none(home('[]'));
  none(home('null'));
  none(home({}));
  none(homeWith(null));
  none(homeWith('x'));
  none(homeWith({ accountUuid: UUID }));
  none(homeWith({ emailAddress: '' }));
  none(homeWith({ emailAddress: 42 }));
});

test('the account is read from CLAUDE_CONFIG_DIR, not from the directory next to it', () => {
  const dir = homeWith(ACCOUNT);
  fs.mkdirSync(path.join(dir, '.claude'));
  fs.writeFileSync(
    path.join(dir, '.claude', '.claude.json'),
    JSON.stringify({ oauthAccount: { emailAddress: 'other@corp.com' } }),
  );
  assert.strictEqual(show(dir), 'clyde');
});

test('rewriting .claude.json with another account changes the next render, even at the same mtime', () => {
  const dir = homeWith(ACCOUNT);
  const file = path.join(dir, '.claude.json');
  const stamp = new Date(1_700_000_000_000);
  fs.utimesSync(file, stamp, stamp);
  assert.strictEqual(show(dir), 'clyde');
  fs.writeFileSync(
    file,
    JSON.stringify({ oauthAccount: { ...ACCOUNT, emailAddress: 'dana@corp.com' } }),
  );
  fs.utimesSync(file, stamp, stamp);
  assert.strictEqual(show(dir), 'dana');
});

test('nothing about the account is written to disk', () => {
  const dir = homeWith(ACCOUNT);
  const inside = fs.readdirSync(dir).sort();
  show(dir, { mode: 'email', extra: 'plan' });
  assert.deepStrictEqual(fs.readdirSync(dir).sort(), inside);
  const leaks = fs
    .readdirSync(os.tmpdir(), { withFileTypes: true })
    .filter((e) => e.isFile())
    .map((e) => path.join(os.tmpdir(), e.name))
    .filter((p) => {
      try {
        return (
          fs.statSync(p).size < 1_000_000 &&
          fs.readFileSync(p, 'utf8').includes(ACCOUNT.emailAddress)
        );
      } catch {
        return false;
      }
    });
  assert.deepStrictEqual(leaks, []);
});

test('a changed alias applies on the next run without touching the account file', () => {
  const dir = homeWith(ACCOUNT);
  assert.strictEqual(show(dir, { mode: 'alias', aliases: { [UUID]: 'one' } }), 'one');
  assert.strictEqual(show(dir, { mode: 'alias', aliases: { [UUID]: 'two' } }), 'two');
});
