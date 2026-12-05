import { describe, expect, test } from 'bun:test';
import { CatalogError, kindName, parseCatalog, type PetId } from './catalog';
import { rawPet } from './fixtures';

const index = (...pets: unknown[]) => ({ format: 1, pets });

describe('parseCatalog', () => {
  test('reads a pet with its poses, sheet size and file paths', () => {
    const { pets } = parseCatalog(index(rawPet('cat', 1, 'Loaf')));
    expect(pets).toHaveLength(1);
    expect(pets[0]).toMatchObject({
      id: 'cat-1',
      kind: 'cat',
      name: 'Loaf',
      added: '2026-12-01',
      sheet: { width: 600, height: 336 },
      files: {
        sheet: 'pets/cat-1/sheet.png',
        blocks: 'pets/cat-1/blocks.json',
        thumb: 'pets/cat-1/thumb.png',
      },
      poses: { walk: { count: 6, fps: 8 }, play: { count: 6, fps: 8 } },
    });
  });

  test('keeps index order and lists each kind once', () => {
    const catalog = parseCatalog(
      index(rawPet('fox', 2, 'B'), rawPet('cat', 1, 'A'), rawPet('fox', 1, 'C')),
    );
    expect(catalog.pets.map((pet) => String(pet.id))).toEqual(['fox-2', 'cat-1', 'fox-1']);
    expect([...catalog.kinds].map(String).sort()).toEqual(['cat', 'fox']);
    expect(catalog.byId.get('cat-1' as PetId)?.name).toBe('A');
  });

  test('drops a malformed pet and keeps the rest', () => {
    const noPoses = { ...rawPet('cat', 2, 'No poses'), poses: undefined };
    const badFps = rawPet('cat', 3, 'Bad fps');
    badFps.poses.sit = { count: 4, fps: 0 };
    const wrongPath = rawPet('cat', 4, 'Elsewhere');
    wrongPath.files.sheet.path = 'pets/cat-9/sheet.png';
    const escaping = rawPet('cat', 5, 'Escaping');
    escaping.files.thumb.path = 'pets/cat-5/../../secret.png';
    const mismatched = { ...rawPet('cat', 6, 'Mismatch'), species: 'fox' };
    const catalog = parseCatalog(
      index(rawPet('cat', 1, 'Loaf'), noPoses, badFps, wrongPath, escaping, mismatched, 7, null),
    );
    expect(catalog.pets.map((pet) => pet.name)).toEqual(['Loaf']);
  });

  test('keeps the first of two pets with one id', () => {
    const catalog = parseCatalog(index(rawPet('cat', 1, 'First'), rawPet('cat', 1, 'Second')));
    expect(catalog.pets.map((pet) => pet.name)).toEqual(['First']);
  });

  test('rejects a malformed index', () => {
    const bad = [null, [], 'x', { pets: [] }, { format: 2, pets: [] }, { format: 1 }];
    for (const json of [...bad, { format: 1, pets: {} }]) {
      expect(() => parseCatalog(json)).toThrow(CatalogError);
    }
  });

  test('an empty library is a valid catalog', () => {
    expect(parseCatalog(index()).pets).toEqual([]);
  });
});

describe('kindName', () => {
  test('capitalises and spaces a kind', () => {
    expect(kindName('cat')).toBe('Cat');
    expect(kindName('red-panda')).toBe('Red panda');
  });
});
