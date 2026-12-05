import type { Kind, LibraryPet, PetId } from './catalog';

const frames = { count: 6, fps: 8 };

export const rawPet = (kind: string, n: number, name: string, added = '2026-12-01') => {
  const id = `${kind}-${n}`;
  const file = (leaf: string) => ({ path: `pets/${id}/${leaf}`, bytes: 1, sha256: '0' });
  return {
    id,
    species: kind,
    name,
    emoji: '🐾',
    version: 1,
    added,
    sheet: { width: 600, height: 336 },
    files: {
      pet: file('pet.json'),
      sheet: file('sheet.png'),
      blocks: file('blocks.json'),
      thumb: file('thumb.png'),
    },
    poses: { walk: frames, sit: frames, sleep: frames, play: frames },
  };
};

export const pet = (kind: string, n: number, name: string, added?: string): LibraryPet => {
  const raw = rawPet(kind, n, name, added);
  return {
    id: raw.id as PetId,
    kind: kind as Kind,
    name,
    added: raw.added,
    sheet: raw.sheet,
    files: {
      sheet: raw.files.sheet.path,
      blocks: raw.files.blocks.path,
      thumb: raw.files.thumb.path,
    },
    poses: raw.poses,
  };
};
