import { expect, mock, test } from 'claude-code/testing';
import type { Engine } from 'claude-code/testing';
import type { On } from 'claude-code';

import { barOf } from '../hooks/configurator/samples';

const PANE = {
  plugin: 'statusline-config',
  component: 'Pane',
  requestId: 'statusline',
  surface: 'terminal',
  props: {
    title: 'Status line',
    isFocused: true,
    bodyColumns: 80,
    placement: 'inline',
    scroll: { offset: 0, bodyRows: 20 },
    view: {},
  },
} as const;

const PROJECT = '/work/app';
const SLOT_FILE = `${PROJECT}/.claude/statusline.json`;
const CFG = '/cfg/statusline-config.json';
const norm = (p: string) => p.replace(/\\/g, '/').replace(/^(?:.*\/)?[A-Za-z]:(?=\/)/, '');

const MANIFEST = { files: ['statusline.js', 'context-monitor.js', 'lib/render.js'], node: 22 };
let shippedManifest: unknown = MANIFEST;
const pluginFile = (p: string): string | undefined => {
  if (p.endsWith('/.claude-plugin/plugin.json')) return JSON.stringify({ version: '1.0.0' });
  if (p.endsWith('/runtime/manifest.json')) return JSON.stringify(shippedManifest);
  const at = p.indexOf('/runtime/');
  return at < 0
    ? undefined
    : `// ${p.slice(at + 9)} source
`;
};

const NODE_OK = {
  exitCode: 0,
  stdout: 'C:\\Program Files\\nodejs\\node.exe|22.3.0\n',
  stderr: '',
};

function world(
  on: On,
  file?: string,
  env: Record<string, string> = {},
  node: { exitCode: number; stdout: string; stderr: string } = NODE_OK,
) {
  on('command.register', () => ({ value: { command: 'statusline-config' } }));
  on('session.start', (_, e) => ({ cwd: e.cwd }));
  mock.env(on, { CLAUDE_CONFIG_DIR: '/cfg', ...env });
  shippedManifest = MANIFEST;
  const files = new Map<string, string>();
  if (file !== undefined) files.set(CFG, file);
  const writes: string[] = [];
  const opened: Array<Record<string, unknown>> = [];
  on('fs.read', (_, e) => {
    const p = norm(e.path);
    const text = files.get(p) ?? pluginFile(p);
    if (text === undefined) throw new Error(`ENOENT ${e.path}`);
    return { value: text };
  });
  on('fs.exists', (_, e) => ({ value: files.has(norm(e.path)) }));
  on('fs.list', (_, e) => {
    const dir = norm(e.path ?? '').replace(/\/$/, '') + '/';
    const seen = new Map<string, 'file' | 'dir'>();
    for (const p of files.keys()) {
      if (!p.startsWith(dir)) continue;
      const [first, ...rest] = p.slice(dir.length).split('/');
      seen.set(first!, rest.length ? 'dir' : 'file');
    }
    return {
      value: [...seen].map(([name, kind]) => ({ name, kind, size: 0, mtimeMs: 0, isLink: false })),
    };
  });
  on('fs.remove', (_, e) => {
    files.delete(norm(e.path));
    return { value: undefined };
  });
  on('session.root', () => ({ value: PROJECT }));
  on('process.run', () => ({ value: node }) as never);
  on('fs.write', (_, e) => {
    files.set(norm(e.path), e.text);
    writes.push(norm(e.path));
    return { value: undefined };
  });
  on('ui.open', (_, e) => {
    opened.push(e);
    return { value: { isPlaced: true } };
  });
  return { files, writes, opened };
}

const cfg = (files: Map<string, string>) =>
  JSON.parse(files.get(CFG) ?? 'null') as {
    version: number;
    style: string;
    separator: string;
    links: boolean;
    modules: Array<Record<string, unknown>>;
  };

type Run = (e: { command: string; args?: string }) => Promise<{ text?: string }>;
const run = ($: Engine, args?: string) =>
  ($.command as unknown as { run: Run }).run({ command: 'statusline-config', args });

const press = async ($: Engine, key: string, extra: Record<string, true> = {}) => {
  const out = await run($, `key ${key}${extra.shift ? ' shift' : ''}`);
  return !out.text?.includes('is not used');
};

const open = ($: Engine) => run($);

const rowsOf = async (ui: {
  findAll: (q: { type: string }) => Promise<Array<{ text?: string }>>;
}) =>
  (await ui.findAll({ type: 'Text' }))
    .map((r) => r.text ?? '')
    .filter((t) => /^[› ] ?\[[x ]\] /.test(t));

const textsOf = async (ui: {
  findAll: (q: { type: string }) => Promise<Array<{ text?: string }>>;
}) => (await ui.findAll({ type: 'Text' })).map((r) => r.text ?? '');
const mods = (w: { files: Map<string, string> }) => cfg(w.files).modules;
const V2 = {
  version: 2,
  style: 'symbol',
  separator: 'auto',
  links: true,
  modules: [
    { id: 'model', enabled: true, mode: 'full' },
    { id: 'dir', enabled: true, style: 'symbol' },
    { id: 'branch', enabled: true, style: 'symbol' },
    { id: 'context', enabled: true, mode: 'bar', style: 'symbol', basis: 'used', bar: 'block' },
    { id: 'cache', enabled: true, mode: 'both', style: 'symbol' },
    { id: 'quota', enabled: true, mode: '5h+reset', style: 'symbol', basis: 'used', bar: 'block' },
    {
      id: 'account',
      enabled: false,
      mode: 'user',
      style: 'symbol',
      extra: 'off',
      icon: false,
      aliases: {},
    },
    { id: 'slot', enabled: false },
  ],
};

test('registers /statusline-config at session start, not /statusline', async ($, on) => {
  const names: string[] = [];
  on('command.register', (_, e) => {
    names.push(e.name);
    return { value: { command: e.name } };
  });
  on('session.start', (_, e) => ({ cwd: e.cwd }));
  await $.session.start({ cwd: '/', surface: 'terminal', isInteractive: true });
  expect(names).toEqual(['statusline-config']);
});

test('opens as a dialog pane with the §5 layout', async ($, on) => {
  const w = world(on);
  expect((await open($)).text).toBeDefined();
  expect(w.opened[0]).toMatchObject({ id: 'statusline', focus: true, closeOnEscape: true });
  expect(w.opened[0]?.holdToasts).toBeUndefined();

  const ui = await $.ui.mount(PANE);
  const all = await textsOf(ui);
  const rows = await rowsOf(ui);
  expect(all[0]).toMatch(/^Status line\s+style: symbol · separator: auto$/);
  expect(all).toContain(
    'Preview [Opus 5.5 - high] ¦ ▸ claude-code-statusline ¦ ◦ main ¦ [███░░░░░░░] 36% ¦ ◊ 98% Σ95% ¦ ▴ 38% ▾1h12m',
  );
  expect(rows).toHaveLength(8);
  expect(rows[0]).toMatch(/^› \[x\] Model\s+full\s+\[Opus 5\.5 - high\]$/);
  expect(rows[1]).toMatch(/\[x\] Directory\s+symbol\s+▸ claude-code-statusline$/);
  expect(rows[3]).toMatch(/\[x\] Context\s+bar · symbol\s+\[███░░░░░░░\] 36%$/);
  expect(rows[5]).toMatch(/\[x\] Plan quota\s+5h\+reset · symbol\s+▴ 38% ▾1h12m$/);
  expect(rows[6]).toMatch(/\[ \] Account\s+user · symbol\s+clyde$/);
  expect(rows[7]).toMatch(/\[ \] Project slot\s+empty\s+press enter to see how$/);
  expect(all).toContain('Active model, with reasoning effort when the model reports one.');
  expect(all).toContain(
    '↑↓ select  space show/hide  ←→ move  tab mode  enter details  s style  d separator  r reset  esc done',
  );
  await ui.unmount();
});

const slotFile = (slots: unknown) => JSON.stringify({ version: 1, slots });
const allOn = JSON.stringify({ ...V2, modules: V2.modules.map((m) => ({ ...m, enabled: true })) });

test('the project slot row and the preview show the text this project has', async ($, on) => {
  const w = world(on, allOn);
  w.files.set(
    SLOT_FILE,
    slotFile({ message: { text: '27/100', color: 'ok' }, env: { text: ' stag\ning ' }, bad: 1 }),
  );
  await open($);
  const ui = await $.ui.mount(PANE);
  expect((await rowsOf(ui))[7]).toMatch(/\[x\] Project slot\s+2 entries\s+27\/100 ¦ stag ing$/);
  const preview = (await textsOf(ui)).find((t) => t.startsWith('Preview'));
  expect(preview?.endsWith('clyde ¦ 27/100 ¦ stag ing')).toBe(true);
  await ui.unmount();
});

test('an enabled project slot without text adds nothing to the preview', async ($, on) => {
  world(on, allOn);
  await open($);
  const ui = await $.ui.mount(PANE);
  const preview = (await textsOf(ui)).find((t) => t.startsWith('Preview'));
  expect(preview?.endsWith('¦ clyde')).toBe(true);
  await ui.unmount();
});

