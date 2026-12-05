import { describe, expect, test } from 'bun:test';
import { pet } from './fixtures';
import { suggestQuery, vocabulary } from './query';

const known = vocabulary([
  pet('cat', 1, 'Mochi'),
  pet('rabbit', 2, 'Clover'),
  pet('red-panda', 1, 'Ember'),
  pet('fox', 1, 'Rusty'),
]);

describe('suggestQuery edit distance', () => {
  test('counts an insertion, a deletion, a substitution and a swap as one edit each', () => {
    for (const typo of ['cart', 'caat', 'cut', 'cta']) {
      expect(suggestQuery(typo, known)).toBe('cat');
    }
  });

  test('reaches two edits and no further', () => {
    expect(suggestQuery('cqqat', known)).toBe('cat');
    expect(suggestQuery('cqqqat', known)).toBeNull();
  });
});

describe('suggestQuery on absurd input', () => {
  const time = (q: string) => {
    const start = performance.now();
    const result = suggestQuery(q, known);
    return { result, ms: performance.now() - start };
  };

  test('answers a 10,000 character word in under 5 ms', () => {
    const { result, ms } = time('x'.repeat(10_000));
    expect(result).toBeNull();
    expect(ms).toBeLessThan(5);
  });

  test('answers 10,000 characters of short words in under 5 ms', () => {
    const { ms } = time('catt '.repeat(2_000));
    expect(ms).toBeLessThan(5);
  });
});

describe('suggestQuery', () => {
  test('offers the nearest known word for a typo', () => {
    expect(suggestQuery('catt', known)).toBe('cat');
    expect(suggestQuery('bunni', known)).toBe('bunny');
    expect(suggestQuery('mochy', known)).toBe('mochi');
  });

  test('corrects only the words that are wrong', () => {
    expect(suggestQuery('rusty fxo', known)).toBe('rusty fox');
    expect(suggestQuery('Embr', known)).toBe('ember');
  });

  test('says nothing when every word already matches', () => {
    expect(suggestQuery('moc', known)).toBeNull();
    expect(suggestQuery('red pan', known)).toBeNull();
    expect(suggestQuery('', known)).toBeNull();
  });

  test('says nothing when a word is more than two edits from any known word', () => {
    expect(suggestQuery('dragon', known)).toBeNull();
    expect(suggestQuery('cat dragon', known)).toBeNull();
  });

  test('breaks a tie by taking the earlier word', () => {
    expect(suggestQuery('fax', vocabulary([pet('fox', 1, 'Fix'), pet('cat', 1, 'Fox')]))).toBe(
      'fix',
    );
  });

  test('leaves very short words alone', () => {
    expect(suggestQuery('xq', known)).toBeNull();
  });
  test('leaves a search of more than 8 words alone rather than dropping any', () => {
    const eight = 'catt mochi clover ember rusty mochi clover ember';
    expect(suggestQuery(eight, known)).toBe('cat mochi clover ember rusty mochi clover ember');
    expect(suggestQuery(`${eight} rusty`, known)).toBeNull();
  });
});
