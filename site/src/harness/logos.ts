import type { Ink, Logo } from './logo';
const shadowOf = (fg: string) => `color-mix(in srgb, var(--hc-bg) 75%, ${fg})`;

const shaded = (char: string, fg: string): Ink => {
  switch (char) {
    case '_':
      return { glyph: '█', fg: shadowOf(fg) };
    case '^':
      return { glyph: '▀', fg, bg: shadowOf(fg) };
    case '~':
      return { glyph: '▀', fg: shadowOf(fg) };
    default:
      return { glyph: char, fg };
  }
};

const OPENCODE_OPEN = [
  '                   ',
  '█▀▀█ █▀▀█ █▀▀█ █▀▀▄',
  '█__█ █__█ █^^^ █__█',
  '▀▀▀▀ █▀▀▀ ▀▀▀▀ ▀~~▀',
];
const OPENCODE_CODE = [
  '             ▄     ',
  '█▀▀▀ █▀▀█ █▀▀█ █▀▀█',
  '█___ █__█ █__█ █^^^',
  '▀▀▀▀ ▀▀▀▀ ▀▀▀▀ ▀▀▀▀',
];

const opencode: Logo = {
  label: 'opencode',
  rows: OPENCODE_OPEN.map((open, row) => `${open} ${OPENCODE_CODE[row]}`),
  ink: (char, col) =>
    shaded(char, col < OPENCODE_OPEN[0]!.length ? 'var(--hc-dim)' : 'var(--hc-fg)'),
};

const kilo: Logo = {
  label: 'Kilo CLI',
  rows: [
    '██  ██ ██🬺🬏   ██  ██   ██🬺🬏     ████ ██     ██🬺🬏   ',
    '████🬺🬏 ~~██   ██  ~~ ██~~██   ██~~~~ ██     ~~██   ',
    '██  ██ ██████ 🬁🬬████ 🬁🬬██~~   🬁🬬████ 🬁🬬████ ██████ ',
    '~~  ~~ ~~~~~~   ~~~~   ~~       ~~~~   ~~~~ ~~~~~~ ',
  ],
  ink: (char) => shaded(char, 'var(--hc-accent)'),
};
const claudeCode: Logo = {
  label: 'Claude Code',
  rows: [' ▐▛███▛█ ', '▝▜██████▀', ' ▝▝   ▝▝ '],
  ink: (char) => ({ glyph: char, fg: 'var(--hc-mascot)', bg: char === '▛' ? '#000' : undefined }),
};

const PI_CORAL = 'rgb(228 138 122)';
const PI_BLUE = 'rgb(79 142 179)';
const PI_YELLOW = 'rgb(234 182 93)';

const pi: Logo = {
  label: 'Pi',
  rows: ['▀▀█ ', '█▀ █'],
  ink: (char, col, row) => {
    if (row === 0) {
      return { glyph: char, fg: PI_CORAL, bg: col === 0 ? PI_BLUE : undefined };
    }
    return { glyph: char, fg: col === 3 ? PI_YELLOW : PI_BLUE };
  },
};

const OMP_PI = ['████████████', '   ██  ██   ', '   ██  ██   ', '   ▒▒  ██   ', '       ██   '];
const OMP_WORD = ['', '▄▀▀▄ █▀▄▀▄ █▀▀▄', '▀▄▄▀ █ █ █ █▄▄▀', '           █', ''];
const OMP_GAP = '    ';
const OMP_STOPS = [
  [248, 79, 204],
  [147, 98, 244],
  [0, 219, 228],
] as const;

const ompGradient = (at: number): string => {
  const scaled = at * (OMP_STOPS.length - 1);
  const index = Math.min(OMP_STOPS.length - 2, Math.floor(scaled));
  const from = OMP_STOPS[index]!;
  const to = OMP_STOPS[index + 1]!;
  const mix = (channel: number) =>
    Math.round(from[channel]! + (to[channel]! - from[channel]!) * (scaled - index));
  return `rgb(${mix(0)} ${mix(1)} ${mix(2)})`;
};

const ohMyPi: Logo = {
  label: 'omp',
  rows: OMP_PI.map((pi, row) => `${pi}${OMP_GAP}${OMP_WORD[row]}`),
  ink: (char, col, row) => {
    if (col >= OMP_PI[0]!.length) {
      return { glyph: char, fg: 'var(--hc-wordmark)' };
    }
    const colour = ompGradient((col / (OMP_PI[0]!.length - 1) + row / (OMP_PI.length - 1)) / 2);
    return {
      glyph: char,
      fg: char === '▒' ? `color-mix(in srgb, ${colour} 45%, var(--hc-bg))` : colour,
    };
  },
};

export const LOGOS = {
  'claude-code': claudeCode,
  opencode,
  pi,
  'oh-my-pi': ohMyPi,
  kilo,
} as const satisfies Record<string, Logo>;

export type LogoId = keyof typeof LOGOS;
