import { describe, expect, test } from 'bun:test';
import { BALL_CELL, CELL_ART, mirrorFrame, type CellFrame } from './cells';
import { composeGroup, flatten, groupOverlaps, placeScene, type Placed } from './compose';
import type { Bitmap } from './png';
import { STARTER_SHELF } from './shelf';
import { STARTER_PACKS } from './starters';
import {
  BALL_PATH,
  framePath,
  POSES,
  type Facing,
  type PetKind,
  type Placement,
  type Pose,
  type RosterId,
} from './types';

const item = (id: string, column: number, columns = 5, top = 0, rows = 2): Placed => ({
  id,
  column,
  columns,
  top,
  rows,
  file: id,
  picture: { from: 'file', path: id },
  cells: [],
  pack: null,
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

const placement = (
  kind: PetKind,
  pose: Pose,
  facing: Facing,
  frame: number,
  id = 'a',
  column = 0,
): Placement => ({ id: id as RosterId, kind, column, pose, frame, facing });

describe('placeScene', () => {
  test('pets keep their order and the ball comes last, in the top row when high', () => {
    const placed = placeScene(
      {
        pets: [
          placement('cat', 'walk', 'left', 1, 'a', 3),
          placement('crab', 'sit', 'right', 0, 'b', 9),
        ],
        ball: { column: 4, row: 1 },
      },
      STARTER_SHELF,
    );
    expect(placed.map((p) => [p.id, p.column, p.top, p.file])).toEqual([
      ['a', 3, 0, 'cat/walk-left-1.png'],
      ['b', 9, 0, 'crab/sit-right-0.png'],
      ['ball', 4, 0, 'ball.png'],
    ]);
  });

  test('every starter frame is keyed and pictured by its frame path', () => {
    for (const pack of STARTER_PACKS) {
      for (const pose of POSES) {
        for (const facing of ['left', 'right'] as const) {
          for (let frame = 0; frame < pack.poses[pose].count; frame++) {
            const kind = pack.id as PetKind;
            const [placed] = placeScene(
              { pets: [placement(kind, pose, facing, frame)], ball: null },
              STARTER_SHELF,
            );
            const path = framePath(kind, pose, facing, frame);
            expect(placed?.file).toBe(path);
            expect(placed?.picture).toEqual({ from: 'file', path });
          }
        }
      }
    }
  });

  test('a pet carries its pack and the cells it shows, already facing its way', () => {
    const [placed] = placeScene(
      { pets: [placement('crab', 'walk', 'left', 0)], ball: null },
      STARTER_SHELF,
    );
    expect(placed?.pack?.emoji).toBe('🦀');
    expect(placed?.cells).toEqual(mirrorFrame(CELL_ART.crab.walk[0] as CellFrame));
  });

  test('the ball is one cell with no pack', () => {
    const [ball] = placeScene({ pets: [], ball: { column: 4, row: 0 } }, STARTER_SHELF);
    expect(ball).toMatchObject({ top: 1, cells: [[BALL_CELL]], pack: null });
    expect(ball?.picture).toEqual({ from: 'file', path: BALL_PATH });
  });

  test('a pet whose pack is not on the shelf is not placed', () => {
    const scene = { pets: [placement('cat', 'sit', 'right', 0)], ball: null };
    expect(placeScene(scene, { packs: new Map() })).toEqual([]);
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
