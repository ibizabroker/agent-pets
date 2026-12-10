import { afterEach, beforeEach, expect, test } from 'bun:test';
import { mkdir, mkdtemp, readdir, readFile, rm, stat, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import {
  createPetRuntime,
  MAX_PACK_BYTES,
  parseLibraryId,
  runPet,
  sharedLibrary,
  SITE_SURFACE,
} from '@agent-pets/core';
import { nodeIO } from '@agent-pets/core/node';
import { libraryHost, type HostEngine } from './libraryHost';

const missing = (call: string) => (err: unknown) => {
  if ((err as NodeJS.ErrnoException).code === 'ENOENT') {
    throw new Error(`agent-pets: $.fs.${call} failed: ENOENT`);
  }
  throw err;
};

const engine: HostEngine = {
  fs: {
    read: async (path) => ({
      base64: (await readFile(path).catch(missing('read'))).toString('base64'),
    }),
    list: async (path) => (await readdir(path).catch(missing('list'))).map((name) => ({ name })),
    stat: async (path) => ({ mtimeMs: (await stat(path).catch(missing('stat'))).mtimeMs }),
  },
  process: {
    run: async (argv, init) => {
      const child = Bun.spawn([...argv], {
        stdin: new TextEncoder().encode(init?.stdin ?? ''),
        stdout: 'pipe',
        stderr: 'ignore',
      });
      const stdout = await new Response(child.stdout).text();
      return { exitCode: await child.exited, stdout, isStdoutTruncated: false };
    },
  },
};

const host = libraryHost(engine);
const everyByte = Uint8Array.from({ length: 1024 }, (_, i) => i % 256);
let dir = '';

beforeEach(async () => {
  dir = await mkdtemp(join(tmpdir(), 'agent-pets-host-'));
});

afterEach(async () => {
  await rm(dir, { recursive: true, force: true });
});

test('a written file reads back byte for byte, in a folder made for it', async () => {
  await host.write(`${dir}/new/deep/sheet.png`, everyByte);
  expect(await host.read(`${dir}/new/deep/sheet.png`)).toEqual(everyByte);
  expect(new Uint8Array(await readFile(`${dir}/new/deep/sheet.png`))).toEqual(everyByte);
});

test('a folder lists its names, and a missing folder lists nothing', async () => {
  await host.write(`${dir}/cat-2/pet.json`, everyByte);
  expect(await host.list(dir)).toEqual(['cat-2']);
  expect(await host.list(`${dir}/nope`)).toEqual([]);
});

test('a folder has a modification time, and a missing path has none', async () => {
  expect(await host.mtimeMs(dir)).toBeGreaterThan(0);
  expect(await host.mtimeMs(`${dir}/nope`)).toBeNull();
});

test('rename moves a folder to a free name', async () => {
  await host.write(`${dir}/staged/pet.json`, everyByte);
  await host.rename(`${dir}/staged`, `${dir}/cat-2`);
  expect(await host.list(dir)).toEqual(['cat-2']);
  expect(await host.read(`${dir}/cat-2/pet.json`)).toEqual(everyByte);
});

test('rename fails on a folder that holds files and leaves both as they were', async () => {
  await host.write(`${dir}/staged/pet.json`, everyByte);
  await host.write(`${dir}/cat-2/pet.json`, new Uint8Array([1]));
  await expect(host.rename(`${dir}/staged`, `${dir}/cat-2`)).rejects.toThrow();
  expect(await host.read(`${dir}/cat-2/pet.json`)).toEqual(new Uint8Array([1]));
  expect(await host.list(`${dir}/cat-2`)).toEqual(['pet.json']);
  expect(await host.read(`${dir}/staged/pet.json`)).toEqual(everyByte);
});

test('remove deletes a folder with its files, and a missing path is not an error', async () => {
  await host.write(`${dir}/cat-2/pet.json`, everyByte);
  await host.remove(`${dir}/cat-2`);
  await host.remove(`${dir}/cat-2`);
  expect(await host.list(dir)).toEqual([]);
});

test('get downloads the bytes of a url', async () => {
  await writeFile(`${dir}/sheet.png`, everyByte);
  expect(await host.get(`file://${dir}/sheet.png`)).toEqual(everyByte);
});

test('get rejects a url that cannot be read', async () => {
  await expect(host.get(`file://${dir}/nope.png`)).rejects.toThrow();
});

test('get rejects a download over the pack size limit', async () => {
  await writeFile(`${dir}/big.png`, new Uint8Array(MAX_PACK_BYTES + 1));
  await expect(host.get(`file://${dir}/big.png`)).rejects.toThrow();
});

test('sha256 is the hex digest', async () => {
  expect(await host.sha256(new TextEncoder().encode('abc'))).toBe(
    'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad',
  );
});

test('the shared store installs, lists and removes a pack through this host', async () => {
  const id = parseLibraryId('cat-2');
  if (id === null) {
    throw new Error('cat-2 is a library id');
  }
  const remote = `${dir}/remote/pets/cat-2`;
  await mkdir(remote, { recursive: true });
  await writeFile(`${remote}/pet.json`, '{"id":"cat-2"}');
  await writeFile(`${remote}/blocks.json`, '{"blocks":1}');
  await writeFile(`${remote}/sheet.png`, everyByte);
  const library = sharedLibrary(host, `${dir}/home`, `file://${dir}/remote/`);

  const files = await library.fetch(id);
  await library.install(id, files);
  const [pack] = await library.installed();
  expect(pack?.pet).toEqual({ id: 'cat-2' });
  expect(pack && library.sheet(pack.sheet)).toEqual(everyByte);
  expect(await readdir(`${dir}/home/.agent-pets/library`)).toEqual(['cat-2']);

  await library.install(id, { ...files, pet: new TextEncoder().encode('{"id":"cat-2","v":2}') });
  expect((await library.installed())[0]?.pet).toEqual({ id: 'cat-2', v: 2 });

  await library.uninstall(id);
  expect(await library.installed()).toEqual([]);
  expect(await readdir(`${dir}/home/.agent-pets/library`)).toEqual([]);
});

const adoptReply = async (over: HostEngine, base: string) => {
  const home = `${dir}/home`;
  const library = sharedLibrary(libraryHost(over), home, base);
  const runtime = createPetRuntime({ ...nodeIO('claude-code', home), library }, SITE_SURFACE);
  await runtime.start();
  return (await runPet(runtime, 'adopt cat-2')).lines;
};

const UNREACHABLE = ["Couldn't reach the library. Try again in a moment."];

test('a library that answers 404 gets the network reply and installs nothing', async () => {
  const server = Bun.serve({ port: 0, fetch: () => new Response('gone', { status: 404 }) });
  try {
    expect(await adoptReply(engine, `http://localhost:${server.port}/`)).toEqual(UNREACHABLE);
  } finally {
    await server.stop(true);
  }
  expect(await host.list(`${dir}/home/.agent-pets/library`)).toEqual([]);
});

test('a surface that cannot run commands gets the network reply', async () => {
  const noProcess: HostEngine = {
    fs: engine.fs,
    process: { run: () => Promise.reject(new Error('$.process.run is not available here')) },
  };
  expect(await adoptReply(noProcess, 'http://localhost:1/')).toEqual(UNREACHABLE);
});
