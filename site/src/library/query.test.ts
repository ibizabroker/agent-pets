import { describe, expect, test } from 'bun:test';
import type { Kind } from './catalog';
import { pet } from './fixtures';
import {
  arrange,
  countLabel,
  EMPTY_QUERY,
  filterPets,
  groupByKind,
  kindFacets,
  type Query,
} from './query';

const pets = [
  pet('cat', 3, 'Mochi'),
  pet('rabbit', 1, 'Clover'),
  pet('red-panda', 1, 'Ember'),
  pet('cat', 2, 'Éclair'),
  pet('fox', 1, 'Rusty'),
  pet('cat', 1, 'Biscuit'),
];

const ask = (patch: Partial<Query>): Query => ({ ...EMPTY_QUERY, ...patch });
const kinds = (...list: string[]) => new Set(list as Kind[]);
const facets = (query: Query) =>
  kindFacets(pets, query).map(({ kind, count }) => `${kind} ${count}`);
const names = (list: readonly { name: string }[]) => list.map((item) => item.name);

describe('filterPets', () => {
  test('an empty query keeps every pet in index order', () => {
    expect(filterPets(pets, EMPTY_QUERY)).toEqual(pets);
  });

  test('every word must start a word of the name or kind', () => {
    expect(names(filterPets(pets, ask({ q: 'cat' })))).toEqual(['Mochi', 'Éclair', 'Biscuit']);
    expect(names(filterPets(pets, ask({ q: 'cat moc' })))).toEqual(['Mochi']);
    expect(names(filterPets(pets, ask({ q: 'ochi' })))).toEqual([]);
  });

  test('matches a word inside a hyphenated kind', () => {
    expect(names(filterPets(pets, ask({ q: 'panda' })))).toEqual(['Ember']);
    expect(names(filterPets(pets, ask({ q: 'red pan' })))).toEqual(['Ember']);
  });

  test('finds a kind through its alias', () => {
    expect(names(filterPets(pets, ask({ q: 'bunny' })))).toEqual(['Clover']);
    expect(names(filterPets(pets, ask({ q: 'bun' })))).toEqual(['Clover']);
    expect(names(filterPets(pets, ask({ q: 'kitty' })))).toEqual(['Mochi', 'Éclair', 'Biscuit']);
  });

  test('folds letters that have no accent form', () => {
    const folded = [pet('fox', 1, 'Søren'), pet('fox', 2, 'Æsop'), pet('fox', 3, 'Strauß')];
    const find = (q: string) => names(filterPets(folded, ask({ q })));
    expect(find('soren')).toEqual(['Søren']);
    expect(find('SØREN')).toEqual(['Søren']);
    expect(find('aesop')).toEqual(['Æsop']);
    expect(find('strauss')).toEqual(['Strauß']);
  });

  test('ignores case and accents in both directions', () => {
    expect(names(filterPets(pets, ask({ q: 'ECLAIR' })))).toEqual(['Éclair']);
    expect(names(filterPets(pets, ask({ q: 'éclair' })))).toEqual(['Éclair']);
    expect(names(filterPets(pets, ask({ q: '  mOcHi  ' })))).toEqual(['Mochi']);
  });

  test('kinds are multi-select and add up', () => {
    expect(names(filterPets(pets, ask({ kinds: kinds('fox') })))).toEqual(['Rusty']);
    expect(names(filterPets(pets, ask({ kinds: kinds('fox', 'rabbit') })))).toEqual([
      'Clover',
      'Rusty',
    ]);
  });

  test('text and kinds both apply', () => {
    const query = ask({ q: 'mochi', kinds: kinds('cat', 'fox') });
    expect(names(filterPets(pets, query))).toEqual(['Mochi']);
    expect(filterPets(pets, ask({ q: 'mochi', kinds: kinds('fox') }))).toEqual([]);
  });
});

describe('kindFacets', () => {
  test('keeps the order of the whole library while the search narrows the counts', () => {
    expect(facets(ask({ q: 'r' }))).toEqual(['cat 0', 'fox 1', 'rabbit 1', 'red-panda 1']);
  });

  test('orders kinds by pets in the library, then name', () => {
    expect(facets(EMPTY_QUERY)).toEqual(['cat 3', 'fox 1', 'rabbit 1', 'red-panda 1']);
  });

  test('counts follow the search text and keep kinds that drop to zero', () => {
    expect(facets(ask({ q: 'mochi' }))).toEqual(['cat 1', 'fox 0', 'rabbit 0', 'red-panda 0']);
  });

  test('picking kinds does not change the counts of the other kinds', () => {
    expect(facets(ask({ kinds: kinds('fox') }))).toEqual(facets(EMPTY_QUERY));
  });
});

