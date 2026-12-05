import { describe, expect, test } from 'bun:test';
import { pet } from './fixtures';
import { editDistance, suggestQuery, vocabulary } from './query';

const known = vocabulary([
  pet('cat', 1, 'Mochi'),
  pet('rabbit', 2, 'Clover'),
  pet('red-panda', 1, 'Ember'),
  pet('fox', 1, 'Rusty'),
]);

describe('editDistance', () => {
  test('counts insertions, deletions, substitutions and a swap as one edit each', () => {
    expect(editDistance('cat', 'cat')).toBe(0);
    expect(editDistance('cat', 'cart')).toBe(1);
    expect(editDistance('cat', 'ct')).toBe(1);
    expect(editDistance('cat', 'cut')).toBe(1);
    expect(editDistance('cat', 'cta')).toBe(1);
    expect(editDistance('kitten', 'sitting')).toBe(3);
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
});
