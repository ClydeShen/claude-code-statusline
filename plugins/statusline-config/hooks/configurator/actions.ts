import { atom, read, update } from 'claude-code';
import type { EngineInterface, UiFocusResult } from 'claude-code';

import type { Config, Health, Status } from '../../types';
import { accountFile, configDir } from '../config-dir';
import { installState, runInstall } from '../installer/install';
import type { Account } from './model';
import {
  accountOf,
  NO_ACCOUNT,
  aliasOf,
  cycleSeparator,
  cycleStyle,
  defaultConfig,
  defOf,
  fieldsOf,
  moveModule,
  normalize,
  serialize,
  setAlias,
  stepField,
  tabField,
  toggle,
} from './model';
import { NO_SLOTS, slotsOf } from './slots';

const config = atom({ plugin: 'statusline-config', key: 'config' } as const, defaultConfig(), {
  shape: 'config-2',
});
const cursor = atom({ plugin: 'statusline-config', key: 'cursor' } as const, 0);
const detail = atom({ plugin: 'statusline-config', key: 'detail' } as const, -1);
const status = atom(
  { plugin: 'statusline-config', key: 'status' } as const,
  {
    kind: 'idle',
  } as Status,
);
const armedAt = atom({ plugin: 'statusline-config', key: 'armedAt' } as const, 0);
const install = atom(
  { plugin: 'statusline-config', key: 'install' } as const,
  { kind: 'ok' } as Health,
);

const editing = atom({ plugin: 'statusline-config', key: 'editing' } as const, false);
const account = atom({ plugin: 'statusline-config', key: 'account' } as const, NO_ACCOUNT, {
  shape: 'account-2',
});
const slots = atom({ plugin: 'statusline-config', key: 'slots' } as const, NO_SLOTS, {
  shape: 'slots-1',
});
const draft = atom({ plugin: 'statusline-config', key: 'draft' } as const, '');

export const atoms = {
  config,
  cursor,
  detail,
  status,
  armedAt,
  install,
  account,
  slots,
  editing,
  draft,
};

const RESET_MS = 3000;
export const PANE = 'statusline';

async function say($: EngineInterface, value: Status): Promise<void> {
  await update($, status, () => value);
}

async function configPath($: EngineInterface): Promise<string | undefined> {
  const dir = await configDir($);
  return dir && `${dir}/statusline-config.json`;
}

export async function load($: EngineInterface): Promise<void> {
  const path = await configPath($);
  const text = path ? await $.fs.read(path).catch(() => undefined) : undefined;
  const value = normalize(text, {
    model: await $.env.get('CLAUDE_STATUSLINE_MODEL'),
    asciiBar: await $.env.get('CLAUDE_STATUSLINE_ASCII_BAR'),
    account: await $.env.get('CLAUDE_STATUSLINE_ACCOUNT'),
  });
  const state = await installState($).catch((): Health => ({ kind: 'unknown' }));
  await update($, config, () => value);
  await update($, cursor, () => 0);
  await update($, detail, () => -1);
  await update($, account, () => NO_ACCOUNT);
  await loadSlots($);
  await update($, editing, () => false);
  await say($, { kind: 'idle' });
  await update($, install, () => state);
}

async function loadSlots($: EngineInterface): Promise<void> {
  const root = await $.session.root().catch(() => undefined);
  const file = root && `${root.replace(/\\/g, '/')}/.claude/statusline.json`;
  const text = file ? await $.fs.read(file).catch(() => undefined) : undefined;
  const found = slotsOf(text, `${(await configDir($)) ?? '~/.claude'}/statusline/slot.js`);
  await update($, slots, () => found);
}

async function readAccount($: EngineInterface): Promise<Account> {
  const path = await accountFile($);
  return accountOf(path ? await $.fs.read(path).catch(() => undefined) : undefined);
}

async function save($: EngineInterface, next: Config): Promise<void> {
  await update($, config, () => next);
  const path = await configPath($);
  try {
    if (!path) throw new Error('no home directory');
    await $.fs.write(path, serialize(next));
    await say($, { kind: 'saved' });
  } catch (err) {
    const reason = (err as Error).message;
    await say($, { kind: 'save-error', reason });
    $.ui.toast(`Couldn't save the status line config: ${reason}`);
  }
}

export async function readView($: EngineInterface) {
  return {
    config: await read($, config),
    at: await read($, cursor),
    field: await read($, detail),
    status: await read($, status),
    install: await read($, install),
    account: await read($, account),
    slots: await read($, slots),
    editing: await read($, editing),
    draft: await read($, draft),
  };
}

export type Key = { key: string; ctrl?: true; meta?: true; shift?: true };

export async function handleKey($: EngineInterface, e: Key): Promise<boolean> {
  if (e.ctrl || e.meta) return false;

  const armed = (await read($, status)).kind === 'confirm';
  if (armed && e.key !== 'r') await say($, { kind: 'idle' });

  const current = await read($, config);
  const at = await read($, cursor);
  const field = await read($, detail);
  const step = e.shift ? -1 : 1;
  return field >= 0
    ? detailKey($, e, current, at, field, step)
    : listKey($, e, current, at, armed, step);
}

