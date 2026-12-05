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

const file = (id: string, name: string, bytes: number) => ({
  path: `pets/${id}/${name}`,
  bytes,
  sha256: SHA,
});

export const indexPet = (id: string, added: string) => ({
  id,
  species: id.slice(0, id.lastIndexOf('-')),
  name: 'Frog',
  emoji: '🐸',
  version: 1,
  added,
  sheet: { width: 1200, height: 336 },
  files: {
    pet: file(id, 'pet.json', 412),
    sheet: file(id, 'sheet.png', 98_304),
    blocks: file(id, 'blocks.json', 2_048),
    thumb: file(id, 'thumb.png', 3_100),
  },
  poses: petJson().poses,
});

export const indexJson = () => ({
  format: 1,
  pets: [
    indexPet('toad-1', '2026-12-05'),
    indexPet('frog-2', '2026-12-04'),
    indexPet('frog-10', '2026-12-04'),
    indexPet('frog-1', '2026-11-30'),
  ],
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
