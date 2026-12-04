import type { Register } from 'claude-code';

import { handleKey, load } from './configurator/actions';
import { drawPane } from './configurator/view';

const PANE = 'statusline';
const PANE_ROWS = 16;

export const register: Register = (on) => {
  on('session.start', async ($, e, next) => {
    await $.command.register({
      name: 'statusline-config',
      description: 'Configure the status line modules',
    });
    return next(e);
  });

  on('command.run', { command: 'statusline-config' }, async ($, e) => {
    const [verb, key, shift] = (e.args ?? '').trim().split(/\s+/);
    if (verb === 'key' && key) {
      const used = await handleKey($, { key, ...(shift === 'shift' && { shift: true as const }) });
      return { text: used ? `key ${key}` : `key ${key} is not used` };
    }
    await load($);
    await $.ui.open({
      id: PANE,
      title: 'Status line',
      focus: true,
      closeOnEscape: true,
      rows: PANE_ROWS,
    });
    return { text: 'Status line configurator opened.' };
  });

  on('ui.key', { component: 'Pane', requestId: PANE }, async ($, e, next) =>
    (await handleKey($, e)) ? {} : next(e),
  );

  on('ui.render', { component: 'Pane', requestId: PANE }, ($, e) =>
    drawPane($, e, e.props.bodyColumns),
  );
};
