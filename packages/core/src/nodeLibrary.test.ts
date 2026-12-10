import { afterAll, afterEach, describe, expect, test } from 'bun:test';
import { mkdirSync, mkdtempSync, readdirSync, rmSync, utimesSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { PACK_FILE_NAMES, PACK_FILES, type PackBytes } from './library';
import { fakeLibrary, lib, libraryPet, pngOf, sha256 } from './libraryKit';
import { nodeLibrary } from './nodeIO';
import { libraryDirFor } from './sharedLibrary';

const published = fakeLibrary();
const server = Bun.serve({
  port: 0,
  fetch: async (request) => {
    const path = new URL(request.url).pathname;
    if (path === '/index.json') {
      return Response.json(await published.io.index());
    }
    const [, id = '', name = ''] = /^\/pets\/([^/]+)\/([^/]+)$/.exec(path) ?? [];
    const file = PACK_FILES.find((key) => PACK_FILE_NAMES[key] === name);
    const files = published.served(id);
    return files && file ? new Response(files[file]) : new Response('', { status: 404 });
  },
});
const BASE = `http://localhost:${server.port}/`;
const homes: string[] = [];

const freshHome = () => {
  const home = mkdtempSync(join(tmpdir(), 'agent-pets-home-'));
  homes.push(home);
  return home;
};

afterEach(() => {
  for (const home of homes.splice(0)) {
    rmSync(home, { recursive: true, force: true });
  }
});

afterAll(() => server.stop(true));

const tinted = (id: string, version: number): PackBytes => {
  const pet = libraryPet(id, (json) => ({ ...json, version }));
  const { width, height } = pet.sheet;
  return {
    ...pet.files,
    sheet: pngOf(width, height, new Uint8Array(width * height * 4).fill(version)),
  };
};

describe('the shared folder under several agents at once', () => {
  const id = lib('cat-2');

  test('a half-written or stray folder is never read as a pet', async () => {
    const home = freshHome();
    const dir = libraryDirFor(home);
    const { files } = libraryPet('cat-1');
    mkdirSync(join(dir, '.new-abc'), { recursive: true });
    writeFileSync(join(dir, '.new-abc', 'pet.json'), files.pet);
    mkdirSync(join(dir, 'cat-1'));
    writeFileSync(join(dir, 'cat-1', 'pet.json'), files.pet);
    mkdirSync(join(dir, 'Not A Pet'));
    expect(await nodeLibrary(home, BASE).installed()).toEqual([]);
  });

  test('readers only ever see a whole pack while writers swap it', async () => {
    const home = freshHome();
    const versions = [tinted(id, 1), tinted(id, 2)] as const;
    const hashes = versions.map((files) => sha256(files.sheet));
    const writers = [0, 1, 2].map(async (writer) => {
      const library = nodeLibrary(home, BASE);
      for (let round = 0; round < 25; round++) {
        await library.install(id, versions[(writer + round) % 2] as PackBytes).catch(() => {});
        if (writer === 2 && round % 5 === 4) {
          await library.uninstall(id).catch(() => {});
        }
      }
    });
    let seen = 0;
    const reader = async () => {
      const library = nodeLibrary(home, BASE);
      for (let round = 0; round < 150; round++) {
        for (const pack of await library.installed()) {
          const version = (pack.pet as { version: number }).version;
          expect(sha256(library.sheet(pack.sheet) as Uint8Array)).toBe(
            hashes[version - 1] as string,
          );
          seen++;
        }
      }
    };
    await Promise.all([...writers, reader(), reader()]);
    expect(seen).toBeGreaterThan(0);
    const left = readdirSync(libraryDirFor(home)).filter((name) => name !== id);
    expect(left).toEqual([]);
  });

  test('installing the pack that is already there changes nothing', async () => {
    const home = freshHome();
    const library = nodeLibrary(home, BASE);
    await library.install(id, tinted(id, 1));
    const before = await library.stamp();
    await Bun.sleep(5);
    await library.install(id, tinted(id, 1));
    expect(await library.stamp()).toBe(before);
    await library.install(id, tinted(id, 2));
    expect(await library.stamp()).not.toBe(before);
  });

  test('folders a crashed install left behind are cleared later', async () => {
    const home = freshHome();
    const dir = libraryDirFor(home);
    const old = new Date(Date.now() - 60 * 60_000);
    mkdirSync(join(dir, '.new-crashed'), { recursive: true });
    mkdirSync(join(dir, '.old-crashed'));
    mkdirSync(join(dir, '.new-in-flight'));
    utimesSync(join(dir, '.new-crashed'), old, old);
    utimesSync(join(dir, '.old-crashed'), old, old);
    await nodeLibrary(home, BASE).install(id, tinted(id, 1));
    expect(readdirSync(dir).sort()).toEqual(['.new-in-flight', 'cat-2']);
  });

  test('a sheet stays readable until the next read of the folder', async () => {
    const home = freshHome();
    const library = nodeLibrary(home, BASE);
    await library.install(id, tinted(id, 1));
    const [first] = await library.installed();
    await library.uninstall(id);
    expect(await library.installed()).toEqual([]);
    expect(library.sheet(first!.sheet)).not.toBeNull();
    await library.installed();
    expect(library.sheet(first!.sheet)).toBeNull();
  });
});
