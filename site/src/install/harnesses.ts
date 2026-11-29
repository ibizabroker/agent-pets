import type { HarnessId } from '../shared/site';

export type HarnessInstall = {
  readonly homepage: string;
  readonly ships: 'plugin' | 'npm';
  readonly packageName: string;
  readonly command: string;
};

export const INSTALLS: Readonly<Record<HarnessId, HarnessInstall>> = {
  'claude-code': {
    homepage: 'https://code.claude.com/docs/en/overview',
    ships: 'plugin',
    packageName: 'agent-pets',
    command: [
      'claude plugin marketplace add ibizabroker/agent-pets',
      'claude plugin install agent-pets@agent-pets',
    ].join('\n'),
  },
  opencode: {
    homepage: 'https://opencode.ai',
    ships: 'npm',
    packageName: '@agent-pets/opencode',
    command: 'opencode plugin add @agent-pets/opencode',
  },
  pi: {
    homepage: 'https://pi.dev',
    ships: 'npm',
    packageName: '@agent-pets/pi',
    command: 'pi install npm:@agent-pets/pi',
  },
  'oh-my-pi': {
    homepage: 'https://github.com/can1357/oh-my-pi',
    ships: 'npm',
    packageName: '@agent-pets/pi',
    command: 'omp plugin install @agent-pets/pi',
  },
  kilo: {
    homepage: 'https://kilo.ai/cli',
    ships: 'npm',
    packageName: '@agent-pets/kilo',
    command: 'kilo plugin @agent-pets/kilo --global',
  },
};
