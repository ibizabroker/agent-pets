import { describe, expect, test } from 'bun:test';
import {
  blockCells,
  frameKey,
  groupKey,
  isSingle,
  planDrawing,
  STRIP_ROWS,
  stripCells,
} from './drawing';
import { STARTER_SHELF } from './shelf';
import { roster, seeded, testArt, worldWith } from './testkit';
import { step } from './world';

const three = roster(['a', 'cat', 'Mo'], ['b', 'duck', 'Duck'], ['c', 'crab', 'Cheri']);

describe('planDrawing', () => {
  test('every pet is drawn exactly once and groups do not overlap', () => {
    const rng = seeded(3);
    let world = worldWith(three, rng, 60);
    for (let i = 0; i < 400; i++) {
      world = step(world, { type: 'tick', nowMs: world.nowMs + 125 }, rng);
      const { groups, placements } = planDrawing(world, STARTER_SHELF);
      const drawn = groups.flatMap((g) => g.items.map((item) => item.id));
      expect([...drawn].sort()).toEqual([...placements.keys()].sort());
      groups.slice(1).forEach((g, k) => {
        const before = groups[k]!;
        expect(g.column).toBeGreaterThanOrEqual(before.column + before.columns);
      });
    }
  });

  test('the layout signature changes with the terminal width', () => {
    const rng = seeded(5);
    const world = worldWith(three, rng, 80);
    const same = planDrawing(world, STARTER_SHELF).layoutSig;
    expect(planDrawing(world, STARTER_SHELF).layoutSig).toBe(same);
    const narrower = step(world, { type: 'resize', columns: 70 }, rng);
    expect(planDrawing(narrower, STARTER_SHELF).layoutSig).not.toBe(same);
  });

  test('an empty strip has nothing to draw', () => {
    const world = worldWith(three, seeded(1), 30);
    expect(planDrawing(world, STARTER_SHELF).groups).toEqual([]);
  });
});

describe('blockCells', () => {
  test('a single pet is a 5 by 2 raster of character, foreground and background words', () => {
    const world = worldWith(roster(['a', 'cat', 'Mo']), seeded(1), 80);
    const { groups, placements } = planDrawing(world, STARTER_SHELF);
    const group = groups[0]!;
    expect(isSingle(group)).toBe(true);
    expect(groupKey(group)).toBe('i:a');
    expect(frameKey(group)).toMatch(/^cat\/.*\.png@\d+$/);
    expect(blockCells(testArt, group, placements).length).toBe(5 * STRIP_ROWS * 3 * 4);
  });
});

describe('stripCells', () => {
  test('is a strip as wide as the terminal with every pet drawn on it', () => {
    const rng = seeded(7);
    const world = worldWith(three, rng, 60);
    const grid = stripCells(testArt, planDrawing(world, STARTER_SHELF), 60);
    expect(grid).toHaveLength(STRIP_ROWS);
    for (const row of grid) {
      expect(row).toHaveLength(60);
    }
    const drawn = grid.flat().filter((cell) => cell.ch !== ' ' || cell.bg !== null);
    expect(drawn.length).toBeGreaterThan(0);
  });

  test('an empty roster leaves the strip clear', () => {
    const world = worldWith(roster(), seeded(1), 40);
    const grid = stripCells(testArt, planDrawing(world, STARTER_SHELF), 40);
    expect(grid.flat().every((cell) => cell.ch === ' ' && cell.bg === null)).toBe(true);
  });
});
