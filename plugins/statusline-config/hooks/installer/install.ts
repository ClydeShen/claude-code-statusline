import type { EngineInterface } from 'claude-code';

import type { Health } from '../../types';
import { configDir } from '../config-dir';

type Json = Record<string, unknown>;
export type InstallResult =
  { ok: true } | { ok: false; reason: string } | { ok: false; noNode: number };

const stripBom = (s: string): string => (s.charCodeAt(0) === 0xfeff ? s.slice(1) : s);

function readText($: EngineInterface, path: string): Promise<string | undefined> {
  return $.fs.read(path).catch(() => undefined);
}

async function pluginVersion($: EngineInterface): Promise<string> {
  const text = await $.fs.read(`${$.plugin.root}/.claude-plugin/plugin.json`);
  return (JSON.parse(stripBom(text)) as { version: string }).version;
}

type Manifest = { files: string[]; node: number };

async function readManifest($: EngineInterface): Promise<Manifest> {
  const text = await $.fs.read(`${$.plugin.root}/runtime/manifest.json`);
  const { files, node } = JSON.parse(stripBom(text)) as { files?: unknown; node?: unknown };
  const isSafe = (f: unknown): f is string =>
    typeof f === 'string' && f !== '' && !/^([a-z]:|\/)|\\|(^|\/)\.\.?(\/|$)/i.test(f);
  if (!Array.isArray(files) || !files.every(isSafe) || !Number.isInteger(node) || +node! < 1) {
    throw new Error('runtime/manifest.json is invalid');
  }
  for (const entry of ['statusline.js', 'context-monitor.js']) {
    if (!files.includes(entry)) throw new Error(`runtime/manifest.json does not list ${entry}`);
  }
  return { files, node: node as number };
}

function parseSettings(text: string | undefined): Json | undefined {
  if (text === undefined) return {};
  try {
    const parsed: unknown = JSON.parse(stripBom(text));
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed)
      ? (parsed as Json)
      : undefined;
  } catch {
    return undefined;
  }
}

const slashed = (s: string): string => s.replace(/\\/g, '/');

function nodeOf(command: string): string | undefined {
  const found = command.trim().match(/^"([^"]*)"|^(\S+)/);
  const path = slashed(found?.[1] ?? found?.[2] ?? '');
  return path.includes('/') ? path : undefined;
}

export async function runtimeOutdated($: EngineInterface, stable: string): Promise<boolean> {
  const { files } = await readManifest($);
  for (const file of files) {
    const shipped = await $.fs.read(`${$.plugin.root}/runtime/${file}`);
    if ((await readText($, `${stable}/${file}`)) !== shipped) return true;
  }
  return false;
}

async function copies($: EngineInterface): Promise<number> {
  const { value } = await $.state
    .get({ plugin: 'engine', key: 'plugins' })
    .catch(() => ({ value: undefined }));
  const same = (name: string): boolean => name.split('@')[0] === 'statusline-config';
  return (value ?? []).filter((p) => same(p.name) && p.state !== 'disabled').length;
}

export async function installState($: EngineInterface): Promise<Health> {
  const dir = await configDir($);
  if (!dir) return { kind: 'unknown' };
  const stable = `${dir}/statusline`;
  const settings = parseSettings(await readText($, `${dir}/settings.json`)) ?? {};
  const line = settings.statusLine as Json | undefined;
  if (!line) return { kind: 'not-installed' };
  const command = String(line.command ?? '');
  if (!slashed(command).toLowerCase().includes(`${stable}/statusline.js`.toLowerCase())) {
    return { kind: 'elsewhere' };
  }
  const node = nodeOf(command);
  if (node && !(await $.fs.exists(node))) return { kind: 'node-missing', path: node };
  if (await runtimeOutdated($, stable)) return { kind: 'outdated' };
  const config = await readText($, `${dir}/statusline-config.json`);
  if (config !== undefined && !parseSettings(config)) return { kind: 'config-invalid' };
  if ((await copies($)) > 1) return { kind: 'duplicate' };
  return { kind: 'ok' };
}

async function findNode($: EngineInterface, min: number): Promise<string | undefined> {
  try {
    const out = await $.process.run(['node', '-p', "process.execPath+'|'+process.versions.node"]);
    const [path, version] = out.stdout.trim().split('|');
    return out.exitCode === 0 && Number.parseInt(version!, 10) >= min
      ? path!.replace(/\\/g, '/')
      : undefined;
  } catch {
    return undefined;
  }
}

