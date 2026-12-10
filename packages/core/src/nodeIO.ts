import { createHash } from 'node:crypto';
import { mkdir, readdir, readFile, rename, rm, stat, writeFile } from 'node:fs/promises';
import { homedir } from 'node:os';
import { dirname } from 'node:path';
import { MAX_PACK_BYTES } from './library';
import { rosterPathFor, type Harness, type RuntimeIO } from './runtime';
import {
  LIBRARY_TIMEOUT_MS,
  LIBRARY_URL,
  sharedLibrary,
  type LibraryHost,
  type SharedLibrary,
} from './sharedLibrary';
import type { RosterId } from './types';

const newId = () =>
  `p${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}` as RosterId;

const isMissing = (err: unknown) => (err as NodeJS.ErrnoException).code === 'ENOENT';

const mtimeMs = (path: string) =>
  stat(path).then(
    (info) => info.mtimeMs,
    () => null,
  );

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
  mtimeMs,
  now: Date.now,
  rng: Math.random,
  newId,
  rosterPath: rosterPathFor(home, harness),
});

const download = async (url: string): Promise<Uint8Array> => {
  const response = await fetch(url, { signal: AbortSignal.timeout(LIBRARY_TIMEOUT_MS) });
  if (!response.ok) {
    throw new Error(`could not read ${url}`);
  }
  const declared = Number(response.headers.get('content-length'));
  if (declared > MAX_PACK_BYTES) {
    await response.body?.cancel();
    throw new Error(`${url} is over ${MAX_PACK_BYTES} bytes`);
  }
  const reader = response.body?.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  for (let read = await reader?.read(); read && !read.done; read = await reader?.read()) {
    size += read.value.byteLength;
    if (size > MAX_PACK_BYTES) {
      await reader?.cancel();
      throw new Error(`${url} is over ${MAX_PACK_BYTES} bytes`);
    }
    chunks.push(read.value);
  }
  return Buffer.concat(chunks);
};

export const nodeHost: LibraryHost = {
  get: download,
  read: (path) => readFile(path),
  write: async (path, bytes) => {
    await mkdir(dirname(path), { recursive: true });
    await writeFile(path, bytes);
  },
  list: (dir) =>
    readdir(dir).catch((err) => {
      if (isMissing(err)) {
        return [];
      }
      throw err;
    }),
  mtimeMs,
  rename,
  remove: (path) => rm(path, { recursive: true, force: true }),
  sha256: async (bytes) => createHash('sha256').update(bytes).digest('hex'),
  now: Date.now,
};

export const nodeLibrary = (home = homedir(), base = LIBRARY_URL): SharedLibrary =>
  sharedLibrary(nodeHost, home, base);
