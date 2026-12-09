import type {
  ArtManifest,
  RosterId,
  PetKind,
  PetArt,
  Rng,
  Roster,
  World,
  WorldEvent,
} from './types';
import { PET_KINDS } from './types';
import type { RuntimeIO } from './runtime';
import { createWorld, step } from './world';

export const seeded = (seed: number): Rng => {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};

export const testArt: ArtManifest = {
  version: 1,
  pets: Object.fromEntries(
    PET_KINDS.map((kind): [PetKind, PetArt] => [
      kind,
      {
        kind,
        box: { columns: 5, rows: 2 },
        poses: {
          walk: { fps: 4, count: 4 },
          sit: { fps: 2, count: 2 },
          sleep: { fps: 1, count: 2 },
          play: { fps: 4, count: 3 },
        },
      },
    ]),
  ) as ArtManifest['pets'],
};

export const roster = (...pets: [string, PetKind, string][]): Roster => ({
  version: 1,
  hidden: false,
  pets: pets.map(([id, kind, name]) => ({ id: id as RosterId, kind, name })),
});

export const run = (world: World, ms: number, rng: Rng, onTick?: (w: World) => void): World => {
  let w = world;
  const end = w.nowMs + ms;
  while (w.nowMs < end) {
    w = step(w, { type: 'tick', nowMs: w.nowMs + 100 }, rng);
    onTick?.(w);
  }
  return w;
};

export const worldWith = (r: Roster, rng: Rng, columns = 80, nowMs = 0): World =>
  step(createWorld(nowMs, columns), { type: 'roster', roster: r, nowMs } satisfies WorldEvent, rng);

export const fakeIO = (files: Record<string, string> = {}, rng: Rng = seeded(1)) => {
  const contents = new Map(Object.entries(files));
  const mtimes = new Map([...contents.keys()].map((path) => [path, 1]));
  let clock = 1_000;
  let writes = 1;
  let ids = 0;
  const io: RuntimeIO = {
    readText: async (path) => contents.get(path) ?? null,
    writeText: async (path, text) => {
      contents.set(path, text);
      mtimes.set(path, ++writes);
    },
    mtimeMs: async (path) => mtimes.get(path) ?? null,
    now: () => clock,
    rng,
    newId: () => `id${++ids}` as RosterId,
    rosterPath: '/home/.agent-pets/pets.json',
  };
  return {
    io,
    contents,
    advance: (ms: number) => {
      clock += ms;
    },
  };
};