async function enterAlias($: EngineInterface, current: Config, at: number): Promise<void> {
  const shown = await read($, account);
  if (!shown.id) return;
  await update($, draft, () => current.modules[at]!.aliases[shown.id] ?? '');
  await update($, editing, () => true);
  pending = settleAlias($, shown.id);
}

let pending: Promise<void> = Promise.resolve();

export const aliasSettled = (): Promise<void> => pending;

async function settleAlias($: EngineInterface, shownId: string): Promise<void> {
  const moved = await $.ui
    .focus({ requestId: PANE, key: 'alias' })
    .catch((): UiFocusResult => ({}));
  if (moved.deny) {
    await update($, editing, () => false);
    await say($, { kind: 'focus-error', reason: moved.deny });
    return;
  }
  const found = await readAccount($);
  if (found.id === shownId) return;
  await update($, account, () => found);
  await update($, editing, () => false);
}

async function detailKey(
  $: EngineInterface,
  e: Key,
  current: Config,
  at: number,
  field: number,
  step: 1 | -1,
): Promise<boolean> {
  const fields = fieldsOf(defOf(current.modules[at]!.id));
  if (await read($, editing)) {
    if (e.key !== 'escape') return false;
    await update($, editing, () => false);
    return true;
  }
  if (!fields.length) {
    if (e.key === 'escape') await update($, detail, () => -1);
    return true;
  }
  const onAlias = fields[field] === 'alias';
  switch (e.key) {
    case 'escape':
      await update($, detail, () => -1);
      return true;
    case 'up':
    case 'down':
      await update(
        $,
        detail,
        (f) => (f + (e.key === 'up' ? -1 : 1) + fields.length) % fields.length,
      );
      return true;
    case 'left':
    case 'right':
    case 'tab': {
      if (onAlias) return true;
      const back = e.key === 'left' || (e.key === 'tab' && step === -1);
      await save($, stepField(current, at, fields[field]!, back ? -1 : 1));
      return true;
    }
    case 'return':
      if (onAlias) await enterAlias($, current, at);
      return true;
    default:
      return ['space', 's', 'd', 'r', 'i'].includes(e.key);
  }
}

export async function typeAlias($: EngineInterface, text: string): Promise<void> {
  await update($, draft, () => text);
}

export async function submitAlias($: EngineInterface, text: string): Promise<void> {
  const shown = await read($, account);
  const at = await read($, cursor);
  const found = await readAccount($);
  await update($, editing, () => false);
  if (found.id !== shown.id) {
    await update($, account, () => found);
    await say($, { kind: 'account-changed' });
    return;
  }
  const before = await read($, config);
  const next = setAlias(before, at, shown.id, aliasOf(text));
  await save($, next);
  const switched = before.modules[at]!.mode !== next.modules[at]!.mode;
  if (switched && (await read($, status)).kind === 'saved') await say($, { kind: 'saved-alias' });
}

async function listKey(
  $: EngineInterface,
  e: Key,
  current: Config,
  at: number,
  armed: boolean,
  step: 1 | -1,
): Promise<boolean> {
  const count = current.modules.length;
  switch (e.key) {
    case 'up':
    case 'down':
      await update($, cursor, () => (at + (e.key === 'up' ? -1 : 1) + count) % count);
      return true;
    case 'space':
      await save($, toggle(current, at));
      return true;
    case 'left':
    case 'right': {
      const to = at + (e.key === 'left' ? -1 : 1);
      if (to >= 0 && to < count) {
        await update($, cursor, () => to);
        await save($, moveModule(current, at, to));
      }
      return true;
    }
    case 'tab': {
      const def = defOf(current.modules[at]!.id);
      if (fieldsOf(def).length) await save($, stepField(current, at, tabField(def), step));
      return true;
    }
    case 's':
      await save($, cycleStyle(current));
      return true;
    case 'd':
      await save($, cycleSeparator(current));
      return true;
    case 'return': {
      const { id } = current.modules[at]!;
      if (id === 'slot') await loadSlots($);
      const found = defOf(id).hasAliases ? await readAccount($) : NO_ACCOUNT;
      await update($, account, () => found);
      await update($, detail, () => 0);
      return true;
    }
    case 'i':
      await installFromPlugin($);
      return true;
    case 'r':
      await reset($, armed);
      return true;
    default:
      return false;
  }
}

async function installFromPlugin($: EngineInterface): Promise<void> {
  const result = await runInstall($);
  if (result.ok) {
    const state = await installState($).catch((): Health => ({ kind: 'unknown' }));
    await update($, install, () => state);
    await say($, { kind: 'installed' });
  } else if ('noNode' in result) {
    await say($, { kind: 'no-node', min: result.noNode });
  } else {
    await say($, { kind: 'install-error', reason: result.reason });
  }
}

async function reset($: EngineInterface, armed: boolean): Promise<void> {
  const now = await $.clock.now();
  if (armed && now - (await read($, armedAt)) <= RESET_MS) {
    await update($, cursor, () => 0);
    await save($, defaultConfig());
    return;
  }
  await update($, armedAt, () => now);
  await say($, { kind: 'confirm' });
  $.clock.after(RESET_MS, () => {
    void update($, status, (s): Status => (s.kind === 'confirm' ? { kind: 'idle' } : s));
  });
}
