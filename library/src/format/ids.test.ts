import { describe, expect, test } from 'bun:test';
import { parseLibraryId } from '@agent-pets/core';
import { parsePetId } from '../format';

const ACCEPTED = ['cat-1', 'cat-12', 'sea-cat-3', 'sea-turtle-12', 'a-b-c-9'];
const REJECTED = [
  '',
  'cat',
  'cat-0',
  'cat-01',
  'Cat-1',
  'cat-',
  '-1',
  'cat1',
  'cat-1-',
  'cat_1',
  'frog--toad-1',
  '1-frog-1',
  'frog-1a',
];

const libraryAccepts = (id: string): boolean => {
  try {
    parsePetId(id);
    return true;
  } catch {
    return false;
  }
};

describe('pet id rule shared with core', () => {
  test.each(ACCEPTED)('both accept %s', (id) => {
    expect(libraryAccepts(id)).toBe(true);
    expect(parseLibraryId(id)).toBe(id as never);
  });

  test.each(REJECTED)('both reject %j', (id) => {
    expect(libraryAccepts(id)).toBe(false);
    expect(parseLibraryId(id)).toBeNull();
  });
});
