export const SUB_X = 2;
export const SUB_Y = 6;

export type Ink = { readonly glyph: string; readonly fg: string; readonly bg?: string | undefined };

export type Logo = {
  readonly label: string;
  readonly rows: readonly string[];
  readonly ink: (char: string, col: number, row: number) => Ink | undefined;
};

export type Bitmap = {
  readonly cols: number;
  readonly rows: number;
  readonly pixels: readonly (string | undefined)[];
};
const QUADRANTS: Readonly<Record<string, number>> = {
  ' ': 0,
  '▘': 1,
  '▝': 2,
  '▀': 3,
  '▖': 4,
  '▌': 5,
  '▞': 6,
  '▛': 7,
  '▗': 8,
  '▚': 9,
  '▐': 10,
  '▜': 11,
  '▄': 12,
  '▙': 13,
  '▟': 14,
  '█': 15,
  '▒': 15,
};

const SEXTANT_FIRST = 0x1fb00;
const SEXTANT_LAST = 0x1fb3b;
const SEXTANTS_SKIPPED_AS_HALF_BLOCKS = [20, 40];
const sextantBits = (index: number): number =>
  index + 1 + SEXTANTS_SKIPPED_AS_HALF_BLOCKS.filter((skip) => index >= skip).length;

export const covers = (glyph: string, x: number, y: number): boolean => {
  const quadrant = QUADRANTS[glyph];
  if (quadrant !== undefined) {
    return (quadrant & (1 << ((y < SUB_Y / 2 ? 0 : 2) + x))) !== 0;
  }
  const code = glyph.codePointAt(0) ?? 0;
  if (code < SEXTANT_FIRST || code > SEXTANT_LAST) {
    throw new Error(`The logo renderer has no "${glyph}"`);
  }
  return (sextantBits(code - SEXTANT_FIRST) & (1 << (Math.floor(y / 2) * 2 + x))) !== 0;
};

export const logoBitmap = (logo: Logo): Bitmap => {
  const grid = logo.rows.map((row) => [...row]);
  const cols = Math.max(...grid.map((row) => row.length));
  const width = cols * SUB_X;
  const pixels: (string | undefined)[] = Array.from({ length: width * grid.length * SUB_Y });
  grid.forEach((chars, row) => {
    chars.forEach((char, col) => {
      const ink = char === ' ' ? undefined : logo.ink(char, col, row);
      if (ink === undefined) {
        return;
      }
      for (let y = 0; y < SUB_Y; y += 1) {
        for (let x = 0; x < SUB_X; x += 1) {
          const at = (row * SUB_Y + y) * width + col * SUB_X + x;
          pixels[at] = covers(ink.glyph, x, y) ? ink.fg : ink.bg;
        }
      }
    });
  });
  return { cols, rows: grid.length, pixels };
};
