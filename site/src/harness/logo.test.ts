import { describe, expect, test } from 'bun:test';
import { LOGOS } from './logos';
import { covers, logoBitmap, SUB_X, SUB_Y, type Bitmap } from './logo';

const at = (bitmap: Bitmap, x: number, y: number) => bitmap.pixels[y * bitmap.cols * SUB_X + x];

const ascii = (bitmap: Bitmap, scaleY: number) => {
  const width = bitmap.cols * SUB_X;
  const lines: string[] = [];
  for (let y = 0; y < bitmap.rows * SUB_Y; y += scaleY) {
    let line = '';
    for (let x = 0; x < width; x += 1) {
      const pixel = at(bitmap, x, y);
      line += pixel === undefined ? '.' : pixel === '#000' ? 'o' : '#';
    }
    lines.push(line);
  }
  return lines;
};

describe('logo bitmaps', () => {
  test('sextants light the cells their Unicode name lists', () => {
    const lit = (glyph: string) =>
      [0, 2, 4].flatMap((y) => [0, 1].map((x) => (covers(glyph, x, y) ? '#' : '.'))).join('');
    expect(lit('🬺')).toBe('#.####');
    expect(lit('🬏')).toBe('....#.');
    expect(lit('🬁')).toBe('.#....');
    expect(lit('🬬')).toBe('####.#');
  });

  test('a logo paints each glyph with its ink and background', () => {
    const bitmap = logoBitmap({
      label: 'test',
      rows: ['▀ '],
      ink: (glyph) => ({ glyph, fg: 'red', bg: 'blue' }),
    });
    expect(at(bitmap, 1, 0)).toBe('red');
    expect(at(bitmap, 0, SUB_Y - 1)).toBe('blue');
    expect(at(bitmap, 2, 0)).toBeUndefined();
  });

  test('the Claude Code mascot is a symmetric body with arms, eyes and four legs', () => {
    const rows = ascii(logoBitmap(LOGOS['claude-code']), SUB_Y / 2);
    expect(rows.slice(0, 5)).toEqual([
      '...#############..',
      '...##o#######o##..',
      '.#################',
      '...#############..',
      '...#.#.......#.#..',
    ]);
  });

  test('the Pi logo keeps its brand colours', () => {
    const bitmap = logoBitmap(LOGOS.pi);
    expect(at(bitmap, 0, 0)).toBe('rgb(228 138 122)');
    expect(at(bitmap, 0, SUB_Y - 1)).toBe('rgb(79 142 179)');
    expect(at(bitmap, 6, SUB_Y)).toBe('rgb(234 182 93)');
  });

  test('OpenCode draws "open" dimmer than "code", with shadows between', () => {
    const bitmap = logoBitmap(LOGOS.opencode);
    expect(at(bitmap, 0, SUB_Y)).toBe('var(--hc-dim)');
    expect(at(bitmap, 40, SUB_Y)).toBe('var(--hc-fg)');
    expect(at(bitmap, 2, 2 * SUB_Y)).toContain('color-mix');
  });

  test('every logo decodes', () => {
    for (const logo of Object.values(LOGOS)) {
      expect(logoBitmap(logo).pixels.some((pixel) => pixel !== undefined)).toBe(true);
    }
  });
});
