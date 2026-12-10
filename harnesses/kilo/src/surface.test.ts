import { subcommandsOf } from '@agent-pets/core';
import { describe, expect, test } from 'bun:test';
import { SURFACE } from './surface';

describe('kilo surface', () => {
  test('the menu rows include adopt and unadopt', () => {
    const names = subcommandsOf(SURFACE).map((sub) => sub.name);
    expect(names).toContain('adopt');
    expect(names).toContain('unadopt');
  });
});
