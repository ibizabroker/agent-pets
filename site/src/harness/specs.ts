import type { HarnessId } from '../shared/site';

export type Tone = 'fg' | 'dim' | 'accent';

export type Line = {
  readonly left: string;
  readonly right?: string;
  readonly tone?: Tone;
};

type Placement = { readonly homeOnly?: boolean; readonly bottom?: boolean };

export type Part =
  | { readonly part: 'transcript' }
  | { readonly part: 'strip' }
  | {
      readonly part: 'prompt';
      readonly lead: string;
      readonly placeholder: string;
      readonly top?: Line;
      readonly meta?: Line;
      readonly bottom?: Line;
    }
  | ({ readonly part: 'line' } & Line & Placement)
  | { readonly part: 'box'; readonly lines: readonly Line[] }
  | ({
      readonly part: 'wordmark';
      readonly label: string;
      readonly words: readonly { readonly text: string; readonly tone: Tone }[];
    } & Placement);

export type Voice = {
  readonly echoSlash: boolean;
  readonly userLead: string;
  readonly assistantLead: string;
  readonly assistantMeta?: string;
  readonly toast: 'corner' | 'inline';
  readonly log: 'tree' | 'dialog' | 'inline';
};

export type ChromeSpec = {
  readonly fullScreen: boolean;
  readonly voice: Voice;
  readonly parts: readonly Part[];
};

export const CHROME_SPECS: Readonly<Record<HarnessId, ChromeSpec>> = {
  'claude-code': {
    fullScreen: false,
    voice: { echoSlash: true, userLead: '>', assistantLead: '⏺', toast: 'corner', log: 'tree' },
    parts: [
      {
        part: 'box',
        lines: [
          { left: '✻ Welcome to Claude Code!', tone: 'fg' },
          { left: '' },
          { left: '  /help for help, /status for your current setup', tone: 'dim' },
          { left: '' },
          { left: '  cwd: ~/agent-pets', tone: 'dim' },
        ],
      },
      { part: 'transcript' },
      { part: 'prompt', lead: '❯', placeholder: 'Try "/pet ball"' },
      { part: 'line', left: '  ⏵⏵ auto mode on (shift+tab to cycle)', tone: 'dim' },
      { part: 'strip' },
    ],
  },
  opencode: {
    fullScreen: true,
    voice: {
      echoSlash: false,
      userLead: '',
      assistantLead: '',
      assistantMeta: '▣  Build · DeepSeek V4.1 Flash Free',
      toast: 'corner',
      log: 'dialog',
    },
    parts: [
      {
        part: 'wordmark',
        label: 'opencode',
        homeOnly: true,
        words: [
          { text: 'open', tone: 'dim' },
          { text: 'code', tone: 'fg' },
        ],
      },
      { part: 'transcript' },
      {
        part: 'prompt',
        lead: '',
        placeholder: 'Ask anything… "Fix a TODO in the codebase"',
        meta: { left: 'Build · DeepSeek V4.1 Flash Free OpenCode', tone: 'dim' },
      },
      {
        part: 'line',
        left: '~/agent-pets:main',
        right: 'shift+tab agents  ctrl+p commands',
        tone: 'dim',
      },
      { part: 'line', left: '', right: '2.3.2', tone: 'dim', bottom: true },
      { part: 'strip' },
    ],
  },
  pi: {
    fullScreen: false,
    voice: { echoSlash: false, userLead: '', assistantLead: '', toast: 'inline', log: 'inline' },
    parts: [
      { part: 'line', left: 'pi v1.6.0', tone: 'dim' },
      { part: 'transcript' },
      { part: 'prompt', lead: '', placeholder: '' },
      { part: 'line', left: '~/agent-pets (main)', tone: 'dim' },
      { part: 'line', left: '0.0%/0 (auto)', tone: 'dim' },
      { part: 'strip' },
    ],
  },
  'oh-my-pi': {
    fullScreen: false,
    voice: { echoSlash: false, userLead: '', assistantLead: '', toast: 'inline', log: 'inline' },
    parts: [
      { part: 'wordmark', label: 'omp', words: [{ text: 'omp', tone: 'accent' }] },
      { part: 'line', left: 'v19.1.1', tone: 'dim' },
      {
        part: 'line',
        left: 'Tip: Type `#` anywhere in your prompt for quick actions',
        tone: 'dim',
      },
      { part: 'transcript' },
      {
        part: 'prompt',
        lead: '',
        placeholder: '',
        top: { left: ' π > ⬢ Opus 5.5 > ~/agent-pets > ⑂ main ▶', tone: 'dim' },
        bottom: { left: '╰─', right: '⇧⇥ to change thinking effort', tone: 'dim' },
      },
      { part: 'strip' },
    ],
  },
  kilo: {
    fullScreen: true,
    voice: {
      echoSlash: false,
      userLead: '',
      assistantLead: '',
      assistantMeta: '▣  Code · Auto Free',
      toast: 'corner',
      log: 'dialog',
    },
    parts: [
      {
        part: 'wordmark',
        label: 'Kilo CLI',
        homeOnly: true,
        words: [
          { text: 'kilo', tone: 'fg' },
          { text: 'cli', tone: 'fg' },
        ],
      },
      { part: 'transcript' },
      {
        part: 'prompt',
        lead: '',
        placeholder: 'Ask anything...',
        meta: { left: 'Code · Auto Free Kilo Gateway', tone: 'dim' },
      },
      { part: 'line', left: '', right: 'tab agents  ctrl+p commands', tone: 'dim' },
      {
        part: 'line',
        left: '● Tip Press ctrl+v to paste images from your clipboard into the prompt',
        tone: 'dim',
        homeOnly: true,
        bottom: true,
      },
      { part: 'line', left: '~/agent-pets:main', right: '7.8.32', tone: 'dim', homeOnly: true },
      { part: 'strip' },
    ],
  },
};
