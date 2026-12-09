import { describe, expect, test } from 'bun:test';
import {
  applyAdoption,
  applyCommand,
  applyUnadoption,
  EMPTY_ROSTER,
  firstRunRoster,
  parseRoster,
  PET_NAMES,
  randomName,
  serializeRoster,
} from './roster';
import { MAX_NAME_LENGTH, SITE_SURFACE, SURFACE, type CommandSurface } from './commands';
import type { LibraryId, PackId } from './pack';
import { MAX_PETS, PET_KINDS, type RosterId, type PetKind, type Roster } from './types';
import { STARTER_SHELF } from './shelf';
import { roster, seeded } from './testkit';

let n = 0;
const newId = () => `id${++n}` as RosterId;

describe('parseRoster', () => {
  test('round-trips through serialize', () => {
    const r = roster(['a', 'cat', 'Mo'], ['b', 'crab', 'Cheri']);
    expect(parseRoster(JSON.parse(serializeRoster(r)))).toEqual(r);
  });

  test('garbage becomes an empty roster', () => {
    for (const bad of [null, 5, 'x', [], { pets: 3 }, { pets: [{ id: 1 }] }]) {
      expect(parseRoster(bad).pets).toEqual([]);
    }
  });

  test('drops bad entries, duplicate names and overflow', () => {
    const parsed = parseRoster({
      hidden: true,
      pets: [
        { id: '1', kind: 'cat', name: 'A' },
        { id: '2', kind: 'fox', name: 'B' },
        { id: '3', kind: 'duck', name: 'a' },
        { id: '4', kind: 'crab', name: 'C' },
        { id: '5', kind: 'crab', name: 'D' },
        { id: '6', kind: 'crab', name: 'E' },
      ],
    });
    expect(parsed.hidden).toBe(true);
    expect(parsed.pets.map((p) => p.name)).toEqual(['A', 'C', 'D']);
    expect(parsed.pets.length).toBeLessThanOrEqual(MAX_PETS);
  });
});

