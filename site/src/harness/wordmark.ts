const GLYPHS: Readonly<Record<string, readonly string[]>> = {
  C: ['###', '#..', '#..', '#..', '###'],
  D: ['##.', '#.#', '#.#', '#.#', '##.'],
  E: ['###', '#..', '##.', '#..', '###'],
  I: ['###', '.#.', '.#.', '.#.', '###'],
  K: ['#..#', '#.#.', '##..', '#.#.', '#..#'],
  L: ['#..', '#..', '#..', '#..', '###'],
  M: ['#...#', '##.##', '#.#.#', '#...#', '#...#'],
  N: ['#..#', '##.#', '#.##', '#..#', '#..#'],
  O: ['###', '#.#', '#.#', '#.#', '###'],
  P: ['###', '#.#', '###', '#..', '#..'],
};

export const WORDMARK_ROWS = 5;

export const wordmarkPixels = (text: string): readonly string[] => {
  const glyphs = [...text.toUpperCase()].map((char) => {
    const glyph = GLYPHS[char];
    if (glyph === undefined) {
      throw new Error(`The wordmark font has no "${char}"`);
    }
    return glyph;
  });
  return Array.from({ length: WORDMARK_ROWS }, (_, row) =>
    glyphs.map((glyph) => glyph[row]).join('.'),
  );
};
