import { describe, expect, test } from 'bun:test';
import { covers, logoBitmap, SUB_X, SUB_Y, type Bitmap } from './logo';

const at = (bitmap: Bitmap, x: number, y: number) => bitmap.pixels[y * bitmap.cols * SUB_X + x];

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
});
