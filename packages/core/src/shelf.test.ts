import { describe, expect, test } from 'bun:test';
import type { LibraryId, Pack, Species } from './pack';
import { applyCommand, EMPTY_ROSTER } from './roster';
import { addChoices, resolveAdd, STARTER_SHELF, type PackChoice, type Shelf } from './shelf';
import { starterOf } from './starters';
import { seeded } from './testkit';
import { PET_KINDS, type RosterId } from './types';

const lib = (id: string) => id as LibraryId;

const libraryPack = (id: string, species: string): Pack => ({
  ...starterOf('cat'),
  id: lib(id),
  species: species as Species,
  name: id,
});

const SHELF: Shelf = {
  packs: new Map(
    [...STARTER_SHELF.packs.values(), libraryPack('cat-2', 'cat'), libraryPack('fox-1', 'fox')].map(
      (pack) => [pack.id, pack],
    ),
  ),
};

const counting = () => {
  const inner = seeded(3);
  let draws = 0;
  return { rng: () => (draws++, inner()), draws: () => draws };
};

describe('resolveAdd', () => {
  test('a starter kind gives its species, starter first', () => {
    expect(resolveAdd(STARTER_SHELF, 'duck')).toEqual(['duck']);
    expect(resolveAdd(SHELF, 'cat')).toEqual(['cat', lib('cat-2')]);
  });

  test('a library id gives just that pack, and a species without a starter gives its packs', () => {
    expect(resolveAdd(SHELF, 'cat-2')).toEqual([lib('cat-2')]);
    expect(resolveAdd(SHELF, 'fox')).toEqual([lib('fox-1')]);
  });

  test('bare add gives the whole shelf, starters first', () => {
    expect(resolveAdd(STARTER_SHELF, null)).toEqual(PET_KINDS);
    expect(resolveAdd(SHELF, null)).toEqual([...PET_KINDS, lib('cat-2'), lib('fox-1')]);
  });

  test('a word the shelf does not hold gives nothing', () => {
    expect(resolveAdd(STARTER_SHELF, 'fox')).toBeNull();
    expect(resolveAdd(STARTER_SHELF, 'cat-2')).toBeNull();
  });
});

describe('addChoices', () => {
  test('lists species, then installed library ids', () => {
    expect(addChoices(STARTER_SHELF)).toEqual(PET_KINDS);
    expect(addChoices(SHELF)).toEqual([...PET_KINDS, 'fox', 'cat-2', 'fox-1']);
  });
});

describe('adding from the shelf', () => {
  const add = (from: PackChoice, draws: ReturnType<typeof counting>) =>
    applyCommand(
      EMPTY_ROSTER,
      { type: 'add', from, name: 'Mo' },
      SHELF,
      () => 'id1' as RosterId,
      draws.rng,
    ).roster.pets[0]?.pack as string;

  test('one candidate draws nothing from rng', () => {
    const draws = counting();
    expect(add([lib('cat-2')], draws)).toBe('cat-2');
    expect(draws.draws()).toBe(0);
  });

  test('several candidates draw once and land on one of them', () => {
    const draws = counting();
    expect(['cat', 'cat-2']).toContain(add(['cat', lib('cat-2')], draws));
    expect(draws.draws()).toBe(1);
  });
});
