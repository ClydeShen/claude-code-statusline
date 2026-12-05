import type { EngineInterface } from 'claude-code';

const clean = (path: string): string => path.replace(/\\/g, '/').replace(/\/+$/, '');

export async function configDir($: EngineInterface): Promise<string | undefined> {
  const dir = await $.env.get('CLAUDE_CONFIG_DIR');
  if (dir) return clean(dir);
  const home = (await $.env.get('USERPROFILE')) ?? (await $.env.get('HOME'));
  return home ? `${clean(home)}/.claude` : undefined;
}

export async function accountFile($: EngineInterface): Promise<string | undefined> {
  const dir = await $.env.get('CLAUDE_CONFIG_DIR');
  if (dir) return `${clean(dir)}/.claude.json`;
  const home = (await $.env.get('USERPROFILE')) ?? (await $.env.get('HOME'));
  return home ? `${clean(home)}/.claude.json` : undefined;
}
