import { describe, expect, test } from 'bun:test';
import { menuRows } from './rows';

describe('kilo /pet menu rows', () => {
  test('offer adopt and unadopt with their id argument', () => {
    const titles = menuRows().map((row) => row.title);
    expect(titles).toContain('adopt <id>');
    expect(titles).toContain('unadopt <id>');
  });
});
