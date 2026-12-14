import type { EngineInterface } from 'claude-code';

import type { Health, Status } from '../../types';
import { readView } from './actions';
import { aliasOf, defOf, fieldsOf } from './model';
import type { Field } from './model';
import { barOf, exampleOf, optionOf, separatorOf } from './samples';
import { slotOption, slotText } from './slots';

const HELP =
  '↑↓ select  space show/hide  ←→ move  tab mode  enter details  s style  d separator  r reset  esc done';
const DETAIL_HELP = '↑↓ field  ←→ / tab change  esc back';

const FIELD_LABEL: Record<Field, string> = {
  mode: 'Mode',
  extra: 'Extra',
  icon: 'Icon',
  style: 'Style',
  basis: 'Basis',
  bar: 'Bar',
  alias: 'Alias',
};
const FIELD_HELP: Record<Field, string> = {
  mode: 'What this module shows.',
  extra: 'Add the plan or organization after the name.',
  icon: 'Show an icon before the name.',
  style: 'Characters used: symbol, emoji or plain text.',
  basis: "Show what's left (drains) or what's used (fills).",
  bar: 'Characters the progress bar is drawn with.',
  alias: 'A name for this account. Enter to edit; empty clears it.',
};
const STYLE_UNUSED_HELP = 'Used only when Icon is on.';
const NO_ALIAS_HELP = "No alias yet: showing the email's name part.";
const SELECTED = 'suggestion';
const ALIAS_ROW_HELP = '↑↓ field  enter edit  esc back';
const SLOT_EMPTY_EXAMPLE = 'press enter to see how';
const EDIT_HELP = 'enter save · esc cancel';
const ACCOUNT_MODE_HELP =
  "Which name to show: the email's name part, the full email, your alias or the profile name.";

const healthText = (h: Health): string => {
  switch (h.kind) {
    case 'not-installed':
      return 'Status line not installed: press i to install';
    case 'elsewhere':
      return 'Status line points elsewhere: press i to use this one';
    case 'node-missing':
      return `Node at ${h.path} not found: press i to fix`;
    case 'outdated':
      return 'Status line files are outdated: press i to update';
    case 'config-invalid':
      return 'Config file is invalid, defaults in use: any change saves a valid one';
    case 'duplicate':
      return 'Two copies of statusline-config are loaded: see README';
    default:
      return '';
  }
};

type Render = Parameters<EngineInterface['ui']['resolve']>[0];

