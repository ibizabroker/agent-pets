import { describe, expect, test } from 'bun:test';
import { parseCatalog, type Kind, type PetId } from './catalog';
import { rawPet } from './fixtures';
import { EMPTY_QUERY, queryFromParams, queryToParams, type Query } from './query';

const catalog = parseCatalog({
  format: 1,
  pets: [
    rawPet('cat', 3, 'Mochi'),
    rawPet('cat', 2, 'Éclair'),
    rawPet('fox', 1, 'Rusty'),
    rawPet('red-panda', 1, 'Ember'),
  ],
});

const ask = (patch: Partial<Query>): Query => ({ ...EMPTY_QUERY, ...patch });
const kinds = (...list: string[]) => new Set(list as Kind[]);
const read = (search: string) => queryFromParams(new URLSearchParams(search), catalog);

describe('url state', () => {
  test('reads q, kind, sort and pet', () => {
    const query = read('?q=black+cat&kind=cat,fox&sort=name&pet=cat-3');
    expect(query.q).toBe('black cat');
    expect([...query.kinds].map(String).sort()).toEqual(['cat', 'fox']);
    expect(query.sort).toBe('name');
    expect(String(query.pet)).toBe('cat-3');
  });

  test('no params is the default query', () => {
    expect(read('')).toEqual(EMPTY_QUERY);
    expect(queryToParams(EMPTY_QUERY).toString()).toBe('');
  });

  test('drops unknown kinds, sorts and pets without complaint', () => {
    const query = read('?kind=dragon,fox,&sort=random&pet=cat-99&q=%20%20');
    expect([...query.kinds].map(String)).toEqual(['fox']);
    expect(query.sort).toBe('new');
    expect(query.pet).toBeNull();
    expect(query.q).toBe('');
  });

  test('leaves out what is default and writes the rest', () => {
    expect(queryToParams(ask({ sort: 'new' })).toString()).toBe('');
    const query = ask({ q: 'red pan', kinds: kinds('fox', 'cat'), sort: 'kind' });
    expect(queryToParams(query).toString()).toBe('q=red+pan&kind=cat%2Cfox&sort=kind');
  });

  test('writing then reading gives the same query', () => {
    const queries = [
      EMPTY_QUERY,
      ask({ q: 'black cat, bunny & fox', kinds: kinds('red-panda', 'cat'), sort: 'name' }),
      ask({ q: 'Éclair ', sort: 'kind', pet: 'cat-2' as PetId }),
      ask({ pet: 'fox-1' as PetId }),
    ];
    for (const query of queries) {
      expect(read(queryToParams(query).toString())).toEqual(query);
    }
  });
});
