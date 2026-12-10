import { describe, expect, test } from 'bun:test';
import { petDescription, SITE_SURFACE, SURFACE } from '@agent-pets/core';
import { COMMAND_LIST_COLUMNS, listDescription } from './description';

describe('listDescription', () => {
  test('keeps the core description when it already fits', () => {
    expect(listDescription(SURFACE)).toBe(petDescription(SURFACE));
  });

  test('fits the command list column with adopt and still names adopt', () => {
    const text = listDescription(SITE_SURFACE);
    expect(petDescription(SITE_SURFACE).length).toBeGreaterThan(COMMAND_LIST_COLUMNS);
    expect(text.length).toBeLessThanOrEqual(COMMAND_LIST_COLUMNS);
    expect(text).toContain('adopt');
    expect(text.endsWith('|…]')).toBe(true);
  });
});
