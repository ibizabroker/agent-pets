import { describe, expect, test } from 'bun:test';
import { newestFirst, parseIndexJson, parsePetId, petFilePath } from '../format';
import { indexJson, indexPet, rejectsAt } from './fixtures.test-util';

type Raw = Record<string, any>;

describe('parseIndexJson', () => {
  test('parses a valid index.json unchanged', () => {
    expect(parseIndexJson(indexJson())).toEqual(indexJson() as never);
  });

  test('parses an empty library', () => {
    expect(parseIndexJson({ format: 1, pets: [] }).pets).toEqual([]);
  });

  test('sorting with newestFirst gives the order the parser accepts', () => {
    const shuffled = [...indexJson().pets].reverse();
    const sorted = {
      format: 1,
      pets: shuffled.sort((a, b) => newestFirst(a as never, b as never)),
    };
    expect(sorted).toEqual(indexJson());
  });

  test('a pet file lives under its id', () => {
    expect(petFilePath(parsePetId('frog-2'), 'sheet')).toBe('pets/frog-2/sheet.png');
  });

  const cases: [string, string, (index: Raw) => unknown][] = [
    ['a newer format', 'format', (i) => (i.format = 2)],
    ['pets that is not a list', 'pets', (i) => (i.pets = {})],
    ['an older pet first', 'pets[1]', (i) => i.pets.reverse()],
    ['ids out of order on one day', 'pets[2]', (i) => i.pets.splice(1, 2, i.pets[2], i.pets[1])],
    [
      'an id listed twice',
      'pets[1].id',
      (i) => i.pets.splice(1, 0, indexPet('toad-1', '2026-12-01')),
    ],
    ['an id of another species', 'pets[0].id', (i) => (i.pets[0].species = 'frog')],
    ['an unknown field', 'pets[0].thumbnail', (i) => (i.pets[0].thumbnail = 'x.png')],
    ['a missing emoji', 'pets[3].emoji', (i) => delete i.pets[3].emoji],
    [
      'a sheet width off the frame grid',
      'pets[0].sheet.width',
      (i) => (i.pets[0].sheet.width = 1250),
    ],
    [
      'a sheet height off the pose rows',
      'pets[0].sheet.height',
      (i) => (i.pets[0].sheet.height = 420),
    ],
    ['missing poses', 'pets[0].poses', (i) => delete i.pets[0].poses],
    ['a missing pose', 'pets[0].poses.sleep', (i) => delete i.pets[0].poses.sleep],
    [
      'a pose frame count of 0',
      'pets[1].poses.walk.count',
      (i) => (i.pets[1].poses.walk.count = 0),
    ],
    ['a missing file', 'pets[0].files.thumb', (i) => delete i.pets[0].files.thumb],
    [
      'a path outside the pet',
      'pets[0].files.sheet.path',
      (i) => (i.pets[0].files.sheet.path = 'sheet.png'),
    ],
    ['an empty file', 'pets[0].files.pet.bytes', (i) => (i.pets[0].files.pet.bytes = 0)],
    ['a bad hash', 'pets[0].files.blocks.sha256', (i) => (i.pets[0].files.blocks.sha256 = 'abc')],
    ['a pet over 2 MiB', 'pets[0].files', (i) => (i.pets[0].files.sheet.bytes = 2 * 1024 * 1024)],
  ];

  for (const [name, field, mutate] of cases) {
    test(`rejects ${name} at ${field}`, () => {
      const raw: Raw = indexJson();
      mutate(raw);
      rejectsAt(() => parseIndexJson(raw), field);
    });
  }
});
