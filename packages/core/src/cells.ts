import type { Facing, PetKind, Pose } from './types';

export type Cell = { readonly ch: string; readonly fg: string | null; readonly bg: string | null };
export type CellFrame = readonly (readonly Cell[])[];

export const CELL_COLUMNS = 5;
export const CELL_ROWS = 2;

export const FLIP: Readonly<Record<string, string>> = {
  '▌': '▐',
  '▐': '▌',
  '▘': '▝',
  '▝': '▘',
  '▖': '▗',
  '▗': '▖',
  '▚': '▞',
  '▞': '▚',
  '▙': '▟',
  '▟': '▙',
  '▛': '▜',
  '▜': '▛',
  '◢': '◣',
  '◣': '◢',
  '◤': '◥',
  '◥': '◤',
  '▶': '◀',
  '◀': '▶',
  '▸': '◂',
  '◂': '▸',
};

export const mirrorFrame = (frame: CellFrame): CellFrame =>
  frame.map((row) => [...row].reverse().map((c) => ({ ...c, ch: FLIP[c.ch] ?? c.ch })));

export const BALL_CELL: Cell = { ch: '●', fg: '#ff5d73', bg: null };

const BLANK: Cell = { ch: ' ', fg: null, bg: null };

type Palette = Readonly<Record<string, string | null>>;

const CAT: Palette = { '.': null, o: '#f39a3c', s: '#c8641e', k: '#2a1a14', z: '#9ec9ff' };
const DUCK: Palette = {
  '.': null,
  y: '#ffd84a',
  d: '#e0a92a',
  b: '#ff7f1e',
  k: '#2b1a12',
  z: '#9ec9ff',
};
const CRAB: Palette = {
  '.': null,
  r: '#ea4a3b',
  m: '#6e1b14',
  k: '#271716',
  e: '#efeae9',
  z: '#9ec9ff',
};
const DOG: Palette = {
  '.': null,
  b: '#b9602f',
  d: '#8a3e1a',
  m: '#c8743f',
  c: '#3fa7f5',
  k: '#24130a',
  p: '#ff7e8e',
  l: '#e0a27a',
  z: '#9ec9ff',
};

const frame = (
  pal: Palette,
  glyphs: [string, string],
  fg: [string, string],
  bg: [string, string],
): CellFrame =>
  glyphs.map((row, r) =>
    [...row].map((ch, i): Cell => ({
      ch,
      fg: pal[fg[r]![i]!] ?? null,
      bg: pal[bg[r]![i]!] ?? null,
    })),
  );

type Poses = Readonly<Record<Pose, readonly CellFrame[]>>;

const cat = (): Poses => {
  const walkA = frame(CAT, ['▚  ▖▗', '▝▛▜••'], ['s..oo', 'sookk'], ['.....', '...oo']);
  const walkB = frame(CAT, ['▞  ▖▗', '▝▜▛••'], ['s..oo', 'sookk'], ['.....', '...oo']);
  const sitA = frame(CAT, ['   ▙▟', '▗▟█••'], ['...oo', 'sookk'], ['.....', '...oo']);
  const sitTail = frame(CAT, ['▗  ▙▟', '▐▟█••'], ['s..oo', 'sookk'], ['.....', '...oo']);
  const sitBlink = frame(CAT, ['   ▙▟', '▗▟█--'], ['...oo', 'sookk'], ['.....', '...oo']);
  const playA = frame(CAT, ['▗▟ ▖▗', '▝█▜••'], ['soo.o', 'sookk'], ['.....', '...oo']);
  const playB = frame(CAT, ['▖▙ ▖▗', '▝▜█••'], ['soo.o', 'sookk'], ['.....', '...oo']);
  return {
    walk: [walkA, walkB],
    sit: [sitA, sitA, sitA, sitA, sitTail, sitTail, sitA, sitA, sitA, sitBlink, sitA, sitA],
    sleep: [frame(CAT, [' zZ▖▗', '▂▅▆--'], ['.zzoo', 'sookk'], ['.....', '...oo'])],
    play: [playA, playB, playA, playB],
  };
};

const duck = (): Poses => {
  const walkA = frame(DUCK, ['▖▂▟•▄', '▜▂█▛ '], ['yyykb', 'yyyy.'], ['...y.', '.d...']);
  const walkB = frame(DUCK, ['▂▂▟•▄', '▜▄█▛ '], ['yyykb', 'yyyy.'], ['...y.', '.d...']);
  const sitA = frame(DUCK, ['▂▂▟•▄', '▜▄█▛ '], ['yyykb', 'yyyy.'], ['...y.', '.d...']);
  const sitTail = frame(DUCK, ['▖▂▟•▄', '▜▄█▛ '], ['yyykb', 'yyyy.'], ['...y.', '.d...']);
  const sitBlink = frame(DUCK, ['▂▂▟˘▄', '▜▄█▛ '], ['yyykb', 'yyyy.'], ['...y.', '.d...']);
  const peck = frame(DUCK, ['▖▂▗  ', '▜▂█•▀'], ['yyy..', 'yyykb'], ['.....', '.d.y.']);
  return {
    walk: [walkA, walkB],
    sit: [sitA, sitA, sitA, sitA, sitTail, sitTail, sitA, sitA, sitA, sitBlink, sitA, sitA],
    sleep: [frame(DUCK, ['zZ▗▄ ', '▜▂█˘▀'], ['zzyy.', 'yyykb'], ['.....', '.d.y.'])],
    play: [walkA, peck, walkA, peck],
  };
};

