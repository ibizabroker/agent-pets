import {
  PACK_FILE_NAMES,
  PACK_FILES,
  type InstalledPack,
  type LibraryIO,
  type PackBytes,
  type PackFile,
} from './library';
import { parseLibraryId, type LibraryId, type SheetHandle } from './pack';

export const LIBRARY_URL = 'https://ibizabroker.github.io/agent-pets/library/';
export const LIBRARY_TIMEOUT_MS = 15_000;
const LEFTOVER_MS = 10 * 60_000;
const ATTEMPTS = 3;
const STAMP_FILE = '.stamp';

export const libraryDirFor = (home: string) => `${home}/.agent-pets/library`;

export type LibraryHost = {
  get(url: string): Promise<Uint8Array>;
  read(path: string): Promise<Uint8Array>;
  write(path: string, bytes: Uint8Array): Promise<void>;
  list(dir: string): Promise<readonly string[]>;
  mtimeMs(path: string): Promise<number | null>;
  rename(from: string, to: string): Promise<void>;
  remove(path: string): Promise<void>;
  sha256(bytes: Uint8Array): Promise<string>;
  now(): number;
};

export type SheetBytes = (handle: SheetHandle) => Uint8Array | null;

export type SharedLibrary = LibraryIO & {
  stamp(): Promise<string>;
  sheet: SheetBytes;
};

type Held = { readonly at: string; readonly pack: InstalledPack; readonly sheet: Uint8Array };

const jsonOf = (bytes: Uint8Array): unknown => {
  try {
    return JSON.parse(new TextDecoder().decode(bytes));
  } catch {
    return null;
  }
};

const sameBytes = (a: Uint8Array, b: Uint8Array) =>
  a.byteLength === b.byteLength && a.every((byte, i) => byte === b[i]);

export const sharedLibrary = (
  host: LibraryHost,
  home: string,
  base = LIBRARY_URL,
): SharedLibrary => {
  const dir = libraryDirFor(home);
  const folder = (id: LibraryId) => `${dir}/${id}`;
  const aside = (kind: 'new' | 'old') =>
    `${dir}/.${kind}-${host.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
  let held = new Map<LibraryId, Held>();
  let sheets = new Map<SheetHandle, Uint8Array>();

  const readPack = async (from: string): Promise<PackBytes> => {
    const read = (file: PackFile) => host.read(`${from}/${PACK_FILE_NAMES[file]}`);
    const [pet, blocks, sheet] = await Promise.all([read('pet'), read('blocks'), read('sheet')]);
    return { pet, blocks, sheet };
  };

  const stampOf = (id: LibraryId) =>
    host.read(`${folder(id)}/${STAMP_FILE}`).then(
      (bytes) => new TextDecoder().decode(bytes) || null,
      () => null,
    );

  const ids = async (): Promise<LibraryId[]> =>
    (await host.list(dir))
      .map(parseLibraryId)
      .filter((id) => id !== null)
      .sort();

  const current = async (id: LibraryId): Promise<Held | null> => {
    for (let attempt = 0; attempt < ATTEMPTS; attempt++) {
      const at = await stampOf(id);
      const kept = held.get(id);
      if (at === null || kept?.at === at) {
        return at === null ? null : (kept ?? null);
      }
      const files = await readPack(folder(id)).catch(() => null);
      if (files && (await stampOf(id)) === at) {
        const sheet = `${folder(id)}/${PACK_FILE_NAMES.sheet}#${at}` as SheetHandle;
        const pack = { pet: jsonOf(files.pet), blocks: jsonOf(files.blocks), sheet };
        return { at, pack, sheet: files.sheet };
      }
    }
    return null;
  };

  const retire = async (id: LibraryId) => {
    const old = aside('old');
    for (let attempt = 1; ; attempt++) {
      try {
        await host.rename(folder(id), old);
        return await host.remove(old);
      } catch (err) {
        if ((await host.mtimeMs(folder(id))) === null) {
          return;
        }
        if (attempt === ATTEMPTS) {
          throw err;
        }
      }
    }
  };

  const place = async (staged: string, id: LibraryId) => {
    for (let attempt = 1; ; attempt++) {
      await retire(id);
      try {
        return await host.rename(staged, folder(id));
      } catch (err) {
        if (attempt === ATTEMPTS) {
          throw err;
        }
      }
    }
  };

  const sweep = async () => {
    for (const name of await host.list(dir)) {
      const at = /^\.(new|old)-/.test(name) ? await host.mtimeMs(`${dir}/${name}`) : null;
      if (at !== null && host.now() - at > LEFTOVER_MS) {
        await host.remove(`${dir}/${name}`);
      }
    }
  };

  const isInstalled = async (id: LibraryId, files: PackBytes) => {
    const there = await readPack(folder(id)).catch(() => null);
    return (
      there !== null &&
      (await stampOf(id)) !== null &&
      PACK_FILES.every((file) => sameBytes(there[file], files[file]))
    );
  };

  return {
    index: async () => JSON.parse(new TextDecoder().decode(await host.get(`${base}index.json`))),
    fetch: async (id) => {
      const get = (file: PackFile) => host.get(`${base}pets/${id}/${PACK_FILE_NAMES[file]}`);
      const [pet, blocks, sheet] = await Promise.all([get('pet'), get('blocks'), get('sheet')]);
      return { pet, blocks, sheet };
    },
    sha256: host.sha256,
    stamp: async () => {
      const stamps = (await ids()).map(async (id) => `${id}@${await stampOf(id)}`);
      return (await Promise.all(stamps)).join(' ');
    },
    installed: async () => {
      const found = await Promise.all(
        (await ids()).map(async (id) => [id, await current(id)] as const),
      );
      const next = new Map<LibraryId, Held>();
      for (const [id, entry] of found) {
        if (entry) {
          next.set(id, entry);
        }
      }
      const kept = [...held.values(), ...next.values()];
      sheets = new Map(kept.map((entry) => [entry.pack.sheet, entry.sheet]));
      held = next;
      return [...next.values()].map((entry) => entry.pack);
    },
    sheet: (handle) => sheets.get(handle) ?? null,
    install: async (id, files) => {
      if (await isInstalled(id, files)) {
        return;
      }
      const staged = aside('new');
      try {
        for (const file of PACK_FILES) {
          await host.write(`${staged}/${PACK_FILE_NAMES[file]}`, files[file]);
        }
        await host.write(`${staged}/${STAMP_FILE}`, new TextEncoder().encode(staged));
        await place(staged, id);
      } catch (err) {
        await host.remove(staged).catch(() => {});
        throw err;
      }
      await sweep().catch(() => {});
    },
    uninstall: async (id) => {
      await retire(id);
      await sweep().catch(() => {});
    },
  };
};
