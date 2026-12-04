import type { EngineInterface } from 'claude-code';

import type { Status } from '../../types';
import { readView } from './actions';
import { defOf, fieldsOf } from './model';
import type { Field } from './model';
import { barOf, exampleOf, optionOf, separatorOf } from './samples';

const HELP =
  '↑↓ select  space show/hide  ←→ move  tab mode  enter details  s style  d separator  r reset  esc done';
const DETAIL_HELP = '↑↓ field  ←→ / tab change  esc back';

const FIELD_LABEL: Record<Field, string> = {
  mode: 'Mode',
  style: 'Style',
  basis: 'Basis',
  bar: 'Bar',
};
const FIELD_HELP: Record<Field, string> = {
  mode: 'What this module shows.',
  style: 'Characters used: symbol, emoji or plain text.',
  basis: "Show what's left (drains) or what's used (fills).",
  bar: 'Characters the progress bar is drawn with.',
};

type Render = Parameters<EngineInterface['ui']['resolve']>[0];

export async function drawPane($: EngineInterface, e: Render, bodyColumns: number) {
  const { Box, Text } = $.ui.resolve(e);
  const { config, at, field, status, install } = await readView($);
  const rule = '─'.repeat(Math.max(20, Math.min(bodyColumns - 2, 78)));
  const module = config.modules[at]!;
  const def = defOf(module.id);

  const statusCell = (s: Status) => {
    switch (s.kind) {
      case 'confirm':
        return <Text color="yellow">Press r again to reset</Text>;
      case 'save-error':
        return <Text color="red">Couldn't save: {s.reason}</Text>;
      case 'install-error':
        return <Text color="red">Couldn't install: {s.reason}</Text>;
      case 'no-node':
        return (
          <Text color="red">Node {s.min}+ not found: run the one-line installer (see README)</Text>
        );
      case 'installed':
        return <Text dimColor>Installed ✓. The status line appears on its next refresh</Text>;
      case 'saved':
        return <Text dimColor>Saved ✓</Text>;
      case 'idle':
        return <Text> </Text>;
    }
  };

  if (field >= 0) {
    const current = fieldsOf(def)[field]!;
    return (
      <Box flexDirection="column">
        <Text bold>Status line › {def.label}</Text>
        <Text>
          <Text dimColor>Preview </Text>
          {exampleOf(module)}
        </Text>
        <Text dimColor>{rule}</Text>
        {fieldsOf(def).map((name) => (
          <Text>
            {name === current ? '› ' : '  '}
            <Text bold={name === current}>{FIELD_LABEL[name].padEnd(9)}</Text>‹ {module[name]} ›
            {name === 'bar' && <Text dimColor> {barOf(module.bar, 36, 'symbol')}</Text>}
          </Text>
        ))}
        <Text dimColor>{rule}</Text>
        <Text>{FIELD_HELP[current]}</Text>
        <Text dimColor>{DETAIL_HELP}</Text>
        {statusCell(status)}
      </Box>
    );
  }

  const title = 'Status line';
  const tag = `style: ${config.style} · separator: ${config.separator}`;
  const preview = config.modules
    .filter((m) => m.enabled)
    .map(exampleOf)
    .join(separatorOf(config));
  return (
    <Box flexDirection="column">
      <Text>
        <Text bold>{title}</Text>
        {' '.repeat(Math.max(1, rule.length - title.length - tag.length))}
        <Text dimColor>{tag}</Text>
      </Text>
      <Text>
        <Text dimColor>Preview </Text>
        {preview || '(nothing enabled)'}
      </Text>
      {install === 'missing' && (
        <Text color="yellow">Status line not installed: press i to install</Text>
      )}
      {install === 'outdated' && (
        <Text color="yellow">Status line is an older version: press i to update</Text>
      )}
      <Text dimColor>{rule}</Text>
      {config.modules.map((m, i) => (
        <Text dimColor={!m.enabled}>
          {i === at ? '› ' : '  '}
          {m.enabled ? '[x]' : '[ ]'} <Text bold={i === at}>{defOf(m.id).label.padEnd(15)}</Text>{' '}
          {optionOf(m).padEnd(22)}
          <Text dimColor>{exampleOf(m)}</Text>
        </Text>
      ))}
      <Text dimColor>{rule}</Text>
      <Text>{def.description}</Text>
      <Text dimColor>{HELP}</Text>
      {statusCell(status)}
    </Box>
  );
}
