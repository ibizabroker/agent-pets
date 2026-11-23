import { describe, expect, test } from 'bun:test';
import { composeGroup, flatten, groupOverlaps, type Placed } from './compose';
import type { Bitmap } from './png';

const item = (id: string, column: number, columns = 5, top = 0, rows = 2): Placed => ({
  id,
  column,
  columns,
  top,
  rows,
  file: id,
});

const solid = (width: number, height: number, [r, g, b, a]: number[]): Bitmap => ({
  width,
  height,
  rgba: Uint8Array.from({ length: width * height * 4 }, (_, i) => [r, g, b, a][i % 4] as number),
});

describe('groupOverlaps', () => {
  test('separate items stay alone, touching edges do not overlap', () => {
    const groups = groupOverlaps([item('a', 0), item('b', 5), item('c', 20)]);
    expect(groups.map((g) => g.items.map((i) => i.id))).toEqual([['a'], ['b'], ['c']]);
  });

  test('overlap chains merge into one group spanning all columns', () => {
    const groups = groupOverlaps([item('a', 0), item('c', 8), item('b', 4)]);
    expect(groups).toHaveLength(1);
    expect(groups[0]).toMatchObject({ column: 0, columns: 13 });
    expect(groups[0]?.items.map((i) => i.id)).toEqual(['a', 'c', 'b']);
  });

  test('a ball overlapping a pet joins its group, drawn last', () => {
    const groups = groupOverlaps([item('pet', 10), item('ball', 12, 1, 1, 1)]);
    expect(groups).toHaveLength(1);
    expect(groups[0]?.items.map((i) => i.id)).toEqual(['pet', 'ball']);
  });
});

describe('composeGroup', () => {
  const art: Record<string, Bitmap> = {
    a: solid(100, 84, [255, 0, 0, 255]),
    b: solid(100, 84, [0, 0, 255, 255]),
    ball: solid(20, 42, [0, 255, 0, 255]),
    clear: solid(100, 84, [0, 0, 0, 0]),
    half: solid(100, 84, [0, 0, 255, 128]),
  };
  const px = (bmp: Bitmap, x: number, y: number) => [
    ...bmp.rgba.subarray((y * bmp.width + x) * 4, (y * bmp.width + x) * 4 + 4),
  ];

  test('later items win the overlap and both are visible outside it', () => {
    const [group] = groupOverlaps([item('a', 0), item('b', 3)]);
    const out = composeGroup(group!, 2, (f) => art[f]!);
    expect([out.width, out.height]).toEqual([160, 84]);
    expect(px(out, 10, 10)).toEqual([255, 0, 0, 255]);
    expect(px(out, 70, 10)).toEqual([0, 0, 255, 255]);
    expect(px(out, 150, 10)).toEqual([0, 0, 255, 255]);
  });

  test('a transparent top item shows the one under it', () => {
    const [group] = groupOverlaps([item('a', 0), item('clear', 2)]);
    const out = composeGroup(group!, 2, (f) => art[f]!);
    expect(px(out, 50, 10)).toEqual([255, 0, 0, 255]);
  });

  test('half-transparent pixels blend over what is below', () => {
    const [group] = groupOverlaps([item('a', 0), item('half', 0)]);
    const out = composeGroup(group!, 2, (f) => art[f]!);
    const [r, g, b, a] = px(out, 10, 10);
    expect(a).toBe(255);
    expect(r).toBeGreaterThan(120);
    expect(r).toBeLessThan(135);
    expect(g).toBe(0);
    expect(b).toBeGreaterThan(120);
  });

  test('the ball lands in its own cell and row, on top', () => {
    const [group] = groupOverlaps([item('a', 0), item('ball', 2, 1, 1, 1)]);
    const out = composeGroup(group!, 2, (f) => art[f]!);
    expect(px(out, 50, 60)).toEqual([0, 255, 0, 255]);
    expect(px(out, 50, 20)).toEqual([255, 0, 0, 255]);
    expect(px(out, 70, 60)).toEqual([255, 0, 0, 255]);
  });
});

describe('placeScene', () => {
  test('pets keep their order and the ball comes last, in the top row when high', async () => {
    const { placeScene } = await import('./compose');
    const { testArt } = await import('./testkit');
    const placed = placeScene(
      {
        pets: [
          { id: 'a' as never, kind: 'cat', column: 3, pose: 'walk', frame: 1, facing: 'left' },
          { id: 'b' as never, kind: 'crab', column: 9, pose: 'sit', frame: 0, facing: 'right' },
        ],
        ball: { column: 4, row: 1 },
      },
      testArt,
    );
    expect(placed.map((p) => [p.id, p.column, p.top, p.file])).toEqual([
      ['a', 3, 0, 'cat/walk-left-1.png'],
      ['b', 9, 0, 'crab/sit-right-0.png'],
      ['ball', 4, 0, 'ball.png'],
    ]);
  });
});

describe('flatten', () => {
  test('transparent pixels become the background and the result is opaque', () => {
    const out = flatten(solid(2, 1, [200, 100, 50, 0]), [10, 20, 30]);
    expect([...out.rgba]).toEqual([10, 20, 30, 255, 10, 20, 30, 255]);
  });

  test('opaque pixels keep their colour', () => {
    const out = flatten(solid(1, 1, [200, 100, 50, 255]), [10, 20, 30]);
    expect([...out.rgba]).toEqual([200, 100, 50, 255]);
  });

  test('partial alpha blends toward the background', () => {
    const out = flatten(solid(1, 1, [200, 200, 200, 128]), [0, 0, 0]);
    expect(out.rgba[0]).toBe(100);
    expect(out.rgba[3]).toBe(255);
  });
});
