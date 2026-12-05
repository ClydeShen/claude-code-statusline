export type Style = 'symbol' | 'emoji' | 'text';
export type Separator = 'auto' | 'space' | 'dot';
export type Basis = 'used' | 'left';
export type ModuleId = 'model' | 'dir' | 'branch' | 'context' | 'cache' | 'quota' | 'account';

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

export type InstallState = 'ok' | 'missing' | 'outdated' | 'unknown';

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
      install: InstallState;
      account: { id: string; name: string };
      editing: boolean;
      draft: string;
    };
  }
}
