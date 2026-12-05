import { describe, expect, test } from 'bun:test';
import { parsePetId, parseSpecies, type PetId } from './format';
import { nextPetId, today } from './new';

const ids = (...list: string[]): PetId[] => list.map((id) => parsePetId(id));
const frog = parseSpecies('frog');

describe('nextPetId', () => {
  test('starts at 1 when the species is new', () => {
    expect(nextPetId(frog, [])).toBe('frog-1' as PetId);
  });

  test('goes one above the highest used number and skips gaps', () => {
    expect(nextPetId(frog, ids('frog-1', 'frog-4'))).toBe('frog-5' as PetId);
  });

  test('counts retired numbers higher than the folders', () => {
    expect(nextPetId(frog, ids('frog-1', 'frog-2', 'frog-5'))).toBe('frog-6' as PetId);
  });

  test('ignores other species, including a species that shares a prefix', () => {
    expect(nextPetId(frog, ids('cat-9', 'frog-prince-7', 'frog-2'))).toBe('frog-3' as PetId);
  });

  test('orders frog-10 above frog-2', () => {
    expect(nextPetId(frog, ids('frog-2', 'frog-10'))).toBe('frog-11' as PetId);
  });
});

describe('today', () => {
  test("uses the local date at 23:59 on New Year's Eve", () => {
    expect(today(new Date(2026, 11, 31, 23, 59))).toBe('2026-12-31' as never);
  });

  test('pads a single-digit month and day', () => {
    expect(today(new Date(2026, 0, 5, 0, 1))).toBe('2026-01-05' as never);
  });
});
