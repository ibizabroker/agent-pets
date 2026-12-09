import { describe, expect, test } from 'bun:test';
import { composeGroup, groupOverlaps, placeScene } from './compose';
import { STRIP_ROWS } from './drawing';
import type { Bitmap } from './png';
import { BALL_PATH, IDLE_MS, type RosterId, type World } from './types';
import { createWorld, scene, step } from './world';
import { STARTER_SHELF } from './shelf';
import type { PackId } from './pack';
import { STARTER_POSES, starterOf } from './starters';
import { roster, run, seeded, worldWith } from './testkit';

const three = roster(['a', 'cat', 'Mo'], ['b', 'duck', 'Duck'], ['c', 'crab', 'Cheri']);

describe('roaming', () => {
  test('pets stay in bounds, move, and turn at the edges', () => {
    const rng = seeded(7);
    const start = worldWith(three, rng, 60);
    const seenFacing = new Set<string>();
    const xs = new Set<number>();
    run(start, 120_000, rng, (w) => {
      for (const p of w.pets) {
        expect(p.x).toBeGreaterThanOrEqual(0);
        expect(p.x).toBeLessThanOrEqual(55);
        seenFacing.add(p.facing);
        xs.add(Math.round(p.x));
      }
      for (const p of scene(w).pets) {
        expect(p.column).toBeGreaterThanOrEqual(0);
        expect(p.column + 5).toBeLessThanOrEqual(60);
        expect(Number.isInteger(p.column)).toBe(true);
      }
    });
    expect(seenFacing.size).toBe(2);
    expect(xs.size).toBeGreaterThan(20);
  });

  test('walking speed is about four columns per second', () => {
    const rng = seeded(1);
    let w = worldWith(roster(['a', 'cat', 'Mo']), rng, 200);
    w = {
      ...w,
      pets: w.pets.map((p) => ({
        ...p,
        x: 100,
        facing: 'right',
        activity: { kind: 'walk', untilMs: 10_000 },
      })),
    };
    const after = run(w, 2000, rng);
    expect((after.pets[0]?.x ?? 0) - 100).toBeCloseTo(8, 0);
  });

  test('picks varied activities over time', () => {
    const rng = seeded(11);
    const kinds = new Set<string>();
    run(worldWith(three, rng), 300_000, rng, (w) =>
      w.pets.forEach((p) => kinds.add(p.activity.kind)),
    );
    expect(kinds).toContain('walk');
    expect(kinds).toContain('sit');
    expect(kinds).toContain('nap');
  });
});

describe('sleep', () => {
  test('pets sleep after IDLE_MS and wake on session activity', () => {
    const rng = seeded(2);
    let w = run(worldWith(three, rng), IDLE_MS + 1000, rng);
    expect(w.pets.every((p) => p.activity.kind === 'sleep')).toBe(true);
    expect(scene(w).pets.every((p) => p.pose === 'sleep')).toBe(true);
    w = step(w, { type: 'session-active', nowMs: w.nowMs }, rng);
    expect(w.pets.every((p) => p.activity.kind !== 'sleep')).toBe(true);
    w = run(w, 30_000, rng);
    expect(w.pets.every((p) => p.activity.kind !== 'sleep')).toBe(true);
  });

  test('working pets never doze off', () => {
    const rng = seeded(2);
    let w = worldWith(three, rng);
    w = step(w, { type: 'working', working: true, nowMs: 0 }, rng);
    w = run(w, IDLE_MS * 2, rng);
    expect(w.pets.some((p) => p.activity.kind === 'sleep')).toBe(false);
  });
});

describe('walk direction', () => {
  test('a walk from near the left edge mostly heads right, but not always', () => {
    let right = 0;
    let walks = 0;
    for (let seed = 1; seed <= 400; seed++) {
      const rng = seeded(seed);
      let w = worldWith(roster(['a', 'cat', 'Mo']), rng);
      w = {
        ...w,
        pets: w.pets.map((p) => ({ ...p, x: 10, activity: { kind: 'sit', untilMs: 100 } })),
      };
      w = run(w, 200, rng);
      const pet = w.pets[0];
      if (pet?.activity.kind !== 'walk') {
        continue;
      }
      walks++;
      if (pet.facing === 'right') {
        right++;
      }
    }
    expect(walks).toBeGreaterThan(100);
    expect(right / walks).toBeGreaterThan(0.55);
    expect(right / walks).toBeLessThan(0.75);
  });
});

