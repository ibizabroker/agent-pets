import type { ArtManifest, PetId, PetKind, PetArt, Rng, Roster, World, WorldEvent } from "./types";
import { PET_KINDS } from "./types";
import { createWorld, step } from "./world";

/** mulberry32: small, seedable, good enough for tests. */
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

const species = { mochi: "cat", squeaky: "duck", cherry: "crab" } as const;

export const testArt: ArtManifest = {
  version: 1,
  pets: Object.fromEntries(
    PET_KINDS.map((kind): [PetKind, PetArt] => [
      kind,
      {
        kind,
        species: species[kind],
        displayName: kind,
        emoji: "?",
        box: { columns: 5, rows: 2 },
        poses: {
          walk: { fps: 4, count: 4 },
          sit: { fps: 2, count: 2 },
          sleep: { fps: 1, count: 2 },
          play: { fps: 4, count: 3 },
        },
      },
    ]),
  ) as ArtManifest["pets"],
};

export const roster = (...pets: [string, PetKind, string][]): Roster => ({
  version: 1,
  hidden: false,
  pets: pets.map(([id, kind, name]) => ({ id: id as PetId, kind, name })),
});

/** Runs the world forward in 100 ms ticks. */
export const run = (world: World, ms: number, rng: Rng, onTick?: (w: World) => void): World => {
  let w = world;
  const end = w.nowMs + ms;
  while (w.nowMs < end) {
    w = step(w, { type: "tick", nowMs: w.nowMs + 100 }, rng);
    onTick?.(w);
  }
  return w;
};

export const worldWith = (r: Roster, rng: Rng, columns = 80, nowMs = 0): World =>
  step(createWorld(nowMs, columns), { type: "roster", roster: r, nowMs } satisfies WorldEvent, rng);