test('enter on an empty project slot explains how to fill it; no key there saves', async ($, on) => {
  const w = world(on);
  await open($);
  const ui = await $.ui.mount(PANE);
  await press($, 'up');
  expect(await press($, 'tab')).toBe(true);
  expect(await press($, 'return')).toBe(true);
  const all = await textsOf(ui);
  expect(all).toContain('Status line › Project slot');
  expect(all).toContain('This project has no text to show yet.');
  expect(all).toContain('  node "/cfg/statusline/slot.js" set message "10/100"');
  for (const key of ['up', 'down', 'left', 'right', 'tab', 'return', 'space', 's', 'd', 'r']) {
    expect(await press($, key)).toBe(true);
  }
  expect(await textsOf(ui)).toContain('Status line › Project slot');
  expect(w.writes).toHaveLength(0);
  await press($, 'escape');
  expect((await rowsOf(ui))[7]).toMatch(/^› \[ \] Project slot/);
  await press($, 'space');
  expect(mods(w)[7]).toEqual({ id: 'slot', enabled: true });
  await ui.unmount();
});

test('the project slot file is read again on enter, and each entry is listed by name', async ($, on) => {
  const w = world(on);
  await open($);
  const ui = await $.ui.mount(PANE);
  await press($, 'up');
  w.files.set(SLOT_FILE, slotFile({ message: { text: '27/100' }, env: { text: 'x'.repeat(50) } }));
  await press($, 'return');
  const all = await textsOf(ui);
  expect(all).toContain('  message  27/100');
  expect(all).toContain(`  env      ${'x'.repeat(39)}…`);
  await ui.unmount();
});

test('a project slot file that cannot be used is reported, not called empty', async ($, on) => {
  const w = world(on);
  await open($);
  const ui = await $.ui.mount(PANE);
  await press($, 'up');
  for (const text of ['{', 'null', '{"slots":[]}']) {
    w.files.set(SLOT_FILE, text);
    await press($, 'return');
    expect(await textsOf(ui)).toContain(
      '.claude/statusline.json is not a valid slot file: fix or delete it',
    );
    await press($, 'escape');
    expect((await rowsOf(ui))[7]).toMatch(/Project slot\s+invalid file/);
  }
  await ui.unmount();
});

test('up/down move the cursor, wrap, and are consumed', async ($, on) => {
  const w = world(on);
  await open($);
  const ui = await $.ui.mount(PANE);
  expect(await press($, 'down')).toBe(true);
  expect((await rowsOf(ui))[1]).toContain('›');
  await press($, 'up');
  await press($, 'up');
  expect((await rowsOf(ui))[7]).toContain('›');
  await press($, 'down');
  expect((await rowsOf(ui))[0]).toContain('›');
  expect(w.writes).toHaveLength(0);
  await ui.unmount();
});

test('space toggles and writes a v2 file, pretty-printed', async ($, on) => {
  const w = world(on);
  await open($);
  await press($, 'space');
  expect(w.writes).toEqual([CFG]);
  expect(cfg(w.files)).toEqual({
    ...V2,
    modules: [{ ...V2.modules[0], enabled: false }, ...V2.modules.slice(1)],
  });
  expect(w.files.get(CFG)).toContain('\n  "modules"');
});

test('right/left reorder, the cursor follows, no wrap at the ends', async ($, on) => {
  const w = world(on);
  await open($);
  await press($, 'right');
  await press($, 'right');
  expect(
    mods(w)
      .slice(0, 3)
      .map((m) => m.id),
  ).toEqual(['dir', 'branch', 'model']);
  await press($, 'space');
  expect(mods(w)[2]).toMatchObject({ id: 'model', enabled: false });
  await press($, 'left');
  expect(mods(w)[1]?.id).toBe('model');
  await press($, 'left');
  await press($, 'left');
  expect(mods(w)[0]?.id).toBe('model');
});

test('tab cycles the mode (style for single-mode modules), shift+tab back', async ($, on) => {
  const w = world(on);
  await open($);
  await press($, 'tab');
  expect(mods(w)[0]?.mode).toBe('name');
  await press($, 'tab', { shift: true });
  expect(mods(w)[0]?.mode).toBe('full');
  await press($, 'tab', { shift: true });
  expect(mods(w)[0]?.mode).toBe('name');
  await press($, 'down');
  await press($, 'tab');
  expect(mods(w)[1]).toMatchObject({ style: 'emoji' });
  await press($, 'tab', { shift: true });
  await press($, 'tab', { shift: true });
  expect(mods(w)[1]).toMatchObject({ style: 'text' });
  await press($, 'down');
  await press($, 'down');
  await press($, 'down');
  await press($, 'tab');
  expect(mods(w)[4]).toMatchObject({ mode: 'turn', style: 'symbol' });
  await press($, 'down');
  for (let i = 0; i < 4; i++) await press($, 'tab');
  expect(mods(w)[5]?.mode).toBe('bar');
  await press($, 'tab');
  expect(mods(w)[5]?.mode).toBe('5h+reset');
});

test('s cycles the global style symbol -> emoji -> text, keeping modes', async ($, on) => {
  const w = world(on);
  await open($);
  const ui = await $.ui.mount(PANE);
  await press($, 'down');
  await press($, 'down');
  await press($, 'down');
  await press($, 'down');
  await press($, 'tab');
  await press($, 's');
  let c = cfg(w.files);
  expect(c.style).toBe('emoji');
  expect(c.modules.map((m) => m.style)).toEqual([
    undefined,
    'emoji',
    'emoji',
    'emoji',
    'emoji',
    'emoji',
    'emoji',
    undefined,
  ]);
  expect(c.modules[0]?.mode).toBe('full');
  expect(c.modules[4]?.mode).toBe('turn');
  const all = await textsOf(ui);
  expect(all[0]).toMatch(/style: emoji · separator: auto$/);
  expect(all.find((t) => t.startsWith('Preview'))).toContain(' | 📁 ');
  await press($, 's');
  c = cfg(w.files);
  expect(c.style).toBe('text');
  expect(c.modules[5]?.style).toBe('text');
  expect(all.find((t) => t.startsWith('Preview'))).toBeDefined();
  await press($, 's');
  expect(cfg(w.files).style).toBe('symbol');
  await ui.unmount();
});

test('r needs a second press within 3 s; another key cancels', async ($, on) => {
  const clock = mock.clock(on);
  const w = world(on);
  await open($);
  await press($, 'space');
  const ui = await $.ui.mount(PANE);
  await press($, 'r');
  expect(await textsOf(ui)).toContain('Press r again to reset');
  expect(mods(w)[0]?.enabled).toBe(false);
  await press($, 'down');
  expect(await textsOf(ui)).not.toContain('Press r again to reset');
  await press($, 'r');
  await press($, 'r');
  expect(cfg(w.files)).toEqual(V2);

  await press($, 'space');
  await press($, 'r');
  await clock.advance(3500);
  await press($, 'r');
  expect(mods(w)[0]?.enabled).toBe(false);
  expect(await textsOf(ui)).toContain('Press r again to reset');
  await ui.unmount();
});

test('other keys and chords are not consumed', async ($, on) => {
  const w = world(on);
  await open($);
  expect(await press($, 'x')).toBe(false);
  expect(await press($, 'a', { ctrl: true })).toBe(false);
  expect(await press($, 'escape')).toBe(false);
  expect(w.writes).toHaveLength(0);
});

test('the status cell: Saved after a write, the error and a toast on failure', async ($, on) => {
  const w = world(on);
  await open($);
  const ui = await $.ui.mount(PANE);
  expect(await textsOf(ui)).not.toContain('Saved ✓');
  await press($, 'space');
  expect(await textsOf(ui)).toContain('Saved ✓');
  expect(w.writes).toHaveLength(1);
  await ui.unmount();
});

test("a failed write shows Couldn't save and raises one toast", async ($, on) => {
  mock.env(on, { CLAUDE_CONFIG_DIR: '/cfg' });
  const toasts: Array<string | undefined> = [];
  on('fs.read', () => {
    throw new Error('ENOENT');
  });
  on('fs.write', () => ({ deny: 'EACCES' }));
  on('ui.open', () => ({ value: { isPlaced: true } }));
  on('ui.toast', (_, e) => {
    toasts.push(e.text);
    return { value: undefined };
  });
  await open($);
  const ui = await $.ui.mount(PANE);
  await press($, 'space');
  expect(toasts).toHaveLength(1);
  expect(toasts[0]).toContain("Couldn't save");
  expect((await textsOf(ui)).some((t) => t.startsWith("Couldn't save: "))).toBe(true);
  await ui.unmount();
});

