import { expect } from 'bun:test';
import { FormatError } from '../format';

export const SHA = 'a'.repeat(64);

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

const walk = { glyphs: ['▚  ▖▗', '▝▛▜••'], fg: ['s..oo', 'sookk'], bg: ['.....', '...oo'] };
const sit = { glyphs: ['   ▙▟', '▗▟█••'], fg: ['...oo', 'sookk'], bg: ['.....', '...oo'] };
const sleep = { glyphs: [' zZ▖▗', '▂▅▆--'], fg: ['.zzoo', 'sookk'], bg: ['.....', '...oo'] };

export const blockPoses = () =>
  JSON.parse(JSON.stringify({ walk: [walk, walk], sit: [sit], sleep: [sleep], play: [walk] }));

export const blocksJson = () => ({
  format: 1,
  sheetSha256: SHA,
  palette: { '.': null, o: '#f39a3c', s: '#c8641e', k: '#2a1a14', z: '#9ec9ff' },
  right: blockPoses(),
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
