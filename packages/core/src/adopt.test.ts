import { describe, expect, test } from 'bun:test';
import { SITE_SURFACE } from './commands';
import { fakeLibrary, lib, libraryPet } from './libraryKit';
import { runPet } from './pet';
import { parseRoster, serializeRoster } from './roster';
import { createPetRuntime, type PetRuntime } from './runtime';
import { fakeIO, roster, seeded } from './testkit';
import { PET_KINDS } from './types';

const ROSTER = '/home/.agent-pets/pets.json';
const mo = roster(['a', 'cat', 'Mo']);

const open = async (start = mo, library = fakeLibrary()) => {
  const { io, contents } = fakeIO({ [ROSTER]: serializeRoster(start) }, seeded(5));
  const reopen = async () => {
    const runtime = createPetRuntime({ ...io, library: library.io }, SITE_SURFACE);
    await runtime.start();
    return runtime;
  };
  const pets = () =>
    parseRoster(JSON.parse(contents.get(ROSTER) ?? 'null')).pets.map((p) => [p.name, p.pack]);
  return { runtime: await reopen(), reopen, library, pets };
};

const drawn = (runtime: PetRuntime) =>
  runtime
    .plan()
    .groups.flatMap((g) => g.items.flatMap((i): string[] => (i.pack ? [i.pack.id] : [])))
    .sort();

const say = async (runtime: PetRuntime, text: string) => {
  const reply = await runPet(runtime, text);
  return [reply.kind, ...reply.lines];
};

describe('the shelf a runtime starts with', () => {
  test('an installed library pet on the roster is drawn from its sheet', async () => {
    const library = fakeLibrary();
    await library.io.install(lib('cat-2'), libraryPet('cat-2').files);
    const { runtime } = await open(
      roster(['a', 'cat', 'Mo'], ['b', lib('cat-2'), 'Socks']),
      library,
    );
    expect(drawn(runtime)).toEqual(['cat', 'cat-2']);
    const socks = runtime.plan().groups.flatMap((g) => g.items.filter((i) => i.id === 'b'))[0];
    expect(socks?.picture).toMatchObject({ from: 'sheet', sheet: 'store/cat-2/sheet.png' });
    expect(socks?.file).toMatch(/^cat-2\/.*@1$/);
  });

  test('an installed pack in a newer format is skipped, and list says so', async () => {
    const library = fakeLibrary();
    const newer = libraryPet('cat-2', (pet) => ({ ...pet, format: 2 })).files;
    await library.io.install(lib('cat-2'), newer);
    const { runtime } = await open(
      roster(['a', 'cat', 'Mo'], ['b', lib('cat-2'), 'Socks']),
      library,
    );
    expect(drawn(runtime)).toEqual(['cat']);
    expect(await say(runtime, 'list')).toEqual([
      'log',
      'Your pets (2 of 3):',
      '🐈 Mo · cat',
      '🐾 Socks · cat-2 (not installed: /pet adopt cat-2)',
      'cat-2 needs a newer agent-pets.',
    ]);
    expect(runtime.choices('add')).toEqual(PET_KINDS);
  });
});
