import type { HarnessId } from '../shared/site';

export const REPO_URL = 'https://github.com/ibizabroker/agent-pets';

export type Install =
  | { readonly status: 'published'; readonly command: string }
  | { readonly status: 'coming-soon' };

export type HarnessInstall = {
  readonly homepage: string;
  readonly ships: 'plugin' | 'npm';
  readonly packageName: string;
  readonly install: Install;
};

const COMING_SOON: Install = { status: 'coming-soon' };

export const INSTALLS: Readonly<Record<HarnessId, HarnessInstall>> = {
  'claude-code': {
    homepage: 'https://code.claude.com/docs/en/overview',
    ships: 'plugin',
    packageName: 'agent-pets',
    install: COMING_SOON,
  },
  opencode: {
    homepage: 'https://opencode.ai',
    ships: 'npm',
    packageName: '@agent-pets/opencode',
    install: COMING_SOON,
  },
  pi: {
    homepage: 'https://pi.dev',
    ships: 'npm',
    packageName: '@agent-pets/pi',
    install: COMING_SOON,
  },
  'oh-my-pi': {
    homepage: 'https://github.com/can1357/oh-my-pi',
    ships: 'npm',
    packageName: '@agent-pets/pi',
    install: COMING_SOON,
  },
  kilo: {
    homepage: 'https://kilo.ai/cli',
    ships: 'npm',
    packageName: '@agent-pets/kilo',
    install: COMING_SOON,
  },
};