async function stale(
  $: EngineInterface,
  dir: string,
  keep: ReadonlySet<string>,
  prefix = '',
): Promise<{ files: string[]; dirs: string[] }> {
  const found: { files: string[]; dirs: string[] } = { files: [], dirs: [] };
  for (const entry of await $.fs.list(`${dir}/${prefix}`)) {
    const rel = `${prefix}${entry.name}`;
    if (entry.kind === 'dir') {
      const inner = await stale($, dir, keep, `${rel}/`);
      found.files.push(...inner.files);
      found.dirs.push(...inner.dirs, rel);
    } else if (!keep.has(rel)) {
      found.files.push(rel);
    }
  }
  return found;
}

async function copyRuntime(
  $: EngineInterface,
  stable: string,
  files: string[],
  sources: string[],
  version: string,
): Promise<void> {
  for (const [i, file] of files.entries()) await $.fs.write(`${stable}/${file}`, sources[i]!);
  await $.fs.write(`${stable}/VERSION`, `${version}\n`);
  const old = await stale($, stable, new Set([...files, 'VERSION']));
  for (const file of old.files) await $.fs.remove(`${stable}/${file}`);
  for (const sub of old.dirs) await $.fs.remove(`${stable}/${sub}`).catch(() => undefined);
}

const parts = (v: string): number[] => v.split(/[-+]/)[0]!.split('.').map(Number);

function isLower(a: string, b: string): boolean {
  const [x, y] = [parts(a), parts(b)];
  for (let i = 0; i < Math.max(x.length, y.length); i++) {
    const d = (x[i] ?? 0) - (y[i] ?? 0);
    if (d !== 0) return d < 0;
  }
  return false;
}

export async function syncRuntime($: EngineInterface): Promise<void> {
  try {
    const dir = await configDir($);
    if (!dir) return;
    const stable = `${dir}/statusline`;
    const settings = parseSettings(await readText($, `${dir}/settings.json`)) ?? {};
    const command = String((settings.statusLine as Json | undefined)?.command ?? '');
    if (!slashed(command).toLowerCase().includes(`${stable}/statusline.js`.toLowerCase())) return;
    if (!(await runtimeOutdated($, stable))) return;
    const version = await pluginVersion($);
    const have = (await readText($, `${stable}/VERSION`))?.trim();
    if (have && isLower(version, have)) return;
    if ((await copies($)) > 1) return;
    const { files } = await readManifest($);
    const sources: string[] = [];
    for (const file of files) sources.push(await $.fs.read(`${$.plugin.root}/runtime/${file}`));
    await copyRuntime($, stable, files, sources, version);
  } catch {
    return;
  }
}

export async function runInstall($: EngineInterface): Promise<InstallResult> {
  const dir = await configDir($);
  if (!dir) return { ok: false, reason: 'no home directory' };

  try {
    const stable = `${dir}/statusline`;
    const { files, node: minNode } = await readManifest($);
    const node = await findNode($, minNode);
    if (!node) return { ok: false, noNode: minNode };
    const version = await pluginVersion($);
    const sources: string[] = [];
    for (const file of files) sources.push(await $.fs.read(`${$.plugin.root}/runtime/${file}`));

    const settingsPath = `${dir}/settings.json`;
    const original = await readText($, settingsPath);
    const settings = parseSettings(original);
    if (!settings) return { ok: false, reason: 'settings.json is not valid JSON; left untouched' };

    await copyRuntime($, stable, files, sources, version);

    const backup = `${settingsPath}.bak-statusline`;
    if (original !== undefined && !(await $.fs.exists(backup))) {
      await $.fs.write(backup, original);
    }

    settings.statusLine = {
      ...(settings.statusLine as Json | undefined),
      type: 'command',
      command: `"${node}" "${stable}/statusline.js"`,
    };
    const hooks = (settings.hooks ?? {}) as { PostToolUse?: Json[] } & Json;
    const post = hooks.PostToolUse ?? [];
    const isRegistered = post.some((entry) =>
      ((entry.hooks ?? []) as Json[]).some((h) => String(h.command).includes('context-monitor.js')),
    );
    if (!isRegistered) {
      post.push({
        matcher: '',
        hooks: [{ type: 'command', command: `"${node}" "${stable}/context-monitor.js"` }],
      });
    }
    settings.hooks = { ...hooks, PostToolUse: post };

    await $.fs.write(settingsPath, JSON.stringify(settings, null, 2) + '\n');
    return { ok: true };
  } catch (err) {
    return { ok: false, reason: (err as Error).message };
  }
}