describe('applyCommand', () => {
  const rng = seeded(1);

  test('add adds a pet with the given or a random unique name', () => {
    const named = applyCommand(
      EMPTY_ROSTER,
      { type: 'add', from: ['duck'], name: 'Quackers' },
      STARTER_SHELF,
      newId,
      rng,
      SURFACE,
    );
    expect(named.roster.pets[0]).toMatchObject({ pack: 'duck', name: 'Quackers' });
    let r: Roster = EMPTY_ROSTER;
    for (let i = 0; i < MAX_PETS; i++) {
      r = applyCommand(
        r,
        { type: 'add', from: ['cat'], name: null },
        STARTER_SHELF,
        newId,
        rng,
        SURFACE,
      ).roster;
    }
    expect(new Set(r.pets.map((p) => p.name.toLowerCase())).size).toBe(MAX_PETS);
  });

  test('add without a kind picks a random kind, and every kind comes up', () => {
    const kinds = new Set<string>();
    for (let seed = 1; seed <= 30; seed++) {
      const { roster } = applyCommand(
        EMPTY_ROSTER,
        { type: 'add', from: PET_KINDS, name: null },
        STARTER_SHELF,
        newId,
        seeded(seed),
        SURFACE,
      );
      expect(roster.pets.length).toBe(1);
      kinds.add(roster.pets[0]!.pack);
    }
    expect([...kinds].sort()).toEqual([...PET_KINDS].sort());
  });

  test('add without a name draws a free name from PET_NAMES', () => {
    let r: Roster = EMPTY_ROSTER;
    for (let i = 0; i < MAX_PETS; i++) {
      r = applyCommand(
        r,
        { type: 'add', from: ['cat'], name: null },
        STARTER_SHELF,
        newId,
        rng,
        SURFACE,
      ).roster;
    }
    for (const p of r.pets) {
      expect(PET_NAMES).toContain(p.name);
    }
    expect(new Set(r.pets.map((p) => p.name)).size).toBe(MAX_PETS);
  });

  test('add skips taken names, then falls back to numbered ones when all are taken', () => {
    const [first, ...rest] = PET_NAMES as [string, ...string[]];
    const almost = roster(['a', 'cat', first], ['b', 'cat', rest[0] as string]);
    const taken = new Set([first.toLowerCase(), (rest[0] as string).toLowerCase()]);
    for (let seed = 0; seed < 20; seed++) {
      const added = applyCommand(
        almost,
        { type: 'add', from: ['duck'], name: null },
        STARTER_SHELF,
        newId,
        seeded(seed),
        SURFACE,
      ).roster.pets[2]!;
      expect(taken.has(added.name.toLowerCase())).toBe(false);
      expect(PET_NAMES).toContain(added.name);
    }
    const everyName: Roster = {
      ...EMPTY_ROSTER,
      pets: PET_NAMES.map((name, i) => ({ id: `n${i}` as RosterId, pack: 'cat', name })),
    };
    expect(randomName(everyName, rng)).toMatch(/^\S+ 2$/);
  });

  test('enforces MAX_PETS and unique names case-insensitively', () => {
    let r = roster(['a', 'cat', 'Mo'], ['b', 'crab', 'Cheri'], ['c', 'duck', 'Duck']);
    const full = applyCommand(
      r,
      { type: 'add', from: ['cat'], name: null },
      STARTER_SHELF,
      newId,
      rng,
      SURFACE,
    );
    expect(full.roster).toBe(r);
    r = roster(['a', 'cat', 'Mo']);
    const dup = applyCommand(
      r,
      { type: 'add', from: ['crab'], name: 'mo' },
      STARTER_SHELF,
      newId,
      rng,
      SURFACE,
    );
    expect(dup.roster.pets.length).toBe(1);
    expect(dup.reply.lines.join()).toContain('already');
  });

  test('rename and remove look names up case-insensitively', () => {
    const r = roster(['a', 'cat', 'Mo'], ['b', 'crab', 'Cheri']);
    const renamed = applyCommand(
      r,
      { type: 'rename', name: 'MO', newName: 'Moo' },
      STARTER_SHELF,
      newId,
      rng,
      SURFACE,
    );
    expect(renamed.roster.pets.map((p) => p.name)).toEqual(['Moo', 'Cheri']);
    expect(renamed.roster.pets[0]?.id).toBe('a' as RosterId);
    expect(
      applyCommand(
        r,
        { type: 'rename', name: 'Mo', newName: 'cheri' },
        STARTER_SHELF,
        newId,
        rng,
        SURFACE,
      ).roster,
    ).toBe(r);
    expect(
      applyCommand(
        r,
        { type: 'remove', name: 'cheri' },
        STARTER_SHELF,
        newId,
        rng,
        SURFACE,
      ).roster.pets.map((p) => p.name),
    ).toEqual(['Mo']);
    const missing = applyCommand(
      r,
      { type: 'remove', name: 'nobody' },
      STARTER_SHELF,
      newId,
      rng,
      SURFACE,
    ).reply;
    expect(missing.kind).toBe('log');
    expect(missing.lines).toEqual(['No pet named nobody.', 'Your pets: Mo, Cheri.']);
  });

  test('hide, show and list', () => {
    const r = roster(['a', 'cat', 'Mo']);
    const hidden = applyCommand(r, { type: 'hide' }, STARTER_SHELF, newId, rng, SURFACE).roster;
    expect(hidden.hidden).toBe(true);
    expect(
      applyCommand(hidden, { type: 'show' }, STARTER_SHELF, newId, rng, SURFACE).roster.hidden,
    ).toBe(false);
    expect(applyCommand(r, { type: 'list' }, STARTER_SHELF, newId, rng, SURFACE).reply).toEqual({
      kind: 'log',
      lines: ['Your pets (1 of 3):', '🐈 Mo · cat'],
    });
  });
});

