export type Style = 'symbol' | 'emoji' | 'text';
export type Separator = 'auto' | 'space' | 'dot';
export type Basis = 'used' | 'left';
export type ModuleId =
  'model' | 'dir' | 'branch' | 'context' | 'cache' | 'quota' | 'account' | 'slot';

export type StatuslineModule = {
  id: ModuleId;
  enabled: boolean;
  mode: string;
  style: Style;
  basis: Basis;
  bar: string;
  extra: string;
  icon: boolean;
  aliases: Record<string, string>;
};

export type Config = {
  style: Style;
  separator: Separator;
  links: boolean;
  modules: StatuslineModule[];
};

export type ProjectSlots = {
  entries: { name: string; text: string }[];
  isInvalid: boolean;
  writer: string;
};

export type Health =
  | {
      kind:
        | 'ok'
        | 'not-installed'
        | 'elsewhere'
        | 'outdated'
        | 'config-invalid'
        | 'duplicate'
        | 'unknown';
    }
  | { kind: 'node-missing'; path: string };

export type Status =
  | { kind: 'idle' | 'saved' | 'saved-alias' | 'confirm' | 'installed' | 'account-changed' }
  | { kind: 'no-node'; min: number }
  | { kind: 'save-error' | 'install-error' | 'focus-error'; reason: string };

declare module 'claude-code' {
  interface PluginState {
    'statusline-config': {
      config: Shaped<Config>;
      cursor: number;
      detail: number;
      status: Status;
      armedAt: number;
      install: Health;
      account: Shaped<{
        id: string;
        name: string;
        email: string;
        display: string;
        plan: string;
        org: string;
      }>;
      slots: Shaped<ProjectSlots>;
      editing: boolean;
      draft: string;
    };
  }
}
