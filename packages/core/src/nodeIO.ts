import { mkdir, readFile, stat, writeFile } from 'node:fs/promises';
import { homedir } from 'node:os';
import { dirname, join } from 'node:path';
import type { RuntimeIO } from './runtime';
import type { PetId } from './types';

const newId = () => `p${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}` as PetId;

const isMissing = (err: unknown) => (err as NodeJS.ErrnoException).code === 'ENOENT';

export const nodeIO = (home = homedir()): RuntimeIO => ({
  readText: (path) =>
    readFile(path, 'utf8').catch((err) => {
      if (isMissing(err)) {
        return null;
      }
      throw err;
    }),
  writeText: async (path, text) => {
    await mkdir(dirname(path), { recursive: true });
    await writeFile(path, text);
  },
  mtimeMs: (path) =>
    stat(path).then(
      (info) => info.mtimeMs,
      () => null,
    ),
  now: Date.now,
  rng: Math.random,
  newId,
  rosterPath: join(home, '.agent-pets', 'pets.json'),
});