export async function drawPane($: EngineInterface, e: Render, bodyColumns: number) {
  const { Box, Text, Input } = $.ui.resolve(e);
  const { config, at, field, status, install, account, slots, editing, draft } = await readView($);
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
      case 'account-changed':
        return <Text color="yellow">Account changed: reopen to set its alias</Text>;
      case 'saved-alias':
        return <Text dimColor>Saved ✓ · now showing alias</Text>;
      case 'focus-error':
        return <Text color="red">Couldn't edit the alias: {s.reason}</Text>;
      case 'saved':
        return <Text dimColor>Saved ✓</Text>;
      case 'idle':
        return <Text> </Text>;
    }
  };

  const ownText = slotText(slots, separatorOf(config));

  if (field >= 0 && module.id === 'slot') {
    const nameWidth = Math.max(...slots.entries.map((entry) => entry.name.length), 0) + 2;
    return (
      <Box flexDirection="column">
        <Text bold>Status line › {def.label}</Text>
        {ownText && (
          <Text>
            <Text dimColor>Preview </Text>
            {ownText}
          </Text>
        )}
        <Text dimColor>{rule}</Text>
        {slots.entries.map((entry) => (
          <Text>
            {'  '}
            {entry.name.padEnd(nameWidth)}
            {entry.text}
          </Text>
        ))}
        {slots.isInvalid && (
          <Text color="yellow">
            .claude/statusline.json is not a valid slot file: fix or delete it
          </Text>
        )}
        {!slots.entries.length && !slots.isInvalid && (
          <Text>This project has no text to show yet.</Text>
        )}
        <Text dimColor>{rule}</Text>
        <Text>To set text, run in the project root:</Text>
        <Text>{`  node "${slots.writer}" set message "10/100"`}</Text>
        <Text>{'Or ask Claude: "show the build status in the status line"'}</Text>
        <Text dimColor>esc back</Text>
      </Box>
    );
  }

  if (field >= 0) {
    const current = fieldsOf(def)[field]!;
    const alias = account.id ? (module.aliases[account.id] ?? '') : '';
    const shown = editing
      ? { ...module, mode: module.mode === 'user' ? 'alias' : module.mode }
      : module;
    const live = account.id ? { ...account, alias: editing ? aliasOf(draft) : alias } : undefined;
    const mutedStyle = def.hasIcon && !module.icon;
    return (
      <Box flexDirection="column">
        <Text bold>Status line › {def.label}</Text>
        <Text>
          <Text dimColor>Preview </Text>
          {exampleOf(shown, live)}
        </Text>
        <Text dimColor>{rule}</Text>
        {fieldsOf(def).map((name) => {
          const on = name === current;
          const mark = on ? <Text color={SELECTED}>› </Text> : '  ';
          const label = <Text bold={on}>{FIELD_LABEL[name].padEnd(9)}</Text>;
          if (name === 'alias') {
            if (!account.id)
              return (
                <Text dimColor>
                  {mark}
                  {label}No signed-in account
                </Text>
              );
            const note = <Text dimColor> for {account.name}</Text>;
            if (!editing) {
              return (
                <Text bold={on}>
                  {mark}
                  {label}
                  {alias ? alias : <Text dimColor>not set</Text>}
                  {note}
                  {name === current && <Text dimColor> enter edit</Text>}
                </Text>
              );
            }
            return (
              <Box>
                <Text bold={on}>
                  {mark}
                  {label}
                </Text>
                <Input key="alias" value={draft} autoFocus submitLabel="save" onSubmit={() => {}} />
                <Text dimColor> {EDIT_HELP}</Text>
              </Box>
            );
          }
          const muted = name === 'style' && mutedStyle;
          const value = name === 'icon' ? (module.icon ? 'on' : 'off') : module[name];
          return (
            <Text bold={on} dimColor={muted && !on}>
              {mark}
              {label}‹ {value} ›
              {name === 'bar' && <Text dimColor> {barOf(module.bar, 36, 'symbol')}</Text>}
            </Text>
          );
        })}
        <Text dimColor>{rule}</Text>
        <Text>
          {def.hasAliases && current === 'mode'
            ? ACCOUNT_MODE_HELP
            : def.hasIcon && current === 'style' && mutedStyle
              ? STYLE_UNUSED_HELP
              : FIELD_HELP[current]}
        </Text>
        {def.hasAliases && current === 'mode' && module.mode === 'alias' && !alias && (
          <Text>{NO_ALIAS_HELP}</Text>
        )}
        <Text dimColor>
          {editing ? EDIT_HELP : current === 'alias' && account.id ? ALIAS_ROW_HELP : DETAIL_HELP}
        </Text>
        {statusCell(status)}
      </Box>
    );
  }

  const title = 'Status line';
  const tag = `style: ${config.style} · separator: ${config.separator}`;
  const preview = config.modules
    .filter((m) => m.enabled)
    .map((m) => (m.id === 'slot' ? ownText : exampleOf(m)))
    .filter(Boolean)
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
      {healthText(install) && <Text color="yellow">{healthText(install)}</Text>}
      <Text dimColor>{rule}</Text>
      {config.modules.map((m, i) => (
        <Text bold={i === at} dimColor={!m.enabled && i !== at} wrap="truncate-end">
          {i === at ? <Text color={SELECTED}>› </Text> : '  '}
          {m.enabled ? '[x]' : '[ ]'} {defOf(m.id).label.padEnd(15)}{' '}
          {(m.id === 'slot' ? slotOption(slots) : optionOf(m)).padEnd(22)}
          <Text dimColor>{m.id === 'slot' ? ownText || SLOT_EMPTY_EXAMPLE : exampleOf(m)}</Text>
        </Text>
      ))}
      <Text dimColor>{rule}</Text>
      <Text>{def.description}</Text>
      <Text dimColor>{HELP}</Text>
      {statusCell(status)}
    </Box>
  );
}
