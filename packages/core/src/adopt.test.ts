import { describe, expect, test } from 'bun:test';
import { helpOf, parsePetCommand, SITE_SURFACE, SURFACE, usageOf } from './commands';
import type { PackBytes } from './library';
import { fakeLibrary, lib, libraryPet } from './libraryKit';
import { runPet } from './pet';
import { parseRoster, PET_NAMES, serializeRoster } from './roster';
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

const libraryFiles = (library: ReturnType<typeof fakeLibrary>, id: string): PackBytes => {
  const files = library.served(id);
  if (!files) {
    throw new Error(`${id} is not published`);
  }
  return files;
};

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
    expect(socks?.picture).toMatchObject({ from: 'sheet', sheet: 'store/cat-2/sheet.png#1' });
    expect(socks?.file).toMatch(/^cat-2\/.*@store\/cat-2\/sheet.png#1$/);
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

const joined = (lines: readonly string[]) =>
  /^cat-2 is installed\. (.+) joined the strip\.$/.exec(lines[1] ?? '')?.[1];

describe('/pet adopt', () => {
  test('installs the pet, adds it under a random name and draws it', async () => {
    const { runtime, library, pets } = await open();
    const reply = await say(runtime, 'adopt cat-2');
    const name = joined(reply) as string;
    expect(reply).toEqual(['toast', `cat-2 is installed. ${name} joined the strip.`]);
    expect(PET_NAMES).toContain(name);
    expect([...library.store.keys()]).toEqual(['cat-2']);
    expect(library.store.get('cat-2')).toBe(libraryFiles(library, 'cat-2'));
    expect(pets()).toEqual([
      ['Mo', 'cat'],
      [name, 'cat-2'],
    ]);
    expect(drawn(runtime)).toEqual(['cat', 'cat-2']);
  });

  test('a second adopt changes nothing and adds no second copy', async () => {
    const { runtime, pets } = await open();
    await say(runtime, 'adopt cat-2');
    const before = pets();
    expect(await say(runtime, 'ADOPT Cat-2')).toEqual(['toast', 'cat-2 is up to date.']);
    expect(pets()).toEqual(before);
  });

  test('a new version replaces the pack the pet is drawn from', async () => {
    const { runtime, library, pets } = await open();
    await say(runtime, 'adopt cat-2');
    const before = pets();
    library.publish(
      'cat-2',
      libraryPet('cat-2', (pet) => ({ ...pet, version: 2, emoji: '😺' })),
    );
    expect(await say(runtime, 'adopt cat-2')).toEqual(['toast', 'cat-2 updated to version 2.']);
    expect(pets()).toEqual(before);
    const item = runtime
      .plan()
      .groups.flatMap((g) => g.items.filter((i) => i.pack?.id === 'cat-2'));
    expect(item[0]?.pack).toMatchObject({ version: 2, emoji: '😺' });
    expect(item[0]?.file).toMatch(/@store\/cat-2\/sheet.png#2$/);
  });

  test('a full roster still installs, and add by id works once there is room', async () => {
    const full = roster(['a', 'cat', 'Mo'], ['b', 'dog', 'Rex'], ['c', 'duck', 'Dot']);
    const { runtime, library, pets } = await open(full);
    expect(await say(runtime, 'adopt cat-2')).toEqual([
      'log',
      'cat-2 is installed. Your roster is full: /pet remove <name> to make room, then /pet add cat-2.',
    ]);
    expect(library.store.has('cat-2')).toBe(true);
    await say(runtime, 'remove Dot');
    expect(await say(runtime, 'add cat-2 Socks')).toEqual(['toast', 'Socks joined the strip.']);
    expect(pets().at(-1)).toEqual(['Socks', 'cat-2']);
  });

  test('a starter kind, an unknown id and a word that is no id install nothing', async () => {
    const { runtime, library, pets } = await open();
    expect(await say(runtime, 'adopt cat')).toEqual(['log', 'cat is already yours.']);
    expect(await say(runtime, 'adopt cat-9')).toEqual(['log', 'No pet cat-9 in the library.']);
    expect(await say(runtime, 'adopt ../etc')).toEqual(['log', 'No pet ../etc in the library.']);
    expect(library.store.size).toBe(0);
    expect(library.state.fetches).toBe(0);
    expect(pets()).toEqual([['Mo', 'cat']]);
  });

  test('an unreachable library is reported, and the same command works once it is back', async () => {
    const { runtime, library, pets } = await open();
    library.state.online = false;
    expect(await say(runtime, 'adopt cat-2')).toEqual([
      'log',
      "Couldn't reach the library. Try again in a moment.",
    ]);
    expect(pets()).toEqual([['Mo', 'cat']]);
    library.state.online = true;
    expect((await say(runtime, 'adopt cat-2'))[0]).toBe('toast');
  });

  test('an index in a newer format is reported as unreadable', async () => {
    const { runtime, library } = await open();
    library.state.format = 2;
    expect(await say(runtime, 'adopt cat-2')).toEqual([
      'log',
      "Couldn't read the library's list. It may need a newer agent-pets.",
    ]);
  });

  test('a tampered sheet is rejected and nothing is installed or added', async () => {
    const { runtime, library, pets } = await open();
    const files = libraryFiles(library, 'cat-2');
    const sheet = files.sheet.slice();
    sheet[sheet.length - 20] = (sheet[sheet.length - 20] ?? 0) ^ 1;
    library.serve('cat-2', { ...files, sheet });
    expect(await say(runtime, 'adopt cat-2')).toEqual([
      'log',
      'cat-2 is damaged: sheet.png does not match the library index.',
    ]);
    expect(library.store.size).toBe(0);
    expect(pets()).toEqual([['Mo', 'cat']]);
    expect(drawn(runtime)).toEqual(['cat']);
  });

  test('a pet in a newer format is reported as too new and not installed', async () => {
    const { runtime, library, pets } = await open();
    library.publish(
      'cat-2',
      libraryPet('cat-2', (pet) => ({ ...pet, format: 2 })),
    );
    expect(await say(runtime, 'adopt cat-2')).toEqual(['log', 'cat-2 needs a newer agent-pets.']);
    expect(library.store.size).toBe(0);
    expect(pets()).toEqual([['Mo', 'cat']]);
  });

  test('a crash between the install and the roster write is finished by running it again', async () => {
    const { reopen, library, pets } = await open();
    await library.io.install(lib('cat-2'), libraryFiles(library, 'cat-2'));
    const runtime = await reopen();
    expect(pets()).toEqual([['Mo', 'cat']]);
    const name = joined(await say(runtime, 'adopt cat-2'));
    expect(pets()).toEqual([
      ['Mo', 'cat'],
      [name as string, 'cat-2'],
    ]);
    expect(await say(runtime, 'adopt cat-2')).toEqual(['toast', 'cat-2 is up to date.']);
    expect(pets()).toHaveLength(2);
  });

  test('a pet whose pack went missing comes back when it is adopted again', async () => {
    const { runtime, pets } = await open(roster(['a', 'cat', 'Mo'], ['b', lib('cat-2'), 'Socks']));
    expect(drawn(runtime)).toEqual(['cat']);
    expect(await say(runtime, 'adopt cat-2')).toEqual([
      'toast',
      'cat-2 is installed. Socks came back to the strip.',
    ]);
    expect(pets()).toHaveLength(2);
    expect(drawn(runtime)).toEqual(['cat', 'cat-2']);
  });
});

describe('/pet unadopt', () => {
  test('removes the pack and every pet of it, and a second run says it is not installed', async () => {
    const { runtime, library, pets } = await open();
    const name = joined(await say(runtime, 'adopt cat-2'));
    await say(runtime, 'add cat-2 Mittens');
    expect(await say(runtime, 'unadopt cat-2')).toEqual([
      'toast',
      `cat-2 went back to the library. ${name} and Mittens left the strip.`,
    ]);
    expect(library.store.size).toBe(0);
    expect(pets()).toEqual([['Mo', 'cat']]);
    expect(drawn(runtime)).toEqual(['cat']);
    expect(await say(runtime, 'unadopt cat-2')).toEqual(['log', 'cat-2 is not installed.']);
    expect(pets()).toEqual([['Mo', 'cat']]);
  });

  test('a crash between the uninstall and the roster write is finished by running it again', async () => {
    const { runtime, reopen, library, pets } = await open();
    await say(runtime, 'adopt cat-2');
    await library.io.uninstall(lib('cat-2'));
    const again = await reopen();
    expect(pets()).toHaveLength(2);
    expect((await say(again, 'unadopt cat-2'))[1]).toMatch(
      /^cat-2 went back to the library\. .+ left the strip\.$/,
    );
    expect(pets()).toEqual([['Mo', 'cat']]);
  });

  test('a starter and a word that is no id are answered and change nothing', async () => {
    const { runtime, pets } = await open();
    expect(await say(runtime, 'unadopt cat')).toEqual([
      'log',
      'cat is a starter, not a library pet.',
    ]);
    expect(await say(runtime, 'unadopt nope')).toEqual(['log', 'nope is not installed.']);
    expect(pets()).toEqual([['Mo', 'cat']]);
  });
});

const settle = () => new Promise((resolve) => setTimeout(resolve, 0));

describe('a store that cannot be written', () => {
  const refuse = async () => {
    throw new Error('read-only');
  };

  test('an adopt that installs but cannot read the folder back does not blame writing', async () => {
    const library = fakeLibrary();
    const { runtime, pets } = await open(mo, library);
    library.io.installed = refuse;
    expect(await say(runtime, 'adopt cat-2')).toEqual([
      'log',
      "Saved cat-2, but couldn't read the library folder back. Run /pet adopt cat-2 again in a moment.",
    ]);
    expect(library.store.has('cat-2')).toBe(true);
    expect(pets()).toEqual([['Mo', 'cat']]);
  });

  test('an adopt that cannot install says so and adds no pet', async () => {
    const library = fakeLibrary();
    library.io.install = refuse;
    const { runtime, pets } = await open(mo, library);
    expect(await say(runtime, 'adopt cat-2')).toEqual([
      'log',
      "Couldn't save cat-2 in the library folder. Check that it can be written.",
    ]);
    expect(pets()).toEqual([['Mo', 'cat']]);
  });

  test('an unadopt that cannot remove says so and keeps the pet', async () => {
    const { runtime, library, pets } = await open();
    await say(runtime, 'adopt cat-2');
    library.io.uninstall = refuse;
    expect(await say(runtime, 'unadopt cat-2')).toEqual([
      'log',
      "Couldn't remove cat-2. Try again in a moment.",
    ]);
    expect(pets().map(([, pack]) => pack)).toEqual(['cat', 'cat-2']);
    expect(drawn(runtime)).toEqual(['cat', 'cat-2']);
  });
});

describe('adopted pets in the other commands', () => {
  test('add takes the species or the id, and a bare add draws from the whole shelf', async () => {
    const { runtime, pets } = await open(roster());
    await say(runtime, 'adopt cat-3');
    const packsFrom = async (command: string, times: number) => {
      const packs = new Set<string>();
      for (let i = 0; i < times; i++) {
        await say(runtime, `remove ${pets()[0]?.[0]}`);
        await say(runtime, command);
        packs.add(pets()[0]?.[1] as string);
      }
      return [...packs].sort();
    };
    expect(await packsFrom('add', 80)).toEqual([...PET_KINDS, 'cat-3'].sort());
    expect(await packsFrom('add cat', 30)).toEqual(['cat', 'cat-3']);
    expect(await packsFrom('add cat-3', 5)).toEqual(['cat-3']);
    expect(await say(runtime, 'add frog')).toEqual([
      'log',
      'No kind frog.',
      ...usageOf(SITE_SURFACE, [...PET_KINDS, 'cat-3']).split('\n'),
    ]);
  });

  test('add of an unknown word with twelve adopted ids stays narrow and lists the kinds once', async () => {
    const library = fakeLibrary([]);
    const ids = Array.from({ length: 12 }, (_, i) => `cat-${i + 12}`);
    for (const id of ids) {
      library.publish(
        id,
        libraryPet('cat-2', (pet) => ({ ...pet, id })),
      );
    }
    const { runtime } = await open(mo, library);
    for (const id of ids) {
      await say(runtime, `adopt ${id}`);
    }
    const reply = await say(runtime, 'add frog');
    expect(reply[1]).toBe('No kind frog.');
    expect(reply.filter((line) => line.includes('cat-12'))).toHaveLength(1);
    expect(Math.max(...reply.map((line) => line.length))).toBeLessThanOrEqual(80);
  });

  test('help and usage offer the adopted ids next to the starter kinds', async () => {
    const { runtime } = await open();
    const addRow = async (text: string) =>
      (await say(runtime, text)).find((line) => line.startsWith('/pet add'));
    expect(await addRow('help')).toStartWith('/pet add [cat|duck|crab|dog] [name] ');
    await say(runtime, 'adopt cat-2');
    expect(await addRow('help')).toStartWith('/pet add [kind] [name] ');
    expect(await say(runtime, 'help')).toContain('  Kinds: cat, duck, crab, dog, cat-2');
    expect(await addRow('add frog')).toBe('/pet add [kind] [name]');
    expect(await say(runtime, 'rename')).toContain('  Kinds: cat, duck, crab, dog, cat-2');
  });

  test('add of a library id answers at once and points to adopt once the index says the library has it', async () => {
    const { runtime } = await open();
    expect(await say(runtime, 'add cat-2 Mittens')).toEqual([
      'log',
      'cat-2 is not installed. If it is a library pet, /pet adopt cat-2 brings it in.',
    ]);
    await Bun.sleep(10);
    expect(await say(runtime, 'add cat-2 Mittens')).toEqual([
      'log',
      'cat-2 is not installed. /pet adopt cat-2 brings it in.',
    ]);
  });

  test('add of a library id the library cannot be asked about hedges', async () => {
    const library = fakeLibrary();
    const { runtime } = await open(mo, library);
    library.state.online = false;
    expect(await say(runtime, 'add cat-2 Mittens')).toEqual([
      'log',
      'cat-2 is not installed. If it is a library pet, /pet adopt cat-2 brings it in.',
    ]);
  });

  test('add of a pet published after the index was first read points to adopt after a refresh', async () => {
    const library = fakeLibrary(['cat-1', 'cat-2']);
    const { runtime } = await open(mo, library);
    runtime.choices('adopt');
    await Bun.sleep(10);
    library.publish('cat-3');
    expect(await say(runtime, 'add cat-3')).toEqual([
      'log',
      'cat-3 is not installed. If it is a library pet, /pet adopt cat-3 brings it in.',
    ]);
    await Bun.sleep(10);
    expect(await say(runtime, 'add cat-3')).toEqual([
      'log',
      'cat-3 is not installed. /pet adopt cat-3 brings it in.',
    ]);
  });

  test('repeated adds while the index is slow ask the library once', async () => {
    const library = fakeLibrary();
    let calls = 0;
    const index = () => {
      calls++;
      return new Promise<never>(() => {});
    };
    const { runtime } = await open(mo, { ...library, io: { ...library.io, index } });
    for (let i = 0; i < 5; i++) {
      await runPet(runtime, 'add cat-2');
    }
    expect(calls).toBe(1);
  });

  test('add of a library id the library lacks never promises it', async () => {
    const { runtime } = await open();
    runtime.choices('adopt');
    await Bun.sleep(10);
    expect(await say(runtime, 'add zebra-9')).toEqual([
      'log',
      'zebra-9 is not installed. If it is a library pet, /pet adopt zebra-9 brings it in.',
    ]);
  });

  test('add of an installed pack the shelf skipped says it needs a newer agent-pets', async () => {
    const library = fakeLibrary();
    await library.io.install(
      lib('cat-3'),
      libraryPet('cat-3', (j) => ({ ...j, format: 99 })).files,
    );
    const { runtime } = await open(mo, library);
    expect(await say(runtime, 'add cat-3')).toEqual(['log', 'cat-3 needs a newer agent-pets.']);
  });

  test('add of an installed pack the shelf found damaged says how to reinstall it', async () => {
    const library = fakeLibrary();
    const broken = libraryPet('cat-3');
    await library.io.install(lib('cat-3'), {
      ...broken.files,
      pet: new TextEncoder().encode('{"id":"cat-3"}'),
    });
    const { runtime } = await open(mo, library);
    const reply = await say(runtime, 'add cat-3');
    expect(reply[1]).toStartWith('cat-3 is damaged: ');
    expect(reply[1]).toEndWith(' /pet adopt cat-3 reinstalls it.');
    expect((await say(runtime, 'list')).at(-1)).toEndWith(' /pet adopt cat-3 reinstalls it.');
  });

  test('a roster full of pets that are not installed names them and how to make room', async () => {
    const away = roster(
      ['a', 'cat', 'Mo'],
      ['f', lib('frog-1'), 'Pip'],
      ['g', lib('frog-2'), 'Hop'],
    );
    const { runtime } = await open(away);
    expect(await say(runtime, 'add duck')).toEqual([
      'log',
      'You already have 3 pets. Pip and Hop are not installed, so /pet remove Pip makes room.',
    ]);
  });

  test('list shows an adopted pet with its own emoji and its id', async () => {
    const { runtime } = await open(roster(['a', 'cat', 'Mo'], ['f', lib('frog-1'), 'Pip']));
    const name = joined(await say(runtime, 'adopt cat-2'));
    expect(await say(runtime, 'list')).toEqual([
      'log',
      'Your pets (3 of 3):',
      '🐈 Mo · cat',
      '🐾 Pip · frog-1 (not installed: /pet adopt frog-1)',
      `🐱 ${name} · cat-2`,
    ]);
  });

  test('choices offer library ids to adopt, and installed ids to unadopt and add', async () => {
    const { runtime } = await open();
    expect(runtime.choices('adopt')).toEqual([]);
    await runtime.tick();
    expect(runtime.choices('adopt')).toEqual(['cat-1', 'cat-2', 'cat-3']);
    expect(runtime.choices('unadopt')).toEqual([]);
    await say(runtime, 'adopt cat-2');
    expect(runtime.choices('unadopt')).toEqual(['cat-2']);
    expect(runtime.choices('add')).toEqual([...PET_KINDS, 'cat-2']);
  });

  test('adopt choices retry after a failed fetch and keep a successful one', async () => {
    const { runtime, library } = await open();
    library.state.online = false;
    expect(runtime.choices('adopt')).toEqual([]);
    await settle();
    library.state.online = true;
    expect(runtime.choices('adopt')).toEqual([]);
    await settle();
    expect(runtime.choices('adopt')).toEqual(['cat-1', 'cat-2', 'cat-3']);
    library.state.online = false;
    await settle();
    expect(runtime.choices('adopt')).toEqual(['cat-1', 'cat-2', 'cat-3']);
  });

  test('a typed id is cut short when a reply echoes it', async () => {
    const { runtime } = await open();
    const long = 'x'.repeat(100);
    expect(await say(runtime, `adopt ${long}`)).toEqual([
      'log',
      `No pet ${'x'.repeat(40)}... in the library.`,
    ]);
    expect(await say(runtime, `unadopt ${long}`)).toEqual([
      'log',
      `${'x'.repeat(40)}... is not installed.`,
    ]);
  });
});

describe('where adopt is offered', () => {
  test('the site surface lists adopt and unadopt in help and usage, and asks for one id', () => {
    expect(helpOf(SITE_SURFACE).join('\n')).toContain('/pet adopt <id>');
    expect(usageOf(SITE_SURFACE)).toContain('/pet unadopt <id>');
    expect(parsePetCommand('adopt', SITE_SURFACE)).toEqual({ error: 'Usage: /pet adopt <id>' });
    expect(parsePetCommand('unadopt a b', SITE_SURFACE)).toEqual({
      error: 'Usage: /pet unadopt <id>',
    });
    expect(parsePetCommand('unadopt Cat-2', SITE_SURFACE)).toEqual({
      type: 'unadopt',
      what: 'cat-2',
    });
  });

  test('a harness neither parses nor lists them, and offers no choices', async () => {
    for (const verb of ['adopt', 'unadopt']) {
      expect(parsePetCommand(`${verb} cat-2`)).toEqual({ error: `Unknown command "${verb}".` });
      expect(parsePetCommand(`${verb} cat-2`, SURFACE)).toEqual({
        error: `Unknown command "${verb}".`,
      });
    }
    expect(usageOf(SURFACE)).not.toContain('adopt');
    const { io } = fakeIO({ [ROSTER]: serializeRoster(mo) });
    const harness = createPetRuntime(io, SURFACE);
    await harness.start();
    const reply = await say(harness, 'adopt cat-2');
    expect(reply.slice(0, 2)).toEqual(['log', 'Unknown command "adopt".']);
    expect(reply.join('\n')).not.toContain('/pet adopt');
    expect(harness.choices('adopt')).toEqual([]);
    expect(harness.choices('unadopt')).toEqual([]);
  });
});
