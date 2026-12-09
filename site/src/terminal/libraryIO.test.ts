import { describe, expect, test } from 'bun:test';
import { createPetRuntime, runPet, SITE_SURFACE } from '@agent-pets/core';
import { blankPng, fakeLibrary, sha256 } from '../../../packages/core/src/libraryKit';
import { seeded } from '../../../packages/core/src/testkit';
import { siteLibraryIO } from './libraryIO';
import { memoryIO } from './memoryIO';

const BASE = '/agent-pets/';
const FILE_KEYS = { 'pet.json': 'pet', 'blocks.json': 'blocks', 'sheet.png': 'sheet' } as const;

const setup = () => {
  const published = fakeLibrary();
  const requested: string[] = [];
  const made: string[] = [];
  const revoked: string[] = [];
  let tampered = false;
  const get = async (url: string): Promise<Response> => {
    requested.push(url);
    const path = url.slice(`${BASE}library/`.length);
    if (path === 'index.json') {
      return Response.json(await published.io.index());
    }
    const [, id = '', file = ''] = /^pets\/([^/]+)\/(.+)$/.exec(path) ?? [];
    const key = FILE_KEYS[file as keyof typeof FILE_KEYS];
    const bytes = key ? published.served(id)?.[key] : undefined;
    if (!bytes) {
      return new Response('missing', { status: 404 });
    }
    return new Response(
      new Blob([(tampered && key === 'sheet' ? blankPng(1, 1) : bytes) as BlobPart]),
    );
  };
  const library = siteLibraryIO({
    base: BASE,
    get,
    digest: async (bytes) => Uint8Array.from(Buffer.from(sha256(bytes), 'hex')).buffer,
    makeUrl: () => {
      made.push(`blob:${made.length + 1}`);
      return made.at(-1) ?? '';
    },
    revokeUrl: (url) => revoked.push(url),
  });
  const runtime = createPetRuntime(memoryIO({ library, rng: seeded(4) }), SITE_SURFACE);
  return {
    library,
    runtime,
    requested,
    made,
    revoked,
    tamper: () => {
      tampered = true;
    },
    say: async (text: string) => (await runPet(runtime, text)).lines,
  };
};

describe('siteLibraryIO', () => {
  test('reads the index and a pet from library/ under the site base', async () => {
    const { runtime, requested, say } = setup();
    await runtime.start();
    await runPet(runtime, 'remove Mochi');
    expect(runtime.choices('adopt')).toEqual([]);
    expect((await say('adopt cat-2'))[0]).toMatch(/^cat-2 is installed\. .+ joined the strip\.$/);
    expect(requested).toContain('/agent-pets/library/index.json');
    expect(requested).toContain('/agent-pets/library/pets/cat-2/sheet.png');
    expect(runtime.choices('adopt')).toEqual(['cat-1', 'cat-2', 'cat-3']);
  });

  test('tells a listener once the ids are ready, so a menu can ask again', async () => {
    const { runtime, library } = setup();
    await runtime.start();
    const idsWhenTold = new Promise<readonly string[]>((resolve) => {
      library.onIndexed(() => resolve(runtime.choices('adopt')));
    });
    expect(runtime.choices('adopt')).toEqual([]);
    expect(await idsWhenTold).toEqual(['cat-1', 'cat-2', 'cat-3']);
  });

  test('draws the adopted pet from the kept sheet', async () => {
    const { runtime, say } = setup();
    await runtime.start();
    await runPet(runtime, 'remove Mochi');
    await say('adopt cat-2');
    const pictures = runtime
      .plan()
      .groups.flatMap((group) => group.items.map((item) => item.picture));
    expect(pictures.find((picture) => picture.from === 'sheet')).toMatchObject({
      sheet: 'blob:1',
      width: 100,
      height: 84,
    });
  });

  test('a damaged download installs nothing', async () => {
    const { runtime, made, tamper, say } = setup();
    await runtime.start();
    await runPet(runtime, 'remove Mochi');
    tamper();
    expect((await say('adopt cat-2'))[0]).toContain('cat-2 is damaged');
    expect(made).toEqual([]);
    expect(runtime.choices('unadopt')).toEqual([]);
  });

  test('a pet the library does not have is reported', async () => {
    const { runtime, say } = setup();
    await runtime.start();
    await runPet(runtime, 'remove Mochi');
    expect(await say('adopt cat-9')).toEqual(['No pet cat-9 in the library.']);
  });

  test('unadopt frees the sheet, and a fresh visit starts with the starters only', async () => {
    const { runtime, revoked, say } = setup();
    await runtime.start();
    await runPet(runtime, 'remove Mochi');
    await say('adopt cat-2');
    expect(runtime.choices('unadopt')).toEqual(['cat-2']);
    expect((await say('unadopt cat-2'))[0]).toMatch(/^cat-2 went back to the library\./);
    expect(revoked).toEqual(['blob:1']);
    expect(runtime.choices('unadopt')).toEqual([]);
    const again = setup();
    await again.runtime.start();
    expect(again.runtime.names()).toEqual(['Mochi', 'Noodle']);
  });
});