const crab = (): Poses => {
  const walkA = frame(CRAB, ['▙ʘ ʘ▟', '▞ ‿ ▚'], ['re.er', 'rmmmr'], ['.....', '.rrr.']);
  const walkB = frame(CRAB, ['▛ʘ ʘ▜', '▚ ‿ ▞'], ['re.er', 'rmmmr'], ['.....', '.rrr.']);
  const sitBlink = frame(CRAB, ['▙- -▟', '▞ ‿ ▚'], ['re.er', 'rmmmr'], ['.....', '.rrr.']);
  const swatA = frame(CRAB, ['▙ʘ ʘ▗', '▞ ‿ ▜'], ['re.er', 'rmmmr'], ['.....', '.rrr.']);
  const swatB = frame(CRAB, ['▖ʘ ʘ▟', '▛ ‿ ▚'], ['re.er', 'rmmmr'], ['.....', '.rrr.']);
  return {
    walk: [walkA, walkB],
    sit: [walkA, walkA, walkA, walkA, walkB, walkB, walkA, walkA, walkA, sitBlink, walkA, walkA],
    sleep: [frame(CRAB, [' ▖ ▗z', '▟ᴗ‿ᴗ▙'], ['.r.rz', 'rkmkr'], ['.....', '.rrr.'])],
    play: [swatA, swatB, swatA, swatB],
  };
};
const dog = (): Poses => {
  const walkA = frame(DOG, ['▗ ▐•▄', '▜▀▛▀▘'], ['b.dkm', 'bbbcp'], ['...b.', '.....']);
  const walkB = frame(DOG, ['▐ ▐•▄', '▛▀▜▀▘'], ['b.dkm', 'bbbcp'], ['...b.', '.....']);
  const sitA = frame(DOG, ['  ▐•▄', ' ▟█▀▘'], ['..dkm', '.bbcp'], ['...b.', '.....']);
  const sitTail = frame(DOG, ['  ▐•▄', '▗▟█▀▘'], ['..dkm', 'bbbcp'], ['...b.', '.....']);
  const sitBlink = frame(DOG, ['  ▐-▄', ' ▟█▀▘'], ['..dkm', '.bbcp'], ['...b.', '.....']);
  const playA = frame(DOG, ['▐ ▐•▄', '▜▀▛▀▘'], ['b.dkm', 'bbbcp'], ['...b.', '.....']);
  const playB = frame(DOG, ['▗ ▐•▄', '▀▀▀▀▘'], ['b.dkm', 'bbbcp'], ['...b.', '.....']);
  return {
    walk: [walkA, walkB],
    sit: [sitA, sitA, sitA, sitBlink, sitTail, sitTail, sitA, sitA, sitA, sitA, sitA, sitA],
    sleep: [frame(DOG, [' ▖▗ z', '▂▆▆▆-'], ['.bb.z', 'bbbbk'], ['.....', '.lllb'])],
    play: [playA, playB, playA, playB],
  };
};

export const CELL_ART: Readonly<Record<PetKind, Poses>> = {
  cat: cat(),
  duck: duck(),
  crab: crab(),
  dog: dog(),
};

export const cellFrameOf = (
  kind: PetKind,
  pose: Pose,
  index: number,
  count: number,
  facing: Facing,
): CellFrame => {
  const frames = CELL_ART[kind][pose];
  const picked = frames[
    Math.min(frames.length - 1, Math.floor((index * frames.length) / Math.max(1, count)))
  ] as CellFrame;
  return facing === 'left' ? mirrorFrame(picked) : picked;
};

export const blankCells = (columns: number, rows: number): Cell[][] =>
  Array.from({ length: rows }, () => Array.from({ length: columns }, () => BLANK));

const isClear = (c: Cell) => c.ch === ' ' && c.bg === null;

export const overlay = (base: Cell[][], top: CellFrame, column: number, row: number): void => {
  top.forEach((cells, r) =>
    cells.forEach((cell, c) => {
      const target = base[row + r]?.[column + c];
      if (!target || isClear(cell)) {
        return;
      }
      const below = base[row + r]![column + c] as Cell;
      base[row + r]![column + c] = cell.bg === null ? { ...cell, bg: below.bg } : cell;
    }),
  );
};

export type CellLayer = {
  readonly column: number;
  readonly top: number;
  readonly frame: CellFrame;
};

export const composeCells = (
  columns: number,
  rows: number,
  origin: number,
  layers: readonly CellLayer[],
): Cell[][] => {
  const grid = blankCells(columns, rows);
  for (const layer of layers) {
    overlay(grid, layer.frame, layer.column - origin, layer.top);
  }
  return grid;
};

const TERMINAL_DEFAULT = 0x01000000;
const colorOf = (hex: string | null) =>
  hex === null ? TERMINAL_DEFAULT : parseInt(hex.slice(1), 16);

export const rasterWords = (grid: readonly (readonly Cell[])[]): Uint32Array =>
  Uint32Array.from(
    grid.flatMap((row) =>
      row.flatMap((c) => [c.ch.codePointAt(0) as number, colorOf(c.fg), colorOf(c.bg)]),
    ),
  );
