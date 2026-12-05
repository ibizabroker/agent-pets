export const FORMAT = 1;
export const POSES = ['walk', 'sit', 'sleep', 'play'] as const;
export type Pose = (typeof POSES)[number];
export type PoseFrames = { readonly count: number; readonly fps: number };

export type Kind = string & { readonly __brand: 'Kind' };
export type PetId = string & { readonly __brand: 'PetId' };

export type LibraryPet = {
  readonly id: PetId;
  readonly kind: Kind;
  readonly name: string;
  readonly added: string;
  readonly sheet: { readonly width: number; readonly height: number };
  readonly files: { readonly sheet: string; readonly blocks: string; readonly thumb: string };
  readonly poses: Readonly<Record<Pose, PoseFrames>>;
};

export type Catalog = {
  readonly pets: readonly LibraryPet[];
  readonly kinds: ReadonlySet<Kind>;
  readonly byId: ReadonlyMap<PetId, LibraryPet>;
};

export class CatalogError extends Error {}

const KIND = /^[a-z]+(-[a-z]+)*$/;
const PET_ID = /^[a-z]+(-[a-z]+)*-[1-9][0-9]*$/;
const DATE = /^\d{4}-\d{2}-\d{2}$/;

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const isCount = (value: unknown): value is number =>
  typeof value === 'number' && Number.isInteger(value) && value > 0;

export const kindName = (kind: string): string => {
  const words = kind.replaceAll('-', ' ');
  return words.charAt(0).toUpperCase() + words.slice(1);
};

const parsePoses = (value: unknown): Record<Pose, PoseFrames> | null => {
  if (!isRecord(value)) {
    return null;
  }
  const poses: Partial<Record<Pose, PoseFrames>> = {};
  for (const pose of POSES) {
    const frames = value[pose];
    if (
      !isRecord(frames) ||
      !isCount(frames.count) ||
      typeof frames.fps !== 'number' ||
      !Number.isFinite(frames.fps) ||
      frames.fps <= 0
    ) {
      return null;
    }
    poses[pose] = { count: frames.count, fps: frames.fps };
  }
  return poses as Record<Pose, PoseFrames>;
};

const parseFilePath = (files: unknown, key: string, id: string): string | null => {
  if (!isRecord(files)) {
    return null;
  }
  const file = files[key];
  if (!isRecord(file)) {
    return null;
  }
  const path = file.path;
  return typeof path === 'string' && path.startsWith(`pets/${id}/`) && !path.includes('..')
    ? path
    : null;
};

export const parsePet = (value: unknown): LibraryPet | null => {
  if (!isRecord(value)) {
    return null;
  }
  const { id, species, name, added, sheet, files } = value;
  const poses = parsePoses(value.poses);
  if (
    typeof id !== 'string' ||
    !PET_ID.test(id) ||
    typeof species !== 'string' ||
    !KIND.test(species) ||
    !id.startsWith(`${species}-`) ||
    typeof name !== 'string' ||
    name.trim() === '' ||
    typeof added !== 'string' ||
    !DATE.test(added) ||
    !isRecord(sheet) ||
    !isCount(sheet.width) ||
    !isCount(sheet.height) ||
    poses === null
  ) {
    return null;
  }
  const sheetPath = parseFilePath(files, 'sheet', id);
  const blocksPath = parseFilePath(files, 'blocks', id);
  const thumbPath = parseFilePath(files, 'thumb', id);
  if (sheetPath === null || blocksPath === null || thumbPath === null) {
    return null;
  }
  return {
    id: id as PetId,
    kind: species as Kind,
    name,
    added,
    sheet: { width: sheet.width, height: sheet.height },
    files: { sheet: sheetPath, blocks: blocksPath, thumb: thumbPath },
    poses,
  };
};

export const parseCatalog = (json: unknown): Catalog => {
  if (!isRecord(json) || json.format !== FORMAT || !Array.isArray(json.pets)) {
    throw new CatalogError('the library index is not in a format this page reads');
  }
  const byId = new Map<PetId, LibraryPet>();
  for (const raw of json.pets) {
    const pet = parsePet(raw);
    if (pet !== null && !byId.has(pet.id)) {
      byId.set(pet.id, pet);
    }
  }
  const pets = [...byId.values()];
  return { pets, kinds: new Set(pets.map((pet) => pet.kind)), byId };
};
