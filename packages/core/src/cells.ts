import type { Facing, PetKind, Pose } from './types';

/** One terminal cell as `Raster` draws it: a width-1 BMP glyph, a foreground and a background (null is the terminal's own). */
export type Cell = { readonly ch: string; readonly fg: string | null; readonly bg: string | null };
export type CellFrame = readonly (readonly Cell[])[];

export const CELL_COLUMNS = 5;
export const CELL_ROWS = 2;

/** Pairs that swap when a frame faces left. Glyphs not listed look the same mirrored. */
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

/** Two glyph rows, then the matching foreground and background colour keys, each exactly five long. */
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

/** Which frame to draw: each pose's frames loop evenly over the art's frame count for that pose. */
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
    play: [playA, playB],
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
    play: [walkA, peck],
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
    play: [swatA, swatB],
  };
};

export const CELL_ART: Readonly<Record<PetKind, Poses>> = {
  cat: cat(),
  duck: duck(),
  crab: crab(),
};

/**
 * The cell frame for a picture frame: `index` of `count` picture frames maps proportionally onto the
 * pose's cell frames, so a pose keeps its tempo whatever its frame count.
 */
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

/** A cell grid of `columns` by `rows`, all transparent. */
export const blankCells = (columns: number, rows: number): Cell[][] =>
  Array.from({ length: rows }, () => Array.from({ length: columns }, () => BLANK));

const isClear = (c: Cell) => c.ch === ' ' && c.bg === null;

/** Draws `top` over `base` cell by cell. A clear cell shows what is below; a glyph on no background keeps the background below. */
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

/** Layers drawn in order into a `columns` by `rows` grid whose left edge is `origin`. */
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

/** The `[codePoint, foreground, background]` u32 triplets `Raster` takes as `cells`, row-major. */
export const rasterWords = (grid: readonly (readonly Cell[])[]): Uint32Array =>
  Uint32Array.from(
    grid.flatMap((row) =>
      row.flatMap((c) => [c.ch.codePointAt(0) as number, colorOf(c.fg), colorOf(c.bg)]),
    ),
  );
