import { describe, expect, test } from 'bun:test';
import { CELL_ART, mirrorFrame, type CellFrame } from './cells';
import { cellsOf, type Pack } from './pack';
import { STARTER_SHELF } from './shelf';
import { PET_KINDS, type PetKind } from './types';

const packOf = (kind: PetKind) => STARTER_SHELF.packs.get(kind) as Pack;

describe('the starter shelf', () => {
  test('holds the four starters in kind order', () => {
    expect([...STARTER_SHELF.packs.keys()]).toEqual([...PET_KINDS]);
  });
});

describe('cellsOf', () => {
  test('a pose with one cell frame always shows it', () => {
    for (let i = 0; i < 6; i++) {
      expect(cellsOf(packOf('cat'), 'sleep', 'right', i)).toBe(CELL_ART.cat.sleep[0] as CellFrame);
    }
  });

  test('picture frames spread evenly over the cell frames', () => {
    const [a, b] = CELL_ART.cat.walk as [CellFrame, CellFrame];
    const picked = [0, 1, 2, 3, 4, 5].map((i) => cellsOf(packOf('cat'), 'walk', 'right', i));
    expect(picked).toEqual([a, a, a, b, b, b]);
  });

  test('facing left is the mirror', () => {
    expect(cellsOf(packOf('crab'), 'walk', 'left', 0)).toEqual(
      mirrorFrame(CELL_ART.crab.walk[0] as CellFrame),
    );
  });

  test.each(PET_KINDS)('the %s swaps between its two play cells twice per celebration', (kind) => {
    const pack = packOf(kind);
    const shown = Array.from({ length: pack.poses.play.count }, (_, i) =>
      JSON.stringify(cellsOf(pack, 'play', 'right', i)),
    );
    const beats = shown.filter((frame, i) => i === 0 || frame !== shown[i - 1]);
    expect(beats).toHaveLength(4);
    expect(new Set(beats).size).toBe(2);
  });
});