describe('ball', () => {
  test('a pet catches it, kicks it, and it expires', () => {
    const rng = seeded(5);
    let w = worldWith(three, rng);
    w = step(w, { type: 'throw-ball', nowMs: w.nowMs }, rng);
    expect(w.ball).not.toBeNull();
    expect(w.pets.every((p) => p.activity.kind === 'chase')).toBe(true);
    let maxKicks = 0;
    let sawPlay = false;
    let ballGone = false;
    w = run(w, 30_000, rng, (cur) => {
      maxKicks = Math.max(maxKicks, cur.ball?.kicks ?? 0);
      if (cur.pets.some((p) => p.activity.kind === 'play')) {
        sawPlay = true;
      }
      if (cur.ball) {
        expect(cur.ball.x).toBeGreaterThanOrEqual(0);
        expect(cur.ball.x).toBeLessThanOrEqual(cur.columns);
        expect(cur.ball.height).toBeGreaterThanOrEqual(0);
        expect(cur.nowMs).toBeLessThanOrEqual(15_100);
      } else {
        ballGone = true;
      }
    });
    expect(sawPlay).toBe(true);
    expect(maxKicks).toBeGreaterThanOrEqual(1);
    expect(maxKicks).toBeLessThanOrEqual(8);
    expect(ballGone).toBe(true);
    expect(w.pets.some((p) => p.activity.kind === 'chase')).toBe(false);
  });

  test('three clustered pets share kicks: the ball lasts 5 s, takes at least 4 kicks, then expires', () => {
    for (let seed = 1; seed <= 20; seed++) {
      const rng = seeded(seed);
      let w = worldWith(three, rng);
      w = { ...w, pets: w.pets.map((p, i) => ({ ...p, x: 35 + i })) };
      w = step(w, { type: 'throw-ball', nowMs: w.nowMs }, rng);
      const thrownAt = w.nowMs;
      let goneAtMs: number | null = null;
      let firstKickAtMs: number | null = null;
      let maxKicks = 0;
      w = run(w, 20_000, rng, (cur) => {
        maxKicks = Math.max(maxKicks, cur.ball?.kicks ?? 0);
        if (cur.ball && cur.ball.kicks > 0 && firstKickAtMs === null) {
          firstKickAtMs = cur.nowMs;
        }
        if (!cur.ball && goneAtMs === null) {
          goneAtMs = cur.nowMs - thrownAt;
        }
      });
      expect(goneAtMs).toBeGreaterThanOrEqual(5000);
      expect(goneAtMs! + thrownAt - firstKickAtMs!).toBeGreaterThanOrEqual(5000);
      expect(maxKicks).toBeGreaterThanOrEqual(4);
      expect(w.ball).toBeNull();
    }
  });

  test('a ball thrown at sleeping pets wakes them all and they chase and kick it', () => {
    const rng = seeded(5);
    let w = run(worldWith(three, rng), IDLE_MS + 1000, rng);
    expect(scene(w).pets.every((p) => p.pose === 'sleep')).toBe(true);
    w = step(w, { type: 'throw-ball', nowMs: w.nowMs }, rng);
    const poses = new Set<string>();
    const rows = new Set<number>();
    run(w, 5000, rng, (cur) => {
      const view = scene(cur);
      view.pets.forEach((p) => poses.add(p.pose));
      rows.add(view.ball?.row ?? -1);
    });
    expect(poses).not.toContain('sleep');
    expect(poses).toContain('play');
    expect(rows).toContain(1);
  });

  test('the thrown ball is in the picture from its first frame, entering at either edge', () => {
    const green = [0, 255, 0, 255];
    const bitmapOf = (file: string): Bitmap => {
      const [width, height, rgba] = file === BALL_PATH ? [20, 42, green] : [100, 84, [0, 0, 0, 0]];
      return {
        width,
        height,
        rgba: Uint8Array.from({ length: width * height * 4 }, (_, i) => rgba[i % 4] as number),
      };
    };
    const showsBall = (w: World) =>
      groupOverlaps(placeScene(scene(w))).some((g) => {
        const rows = g.items.length === 1 ? (g.items[0]?.rows ?? STRIP_ROWS) : STRIP_ROWS;
        const { rgba } = composeGroup(g, rows, bitmapOf);
        return rgba.some((v, i) => i % 4 === 1 && v === 255);
      });
    const entered = new Set<number>();
    for (let seed = 1; seed <= 10; seed++) {
      const rng = seeded(seed);
      let w = worldWith(roster(['a', 'cat', 'Mo']), rng);
      w = { ...w, pets: w.pets.map((p) => ({ ...p, x: 38 })) };
      w = step(w, { type: 'throw-ball', nowMs: w.nowMs }, rng);
      entered.add(scene(w).ball?.column ?? -1);
      expect(showsBall(w)).toBe(true);
      w = run(w, 500, rng);
      expect(showsBall(w)).toBe(true);
    }
    expect(entered).toEqual(new Set([0, 79]));
  });

  test('a ball resting against either wall gets kicked back into the strip', () => {
    for (const [wallColumn, petX] of [
      [79, 50],
      [0, 25],
    ] as const) {
      const rng = seeded(3);
      let w = worldWith(roster(['a', 'cat', 'Mo']), rng);
      w = step(w, { type: 'throw-ball', nowMs: w.nowMs }, rng);
      w = {
        ...w,
        ball: w.ball && { ...w.ball, x: wallColumn, vx: 0 },
        pets: w.pets.map((p) => ({ ...p, x: petX })),
      };
      const columns: number[] = [];
      run(w, 6000, rng, (cur) => columns.push(scene(cur).ball?.column ?? -1));
      expect(columns.slice(0, 5)).toEqual(Array(5).fill(wallColumn));
      expect(columns.some((c) => Math.abs(c - wallColumn) > 10)).toBe(true);
    }
  });

  test('scene exposes the ball with a row', () => {
    const rng = seeded(5);
    let w = worldWith(three, rng);
    w = step(w, { type: 'throw-ball', nowMs: w.nowMs }, rng);
    const rows = new Set<number>();
    run(w, 15_000, rng, (cur) => {
      const b = scene(cur).ball;
      if (b) {
        rows.add(b.row);
      }
    });
    expect(rows).toEqual(new Set([0, 1]));
  });
});

