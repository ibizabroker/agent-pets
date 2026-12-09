import {
  serializeRoster,
  type RosterId,
  type Rng,
  type LibraryIO,
  type Roster,
  type RuntimeIO,
} from '@agent-pets/core';

const ROSTER_PATH = '~/.agent-pets/pets.json';

export const STARTER_ROSTER: Roster = {
  version: 1,
  hidden: false,
  pets: [
    { id: 'mochi' as RosterId, pack: 'cat', name: 'Mochi' },
    { id: 'noodle' as RosterId, pack: 'dog', name: 'Noodle' },
    { id: 'squeaky' as RosterId, pack: 'duck', name: 'Squeaky' },
  ],
};

export type MemoryIOOptions = {
  readonly now?: () => number;
  readonly rng?: Rng;
  readonly roster?: Roster;
  readonly library?: LibraryIO;
};

export const memoryIO = ({
  now = Date.now,
  rng = Math.random,
  roster = STARTER_ROSTER,
  library,
}: MemoryIOOptions = {}): RuntimeIO => {
  const files = new Map([[ROSTER_PATH, serializeRoster(roster)]]);
  const mtimes = new Map([[ROSTER_PATH, 1]]);
  let writes = 1;
  let ids = 0;
  return {
    readText: async (path) => files.get(path) ?? null,
    writeText: async (path, text) => {
      files.set(path, text);
      mtimes.set(path, ++writes);
    },
    mtimeMs: async (path) => mtimes.get(path) ?? null,
    now,
    rng,
    newId: () => `pet${++ids}` as RosterId,
    rosterPath: ROSTER_PATH,
    ...(library && { library }),
  };
};
