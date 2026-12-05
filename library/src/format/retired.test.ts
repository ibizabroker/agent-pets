import { describe, expect, test } from 'bun:test';
import { parseRetiredJson } from '../format';
import { rejectsAt } from './fixtures.test-util';

describe('parseRetiredJson', () => {
  test('parses an empty list', () => {
    expect(parseRetiredJson({ format: 1, retired: [] })).toEqual({ format: 1, retired: [] });
  });

  test('parses retired ids in order', () => {
    const { retired } = parseRetiredJson({ format: 1, retired: ['frog-5', 'cat-2'] });
    expect([...retired]).toEqual(['frog-5', 'cat-2'] as never);
  });

  test('rejects a bad id', () => {
    rejectsAt(() => parseRetiredJson({ format: 1, retired: ['frog-1', 'Frog-01'] }), 'retired[1]');
  });

  test('rejects a duplicate', () => {
    rejectsAt(() => parseRetiredJson({ format: 1, retired: ['frog-1', 'frog-1'] }), 'retired[1]');
  });

  test('rejects a newer format', () => {
    rejectsAt(() => parseRetiredJson({ format: 2, retired: [] }), 'format');
  });

  test('rejects an unknown field and a non-array list', () => {
    rejectsAt(() => parseRetiredJson({ format: 1, retired: [], extra: 1 }), 'extra');
    rejectsAt(() => parseRetiredJson({ format: 1, retired: 'frog-1' }), 'retired');
  });
});