describe('library pets in the roster', () => {
  const frog = { id: 'f1', kind: 'frog-1', name: 'Pip' };

  test('an entry whose kind is a library id survives parse and serialize', () => {
    const parsed = parseRoster({ version: 1, hidden: false, pets: [frog] });
    expect(parsed.pets).toEqual([{ id: 'f1' as RosterId, pack: 'frog-1' as PackId, name: 'Pip' }]);
    expect(JSON.parse(serializeRoster(parsed)).pets).toEqual([frog]);
  });

  test('a kind that is neither a starter, a legacy kind nor a library id is dropped', () => {
    const parsed = parseRoster({
      pets: [
        { id: '1', kind: 'dragon', name: 'A' },
        { id: '2', kind: 'frog-', name: 'B' },
        { id: '3', kind: 'frog-0', name: 'C' },
        { id: '4', kind: 'constructor', name: 'D' },
        { id: '5', kind: 7, name: 'E' },
      ],
    });
    expect(parsed.pets).toEqual([]);
  });

  test('add, rename and remove of other pets keep the library entry', () => {
    const start = parseRoster({ pets: [frog, { id: 'c1', kind: 'cat', name: 'Mo' }] });
    const rng = seeded(1);
    const added = applyCommand(
      start,
      { type: 'add', from: ['duck'], name: 'Qua' },
      STARTER_SHELF,
      newId,
      rng,
      SURFACE,
    );
    const renamed = applyCommand(
      added.roster,
      { type: 'rename', name: 'Mo', newName: 'Moo' },
      STARTER_SHELF,
      newId,
      rng,
      SURFACE,
    );
    const removed = applyCommand(
      renamed.roster,
      { type: 'remove', name: 'Qua' },
      STARTER_SHELF,
      newId,
      rng,
      SURFACE,
    );
    expect(JSON.parse(serializeRoster(removed.roster)).pets).toEqual([
      frog,
      { id: 'c1', kind: 'cat', name: 'Moo' },
    ]);
  });

  test('list marks a pet whose pack is not installed and keeps starter rows as they were', () => {
    const start = parseRoster({ pets: [frog, { id: 'c1', kind: 'cat', name: 'Mo' }] });
    const list = (surface: CommandSurface = SURFACE) =>
      applyCommand(start, { type: 'list' }, STARTER_SHELF, newId, seeded(1), surface).reply.lines;
    expect(list()).toEqual([
      'Your pets (2 of 3):',
      '🐾 Pip · frog-1 (not installed)',
      '🐈 Mo · cat',
    ]);
    expect(list(SITE_SURFACE)[1]).toBe('🐾 Pip · frog-1 (not installed: /pet adopt frog-1)');
  });
});

test('PET_NAMES holds exactly 50 unique names that fit the name limit', () => {
  expect(PET_NAMES.length).toBe(50);
  expect(new Set(PET_NAMES.map((n) => n.toLowerCase())).size).toBe(50);
  for (const n of PET_NAMES) {
    expect(n.length).toBeLessThanOrEqual(MAX_NAME_LENGTH);
  }
});

test('first run gives exactly one pet of a random kind with a name from PET_NAMES', () => {
  const kinds = new Set<string>();
  for (let seed = 0; seed < 30; seed++) {
    const r = firstRunRoster(newId, seeded(seed));
    expect(r.pets.length).toBe(1);
    expect(PET_KINDS).toContain(r.pets[0]?.pack as PetKind);
    expect(PET_NAMES).toContain(r.pets[0]?.name as string);
    expect(r.hidden).toBe(false);
    kinds.add(r.pets[0]!.pack);
  }
  expect(kinds.size).toBe(PET_KINDS.length);
});

