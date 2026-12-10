import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterAll, afterEach, describe, expect, test } from 'bun:test';
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  rmSync,
  utimesSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { SITE_SURFACE } from './commands';
import { MAX_PACK_BYTES, PACK_FILE_NAMES, PACK_FILES, type PackBytes } from './library';
import { fakeLibrary, lib, libraryPet, pngOf, sha256 } from './libraryKit';
import { nodeHost, nodeIO, nodeLibrary } from './nodeIO';
import { runPet } from './pet';
import { pictureLoader } from './pictures';
import { createPetRuntime, type Harness, type PetRuntime } from './runtime';
import { libraryDirFor, sharedLibrary } from './sharedLibrary';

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

const agent = async (harness: Harness, home: string, base = BASE) => {
  const library = nodeLibrary(home, base);
  const runtime = createPetRuntime({ ...nodeIO(harness, home), library }, SITE_SURFACE);
  await runtime.start();
  return runtime;
};

const say = async (runtime: PetRuntime, text: string) => (await runPet(runtime, text)).lines;

const drawn = (runtime: PetRuntime) =>
  runtime.plan().groups.flatMap((g) => g.items.flatMap((i) => (i.pack ? [i.pack.id] : [])));

const pollOnce = async (runtime: PetRuntime) => {
  for (let i = 0; i < 16; i++) {
    await runtime.tick();
  }
};

const tinted = (id: string, version: number, fill = version): PackBytes => {
  const pet = libraryPet(id, (json) => ({ ...json, version }));
  const { width, height } = pet.sheet;
  return {
    ...pet.files,
    sheet: pngOf(width, height, new Uint8Array(width * height * 4).fill(fill)),
  };
};

