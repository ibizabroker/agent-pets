import {
  BOX,
  FORMAT,
  FRAME_H,
  FRAME_W,
  POSES,
  sheetRow,
  sidesOf,
  type BlockFrame,
  type BlockPoses,
  type BlocksJson,
  type PetJson,
  type Sha256,
  type Pose,
  type Side,
} from './format';

export type Rgba = { readonly width: number; readonly height: number; readonly data: Uint8Array };

type Rgb = readonly [number, number, number];
type Swatch = { readonly rgb: Rgb; readonly weight: number };
type Index = number | null;

const SUB_COLUMNS = BOX.columns * 2;
const SUB_ROWS = BOX.rows * 2;
const MIN_ALPHA = 0.5;
const MIN_COVERAGE = 0.3;
const MAX_COLORS = 8;
const CLEAR = '.';
const KEYS = 'abcdefgh';
const QUADRANTS = ' ▘▝▀▖▌▞▛▗▚▐▜▄▙▟█';

const distance = (a: Rgb, b: Rgb): number =>
  (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2;

const mean = (swatches: readonly Swatch[]): Swatch => {
  const weight = swatches.reduce((total, s) => total + s.weight, 0);
  const channel = (ch: number) => swatches.reduce((t, s) => t + s.rgb[ch]! * s.weight, 0) / weight;
  return { rgb: [channel(0), channel(1), channel(2)], weight };
};

const spread = (box: readonly Swatch[], ch: number): number => {
  const values = box.map((s) => s.rgb[ch]!);
  return values.reduce((a, b) => Math.max(a, b)) - values.reduce((a, b) => Math.min(a, b));
};

const widestChannel = (box: readonly Swatch[]): number =>
  [0, 1, 2].reduce((best, ch) => (spread(box, ch) > spread(box, best) ? ch : best));

const split = (box: readonly Swatch[]): [Swatch[], Swatch[]] => {
  const ch = widestChannel(box);
  const sorted = [...box].sort((a, b) => a.rgb[ch]! - b.rgb[ch]!);
  const half = sorted.reduce((total, s) => total + s.weight, 0) / 2;
  let running = 0;
  let cut = 1;
  while (cut < sorted.length - 1 && running + sorted[cut - 1]!.weight < half) {
    running += sorted[cut - 1]!.weight;
    cut++;
  }
  return [sorted.slice(0, cut), sorted.slice(cut)];
};

const medianCut = (swatches: readonly Swatch[]): Rgb[] => {
  let boxes: Swatch[][] = swatches.length === 0 ? [] : [[...swatches]];
  while (boxes.length < MAX_COLORS) {
    const splittable = boxes.filter((box) => box.length > 1);
    if (splittable.length === 0) {
      break;
    }
    const widest = splittable.reduce((best, box) =>
      spread(box, widestChannel(box)) > spread(best, widestChannel(best)) ? box : best,
    );
    if (spread(widest, widestChannel(widest)) < 1) {
      break;
    }
    boxes = [...boxes.filter((box) => box !== widest), ...split(widest)];
  }
  return boxes
    .map(mean)
    .sort((a, b) => b.weight - a.weight)
    .map((s) => s.rgb.map(Math.round) as unknown as Rgb);
};

const nearest = (palette: readonly Rgb[], rgb: Rgb): number =>
  palette.reduce(
    (best, color, i) => (distance(color, rgb) < distance(palette[best]!, rgb) ? i : best),
    0,
  );

type Origin = { readonly x: number; readonly y: number };

const pixels = function* (
  sheet: Rgba,
  origin: Origin,
  left = 0,
  top = 0,
  w = FRAME_W,
  h = FRAME_H,
) {
  for (let y = origin.y + top; y < origin.y + top + h; y++) {
    for (let x = origin.x + left; x < origin.x + left + w; x++) {
      const i = (y * sheet.width + x) * 4;
      const rgb: Rgb = [sheet.data[i]!, sheet.data[i + 1]!, sheet.data[i + 2]!];
      yield { rgb, alpha: sheet.data[i + 3]! / 255 };
    }
  }
};

const swatchesOf = (sheet: Rgba, origins: readonly Origin[]): Swatch[] => {
  const counts = new Map<number, Swatch>();
  for (const origin of origins) {
    for (const { rgb, alpha } of pixels(sheet, origin)) {
      if (alpha >= MIN_ALPHA) {
        const key = (rgb[0] << 16) | (rgb[1] << 8) | rgb[2];
        counts.set(key, { rgb, weight: (counts.get(key)?.weight ?? 0) + alpha });
      }
    }
  }
  return [...counts.entries()].sort(([a], [b]) => a - b).map(([, swatch]) => swatch);
};

const sampleFrame = (sheet: Rgba, origin: Origin, palette: readonly Rgb[]): Index[][] =>
  Array.from({ length: SUB_ROWS }, (_, r) =>
    Array.from({ length: SUB_COLUMNS }, (_, c) => {
      const x0 = Math.round((c * FRAME_W) / SUB_COLUMNS);
      const y0 = Math.round((r * FRAME_H) / SUB_ROWS);
      const w = Math.round(((c + 1) * FRAME_W) / SUB_COLUMNS) - x0;
      const h = Math.round(((r + 1) * FRAME_H) / SUB_ROWS) - y0;
      const weights = palette.map(() => 0);
      let coverage = 0;
      for (const { rgb, alpha } of pixels(sheet, origin, x0, y0, w, h)) {
        if (alpha >= MIN_ALPHA) {
          coverage += alpha;
          weights[nearest(palette, rgb)]! += alpha;
        }
      }
      if (coverage < MIN_COVERAGE * w * h) {
        return null;
      }
      return weights.reduce((best, weight, i) => (weight > weights[best]! ? i : best), 0);
    }),
  );

const hex = (rgb: Rgb): string => `#${rgb.map((v) => v.toString(16).padStart(2, '0')).join('')}`;

type Cell = { readonly glyph: string; readonly fg: Index; readonly bg: Index };

const mismatch = (palette: readonly Rgb[], a: Index, b: Index): number => {
  if (a === b) {
    return 0;
  }
  if (a === null || b === null) {
    return 3 * 255 ** 2;
  }
  return distance(palette[a]!, palette[b]!);
};

const cellOf = (palette: readonly Rgb[], subs: readonly Index[]): Cell => {
  const values = [...new Set(subs)];
  const pairs = values.flatMap((a, i) => values.slice(i).map((b): [Index, Index] => [a, b]));
  const cost = ([a, b]: [Index, Index]) =>
    subs.reduce<number>(
      (t, s) => t + Math.min(mismatch(palette, s, a), mismatch(palette, s, b)),
      0,
    );
  const [a, b] = pairs.reduce((best, pair) => (cost(pair) < cost(best) ? pair : best));
  const assigned = subs.map((s) => (mismatch(palette, s, a) <= mismatch(palette, s, b) ? a : b));
  const count = (v: Index) => assigned.filter((s) => s === v).length;
  const fg = b === null || (a !== null && count(a) >= count(b)) ? a : b;
  const bg = fg === a ? b : a;
  if (fg === null) {
    return { glyph: ' ', fg: null, bg: null };
  }
  const bits = assigned.reduce<number>((t, s, i) => (s === fg ? t | (1 << i) : t), 0);
  return { glyph: QUADRANTS[bits]!, fg, bg: bg === fg ? null : bg };
};

type CellFrame = readonly (readonly Cell[])[];

const cellsOf = (palette: readonly Rgb[], subs: readonly (readonly Index[])[]): CellFrame =>
  Array.from({ length: BOX.rows }, (_, r) =>
    Array.from({ length: BOX.columns }, (_, c) =>
      cellOf(palette, [
        subs[r * 2]![c * 2]!,
        subs[r * 2]![c * 2 + 1]!,
        subs[r * 2 + 1]![c * 2]!,
        subs[r * 2 + 1]![c * 2 + 1]!,
      ]),
    ),
  );

const collapse = (frames: readonly CellFrame[]): CellFrame[] => {
  const same = (a: CellFrame, b: CellFrame) => JSON.stringify(a) === JSON.stringify(b);
  for (let length = 1; length < frames.length; length++) {
    const kept = Array.from({ length }, (_, i) => frames[Math.ceil((i * frames.length) / length)]!);
    const plays = frames.every((f, i) => same(f, kept[Math.floor((i * length) / frames.length)]!));
    if (plays) {
      return kept;
    }
  }
  return [...frames];
};

export const draftBlocks = (sheet: Rgba, pet: PetJson, sheetSha256: Sha256): BlocksJson => {
  const sides = sidesOf(pet.facing);
  const origins = (side: Side, pose: Pose): Origin[] =>
    Array.from({ length: pet.poses[pose].count }, (_, i) => ({
      x: i * FRAME_W,
      y: sheetRow(pose, side) * FRAME_H,
    }));
  const all = sides.flatMap((side) => POSES.flatMap((pose) => origins(side, pose)));
  const palette = medianCut(swatchesOf(sheet, all));
  const drafted = sides.map((side) =>
    POSES.map((pose) =>
      collapse(origins(side, pose).map((o) => cellsOf(palette, sampleFrame(sheet, o, palette)))),
    ),
  );
  const uses = palette.map(() => 0);
  for (const cell of drafted.flat(4)) {
    for (const index of [cell.fg, cell.bg]) {
      if (index !== null) {
        uses[index]!++;
      }
    }
  }
  const used = palette
    .map((_, i) => i)
    .filter((i) => uses[i]! > 0)
    .sort((a, b) => uses[b]! - uses[a]! || a - b);
  const keyOf = (index: Index): string => (index === null ? CLEAR : KEYS[used.indexOf(index)]!);
  const keys: Record<string, string | null> = { [CLEAR]: null };
  used.forEach((index, i) => {
    keys[KEYS[i]!] = hex(palette[index]!);
  });
  const frameOf = (cells: CellFrame): BlockFrame => ({
    glyphs: cells.map((row) => row.map((cell) => cell.glyph).join('')),
    fg: cells.map((row) => row.map((cell) => keyOf(cell.fg)).join('')),
    bg: cells.map((row) => row.map((cell) => keyOf(cell.bg)).join('')),
  });
  const posesOf = (s: number): BlockPoses => {
    const [walk, sit, sleep, play] = drafted[s]!.map((frames) => frames.map(frameOf));
    return { walk: walk!, sit: sit!, sleep: sleep!, play: play! };
  };
  const blocks: BlocksJson = { format: FORMAT, sheetSha256, palette: keys, right: posesOf(0) };
  return pet.facing === 'both' ? { ...blocks, left: posesOf(1) } : blocks;
};