test('an old-format roster keeps its names and ids and moves to the new kinds', () => {
  const old = {
    version: 1,
    hidden: true,
    pets: [
      { id: 'p1', kind: 'mochi', name: 'Mochi' },
      { id: 'p2', kind: 'squeaky', name: 'Squeaky' },
      { id: 'p3', kind: 'cherry', name: 'Cherry' },
    ],
  };
  const parsed = parseRoster(old);
  expect(parsed.hidden).toBe(true);
  expect(parsed.pets.map((p) => [p.id, p.pack, p.name])).toEqual([
    ['p1', 'cat', 'Mochi'],
    ['p2', 'duck', 'Squeaky'],
    ['p3', 'crab', 'Cherry'],
  ]);
  expect(serializeRoster(parsed)).not.toMatch(/mochi"|squeaky"|cherry"/);
});

describe('applyAdoption', () => {
  const cat2 = 'cat-2' as LibraryId;
  const installed = (was: number | null, now: number) =>
    ({ outcome: 'installed', id: cat2, was, now }) as const;
  const adopt = (start: Roster, was: number | null, now = 1) =>
    applyAdoption(start, installed(was, now), newId, seeded(2));

  test('a new pet joins under a random free name', () => {
    const { roster: next, reply } = adopt(roster(['a', 'cat', 'Mo']), null);
    const name = next.pets[1]?.name as string;
    expect(next.pets[1]).toMatchObject({ pack: 'cat-2' });
    expect(PET_NAMES).toContain(name);
    expect(reply).toEqual({
      kind: 'toast',
      lines: [`cat-2 is installed. ${name} joined the strip.`],
    });
  });

  test('a pack already installed but with no pet here still adds one', () => {
    expect(adopt(roster(['a', 'cat', 'Mo']), 1).roster.pets).toHaveLength(2);
  });

  test('a pet already here is never doubled: up to date, updated or back', () => {
    const start = roster(['a', 'cat', 'Mo'], ['b', cat2, 'Socks'], ['c', cat2, 'Mittens']);
    const lines = (was: number | null, now: number) => {
      const result = adopt(start, was, now);
      expect(result.roster).toBe(start);
      return result.reply.lines;
    };
    expect(lines(1, 1)).toEqual(['cat-2 is up to date.']);
    expect(lines(1, 2)).toEqual(['cat-2 updated to version 2.']);
    expect(lines(null, 1)).toEqual([
      'cat-2 is installed. Socks and Mittens came back to the strip.',
    ]);
  });

  test('a full roster keeps its pets and says how to make room', () => {
    const start = roster(['a', 'cat', 'Mo'], ['b', 'dog', 'Rex'], ['c', 'duck', 'Dot']);
    const { roster: next, reply } = adopt(start, null);
    expect(next).toBe(start);
    expect(reply).toEqual({
      kind: 'log',
      lines: [
        'cat-2 is installed. Your roster is full: /pet remove <name> to make room, then /pet add cat-2.',
      ],
    });
  });
});

describe('applyUnadoption', () => {
  const cat2 = 'cat-2' as LibraryId;
  const start = roster(['a', cat2, 'Socks'], ['b', 'cat', 'Mo'], ['c', cat2, 'Mittens']);

  test('every pet of the pack leaves, and the others stay', () => {
    const returned = { outcome: 'returned', id: cat2, installed: true } as const;
    const { roster: next, reply } = applyUnadoption(start, returned);
    expect(next.pets.map((p) => p.name)).toEqual(['Mo']);
    expect(reply).toEqual({
      kind: 'toast',
      lines: ['cat-2 went back to the library. Socks and Mittens left the strip.'],
    });
  });

  test('pets left behind by an interrupted unadopt still leave', () => {
    const returned = { outcome: 'returned', id: cat2, installed: false } as const;
    expect(applyUnadoption(start, returned).roster.pets.map((p) => p.name)).toEqual(['Mo']);
  });

  test('a pack with no pets here goes back quietly, and one not installed says so', () => {
    const none = roster(['b', 'cat', 'Mo']);
    const reply = (installed: boolean) =>
      applyUnadoption(none, { outcome: 'returned', id: cat2, installed }).reply;
    expect(reply(true)).toEqual({ kind: 'toast', lines: ['cat-2 went back to the library.'] });
    expect(reply(false)).toEqual({ kind: 'log', lines: ['cat-2 is not installed.'] });
  });
});