describe('arrange', () => {
  test('newest keeps index order', () => {
    const result = arrange(pets, ask({ sort: 'new' }));
    expect(result.layout === 'flat' && names(result.pets)).toEqual([
      'Mochi',
      'Clover',
      'Ember',
      'Éclair',
      'Rusty',
      'Biscuit',
    ]);
  });

  test('name sorts A to Z without letting an accent push a pet last', () => {
    const result = arrange(pets, ask({ sort: 'name' }));
    expect(result.layout === 'flat' && names(result.pets)).toEqual([
      'Biscuit',
      'Clover',
      'Éclair',
      'Ember',
      'Mochi',
      'Rusty',
    ]);
  });

  test('sorting leaves the catalog order alone', () => {
    const before = names(pets);
    arrange(pets, ask({ sort: 'name' }));
    expect(names(pets)).toEqual(before);
  });

  test('kind groups the filtered pets, biggest group first', () => {
    const result = arrange(pets, ask({ sort: 'kind' }));
    expect(result.layout).toBe('grouped');
    if (result.layout === 'grouped') {
      expect(result.groups.map((group) => [String(group.kind), group.total])).toEqual([
        ['cat', 3],
        ['fox', 1],
        ['rabbit', 1],
        ['red-panda', 1],
      ]);
    }
  });

  test('kind with one kind left lists the pets flat instead of one heading', () => {
    const result = arrange(pets, ask({ sort: 'kind', kinds: kinds('cat') }));
    expect(result.layout === 'flat' && names(result.pets)).toEqual(['Mochi', 'Éclair', 'Biscuit']);
    expect(arrange(pets, ask({ sort: 'kind', q: 'zzzz' }))).toEqual({ layout: 'flat', pets: [] });
  });

  test('a group shows its four newest pets and the full total', () => {
    const many = Array.from({ length: 7 }, (_, i) => pet('cat', i + 1, `Cat ${i}`));
    const [group] = groupByKind(many);
    expect(group?.total).toBe(7);
    expect(names(group?.newest ?? [])).toEqual(['Cat 0', 'Cat 1', 'Cat 2', 'Cat 3']);
  });

  test('filters apply before grouping', () => {
    const result = arrange(pets, ask({ sort: 'kind', kinds: kinds('fox', 'rabbit') }));
    expect(result.layout === 'grouped' && result.groups.map((group) => String(group.kind))).toEqual(
      ['fox', 'rabbit'],
    );
  });
});

describe('countLabel', () => {
  test('says how many pets match out of the library', () => {
    expect(countLabel(500, 500)).toBe('500 pets');
    expect(countLabel(37, 500)).toBe('37 of 500 pets');
    expect(countLabel(0, 500)).toBe('0 of 500 pets');
    expect(countLabel(1, 1)).toBe('1 pet');
  });
});

describe('500 pets', () => {
  const kindList = ['cat', 'dog', 'fox', 'rabbit', 'red-panda', 'duck', 'frog', 'hamster'];
  const big = Array.from({ length: 500 }, (_, i) =>
    pet(kindList[i % kindList.length]!, Math.floor(i / kindList.length) + 1, `Pet ${i} Mochi`),
  );
  const best = (run: () => unknown) => {
    run();
    const times = Array.from({ length: 20 }, () => {
      const start = performance.now();
      run();
      return performance.now() - start;
    });
    return Math.min(...times);
  };

  test('a filter stays under 5 ms', () => {
    const query = ask({ q: 'red pan moc', kinds: kinds('red-panda', 'cat', 'fox') });
    expect(best(() => filterPets(big, query))).toBeLessThan(5);
    expect(filterPets(big, query).length).toBeGreaterThan(0);
  });

  test('facets and grouping stay under 5 ms', () => {
    expect(best(() => kindFacets(big, ask({ q: 'pet' })))).toBeLessThan(5);
    expect(best(() => arrange(big, ask({ sort: 'kind' })))).toBeLessThan(5);
  });
});
