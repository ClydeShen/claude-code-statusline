import { atom, read, update } from 'claude-code';
import type { EngineInterface } from 'claude-code';

import type { Config, InstallState, Status } from '../../types';
import { configDir } from '../config-dir';
import { installState, runInstall } from '../installer/install';
import {
  cycleSeparator,
  cycleStyle,
  defaultConfig,
  defOf,
  fieldsOf,
  moveModule,
  normalize,
  serialize,
  stepField,
  tabField,
  toggle,
} from './model';

const config = atom({ plugin: 'statusline-config', key: 'config' } as const, defaultConfig(), {
  shape: 'config-1',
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
  'ok' as InstallState,
);

export const atoms = { config, cursor, detail, status, armedAt, install };

const RESET_MS = 3000;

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
  const state = await installState($).catch((): InstallState => 'unknown');
  await update($, config, () => value);
  await update($, cursor, () => 0);
  await update($, detail, () => -1);
  await say($, { kind: 'idle' });
  await update($, install, () => state);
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

async function detailKey(
  $: EngineInterface,
  e: Key,
  current: Config,
  at: number,
  field: number,
  step: 1 | -1,
): Promise<boolean> {
  const fields = fieldsOf(defOf(current.modules[at]!.id));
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
      const back = e.key === 'left' || (e.key === 'tab' && step === -1);
      await save($, stepField(current, at, fields[field]!, back ? -1 : 1));
      return true;
    }
    default:
      return ['space', 's', 'd', 'r', 'i', 'return'].includes(e.key);
  }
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
    case 'tab':
      await save($, stepField(current, at, tabField(defOf(current.modules[at]!.id)), step));
      return true;
    case 's':
      await save($, cycleStyle(current));
      return true;
    case 'd':
      await save($, cycleSeparator(current));
      return true;
    case 'return':
      await update($, detail, () => 0);
      return true;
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
    await update($, install, () => 'ok');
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
