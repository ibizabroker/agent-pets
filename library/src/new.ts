import {
  BOX,
  FORMAT,
  parseIsoDate,
  parsePetId,
  splitPetId,
  type IsoDate,
  type PetId,
  type PetJson,
  type Species,
} from './format';

export const nextPetId = (species: Species, used: readonly PetId[]): PetId => {
  let highest = 0;
  for (const id of used) {
    const parts = splitPetId(id);
    if (parts.species === species) {
      highest = Math.max(highest, parts.number);
    }
  }
  return parsePetId(`${species}-${highest + 1}`);
};

const capitalize = (species: Species): string =>
  species
    .split('-')
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');

export const petTemplate = (id: PetId, added: IsoDate): PetJson => {
  const { species } = splitPetId(id);
  return {
    format: FORMAT,
    id,
    species,
    name: capitalize(species),
    emoji: '❓',
    version: 1,
    added,
    facing: 'right',
    box: BOX,
    poses: {
      walk: { count: 6, fps: 10.2 },
      sit: { count: 12, fps: 4 },
      sleep: { count: 6, fps: 1.9 },
      play: { count: 8, fps: 10 },
    },
    behavior: { walkSpeed: 4, play: true },
  };
};

export const today = (now: Date): IsoDate => {
  const pad = (n: number): string => String(n).padStart(2, '0');
  return parseIsoDate(
    `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`,
    'added',
  );
};

export const DRAW_STUB = `import type { Ctx2D } from '@agent-pets/sprites/ctx';
import type { Pose } from '../../src/format';

export default function draw(c: Ctx2D, pose: Pose, frame: number, facing: 'right' | 'left'): void {
  void [c, pose, frame, facing];
}
`;