describe('roster and visibility', () => {
  test('a rename keeps the same pet', () => {
    const rng = seeded(4);
    let w = worldWith(roster(['a', 'cat', 'Mo']), rng);
    const x = w.pets[0]?.x;
    w = step(
      w,
      {
        type: 'roster',
        roster: roster(['a', 'cat', 'Momo']),
        shelf: STARTER_SHELF,
        nowMs: w.nowMs,
      },
      rng,
    );
    expect(w.pets.length).toBe(1);
    expect(w.pets[0]?.id).toBe('a' as RosterId);
    expect(w.pets[0]?.name).toBe('Momo');
    expect(w.pets[0]?.x).toBe(x);
  });

  test('roster adds, keeps and drops pets', () => {
    const rng = seeded(4);
    let w = worldWith(roster(['a', 'cat', 'Mo'], ['b', 'crab', 'Cheri']), rng);
    const keptX = w.pets[0]?.x;
    w = step(
      w,
      {
        type: 'roster',
        roster: roster(['a', 'cat', 'Mo'], ['c', 'duck', 'Duck']),
        shelf: STARTER_SHELF,
        nowMs: 0,
      },
      rng,
    );
    expect(w.pets.map((p) => p.id)).toEqual(['a', 'c'] as RosterId[]);
    expect(w.pets[0]?.x).toBe(keptX);
  });

  test('a roster pet whose pack is not on the shelf never joins the world', () => {
    const rng = seeded(4);
    const r = roster(['a', 'cat', 'Mo'], ['b', 'duck', 'Duck']);
    const shelf = { packs: new Map([['cat' as PackId, starterOf('cat')]]) };
    const w = step(createWorld(0, 80), { type: 'roster', roster: r, shelf, nowMs: 0 }, rng);
    expect(w.pets.map((p) => p.id)).toEqual(['a' as RosterId]);
    expect(scene(w).pets.map((p) => p.id)).toEqual(['a' as RosterId]);
  });

  test('a new pack object under the same id replaces the pet pack and keeps its position', () => {
    const rng = seeded(4);
    const r = roster(['a', 'cat', 'Mo']);
    const w = worldWith(r, rng);
    const reinstalled = { ...starterOf('cat') };
    const shelf = { packs: new Map([['cat' as PackId, reinstalled]]) };
    const next = step(w, { type: 'roster', roster: r, shelf, nowMs: w.nowMs }, rng);
    expect(next.pets[0]?.pack).toBe(reinstalled);
    expect(next.pets[0]?.pack).not.toBe(w.pets[0]?.pack);
    expect(next.pets[0]?.x).toBe(w.pets[0]?.x);
  });

  test('hidden roster or a narrow terminal hides the strip', () => {
    const rng = seeded(4);
    const r = roster(['a', 'cat', 'Mo']);
    expect(scene(worldWith(r, rng, 39)).pets).toEqual([]);
    expect(scene(worldWith(r, rng, 40)).pets.length).toBe(1);
    const hidden = step(
      worldWith(r, rng),
      { type: 'roster', roster: { ...r, hidden: true }, shelf: STARTER_SHELF, nowMs: 0 },
      rng,
    );
    expect(scene(hidden).pets).toEqual([]);
  });

  test('resize pulls pets back in bounds', () => {
    const rng = seeded(4);
    let w = worldWith(three, rng, 200);
    w = step(w, { type: 'resize', columns: 45 }, rng);
    expect(w.pets.every((p) => p.x <= 40)).toBe(true);
  });

  test('animation frame advances with time and stays in range', () => {
    const rng = seeded(4);
    const w0 = worldWith(roster(['a', 'cat', 'Mo']), rng);
    const w = {
      ...w0,
      pets: w0.pets.map((p) => ({ ...p, activity: { kind: 'sit', untilMs: 1e9 } as const })),
    };
    const frames = new Set<number>();
    run(w, 4000, rng, (cur) => frames.add(scene(cur).pets[0]?.frame ?? -1));
    expect([...frames].sort((a, b) => a - b)).toEqual([
      ...Array(STARTER_POSES.cat.sit.count).keys(),
    ]);
  });
});
