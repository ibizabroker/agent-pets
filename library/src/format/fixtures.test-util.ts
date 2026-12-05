import { expect } from 'bun:test';
import { FormatError } from '../format';

export const petJson = () => ({
  format: 1,
  id: 'frog-1',
  species: 'frog',
  name: 'Frog',
  emoji: '🐸',
  version: 1,
  added: '2026-12-04',
  facing: 'right',
  box: { columns: 5, rows: 2 },
  poses: {
    walk: { count: 6, fps: 10.2 },
    sit: { count: 12, fps: 4 },
    sleep: { count: 6, fps: 1.9 },
    play: { count: 8, fps: 10 },
  },
  behavior: { walkSpeed: 4, play: true },
});

export const rejectsAt = (parse: () => unknown, field: string) => {
  try {
    parse();
  } catch (error) {
    expect(error).toBeInstanceOf(FormatError);
    expect((error as FormatError).field).toBe(field);
    expect((error as FormatError).message).toStartWith(`${field || 'file'}: `);
    return;
  }
  throw new Error(`expected a FormatError at ${field}`);
};
