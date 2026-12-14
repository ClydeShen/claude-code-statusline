import { expect, test } from 'claude-code/testing';

import { atoms } from '../hooks/configurator/actions';

type Tagged = { ref: { key: string }; initial: unknown; shape?: string };

const SHAPES: Record<string, { tag: string; shape: string }> = {
  config: {
    tag: 'config-2',
    shape:
      '{"links":"boolean","modules":[{"aliases":{},"bar":"string","basis":"string","enabled":"boolean","extra":"string","icon":"boolean","id":"string","mode":"string","style":"string"}],"separator":"string","style":"string"}',
  },
  account: {
    tag: 'account-2',
    shape:
      '{"display":"string","email":"string","id":"string","name":"string","org":"string","plan":"string"}',
  },
  slots: {
    tag: 'slots-1',
    shape: '{"entries":[],"isInvalid":"boolean","writer":"string"}',
  },
};

function shapeOf(value: unknown): unknown {
  if (value === null) return 'null';
  if (Array.isArray(value)) {
    return [...new Set(value.map((v) => JSON.stringify(shapeOf(v))))]
      .sort()
      .map((s) => JSON.parse(s));
  }
  if (typeof value === 'object') {
    return Object.fromEntries(
      Object.entries(value as Record<string, unknown>)
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([k, v]) => [k, shapeOf(v)]),
    );
  }
  return typeof value;
}

test('a stored atom whose shape changed has a new shape tag', () => {
  const found: Record<string, { tag: string; shape: string }> = {};
  for (const a of Object.values(atoms) as Tagged[]) {
    if (a.shape) found[a.ref.key] = { tag: a.shape, shape: JSON.stringify(shapeOf(a.initial)) };
  }
  for (const [key, now] of Object.entries(found)) {
    const was = SHAPES[key];
    expect(was, `atom "${key}" has a shape tag but no entry in SHAPES: add it`).toBeDefined();
    if (was!.tag === now.tag) {
      expect(
        now.shape,
        `atom "${key}" changed shape but still has tag "${now.tag}": bump the tag in actions.ts, then update SHAPES`,
      ).toBe(was!.shape);
    } else {
      expect(now.shape, `atom "${key}" has a new tag "${now.tag}": update SHAPES to match`).toBe(
        was!.shape,
      );
    }
  }
  expect(Object.keys(found).sort()).toEqual(Object.keys(SHAPES).sort());
});