test('enter opens the detail view: fields, change, basis/bar, esc back', async ($, on) => {
  const w = world(on);
  await open($);
  for (let i = 0; i < 5; i++) await press($, 'down');
  await press($, 'return');
  const ui = await $.ui.mount(PANE);
  let all = await textsOf(ui);
  expect(all).toContain('Status line › Plan quota');
  expect(all.some((t) => /^› Mode\s+‹ 5h\+reset ›/.test(t))).toBe(true);
  expect(all.some((t) => /Style\s+‹ symbol ›/.test(t))).toBe(true);
  expect(all.some((t) => /Basis\s+‹ used ›/.test(t))).toBe(true);
  expect(all.some((t) => /Bar\s+‹ block ›/.test(t))).toBe(true);
  expect(all).toContain('What this module shows.');
  expect(all).toContain('↑↓ field  ←→ / tab change  esc back');

  expect(await press($, 'space')).toBe(true);
  expect(await press($, 's')).toBe(true);
  expect(await press($, 'd')).toBe(true);
  expect(w.writes).toHaveLength(0);

  await press($, 'right');
  expect(mods(w)[5]?.mode).toBe('5h');
  await press($, 'down');
  await press($, 'right');
  await press($, 'down');
  await press($, 'left');
  await press($, 'down');
  await press($, 'tab');
  expect(mods(w)[5]).toMatchObject({ mode: '5h', style: 'emoji', basis: 'left', bar: 'shade' });
  expect(cfg(w.files).style).toBe('symbol');
  all = await textsOf(ui);
  expect(all).toContain('Preview ⚡62% left');
  await press($, 'down');
  await press($, 'tab', { shift: true });
  await press($, 'tab', { shift: true });
  expect(mods(w)[5]?.mode).toBe('bar');
  expect((await textsOf(ui)).find((t) => t.startsWith('Preview'))).toBe(
    'Preview ⚡[▓▓▓▓▓▓░░░░] 62% left ⏳1h12m',
  );

  expect(await press($, 'escape')).toBe(true);
  all = await textsOf(ui);
  expect(all).not.toContain('Status line › Plan quota');
  expect((await rowsOf(ui))[5]).toContain('›');
  expect(await press($, 'escape')).toBe(false);
  await ui.unmount();
});

