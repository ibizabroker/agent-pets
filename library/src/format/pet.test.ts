import { describe, expect, test } from 'bun:test';
import { MAX_POSE_FRAMES } from '@agent-pets/core';
import { parsePetId, parsePetJson, parseSpecies, sheetRow, sheetSize, splitPetId } from '../format';
import { petJson, rejectsAt } from './fixtures.test-util';

type Raw = Record<string, any>;

describe('parsePetJson', () => {
  test('parses a valid pet.json unchanged', () => {
    expect(parsePetJson(petJson())).toEqual(petJson() as never);
  });

  test('treats a missing facing as right', () => {
    const { facing: _, ...raw } = petJson();
    expect(parsePetJson(raw).facing).toBe('right');
  });

  const cases: [string, string, (pet: Raw) => unknown][] = [
    ['a missing field', 'name', (p) => delete p.name],
    ['an unknown field', 'colour', (p) => (p.colour = 'green')],
    ['a newer format', 'format', (p) => (p.format = 2)],
    ['an id without a number', 'id', (p) => (p.id = 'frog')],
    ['an id with a leading zero', 'id', (p) => (p.id = 'frog-01')],
    ['an id of another species', 'id', (p) => (p.id = 'toad-1')],
    ['a species with digits', 'species', (p) => (p.species = 'frog2')],
    ['an empty emoji', 'emoji', (p) => (p.emoji = '')],
    ['a blank emoji', 'emoji', (p) => (p.emoji = ' ')],
    ['an empty name', 'name', (p) => (p.name = ' ')],
    ['a version of 0', 'version', (p) => (p.version = 0)],
    ['a fractional version', 'version', (p) => (p.version = 1.5)],
    ['a string version', 'version', (p) => (p.version = '1')],
    ['a date that does not exist', 'added', (p) => (p.added = '2026-02-30')],
    ['a date in another format', 'added', (p) => (p.added = '4 Dec 2026')],
    ['an unknown facing', 'facing', (p) => (p.facing = 'left')],
    ['a box of another size', 'box.columns', (p) => (p.box.columns = 6)],
    ['a missing pose', 'poses.sleep', (p) => delete p.poses.sleep],
    ['an unknown pose', 'poses.run', (p) => (p.poses.run = { count: 1, fps: 1 })],
    ['a frame count of 0', 'poses.walk.count', (p) => (p.poses.walk.count = 0)],
    ['too many frames', 'poses.walk.count', (p) => (p.poses.walk.count = MAX_POSE_FRAMES + 1)],
    ['a negative fps', 'poses.sit.fps', (p) => (p.poses.sit.fps = -1)],
    ['an infinite walk speed', 'behavior.walkSpeed', (p) => (p.behavior.walkSpeed = Infinity)],
    ['a non-boolean play', 'behavior.play', (p) => (p.behavior.play = 'yes')],
  ];

  for (const [name, field, mutate] of cases) {
    test(`rejects ${name} at ${field}`, () => {
      const raw: Raw = petJson();
      mutate(raw);
      rejectsAt(() => parsePetJson(raw), field);
    });
  }

  test('rejects input that is not an object', () => {
    rejectsAt(() => parsePetJson([]), '');
    rejectsAt(() => parsePetJson(null), '');
  });
});

describe('ids', () => {
  test('splits an id into species and number', () => {
    expect(splitPetId(parsePetId('sea-turtle-12'))).toEqual({
      species: parseSpecies('sea-turtle'),
      number: 12,
    });
  });

  test('rejects species and ids off the pattern', () => {
    for (const bad of ['Frog', 'frog-', '-frog', 'frog--toad', 'frog_toad']) {
      rejectsAt(() => parseSpecies(bad), 'species');
    }
    for (const bad of ['frog-0', 'frog-1-', 'frog1', '1-frog-1', 'frog-1a']) {
      rejectsAt(() => parsePetId(bad), 'id');
    }
  });
});

describe('sheet layout', () => {
  test('a right-facing pet has one row per pose, as wide as its longest pose', () => {
    expect(sheetSize(parsePetJson(petJson()))).toEqual({ width: 1200, height: 336 });
  });

  test('a pet facing both ways adds a left row per pose', () => {
    const pet = parsePetJson({ ...petJson(), facing: 'both' });
    expect(sheetSize(pet)).toEqual({ width: 1200, height: 672 });
  });

  test('left rows follow the right rows in pose order', () => {
    expect(sheetRow('walk', 'right')).toBe(0);
    expect(sheetRow('play', 'right')).toBe(3);
    expect(sheetRow('walk', 'left')).toBe(4);
    expect(sheetRow('play', 'left')).toBe(7);
  });
});
