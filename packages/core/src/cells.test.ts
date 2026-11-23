import { describe, expect, test } from 'bun:test';
import {
  BALL_CELL,
  CELL_ART,
  CELL_COLUMNS,
  CELL_ROWS,
  cellFrameOf,
  composeCells,
  FLIP,
  mirrorFrame,
  rasterWords,
  type CellFrame,
} from './cells';
import { PET_KINDS, POSES } from './types';

const allFrames = PET_KINDS.flatMap((kind) =>
  POSES.flatMap((pose) => CELL_ART[kind][pose].map((frame) => ({ kind, pose, frame }))),
);

const isWidthOne = (ch: string) =>
  [...ch].length === 1 &&
  (ch.codePointAt(0) as number) <= 0xffff &&
  !/\p{Emoji_Presentation}/u.test(ch);

describe('cell art', () => {
  test('every pet has frames for every pose', () => {
    for (const kind of PET_KINDS) {
      for (const pose of POSES) {
        expect(CELL_ART[kind][pose].length).toBeGreaterThan(0);
      }
    }
  });

  test('every frame is 5 columns by 2 rows', () => {
    for (const { frame } of allFrames) {
      expect(frame).toHaveLength(CELL_ROWS);
      for (const row of frame) {
        expect(row).toHaveLength(CELL_COLUMNS);
      }
    }
  });

  test('every glyph is one width-1 BMP character and every colour is a hex triplet or the terminal default', () => {
    const colour = /^#[0-9a-f]{6}$/;
    for (const { frame } of allFrames) {
      for (const cell of frame.flat()) {
        expect(isWidthOne(cell.ch)).toBe(true);
        for (const c of [cell.fg, cell.bg]) {
          expect(c === null || colour.test(c)).toBe(true);
        }
      }
    }
    expect(isWidthOne(BALL_CELL.ch)).toBe(true);
  });

  test('mirroring twice returns the original frame', () => {
    for (const { frame } of allFrames) {
      expect(mirrorFrame(mirrorFrame(frame))).toEqual(frame);
    }
  });

  test('every flip entry is its own inverse', () => {
    for (const [a, b] of Object.entries(FLIP)) {
      expect(FLIP[b]).toBe(a);
    }
  });

  test('a mirrored frame reverses each row and swaps paired glyphs', () => {
    const frame: CellFrame = [
      [
        { ch: '▙', fg: '#111111', bg: null },
        { ch: '▂', fg: null, bg: '#222222' },
      ],
    ];
    expect(mirrorFrame(frame)[0]).toEqual([
      { ch: '▂', fg: null, bg: '#222222' },
      { ch: '▟', fg: '#111111', bg: null },
    ]);
  });
});

describe('cellFrameOf', () => {
  test('a pose with one cell frame always shows it', () => {
    for (let i = 0; i < 6; i++) {
      expect(cellFrameOf('cat', 'sleep', i, 6, 'right')).toBe(CELL_ART.cat.sleep[0] as CellFrame);
    }
  });

  test('picture frames spread evenly over the cell frames', () => {
    const [a, b] = CELL_ART.cat.walk as [CellFrame, CellFrame];
    const picked = [0, 1, 2, 3, 4, 5].map((i) => cellFrameOf('cat', 'walk', i, 6, 'right'));
    expect(picked).toEqual([a, a, a, b, b, b]);
  });

  test('facing left is the mirror', () => {
    expect(cellFrameOf('crab', 'walk', 0, 4, 'left')).toEqual(
      mirrorFrame(CELL_ART.crab.walk[0] as CellFrame),
    );
  });
});

describe('composeCells and rasterWords', () => {
  const body = { ch: '█', fg: '#ff0000', bg: null };
  const clear = { ch: ' ', fg: null, bg: null };
  const solid: CellFrame = [[{ ch: ' ', fg: null, bg: '#00ff00' }]];

  test('a clear cell shows what is below it', () => {
    const grid = composeCells(2, 1, 0, [
      { column: 0, top: 0, frame: [[body, body]] },
      { column: 0, top: 0, frame: [[clear]] },
    ]);
    expect(grid[0]).toEqual([body, body]);
  });

  test('a glyph with no background keeps the background below', () => {
    const grid = composeCells(1, 1, 0, [
      { column: 0, top: 0, frame: solid },
      { column: 0, top: 0, frame: [[BALL_CELL]] },
    ]);
    expect(grid[0]?.[0]).toEqual({ ...BALL_CELL, bg: '#00ff00' });
  });

  test('layers are placed relative to the origin and clipped to the grid', () => {
    const grid = composeCells(2, 1, 10, [{ column: 11, top: 0, frame: [[body, body]] }]);
    expect(grid[0]).toEqual([clear, body]);
  });

  test('raster words are codepoint, foreground, background with 0x01000000 for the default', () => {
    expect([...rasterWords([[{ ch: '█', fg: '#ff8800', bg: null }]])]).toEqual([
      0x2588, 0xff8800, 0x01000000,
    ]);
  });
});

test.each(PET_KINDS)(
  'the block %s swaps between its two play cells twice per celebration',
  (kind) => {
    const shown = Array.from({ length: 8 }, (_, i) =>
      JSON.stringify(cellFrameOf(kind, 'play', i, 8, 'right')),
    );
    const beats = shown.filter((frame, i) => i === 0 || frame !== shown[i - 1]);
    expect(beats).toHaveLength(4);
    expect(new Set(beats).size).toBe(2);
  },
);