test('modes render per §4.1 with basis and bar', async ($, on) => {
  world(
    on,
    JSON.stringify({
      ...V2,
      modules: [
        {
          id: 'quota',
          enabled: true,
          mode: '5h+7d+reset',
          style: 'text',
          basis: 'left',
          bar: 'equals',
        },
        { id: 'context', enabled: true, mode: 'bar', style: 'text', basis: 'used', bar: 'dot' },
      ],
    }),
  );
  await open($);
  const ui = await $.ui.mount(PANE);
  const rows = await rowsOf(ui);
  expect(rows[0]).toMatch(/5h\+7d\+reset · text\s+5h 62% ~1h12m 7d 88% left$/);
  expect(rows[1]).toMatch(/bar · text\s+\[###\.{7}\] 36%$/);
  await ui.unmount();
});

test('a v2 file is read as is; unknown values fall back, missing ids are appended', async ($, on) => {
  world(
    on,
    JSON.stringify({
      version: 2,
      style: 'weird',
      modules: [
        { id: 'cache', mode: 'nope', style: 'emoji' },
        { id: 'bogus', enabled: true },
        { id: 'cache', enabled: false, mode: 'turn' },
        { id: 'model', enabled: false, mode: 'name' },
      ],
    }),
  );
  await open($);
  const ui = await $.ui.mount(PANE);
  const rows = await rowsOf(ui);
  expect(rows).toHaveLength(8);
  expect(rows[0]).toMatch(/^› \[x\] Cache hit rate\s+both · emoji\s+♻️ 98% Σ95%$/);
  expect(rows[1]).toMatch(/\[ \] Model\s+name /);
  expect((await textsOf(ui))[0]).toMatch(/style: symbol · separator: auto$/);
  await ui.unmount();
});

test('a v1 file is migrated on open and rewritten as v2 on the next save', async ($, on) => {
  const w = world(
    on,
    JSON.stringify({
      version: 1,
      modules: [
        { id: 'remaining', enabled: false, preset: 'text' },
        { id: 'cache', enabled: true, preset: 'turn-text' },
        { id: 'context', enabled: true, preset: 'emoji' },
        { id: 'model', enabled: true, preset: 'name' },
        { id: 'dir', enabled: true, preset: 'symbol' },
        { id: 'branch', enabled: true, preset: 'emoji' },
        { id: 'account', enabled: true, preset: 'text' },
      ],
    }),
  );
  await open($);
  const ui = await $.ui.mount(PANE);
  const rows = await rowsOf(ui);
  expect(rows[0]).toMatch(/^› \[ \] Plan quota\s+5h\+reset · text\s+5h 38% ~1h12m$/);
  expect(rows[1]).toMatch(/Cache hit rate\s+turn · text\s+cache 98%$/);
  expect(rows[2]).toMatch(/Context\s+percent · emoji\s+🟢 36%$/);
  expect(rows[3]).toMatch(/Model\s+name\s/);
  expect(w.writes).toHaveLength(0);
  await press($, 'space');
  const c = cfg(w.files);
  expect(c.version).toBe(2);
  expect(c.style).toBe('symbol');
  expect(c.modules.map((m) => m.id)).toEqual([
    'quota',
    'cache',
    'context',
    'model',
    'dir',
    'branch',
    'account',
    'slot',
  ]);
  expect(c.modules[0]).toEqual({
    id: 'quota',
    enabled: true,
    mode: '5h+reset',
    style: 'text',
    basis: 'used',
    bar: 'block',
  });
  expect(c.modules[1]).toEqual({ id: 'cache', enabled: true, mode: 'turn', style: 'text' });
  expect(c.modules[2]).toMatchObject({ mode: 'percent', style: 'emoji' });
  expect(c.modules[3]).toEqual({ id: 'model', enabled: true, mode: 'name' });
  expect(c.modules[4]).toEqual({ id: 'dir', enabled: true, style: 'symbol' });
  expect(c.modules[5]).toEqual({ id: 'branch', enabled: true, style: 'emoji' });
  await ui.unmount();
});

test('v1 context bar migrates to bar, symbol, block; cache both to emoji', async ($, on) => {
  const w = world(
    on,
    JSON.stringify({
      version: 1,
      modules: [
        { id: 'context', enabled: true, preset: 'bar' },
        { id: 'cache', enabled: true, preset: 'session' },
      ],
    }),
  );
  await open($);
  await press($, 'space');
  const m = mods(w);
  expect(m[0]).toEqual({
    id: 'context',
    enabled: false,
    mode: 'bar',
    style: 'symbol',
    basis: 'used',
    bar: 'block',
  });
  expect(m[1]).toMatchObject({ mode: 'session', style: 'emoji' });
});

test('an unparseable file falls back to the defaults', async ($, on) => {
  world(on, '{not json');
  await open($);
  const ui = await $.ui.mount(PANE);
  expect((await rowsOf(ui))[0]).toContain('Model');
  await ui.unmount();
});

test('without CLAUDE_CONFIG_DIR the file is <home>/.claude/statusline-config.json', async ($, on) => {
  mock.env(on, { USERPROFILE: 'C:/Users/me' });
  const paths: string[] = [];
  on('fs.read', () => {
    throw new Error('ENOENT');
  });
  on('fs.write', (_, e) => {
    paths.push(norm(e.path));
    return { value: undefined };
  });
  on('ui.open', () => ({ value: { isPlaced: true } }));
  await open($);
  await press($, 'space');
  expect(paths).toEqual(['/Users/me/.claude/statusline-config.json']);
});

test('with no config dir and no home, saving fails with "no home directory"', async ($, on) => {
  mock.env(on, {});
  const writes: string[] = [];
  const toasts: Array<string | undefined> = [];
  on('fs.write', (_, e) => {
    writes.push(e.path);
    return { value: undefined };
  });
  on('ui.open', () => ({ value: { isPlaced: true } }));
  on('ui.toast', (_, e) => {
    toasts.push(e.text);
    return { value: undefined };
  });
  await open($);
  const ui = await $.ui.mount(PANE);
  await press($, 'space');
  expect(writes).toEqual([]);
  expect(toasts[0]).toContain('no home directory');
  expect((await textsOf(ui)).some((t) => t === "Couldn't save: no home directory")).toBe(true);
  await ui.unmount();
});

test('d cycles the separator auto -> space -> dot, preview and file follow', async ($, on) => {
  const w = world(on);
  await open($);
  const ui = await $.ui.mount(PANE);
  const preview = async () => (await textsOf(ui)).find((t) => t.startsWith('Preview')) ?? '';
  expect(await preview()).toContain(' ¦ ');
  await press($, 'd');
  expect(cfg(w.files).separator).toBe('space');
  expect(await preview()).toContain('[Opus 5.5 - high]   ▸ ');
  expect((await textsOf(ui))[0]).toMatch(/style: symbol · separator: space$/);
  await press($, 'd');
  expect(cfg(w.files).separator).toBe('dot');
  expect(await preview()).toContain(' • ');
  await press($, 's');
  expect(await preview()).toContain(' • ');
  await press($, 's');
  expect(cfg(w.files).style).toBe('text');
  expect(await preview()).toContain('[Opus 5.5 - high] - claude-code');
  await press($, 'd');
  expect(cfg(w.files).separator).toBe('auto');
  expect(await preview()).toContain(' | ');
  await ui.unmount();
});

test('r restores separator auto; a saved separator is read back', async ($, on) => {
  mock.clock(on);
  const w = world(on, JSON.stringify({ ...V2, separator: 'dot' }));
  await open($);
  const ui = await $.ui.mount(PANE);
  expect((await textsOf(ui))[0]).toMatch(/separator: dot$/);
  await press($, 'r');
  await press($, 'r');
  expect(cfg(w.files).separator).toBe('auto');
  await ui.unmount();
});

test('new bar charsets: parallelogram, braille (partial cells), line -> block', async ($, on) => {
  world(
    on,
    JSON.stringify({
      ...V2,
      modules: [
        {
          id: 'context',
          enabled: true,
          mode: 'bar',
          style: 'symbol',
          basis: 'used',
          bar: 'braille',
        },
        {
          id: 'quota',
          enabled: true,
          mode: 'bar',
          style: 'symbol',
          basis: 'used',
          bar: 'parallelogram',
        },
        { id: 'cache', enabled: false },
        { id: 'dir', enabled: false, style: 'text' },
        { id: 'model', enabled: false, mode: 'full', bar: 'line' },
      ].concat([{ id: 'branch', enabled: false }] as never),
    }),
  );
  await open($);
  const ui = await $.ui.mount(PANE);
  const rows = await rowsOf(ui);
  expect(rows[0]).toMatch(/\[⣿⣿⣿⣦⣀⣀⣀⣀⣀⣀\] 36%$/);
  expect(rows[1]).toMatch(/▴ \[▰▰▰▱▱▱▱▱▱▱\] 38% ▾1h12m$/);
  await ui.unmount();
});

test('braille is full at 100 and drains by basis; text style falls back to ascii', async ($, on) => {
  world(on);
  expect(barOf('braille', 100, 'symbol')).toBe('[⣿⣿⣿⣿⣿⣿⣿⣿⣿⣿]');
  expect(barOf('braille', 0, 'symbol')).toBe('[⣀⣀⣀⣀⣀⣀⣀⣀⣀⣀]');
  expect(barOf('braille', 5, 'symbol')).toBe('[⣦⣀⣀⣀⣀⣀⣀⣀⣀⣀]');
  expect(barOf('braille', 36, 'text')).toBe('[###.......]');
});

test('no file: legacy env vars shape the defaults (MODEL=0, ASCII_BAR=off, ACCOUNT=Yes)', async ($, on) => {
  const w = world(on, undefined, {
    CLAUDE_STATUSLINE_MODEL: '0',
    CLAUDE_STATUSLINE_ASCII_BAR: 'off',
    CLAUDE_STATUSLINE_ACCOUNT: 'Yes',
  });
  await open($);
  const ui = await $.ui.mount(PANE);
  const rows = await rowsOf(ui);
  expect(rows[0]).toMatch(/^› \[ \] Model\s+full/);
  expect(rows[3]).toMatch(/\[x\] Context\s+percent · symbol\s+ctx 36%$/);
  expect(rows[6]).toMatch(/\[x\] Account/);
  expect(w.writes).toHaveLength(0);
  await press($, 'down');
  await press($, 'space');
  const m = mods(w);
  expect(m[0]).toMatchObject({ id: 'model', enabled: false });
  expect(m[3]).toMatchObject({ id: 'context', mode: 'percent' });
  expect(m[6]).toMatchObject({ id: 'account', enabled: true });
  await ui.unmount();
});

test('legacy env also applies to invalid JSON; unset or unrecognized values change nothing', async ($, on) => {
  world(on, '{oops', { CLAUDE_STATUSLINE_MODEL: 'off', CLAUDE_STATUSLINE_ACCOUNT: 'maybe' });
  await open($);
  const ui = await $.ui.mount(PANE);
  const rows = await rowsOf(ui);
  expect(rows[0]).toMatch(/\[ \] Model/);
  expect(rows[3]).toMatch(/Context\s+bar · symbol/);
  expect(rows[6]).toMatch(/\[ \] Account/);
  await ui.unmount();
});

test('an object without modules keeps its top-level fields and uses the legacy defaults', async ($, on) => {
  world(on, JSON.stringify({ version: 2, style: 'text', separator: 'dot', links: false }), {
    CLAUDE_STATUSLINE_ASCII_BAR: 'no',
  });
  await open($);
  const ui = await $.ui.mount(PANE);
  const all = await textsOf(ui);
  expect(all[0]).toMatch(/style: text · separator: dot$/);
  expect((await rowsOf(ui))[3]).toMatch(/Context\s+percent · text\s+ctx 36%$/);
  await ui.unmount();
});

test('an explicit empty modules array stays a real, all-disabled config; links survive a save', async ($, on) => {
  const w = world(on, JSON.stringify({ version: 2, links: false, modules: [] }));
  await open($);
  const ui = await $.ui.mount(PANE);
  expect(await rowsOf(ui)).toHaveLength(8);
  expect((await rowsOf(ui)).every((r) => r.includes('[ ]'))).toBe(true);
  await press($, 'space');
  expect(cfg(w.files).links).toBe(false);
  await ui.unmount();
});

const MISSING = 'Status line not installed: press i to install';
const ELSEWHERE = 'Status line points elsewhere: press i to use this one';
const OUTDATED = 'Status line files are outdated: press i to update';
const BAD_CONFIG = 'Config file is invalid, defaults in use: any change saves a valid one';
const TWINS = 'Two copies of statusline-config are loaded: see README';
const NODE_GONE = 'Node at /usr/bin/node not found: press i to fix';
const ALL_BANNERS = [MISSING, ELSEWHERE, OUTDATED, BAD_CONFIG, TWINS, NODE_GONE];
const settingsCmd = '"/usr/bin/node" "/cfg/statusline/statusline.js"';

function healthy(w: { files: Map<string, string> }, command = settingsCmd) {
  w.files.set('/cfg/settings.json', JSON.stringify({ statusLine: { type: 'command', command } }));
  w.files.set('/usr/bin/node', '');
  for (const f of MANIFEST.files) w.files.set(`/cfg/statusline/${f}`, `// ${f} source\n`);
}

function twinPlugins(on: On, names: string[]) {
  on('state.get', { plugin: 'engine', key: 'plugins' }, () => ({
    value: {
      value: names.map((name) => ({ name, scope: 'user', state: 'enabled' as const })),
      version: 1,
    },
  }));
}

const banners = async ($: Engine) => {
  await open($);
  const ui = await $.ui.mount(PANE);
  const all = await textsOf(ui);
  await ui.unmount();
  return all.filter((t) => ALL_BANNERS.includes(t) || t.startsWith('Node at'));
};

test('health: nothing is shown when every check passes; nothing is written on open', async ($, on) => {
  const w = world(on);
  healthy(w);
  expect(await banners($)).toEqual([]);
  expect(w.writes).toHaveLength(0);
});

test('health: not installed when settings has no statusLine', async ($, on) => {
  const w = world(on);
  expect(await banners($)).toEqual([MISSING]);
  expect(w.writes).toHaveLength(0);
});

test('health: a statusLine pointing elsewhere', async ($, on) => {
  const w = world(on);
  healthy(w, 'node ~/.claude/statusline.js');
  expect(await banners($)).toEqual([ELSEWHERE]);
});

test('health: the Node path in the command no longer exists', async ($, on) => {
  const w = world(on);
  healthy(w);
  w.files.delete('/usr/bin/node');
  expect(await banners($)).toEqual([NODE_GONE]);
});

test('health: a missing manifest file, or a content change under the same VERSION, is outdated', async ($, on) => {
  const w = world(on);
  healthy(w);
  w.files.set('/cfg/statusline/VERSION', '1.0.0\n');
  w.files.set('/cfg/statusline/lib/render.js', '// changed\n');
  expect(await banners($)).toEqual([OUTDATED]);
  w.files.delete('/cfg/statusline/lib/render.js');
  expect(await banners($)).toEqual([OUTDATED]);
});

test('health: VERSION alone does not make files outdated', async ($, on) => {
  const w = world(on);
  healthy(w);
  w.files.set('/cfg/statusline/VERSION', '0.1.0\n');
  expect(await banners($)).toEqual([]);
});

test('health: an invalid or non-object config file', async ($, on) => {
  const w = world(on, '{not json');
  healthy(w);
  expect(await banners($)).toEqual([BAD_CONFIG]);
  w.files.set(CFG, '[1]');
  expect(await banners($)).toEqual([BAD_CONFIG]);
  w.files.set(CFG, JSON.stringify(V2));
  expect(await banners($)).toEqual([]);
});

test('health: another statusline-config plugin is loaded', async ($, on) => {
  const w = world(on);
  healthy(w);
  twinPlugins(on, ['statusline-config', 'statusline-config@old-market', 'other']);
  expect(await banners($)).toEqual([TWINS]);
});

test('health: one copy of the plugin is fine', async ($, on) => {
  const w = world(on);
  healthy(w);
  twinPlugins(on, ['statusline-config', 'other']);
  expect(await banners($)).toEqual([]);
});

test('health: the first failing check wins', async ($, on) => {
  const w = world(on, '{not json');
  healthy(w, 'node ~/other.js');
  w.files.delete('/cfg/statusline/lib/render.js');
  twinPlugins(on, ['statusline-config', 'statusline-config']);
  expect(await banners($)).toEqual([ELSEWHERE]);
  healthy(w);
  w.files.delete('/usr/bin/node');
  w.files.delete('/cfg/statusline/lib/render.js');
  expect(await banners($)).toEqual([NODE_GONE]);
  w.files.set('/usr/bin/node', '');
  expect(await banners($)).toEqual([OUTDATED]);
  w.files.set('/cfg/statusline/lib/render.js', '// lib/render.js source\n');
  expect(await banners($)).toEqual([BAD_CONFIG]);
  w.files.set(CFG, JSON.stringify(V2));
  expect(await banners($)).toEqual([TWINS]);
});

test('health: a Windows backslash command in a Windows config dir passes', async ($, on) => {
  const w = world(on, undefined, { CLAUDE_CONFIG_DIR: 'C:\\Users\\me\\.claude' });
  w.files.set(
    '/Users/me/.claude/settings.json',
    JSON.stringify({
      statusLine: {
        type: 'command',
        command:
          '"C:\\Program Files\\nodejs\\node.exe" "C:\\Users\\me\\.claude\\statusline\\statusline.js"',
      },
    }),
  );
  w.files.set('/Program Files/nodejs/node.exe', '');
  for (const f of MANIFEST.files)
    w.files.set(`/Users/me/.claude/statusline/${f}`, `// ${f} source\n`);
  expect(await banners($)).toEqual([]);
});

test('i fixes points-elsewhere, a missing Node and outdated files', async ($, on) => {
  const w = world(on);
  healthy(w, 'node ~/other.js');
  w.files.set('/Program Files/nodejs/node.exe', '');
  await open($);
  let ui = await $.ui.mount(PANE);
  await press($, 'i');
  expect(await textsOf(ui)).not.toContain(ELSEWHERE);
  await ui.unmount();
  expect(await banners($)).toEqual([]);

  healthy(w, '"/gone/node" "/cfg/statusline/statusline.js"');
  expect(await banners($)).toEqual(['Node at /gone/node not found: press i to fix']);
  await open($);
  ui = await $.ui.mount(PANE);
  await press($, 'i');
  await ui.unmount();
  expect(await banners($)).toEqual([]);
  expect(JSON.parse(w.files.get('/cfg/settings.json')!).statusLine.command).toBe(
    '"C:/Program Files/nodejs/node.exe" "/cfg/statusline/statusline.js"',
  );

  w.files.set('/cfg/statusline/statusline.js', '// edited\n');
  expect(await banners($)).toEqual([OUTDATED]);
  await open($);
  ui = await $.ui.mount(PANE);
  await press($, 'i');
  await ui.unmount();
  expect(w.files.get('/cfg/statusline/statusline.js')).toBe('// statusline.js source\n');
});

test('i installs: scripts, VERSION, backup, statusLine and hook, other keys kept', async ($, on) => {
  const original = {
    model: 'opus',
    permissions: { allow: ['Bash(ls)'] },
    statusLine: { type: 'command', command: 'node ~/.claude/statusline.js', padding: 1 },
    hooks: {
      Stop: [{ hooks: [{ type: 'command', command: 'echo done' }] }],
      PostToolUse: [{ matcher: 'Edit', hooks: [{ type: 'command', command: 'prettier' }] }],
    },
  };
  const w = world(on);
  w.files.set('/cfg/settings.json', JSON.stringify(original, null, 4));
  await open($);
  const ui = await $.ui.mount(PANE);
  expect(await press($, 'i')).toBe(true);

  for (const f of MANIFEST.files) {
    expect(w.files.get(`/cfg/statusline/${f}`)).toBe(`// ${f} source\n`);
  }
  expect(w.files.get('/cfg/statusline/VERSION')).toBe('1.0.0\n');
  expect(w.files.get('/cfg/settings.json.bak-statusline')).toBe(JSON.stringify(original, null, 4));

  const s = JSON.parse(w.files.get('/cfg/settings.json')!);
  expect(s.model).toBe('opus');
  expect(s.permissions).toEqual(original.permissions);
  expect(s.statusLine).toEqual({
    type: 'command',
    padding: 1,
    command: '"C:/Program Files/nodejs/node.exe" "/cfg/statusline/statusline.js"',
  });
  expect(s.hooks.Stop).toEqual(original.hooks.Stop);
  expect(s.hooks.PostToolUse).toHaveLength(2);
  expect(s.hooks.PostToolUse[0]).toEqual(original.hooks.PostToolUse[0]);
  expect(s.hooks.PostToolUse[1]).toEqual({
    matcher: '',
    hooks: [
      {
        type: 'command',
        command: '"C:/Program Files/nodejs/node.exe" "/cfg/statusline/context-monitor.js"',
      },
    ],
  });
  expect(w.files.get('/cfg/settings.json')).toContain('\n  "model"');

  const all = await textsOf(ui);
  expect(all).toContain('Installed ✓. The status line appears on its next refresh');
  expect(all).not.toContain(MISSING);
  await ui.unmount();
});

test('i again: the backup is kept from the first run and the hook is not duplicated', async ($, on) => {
  const w = world(on);
  w.files.set('/cfg/settings.json', JSON.stringify({ model: 'opus' }));
  await open($);
  await press($, 'i');
  const bak = w.files.get('/cfg/settings.json.bak-statusline');
  expect(JSON.parse(bak!)).toEqual({ model: 'opus' });
  await press($, 'i');
  expect(w.files.get('/cfg/settings.json.bak-statusline')).toBe(bak);
  const s = JSON.parse(w.files.get('/cfg/settings.json')!);
  expect(s.hooks.PostToolUse).toHaveLength(1);
});

test('i with no settings.json creates one and needs no backup', async ($, on) => {
  const w = world(on);
  await open($);
  await press($, 'i');
  expect(w.files.has('/cfg/settings.json.bak-statusline')).toBe(false);
  expect(JSON.parse(w.files.get('/cfg/settings.json')!).statusLine.type).toBe('command');
});

test('i is inert in the detail view', async ($, on) => {
  const w = world(on);
  await open($);
  await press($, 'return');
  expect(await press($, 'i')).toBe(true);
  expect(w.writes).toHaveLength(0);
});

test('i fails cleanly: no Node, old Node, invalid settings.json, a failed write', async ($, on) => {
  const w = world(on, undefined, {}, { exitCode: 1, stdout: '', stderr: 'not found' });
  await open($);
  const ui = await $.ui.mount(PANE);
  await press($, 'i');
  expect(await textsOf(ui)).toContain(
    'Node 22+ not found: run the one-line installer (see README)',
  );
  expect(w.writes).toHaveLength(0);
  await ui.unmount();
});

for (const found of ['16.20.0', '20.11.0']) {
  test(`i refuses Node ${found}: the manifest asks for 22`, async ($, on) => {
    const w = world(
      on,
      undefined,
      {},
      {
        exitCode: 0,
        stdout: `/usr/bin/node|${found}
`,
        stderr: '',
      },
    );
    await open($);
    const ui = await $.ui.mount(PANE);
    await press($, 'i');
    expect(await textsOf(ui)).toContain(
      'Node 22+ not found: run the one-line installer (see README)',
    );
    expect(w.writes).toHaveLength(0);
    await ui.unmount();
  });
}

test('the Node minimum comes from the manifest, not the installer', async ($, on) => {
  const w = world(on, undefined, {}, { exitCode: 0, stdout: '/usr/bin/node|22.3.0\n', stderr: '' });
  shippedManifest = { ...MANIFEST, node: 24 };
  await open($);
  const ui = await $.ui.mount(PANE);
  await press($, 'i');
  expect(await textsOf(ui)).toContain(
    'Node 24+ not found: run the one-line installer (see README)',
  );
  expect(w.writes).toHaveLength(0);
  await ui.unmount();
});

test('a manifest without a valid node version is refused', async ($, on) => {
  const w = world(on);
  shippedManifest = { files: MANIFEST.files };
  await open($);
  const ui = await $.ui.mount(PANE);
  await press($, 'i');
  expect((await textsOf(ui)).some((t) => t.includes('runtime/manifest.json is invalid'))).toBe(
    true,
  );
  expect(w.writes).toHaveLength(0);
  await ui.unmount();
});

test('i leaves an invalid settings.json untouched and copies nothing', async ($, on) => {
  const w = world(on);
  w.files.set('/cfg/settings.json', '{ "model": ');
  await open($);
  const ui = await $.ui.mount(PANE);
  await press($, 'i');
  expect(
    (await textsOf(ui)).some((t) =>
      t.startsWith("Couldn't install: settings.json is not valid JSON"),
    ),
  ).toBe(true);
  expect(w.writes).toHaveLength(0);
  expect(w.files.get('/cfg/settings.json')).toBe('{ "model": ');
  await ui.unmount();
});

test('i reports a failed write', async ($, on) => {
  mock.env(on, { CLAUDE_CONFIG_DIR: '/cfg' });
  on('fs.read', (_, e) => {
    const text = pluginFile(norm(e.path));
    if (text === undefined) throw new Error('ENOENT');
    return { value: text };
  });
  on('fs.exists', () => ({ value: false }));
  on('fs.list', () => ({ value: [] }));
  on('process.run', () => ({ value: NODE_OK }) as never);
  on('fs.write', () => ({ deny: 'EACCES' }));
  on('ui.open', () => ({ value: { isPlaced: true } }));
  await open($);
  const ui = await $.ui.mount(PANE);
  await press($, 'i');
  expect((await textsOf(ui)).some((t) => t.startsWith("Couldn't install: "))).toBe(true);
  await ui.unmount();
});

test('i is a plain key for the engine when nothing handles it in other panes', async ($, on) => {
  const w = world(on);
  await open($);
  expect(await press($, 'j')).toBe(false);
  expect(w.writes).toHaveLength(0);
});

const BOM = '﻿';

test('a BOM-prefixed statusline-config.json is read, not treated as invalid', async ($, on) => {
  const w = world(
    on,
    BOM +
      JSON.stringify({
        ...V2,
        style: 'text',
        modules: [{ id: 'model', enabled: false, mode: 'name' }],
      }),
  );
  await open($);
  const ui = await $.ui.mount(PANE);
  expect((await textsOf(ui))[0]).toMatch(/style: text/);
  expect((await rowsOf(ui))[0]).toMatch(/\[ \] Model\s+name/);
  await press($, 'down');
  await press($, 'space');
  expect(mods(w)[0]).toEqual({ id: 'model', enabled: false, mode: 'name' });
  expect(w.files.get(CFG)!.charCodeAt(0)).not.toBe(0xfeff);
  await ui.unmount();
});

test('a BOM-prefixed settings.json is read for the banner and does not block install', async ($, on) => {
  const w = world(on);
  w.files.set('/cfg/settings.json', BOM + JSON.stringify({ model: 'opus' }));
  await open($);
  const ui = await $.ui.mount(PANE);
  expect(await textsOf(ui)).toContain(MISSING);
  await press($, 'i');
  expect(JSON.parse(w.files.get('/cfg/settings.json')!).model).toBe('opus');
  expect(JSON.parse(w.files.get('/cfg/settings.json')!).statusLine.type).toBe('command');
  expect(w.files.get('/cfg/settings.json.bak-statusline')).toBe(
    BOM + JSON.stringify({ model: 'opus' }),
  );
  await ui.unmount();

  healthy(w);
  w.files.set('/cfg/settings.json', BOM + JSON.stringify({ statusLine: { command: settingsCmd } }));
  await open($);
  const ui2 = await $.ui.mount(PANE);
  expect(await textsOf(ui2)).not.toContain(MISSING);
  await ui2.unmount();
});

test('i removes stale files (and emptied sub-dirs) that the manifest no longer lists', async ($, on) => {
  const w = world(on);
  w.files.set('/cfg/statusline/cache-stats.js', 'old');
  w.files.set('/cfg/statusline/lib/gone.js', 'old');
  w.files.set('/cfg/statusline/old-dir/x.js', 'old');
  await open($);
  await press($, 'i');
  expect([...w.files.keys()].filter((k) => k.startsWith('/cfg/statusline/')).sort()).toEqual([
    '/cfg/statusline/VERSION',
    '/cfg/statusline/context-monitor.js',
    '/cfg/statusline/lib/render.js',
    '/cfg/statusline/statusline.js',
  ]);
});

test('i refuses an invalid manifest: nothing written, the reason shown', async ($, on) => {
  const w = world(on);
  shippedManifest = { files: ['../evil.js', 'statusline.js'] };
  await open($);
  const ui = await $.ui.mount(PANE);
  await press($, 'i');
  expect((await textsOf(ui)).some((t) => t.includes('runtime/manifest.json is invalid'))).toBe(
    true,
  );
  expect(w.writes).toHaveLength(0);
  await ui.unmount();
});

const ACCOUNT_FILE = '/cfg/.claude.json';
const UUID = '11111111-2222-3333-4444-555555555555';
const signedIn = (account: Record<string, unknown> = {}) =>
  JSON.stringify({
    oauthAccount: { emailAddress: 'clyde@corp.com', accountUuid: UUID, ...account },
    other: 'x'.repeat(2000),
  });

const toAccountDetail = async ($: Engine) => {
  await open($);
  for (let i = 0; i < 6; i++) await press($, 'down');
  await press($, 'return');
};

const typeInto = ($: Engine, text: string, kind: 'change' | 'submit' = 'submit') =>
  $.ui.input({ plugin: 'statusline-config', key: 'alias', text, kind });

test('account detail: Mode, Extra, Icon, Style, then the Alias row, with the spec help lines', async ($, on) => {
  const w = world(on);
  w.files.set(ACCOUNT_FILE, signedIn());
  await toAccountDetail($);
  const ui = await $.ui.mount(PANE);
  let all = await textsOf(ui);
  expect(all).toContain('Status line › Account');
  expect(all).toContain('Preview clyde');
  expect(all.some((t) => /^› Mode\s+‹ user ›/.test(t))).toBe(true);
  expect(all.some((t) => /^ {2}Extra\s+‹ off ›/.test(t))).toBe(true);
  expect(all.some((t) => /^ {2}Icon\s+‹ off ›/.test(t))).toBe(true);
  expect(all.some((t) => /^ {2}Style\s+‹ symbol ›/.test(t))).toBe(true);
  expect(all.some((t) => /^ {2}Alias\s+not set\s+for clyde$/.test(t))).toBe(true);
  expect(all.some((t) => /Basis|Bar/.test(t))).toBe(false);
  expect(await ui.findAll({ type: 'Input' })).toHaveLength(0);
  expect(all).toContain(
    "Which name to show: the email's name part, the full email, your alias or the profile name.",
  );
  expect(all).toContain('↑↓ field  ←→ / tab change  esc back');

  await press($, 'down');
  expect(await textsOf(ui)).toContain('Add the plan or organization after the name.');
  await press($, 'down');
  expect(await textsOf(ui)).toContain('Show an icon before the name.');
  await press($, 'down');
  await press($, 'down');
  all = await textsOf(ui);
  expect(await ui.findAll({ type: 'Input' })).toHaveLength(0);
  expect(all.some((t) => /^› Alias\s+not set\s+for clyde\s+enter edit$/.test(t))).toBe(true);
  expect(all).toContain('A name for this account. Enter to edit; empty clears it.');
  expect(all).toContain('↑↓ field  enter edit  esc back');
  expect(w.writes).toHaveLength(0);

  await press($, 'return');
  expect(await ui.findAll({ type: 'Input' })).toHaveLength(1);
  expect(await textsOf(ui)).toContain(' enter save · esc cancel');
  expect(w.writes).toHaveLength(0);
  await ui.unmount();
});

test('account detail: the fields step through their values and the preview follows', async ($, on) => {
  const w = world(on);
  w.files.set(
    ACCOUNT_FILE,
    signedIn({ displayName: 'Clyde', organizationType: 'claude_team', organizationName: 'Acme' }),
  );
  await toAccountDetail($);
  const ui = await $.ui.mount(PANE);
  const preview = async () => (await textsOf(ui)).find((t) => t.startsWith('Preview'));

  await press($, 'right');
  expect(await preview()).toBe('Preview clyde@corp.com');
  await press($, 'right');
  expect(await preview()).toBe('Preview clyde');
  await press($, 'right');
  expect(await preview()).toBe('Preview Clyde');
  await press($, 'right');
  expect(mods(w)[6]).toMatchObject({ mode: 'user' });

  await press($, 'down');
  await press($, 'right');
  expect(await preview()).toBe('Preview clyde (Team)');
  await press($, 'right');
  expect(await preview()).toBe('Preview clyde (Acme)');
  await press($, 'left');
  await press($, 'left');
  expect(mods(w)[6]).toMatchObject({ extra: 'off' });

  await press($, 'down');
  await press($, 'right');
  expect(await preview()).toBe('Preview ▫ clyde');
  expect((await textsOf(ui)).some((t) => /Icon\s+‹ on ›/.test(t))).toBe(true);
  await press($, 'down');
  await press($, 'right');
  expect(await preview()).toBe('Preview 👤 clyde');
  await press($, 'right');
  expect(await preview()).toBe('Preview clyde');
  await press($, 'tab');
  expect(mods(w)[6]).toMatchObject({ icon: true, style: 'symbol' });
  await press($, 'up');
  await press($, 'tab');
  expect(mods(w)[6]).toMatchObject({ icon: false });
  await ui.unmount();
});

test('account is saved with mode, extra, icon, style and aliases; others keep their fields', async ($, on) => {
  const w = world(on);
  w.files.set(ACCOUNT_FILE, signedIn());
  await toAccountDetail($);
  await press($, 'right');
  expect(mods(w)[6]).toEqual({
    id: 'account',
    enabled: false,
    mode: 'email',
    style: 'symbol',
    extra: 'off',
    icon: false,
    aliases: {},
  });
  expect(mods(w)[0]).toEqual({ id: 'model', enabled: true, mode: 'full' });
});

const toRow = async ($: Engine) => {
  await toAccountDetail($);
  for (let i = 0; i < 4; i++) await press($, 'down');
};

const toAlias = async ($: Engine) => {
  await toRow($);
  await press($, 'return');
};

const inputsOf = async (ui: Awaited<ReturnType<Engine['ui']['mount']>>) =>
  ui.findAll({ type: 'Input' });

const inputText = async (ui: Awaited<ReturnType<Engine['ui']['mount']>>) =>
  JSON.stringify((await inputsOf(ui))[0]);

const accountOnly = (account: Record<string, unknown>) =>
  JSON.stringify({ ...V2, modules: [...V2.modules.slice(0, 6), { id: 'account', ...account }] });

test('alias: enter edits the field; typing then enter saves it, shows the module and switches Mode', async ($, on) => {
  const w = world(on);
  w.files.set(ACCOUNT_FILE, signedIn());
  await toRow($);
  const ui = await $.ui.mount(PANE);
  expect(await inputsOf(ui)).toHaveLength(0);
  await press($, 'return');
  expect(await inputsOf(ui)).toHaveLength(1);

  await typeInto($, 'wor', 'change');
  await typeInto($, 'work');
  expect(mods(w)[6]).toMatchObject({ enabled: true, mode: 'alias', aliases: { [UUID]: 'work' } });
  expect(await textsOf(ui)).toContain('Saved ✓ · now showing alias');
  expect(await textsOf(ui)).toContain('Preview work');
  expect(await inputsOf(ui)).toHaveLength(0);
  expect((await textsOf(ui)).some((t) => /^› Alias\s+work\s+for clyde\s+enter edit$/.test(t))).toBe(
    true,
  );
  expect(w.files.get(ACCOUNT_FILE)).toBe(signedIn());

  await press($, 'return');
  await inputsOf(ui);
  await typeInto($, 'home');
  await press($, 'up');
  await press($, 'up');
  await press($, 'up');
  await press($, 'up');
  expect(mods(w)[6]).toMatchObject({ mode: 'alias', aliases: { [UUID]: 'home' } });
  await ui.unmount();
});

for (const mode of ['email', 'display']) {
  test(`alias: the first save keeps the chosen Mode ${mode}`, async ($, on) => {
    const w = world(on, accountOnly({ mode }));
    w.files.set(ACCOUNT_FILE, signedIn());
    await toAlias($);
    const ui = await $.ui.mount(PANE);
    await inputsOf(ui);
    await typeInto($, 'work');
    expect(mods(w)[6]).toMatchObject({ enabled: true, mode, aliases: { [UUID]: 'work' } });
    await ui.unmount();
  });
}

test('alias: later saves and clearing do not change Mode', async ($, on) => {
  const w = world(on, accountOnly({ enabled: false, aliases: { [UUID]: 'old' } }));
  w.files.set(ACCOUNT_FILE, signedIn());
  await toAlias($);
  const ui = await $.ui.mount(PANE);
  await inputsOf(ui);
  await typeInto($, 'new');
  expect(mods(w)[6]).toMatchObject({ enabled: false, mode: 'user', aliases: { [UUID]: 'new' } });
  await press($, 'return');
  await inputsOf(ui);
  await typeInto($, '');
  expect(mods(w)[6]).toMatchObject({ enabled: false, mode: 'user', aliases: {} });
  await ui.unmount();
});

test('alias: the field holds the current alias; saved trimmed, 32 characters, no control characters', async ($, on) => {
  const w = world(on, accountOnly({ aliases: { [UUID]: 'home', other: 'keep' } }));
  w.files.set(ACCOUNT_FILE, signedIn());
  await toAlias($);
  const ui = await $.ui.mount(PANE);
  await inputsOf(ui);
  expect(await inputText(ui)).toContain('home');
  await typeInto($, `  ${'x'.repeat(40)}  `);
  expect(mods(w)[6]?.aliases).toEqual({ [UUID]: 'x'.repeat(32), other: 'keep' });
  await press($, 'return');
  await inputsOf(ui);
  await typeInto($, ' a\u0007b\u001bc ');
  expect(mods(w)[6]?.aliases).toEqual({ [UUID]: 'abc', other: 'keep' });
  await ui.unmount();
});

test('alias: an empty value removes the alias of this account only', async ($, on) => {
  const w = world(on, accountOnly({ aliases: { [UUID]: 'home', other: 'keep' } }));
  w.files.set(ACCOUNT_FILE, signedIn());
  await toAlias($);
  const ui = await $.ui.mount(PANE);
  await inputsOf(ui);
  await typeInto($, '   ');
  expect(mods(w)[6]?.aliases).toEqual({ other: 'keep' });
  expect(await textsOf(ui)).toContain('Saved ✓');
  await ui.unmount();
});

{
  test('alias: esc cancels the field without saving; a second esc goes to the list', async ($, on) => {
    const w = world(on, accountOnly({ aliases: { [UUID]: 'home' } }));
    w.files.set(ACCOUNT_FILE, signedIn());
    await toAlias($);
    const ui = await $.ui.mount(PANE);
    await inputsOf(ui);
    await typeInto($, 'draft', 'change');
    expect(await press($, 'escape')).toBe(true);
    expect(await inputsOf(ui)).toHaveLength(0);
    expect(await textsOf(ui)).toContain('Status line › Account');
    expect(
      (await textsOf(ui)).some((t) => /^› Alias\s+home\s+for clyde\s+enter edit$/.test(t)),
    ).toBe(true);
    expect(w.writes).toHaveLength(0);

    await press($, 'return');
    expect(await inputText(ui)).toContain('home');
    expect(await inputText(ui)).not.toContain('draft');
    await press($, 'escape');
    expect(await press($, 'escape')).toBe(true);
    expect(await textsOf(ui)).not.toContain('Status line › Account');
    expect(w.writes).toHaveLength(0);
    await ui.unmount();
  });
}

test('alias: on the row tab, arrows and letters do nothing to the alias', async ($, on) => {
  const w = world(on);
  w.files.set(ACCOUNT_FILE, signedIn());
  await toRow($);
  const ui = await $.ui.mount(PANE);
  for (const key of ['left', 'right', 'tab', 'space', 's', 'd', 'r', 'i'])
    expect(await press($, key), key).toBe(true);
  await press($, 'tab', { shift: true });
  expect(await press($, 'x')).toBe(false);
  expect(await inputsOf(ui)).toHaveLength(0);
  expect(w.writes).toHaveLength(0);
  await ui.unmount();
});

const SIGNED_OUT: Array<[string, string | undefined]> = [
  ['no file', undefined],
  ['invalid JSON', '{ not json'],
  ['no oauthAccount', JSON.stringify({})],
  ['no email address', JSON.stringify({ oauthAccount: { accountUuid: UUID } })],
  ['no account id', JSON.stringify({ oauthAccount: { emailAddress: 'a@corp.com' } })],
];

for (const [name, file] of SIGNED_OUT) {
  test(`alias: without a signed-in account (${name}) the row says so and takes no typing`, async ($, on) => {
    const w = world(on);
    if (file !== undefined) w.files.set(ACCOUNT_FILE, file);
    await toRow($);
    const ui = await $.ui.mount(PANE);
    expect((await textsOf(ui)).some((t) => /^› Alias\s+No signed-in account$/.test(t))).toBe(true);
    expect(await press($, 'return')).toBe(true);
    expect(await inputsOf(ui)).toHaveLength(0);
    expect(await textsOf(ui)).toContain('↑↓ field  ←→ / tab change  esc back');
    expect(await press($, 'return')).toBe(true);
    expect(w.writes).toHaveLength(0);
    await ui.unmount();
  });
}

test('the account id is read from CLAUDE_CONFIG_DIR, else <home>/.claude.json', async ($, on) => {
  const w = world(on, undefined, { CLAUDE_CONFIG_DIR: '', USERPROFILE: '/home/u' });
  w.files.set('/home/u/.claude.json', signedIn());
  w.files.set('/home/u/.claude/.claude.json', signedIn({ accountUuid: 'wrong' }));
  await toAlias($);
  const ui = await $.ui.mount(PANE);
  await inputsOf(ui);
  await typeInto($, 'work');
  await ui.unmount();
  const written = JSON.parse(w.files.get('/home/u/.claude/statusline-config.json')!) as {
    modules: Array<{ aliases?: Record<string, string> }>;
  };
  expect(written.modules[6]?.aliases).toEqual({ [UUID]: 'work' });
});

test('switching between two signed-in accounts shows each one its own alias on reopening', async ($, on) => {
  const other = '99999999-8888-7777-6666-555555555555';
  const w = world(on, accountOnly({ aliases: { [UUID]: 'work', [other]: 'home' } }));
  w.files.set(ACCOUNT_FILE, signedIn());
  await toAccountDetail($);
  const ui = await $.ui.mount(PANE);
  const aliasRow = async () => (await textsOf(ui)).find((t) => /^ {2}Alias/.test(t));
  expect(await aliasRow()).toMatch(/work\s+for clyde$/);

  await press($, 'escape');
  w.files.set(ACCOUNT_FILE, signedIn({ accountUuid: other, emailAddress: 'dana@corp.com' }));
  await press($, 'return');
  expect(await aliasRow()).toMatch(/home\s+for dana$/);
  for (let i = 0; i < 4; i++) await press($, 'down');
  await press($, 'return');
  expect(await inputText(ui)).toContain('home');
  await press($, 'escape');

  await press($, 'escape');
  w.files.set(ACCOUNT_FILE, signedIn());
  await press($, 'return');
  for (let i = 0; i < 4; i++) await press($, 'down');
  await press($, 'return');
  expect(await inputText(ui)).toContain('work');
  expect(w.writes).toHaveLength(0);
  await ui.unmount();
});

test('alias: an account switched since the cursor reached the row is not saved to', async ($, on) => {
  const w = world(on);
  w.files.set(ACCOUNT_FILE, signedIn());
  await toAlias($);
  const ui = await $.ui.mount(PANE);
  await inputsOf(ui);
  w.files.set(ACCOUNT_FILE, signedIn({ accountUuid: 'other-account' }));
  await typeInto($, 'work');
  expect(w.writes).toHaveLength(0);
  expect(await textsOf(ui)).toContain('Account changed: reopen to set its alias');
  await ui.unmount();
});

test('alias: the account is read again when the focus enters the field', async ($, on) => {
  const w = world(on);
  w.files.set(ACCOUNT_FILE, signedIn());
  await toRow($);
  const ui = await $.ui.mount(PANE);
  w.files.set(ACCOUNT_FILE, '{}');
  await press($, 'return');
  expect(await inputsOf(ui)).toHaveLength(0);
  expect((await textsOf(ui)).some((t) => /^› Alias\s+No signed-in account$/.test(t))).toBe(true);
  await ui.unmount();
});

test('alias: the preview shows the typed alias live and falls back to the name part when empty', async ($, on) => {
  const w = world(on);
  w.files.set(ACCOUNT_FILE, signedIn());
  await toAlias($);
  const ui = await $.ui.mount(PANE);
  await inputsOf(ui);
  const preview = async () => (await textsOf(ui)).find((t) => t.startsWith('Preview'));
  expect(await preview()).toBe('Preview clyde');
  await typeInto($, 'w', 'change');
  expect(await preview()).toBe('Preview w');
  await typeInto($, 'work', 'change');
  expect(await preview()).toBe('Preview work');
  await typeInto($, '  ', 'change');
  expect(await preview()).toBe('Preview clyde');
  expect(w.writes).toHaveLength(0);
  await typeInto($, 'wor', 'change');
  await press($, 'escape');
  expect(await preview()).toBe('Preview clyde');
  await ui.unmount();
});

test('alias: the first save shows "now showing alias"; a later save only Saved', async ($, on) => {
  const w = world(on);
  w.files.set(ACCOUNT_FILE, signedIn());
  await toAlias($);
  const ui = await $.ui.mount(PANE);
  await inputsOf(ui);
  await typeInto($, 'work');
  expect(await textsOf(ui)).toContain('Saved ✓ · now showing alias');
  await press($, 'return');
  await inputsOf(ui);
  await typeInto($, 'home');
  expect(await textsOf(ui)).toContain('Saved ✓');
  expect(await textsOf(ui)).not.toContain('Saved ✓ · now showing alias');
  await ui.unmount();
});

test('alias: a first save that keeps Mode email shows plain Saved', async ($, on) => {
  const w = world(on, accountOnly({ mode: 'email' }));
  w.files.set(ACCOUNT_FILE, signedIn());
  await toAlias($);
  const ui = await $.ui.mount(PANE);
  await inputsOf(ui);
  await typeInto($, 'work');
  expect(await textsOf(ui)).toContain('Saved ✓');
  await ui.unmount();
});

test('account detail: Style is muted with Icon off and says it is used only with Icon on', async ($, on) => {
  const w = world(on, accountOnly({ icon: false }));
  w.files.set(ACCOUNT_FILE, signedIn());
  await toAccountDetail($);
  for (let i = 0; i < 3; i++) await press($, 'down');
  const ui = await $.ui.mount(PANE);
  expect(await textsOf(ui)).toContain('Used only when Icon is on.');
  await press($, 'up');
  await press($, 'right');
  expect(w.files.get(CFG)).toContain('"icon": true');
  await press($, 'down');
  const all = await textsOf(ui);
  expect(all).toContain('Characters used: symbol, emoji or plain text.');
  expect(all).not.toContain('Used only when Icon is on.');
  await ui.unmount();
});

test('account detail: the preview shows the signed-in plan, and no org for a personal one', async ($, on) => {
  const w = world(on);
  w.files.set(
    ACCOUNT_FILE,
    signedIn({ organizationType: 'claude_pro', organizationName: "clyde@corp.com's Organization" }),
  );
  await toAccountDetail($);
  const ui = await $.ui.mount(PANE);
  const preview = async () => (await textsOf(ui)).find((t) => t.startsWith('Preview'));
  await press($, 'down');
  await press($, 'right');
  expect(await preview()).toBe('Preview clyde (Pro)');
  await press($, 'right');
  expect(await preview()).toBe('Preview clyde');
  expect(mods(w)[6]).toMatchObject({ extra: 'org' });
  await ui.unmount();
});

test('account detail: Mode alias with no alias set says it shows the name part', async ($, on) => {
  const note = "No alias yet: showing the email's name part.";
  const w = world(on, accountOnly({ mode: 'alias' }));
  w.files.set(ACCOUNT_FILE, signedIn());
  await toAccountDetail($);
  const ui = await $.ui.mount(PANE);
  expect(await textsOf(ui)).toContain(note);
  await press($, 'right');
  expect(await textsOf(ui)).not.toContain(note);
  await ui.unmount();
});

test('account detail: Mode alias with an alias set has no name-part note', async ($, on) => {
  const w = world(on, accountOnly({ mode: 'alias', aliases: { [UUID]: 'work' } }));
  w.files.set(ACCOUNT_FILE, signedIn());
  await toAccountDetail($);
  const ui = await $.ui.mount(PANE);
  expect(await textsOf(ui)).not.toContain("No alias yet: showing the email's name part.");
  await ui.unmount();
});

test('alias: enter opens the field even though the test host cannot move the focus ring', async ($, on) => {
  const w = world(on);
  w.files.set(ACCOUNT_FILE, signedIn());
  await toRow($);
  const ui = await $.ui.mount(PANE);
  expect(await press($, 'return')).toBe(true);
  expect(await inputsOf(ui)).toHaveLength(1);
  expect((await textsOf(ui)).some((t) => /Couldn't edit the alias/.test(t))).toBe(false);
  await ui.unmount();
});

async function startSession($: Engine) {
  await $.session.start({ cwd: '/', surface: 'terminal', isInteractive: true });
}

function stale(w: { files: Map<string, string> }) {
  healthy(w);
  w.files.set('/cfg/statusline/statusline.js', '// old\n');
  w.files.set('/cfg/statusline/VERSION', '0.9.0\n');
}

test('sync: all conditions true copies the runtime and VERSION and leaves settings.json alone', async ($, on) => {
  const w = world(on);
  stale(w);
  w.files.set('/cfg/statusline/gone.js', 'old');
  const settings = w.files.get('/cfg/settings.json');
  await startSession($);
  expect(w.files.get('/cfg/statusline/statusline.js')).toBe('// statusline.js source\n');
  expect(w.files.get('/cfg/statusline/VERSION')).toBe('1.0.0\n');
  expect(w.files.has('/cfg/statusline/gone.js')).toBe(false);
  expect(w.files.get('/cfg/settings.json')).toBe(settings);
  expect(w.writes).not.toContain('/cfg/settings.json');
});

test('sync: no write when statusLine points elsewhere', async ($, on) => {
  const w = world(on);
  stale(w);
  healthy(w, 'node ~/other.js');
  w.files.set('/cfg/statusline/statusline.js', '// old\n');
  await startSession($);
  expect(w.writes).toHaveLength(0);
});

test('sync: no write when statusLine is absent', async ($, on) => {
  const w = world(on);
  await startSession($);
  expect(w.writes).toHaveLength(0);
});

test('sync: no write when the runtime is already current', async ($, on) => {
  const w = world(on);
  healthy(w);
  w.files.set('/cfg/statusline/VERSION', '0.9.0\n');
  await startSession($);
  expect(w.writes).toHaveLength(0);
});

test('sync: a downgrade is refused, an equal or newer plugin version is synced', async ($, on) => {
  const w = world(on);
  stale(w);
  w.files.set('/cfg/statusline/VERSION', '1.0.1\n');
  await startSession($);
  expect(w.writes).toHaveLength(0);
  w.files.set('/cfg/statusline/VERSION', '1.0.0\n');
  await startSession($);
  expect(w.files.get('/cfg/statusline/statusline.js')).toBe('// statusline.js source\n');
});

test('sync: another statusline-config plugin loaded means no sync', async ($, on) => {
  const w = world(on);
  stale(w);
  twinPlugins(on, ['statusline-config', 'statusline-config@old']);
  await startSession($);
  expect(w.writes).toHaveLength(0);
});

test('sync: a failure is silent, with no throw and no toast', async ($, on) => {
  const w = world(on);
  stale(w);
  const toasts: string[] = [];
  on('ui.toast', (_, e, next) => {
    toasts.push(JSON.stringify(e));
    return next(e);
  });
  shippedManifest = { files: ['../evil.js'] };
  await startSession($);
  expect(toasts).toHaveLength(0);
  expect(w.writes).toHaveLength(0);
});
