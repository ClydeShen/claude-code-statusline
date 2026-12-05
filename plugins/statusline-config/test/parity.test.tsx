import { expect, test } from 'claude-code/testing';

import { DEFS, normalize, serialize } from '../hooks/configurator/model';
import raw from './parity-golden';

const golden = JSON.parse(raw) as { catalog: unknown; cases: Case[] };

type Case = { text: string | null; env: Record<string, string>; expected: unknown };

test('the mod normalizes every golden config text as the runtime does', () => {
  for (const { text, env, expected } of golden.cases) {
    const mod = normalize(text ?? undefined, {
      model: env.CLAUDE_STATUSLINE_MODEL,
      asciiBar: env.CLAUDE_STATUSLINE_ASCII_BAR,
      account: env.CLAUDE_STATUSLINE_ACCOUNT,
    });
    expect(
      JSON.parse(serialize(mod)),
      `${JSON.stringify(text)} with ${JSON.stringify(env)}`,
    ).toEqual(expected);
  }
});

test('the mod catalog lists the runtime modules: ids, order, labels, descriptions, modes, fields', () => {
  expect(
    DEFS.map((d) => ({
      id: d.id,
      label: d.label,
      description: d.description,
      modes: d.modes,
      hasStyle: d.hasStyle,
      hasBasis: d.hasBasis,
      extras: d.extras,
      hasIcon: d.hasIcon,
      hasAliases: d.hasAliases,
    })),
  ).toEqual(golden.catalog);
});