describe('adopting into the folder every agent shares', () => {
  test('an adopted pet is stored once and the strip draws it', async () => {
    const home = freshHome();
    const kilo = await agent('kilo', home);
    expect(await say(kilo, 'adopt cat-2')).toEqual([expect.stringMatching(/^cat-2 is installed/)]);
    expect(readdirSync(libraryDirFor(home))).toEqual(['cat-2']);
    expect(readdirSync(join(libraryDirFor(home), 'cat-2')).sort()).toEqual(
      ['.stamp', ...Object.values(PACK_FILE_NAMES)].sort(),
    );
    expect(drawn(kilo)).toContain(lib('cat-2'));
  });

  test('adopting again repairs a pet whose stamp is missing or empty', async () => {
    const home = freshHome();
    const kilo = await agent('kilo', home);
    await say(kilo, 'adopt cat-2');
    for (const broken of [null, '']) {
      const stamp = join(libraryDirFor(home), 'cat-2', '.stamp');
      if (broken === null) {
        rmSync(stamp);
      } else {
        writeFileSync(stamp, broken);
      }
      await pollOnce(kilo);
      expect(drawn(kilo)).not.toContain(lib('cat-2'));
      expect(await say(kilo, 'adopt cat-2')).toEqual([
        expect.stringMatching(/^cat-2 is installed/),
      ]);
      expect(drawn(kilo)).toContain(lib('cat-2'));
    }
  });

  test('a mistyped command in one agent lists a pet another agent just adopted', async () => {
    const home = freshHome();
    const claude = await agent('claude-code', home);
    const kilo = await agent('kilo', home);
    await say(kilo, 'adopt cat-2');
    expect(await say(claude, 'frobnicate')).toContain('  Kinds: cat, duck, crab, dog, cat-2');
  });

  test('a pet adopted in one agent can be added in another', async () => {
    const home = freshHome();
    const kilo = await agent('kilo', home);
    const pi = await agent('pi', home);
    await say(kilo, 'adopt cat-2');
    expect(await say(pi, 'add cat-2 Socks')).toEqual(['Socks joined the strip.']);
    expect(drawn(pi)).toContain(lib('cat-2'));
  });

  test('unadopting in one agent takes the pet off every strip', async () => {
    const home = freshHome();
    const kilo = await agent('kilo', home);
    await say(kilo, 'adopt cat-2');
    const pi = await agent('pi', home);
    await say(pi, 'add cat-2 Socks');
    await say(kilo, 'unadopt cat-2');
    expect(existsSync(join(libraryDirFor(home), 'cat-2'))).toBe(false);
    await pollOnce(pi);
    expect(drawn(pi)).not.toContain(lib('cat-2'));
    expect((await say(pi, 'list')).join('\n')).toContain('Socks · cat-2 (not installed');
    await say(kilo, 'adopt cat-2');
    await pollOnce(pi);
    expect(drawn(pi)).toContain(lib('cat-2'));
  });

  test('a pet reinstalled at the same version with new art draws the new art', async () => {
    const home = freshHome();
    const library = nodeLibrary(home, BASE);
    const kilo = createPetRuntime({ ...nodeIO('kilo', home), library }, SITE_SURFACE);
    await kilo.start();
    const load = pictureLoader({ file: () => new Uint8Array(), sheet: library.sheet });
    const redOf = async (fill: number) => {
      await library.install(lib('cat-2'), tinted('cat-2', 1, fill));
      await pollOnce(kilo);
      const item = kilo.plan().groups.flatMap((g) => g.items.filter((i) => i.pack?.id === 'cat-2'));
      return item[0] ? load(item[0]).rgba[0] : null;
    };
    await library.install(lib('cat-2'), tinted('cat-2', 1, 10));
    await pollOnce(kilo);
    await say(kilo, 'add cat-2 Socks');
    expect(await redOf(10)).toBe(10);
    expect(await redOf(20)).toBe(20);
  });

  test('a library that cannot be reached installs nothing', async () => {
    const home = freshHome();
    const kilo = await agent('kilo', home, 'http://localhost:1/');
    expect(await say(kilo, 'adopt cat-2')).toEqual([
      "Couldn't reach the library. Try again in a moment.",
    ]);
    expect(existsSync(libraryDirFor(home))).toBe(false);
  });

  test('a download stops reading once it passes the pack limit', async () => {
    let sent = 0;
    const endless = Bun.serve({
      port: 0,
      fetch: () =>
        new Response(
          new ReadableStream({
            pull: (controller) => {
              sent += 1 << 20;
              controller.enqueue(new Uint8Array(1 << 20));
            },
          }),
        ),
    });
    const library = nodeLibrary(freshHome(), `http://localhost:${endless.port}/`);
    await expect(library.index()).rejects.toThrow(`is over ${MAX_PACK_BYTES} bytes`);
    endless.stop(true);
    expect(sent).toBeLessThan(16 * MAX_PACK_BYTES);
  });

  test('a download that declares a size over the pack limit is refused at once', async () => {
    const stalled = createServer((_, res) => {
      res.writeHead(200, { 'content-length': String(MAX_PACK_BYTES + 1) });
      res.write(new Uint8Array(10));
    });
    await new Promise<void>((done) => stalled.listen(0, '127.0.0.1', done));
    const { port } = stalled.address() as AddressInfo;
    const library = nodeLibrary(freshHome(), `http://localhost:${port}/`);
    const started = Date.now();
    await expect(library.index()).rejects.toThrow(`is over ${MAX_PACK_BYTES} bytes`);
    stalled.closeAllConnections();
    stalled.close();
    expect(Date.now() - started).toBeLessThan(2000);
  });

  test('a pet whose files do not match the index is not installed', async () => {
    const home = freshHome();
    const good = published.served('cat-3') as PackBytes;
    published.serve('cat-3', tinted('cat-3', 1));
    const kilo = await agent('kilo', home);
    expect(await say(kilo, 'adopt cat-3')).toEqual([
      'cat-3 is damaged: sheet.png does not match the library index.',
    ]);
    published.serve('cat-3', good);
    expect(existsSync(libraryDirFor(home))).toBe(false);
  });
});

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
    let writing = true;
    const writers = Promise.all(
      [0, 1, 2].map(async (writer) => {
        const library = nodeLibrary(home, BASE);
        for (let round = 0; round < 25; round++) {
          await library.install(id, versions[(writer + round) % 2] as PackBytes).catch(() => {});
          if (writer === 2 && round % 5 === 4) {
            await library.uninstall(id).catch(() => {});
          }
        }
      }),
    )
      .then(() => nodeLibrary(home, BASE).install(id, versions[0]))
      .finally(() => {
        writing = false;
      });
    let seen = 0;
    const reader = async () => {
      const library = nodeLibrary(home, BASE);
      for (let more = true; more;) {
        more = writing;
        for (const pack of await library.installed()) {
          const version = (pack.pet as { version: number }).version;
          expect(sha256(library.sheet(pack.sheet) as Uint8Array)).toBe(
            hashes[version - 1] as string,
          );
          seen++;
        }
      }
    };
    await Promise.all([writers, reader(), reader()]);
    expect(seen).toBeGreaterThan(0);
    const left = readdirSync(libraryDirFor(home)).filter((name) => name !== id);
    expect(left).toEqual([]);
  });

  test('a swap mid-read is caught where folder times never change', async () => {
    const home = freshHome();
    const writer = nodeLibrary(home, BASE);
    await writer.install(id, tinted(id, 1));
    const petRead = Promise.withResolvers<void>();
    const reader = sharedLibrary(
      {
        ...nodeHost,
        mtimeMs: async (path) => ((await nodeHost.mtimeMs(path)) === null ? null : 0),
        read: async (path) => {
          if (path.endsWith(PACK_FILE_NAMES.sheet)) {
            await petRead.promise;
            await writer.install(id, tinted(id, 2));
          }
          const bytes = await nodeHost.read(path);
          if (path.endsWith(PACK_FILE_NAMES.pet)) {
            petRead.resolve();
          }
          return bytes;
        },
      },
      home,
      BASE,
    );
    const [pack] = await reader.installed();
    const version = (pack!.pet as { version: number }).version;
    expect(sha256(reader.sheet(pack!.sheet) as Uint8Array)).toBe(sha256(tinted(id, version).sheet));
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
