import { mkdir, readFile, stat, writeFile } from 'node:fs/promises';
import { homedir } from 'node:os';
import { dirname } from 'node:path';
import { rosterPathFor, type Harness, type RuntimeIO } from './runtime';
import type { RosterId } from './types';

const newId = () =>
  `p${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}` as RosterId;

const isMissing = (err: unknown) => (err as NodeJS.ErrnoException).code === 'ENOENT';

export const nodeIO = (harness: Harness, home = homedir()): RuntimeIO => ({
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
  rosterPath: rosterPathFor(home, harness),
});
