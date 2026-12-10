import { describe, expect, test } from 'bun:test';
import { petDescription, SURFACE as CORE_SURFACE } from '@agent-pets/core';
import { COMMAND_LIST_COLUMNS, listDescription } from './description';
import { SURFACE } from './surface';

describe('listDescription', () => {
  test('keeps the core description when it already fits', () => {
    expect(listDescription(CORE_SURFACE)).toBe(petDescription(CORE_SURFACE));
  });

  test('the surface OpenCode ships offers adopt', () => {
    expect(SURFACE.adopt).toBe(true);
    expect(petDescription(SURFACE)).toContain('adopt');
  });

  test('fits the command list column with adopt and still names adopt', () => {
    const text = listDescription(SURFACE);
    expect(petDescription(SURFACE).length).toBeGreaterThan(COMMAND_LIST_COLUMNS);
    expect(text.length).toBeLessThanOrEqual(COMMAND_LIST_COLUMNS);
    expect(text).toContain('adopt');
    expect(text.endsWith('|…]')).toBe(true);
  });
});
