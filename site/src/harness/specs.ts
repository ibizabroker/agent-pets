import type { HarnessId } from '../shared/site';
import type { LogoId } from './logos';

export type Tone = 'fg' | 'dim' | 'faint' | 'accent' | 'info' | 'ok' | 'label';

export type Span = {
  readonly text: string;
  readonly tone?: Tone;
  readonly bold?: boolean;
  readonly italic?: boolean;
};

export type Rich = string | readonly Span[];

export type Line = {
  readonly left: Rich;
  readonly right?: Rich;
  readonly tone?: Tone;
  readonly center?: boolean;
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
      readonly right?: Rich;
      readonly meta?: Line;
    }
  | ({ readonly part: 'line' } & Line & Placement)
  | ({
      readonly part: 'logo';
      readonly logo: LogoId;
      readonly beside?: readonly Line[];
      readonly center?: boolean;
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

const KEYS: Rich = [
  { text: 'tab', tone: 'fg' },
  { text: ' agents  ', tone: 'dim' },
  { text: 'ctrl+p', tone: 'fg' },
  { text: ' commands', tone: 'dim' },
];

export const CHROME_SPECS: Readonly<Record<HarnessId, ChromeSpec>> = {
  'claude-code': {
    fullScreen: false,
    voice: { echoSlash: true, userLead: '>', assistantLead: '⏺', toast: 'corner', log: 'tree' },
    parts: [
      {
        part: 'logo',
        logo: 'claude-code',
        beside: [
          { left: [{ text: 'Claude Code', bold: true }] },
          { left: 'Opus 5.5 · Claude Pro', tone: 'dim' },
          { left: '~/my-project', tone: 'dim' },
        ],
      },
      { part: 'transcript' },
      { part: 'prompt', lead: '❯', placeholder: 'Try "/pet ball"' },
      { part: 'line', left: '  ? for shortcuts', tone: 'dim' },
      { part: 'strip' },
    ],
  },
  opencode: {
    fullScreen: true,
    voice: {
      echoSlash: false,
      userLead: '',
      assistantLead: '',
      assistantMeta: '▣  Build · Claude Opus 5.5',
      toast: 'corner',
      log: 'dialog',
    },
    parts: [
      { part: 'logo', logo: 'opencode', center: true, homeOnly: true },
      { part: 'transcript' },
      {
        part: 'prompt',
        lead: '',
        placeholder: 'Ask anything… "Fix a TODO in the codebase"',
        meta: {
          left: [
            { text: 'Build', tone: 'accent' },
            { text: ' · ', tone: 'dim' },
            { text: 'Claude Opus 5.5', tone: 'fg' },
            { text: ' OpenCode', tone: 'dim' },
          ],
        },
      },
      {
        part: 'line',
        left: '~/my-project:main',
        right: KEYS,
        tone: 'dim',
      },
      { part: 'strip' },
    ],
  },
  pi: {
    fullScreen: false,
    voice: { echoSlash: false, userLead: '', assistantLead: '', toast: 'inline', log: 'inline' },
    parts: [
      {
        part: 'logo',
        logo: 'pi',
        beside: [
          { left: '' },
          {
            left: [
              ['escape', 'interrupt'],
              ['ctrl+c/ctrl+d', 'clear/exit'],
              ['/', 'commands'],
              ['!', 'bash'],
              ['ctrl+o', 'more'],
            ].flatMap(([key, action], index) => [
              { text: index === 0 ? '' : ' · ', tone: 'dim' as const },
              { text: `${key} `, tone: 'dim' as const },
              { text: action ?? '', tone: 'fg' as const },
            ]),
          },
        ],
      },
      { part: 'line', left: 'Press ctrl+o to show full startup help.', tone: 'dim' },
      { part: 'line', left: '' },
      {
        part: 'line',
        left: 'Pi can explain its own features and look up its docs. Ask it how to use or extend Pi.',
        tone: 'dim',
      },
      { part: 'transcript' },
      { part: 'prompt', lead: '', placeholder: '' },
      { part: 'line', left: '~/my-project (main)', tone: 'dim' },
      {
        part: 'line',
        left: '$0.000 0.0%/200k (auto)',
        right: 'claude-opus-5-5 • medium',
        tone: 'dim',
      },
      { part: 'strip' },
    ],
  },
  'oh-my-pi': {
    fullScreen: false,
    voice: { echoSlash: false, userLead: '', assistantLead: '', toast: 'inline', log: 'inline' },
    parts: [
      { part: 'logo', logo: 'oh-my-pi', center: true },
      { part: 'line', left: '' },
      {
        part: 'line',
        left: [
          { text: 'Tip: ', tone: 'label', italic: true },
          { text: 'Spaghetti code? Try complaining with /omfg', tone: 'faint', italic: true },
        ],
        center: true,
      },
      { part: 'transcript' },
      {
        part: 'prompt',
        lead: '╰─',
        placeholder: '',
        top: {
          left: [
            { text: 'π > ', tone: 'dim' },
            { text: '◒ Opus 5.5', tone: 'info' },
            { text: ' > ', tone: 'dim' },
            { text: '📁 my-project', tone: 'fg' },
            { text: ' > ', tone: 'dim' },
            { text: '⑂ main', tone: 'ok' },
          ],
          right: [{ text: '0%/200K', tone: 'info' }],
        },
        right: [
          { text: '⇧⇥', tone: 'info' },
          { text: ' to change thinking effort', tone: 'dim', italic: true },
        ],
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
      { part: 'logo', logo: 'kilo', center: true, homeOnly: true },
      { part: 'transcript' },
      {
        part: 'prompt',
        lead: '',
        placeholder: 'Ask anything... "What is the tech stack of this project?"',
        meta: {
          left: [
            { text: 'Code · ', tone: 'dim' },
            { text: 'Auto Free', tone: 'fg' },
            { text: ' Kilo Gateway', tone: 'dim' },
          ],
        },
      },
      { part: 'line', left: '', right: KEYS, tone: 'dim' },
      {
        part: 'line',
        left: [
          { text: '● Tip ', tone: 'label' },
          { text: 'Create JSON theme files in ', tone: 'dim' },
          { text: '.kilo/themes/', tone: 'fg' },
          { text: ' directory', tone: 'dim' },
        ],
        center: true,
        homeOnly: true,
      },
      { part: 'line', left: '~/my-project:main', tone: 'dim', bottom: true },
      { part: 'strip' },
    ],
  },
};
