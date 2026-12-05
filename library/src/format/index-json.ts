import {
  FRAME_H,
  FRAME_W,
  MAX_PET_BYTES,
  POSES,
  parseFormat,
  parseIsoDate,
  parsePetId,
  parsePoses,
  parseSha256,
  parseSpecies,
  splitPetId,
  type FORMAT,
  type IsoDate,
  type PetId,
  type Pose,
  type PoseFrames,
  type Sha256,
  type Species,
} from './pet';
import { at, fail, readArray, readInt, readObject, readString } from './read';

export const PET_FILES = {
  pet: 'pet.json',
  sheet: 'sheet.png',
  blocks: 'blocks.json',
  thumb: 'thumb.png',
} as const;
export type PetFile = keyof typeof PET_FILES;

export const petFilePath = (id: PetId, file: PetFile): string => `pets/${id}/${PET_FILES[file]}`;

export type FileEntry = { readonly path: string; readonly bytes: number; readonly sha256: Sha256 };

export type IndexPet = {
  readonly id: PetId;
  readonly species: Species;
  readonly name: string;
  readonly emoji: string;
  readonly version: number;
  readonly added: IsoDate;
  readonly sheet: { readonly width: number; readonly height: number };
  readonly files: Readonly<Record<PetFile, FileEntry>>;
  readonly poses: Readonly<Record<Pose, PoseFrames>>;
};

export type IndexJson = { readonly format: typeof FORMAT; readonly pets: readonly IndexPet[] };

export const newestFirst = (
  a: Pick<IndexPet, 'id' | 'added'>,
  b: Pick<IndexPet, 'id' | 'added'>,
) => {
  if (a.added !== b.added) {
    return a.added > b.added ? -1 : 1;
  }
  const x = splitPetId(a.id);
  const y = splitPetId(b.id);
  if (x.species !== y.species) {
    return x.species < y.species ? -1 : 1;
  }
  return x.number - y.number;
};

const PET_FILE_KEYS = Object.keys(PET_FILES) as PetFile[];

const parseFile = (value: unknown, field: string, id: PetId, file: PetFile): FileEntry => {
  const raw = readObject(value, field, ['path', 'bytes', 'sha256']);
  const path = readString(raw.path, at(field, 'path'));
  if (path !== petFilePath(id, file)) {
    fail(at(field, 'path'), `expected ${petFilePath(id, file)}, got ${path}`);
  }
  return {
    path,
    bytes: readInt(raw.bytes, at(field, 'bytes'), 1),
    sha256: parseSha256(raw.sha256, at(field, 'sha256')),
  };
};

const parseSheet = (value: unknown, field: string): IndexPet['sheet'] => {
  const raw = readObject(value, field, ['width', 'height']);
  const width = readInt(raw.width, at(field, 'width'), FRAME_W);
  const height = readInt(raw.height, at(field, 'height'), FRAME_H);
  if (width % FRAME_W !== 0) {
    fail(at(field, 'width'), `expected a multiple of ${FRAME_W}, got ${width}`);
  }
  if (![1, 2].map((sides) => sides * POSES.length * FRAME_H).includes(height)) {
    fail(at(field, 'height'), `expected one row per pose per side of ${FRAME_H}px, got ${height}`);
  }
  return { width, height };
};

const parsePet = (value: unknown, field: string): IndexPet => {
  const raw = readObject(value, field, [
    'id',
    'species',
    'name',
    'emoji',
    'version',
    'added',
    'sheet',
    'files',
    'poses',
  ]);
  const id = parsePetId(raw.id, at(field, 'id'));
  const species = parseSpecies(raw.species, at(field, 'species'));
  if (splitPetId(id).species !== species) {
    fail(at(field, 'id'), `${id} does not start with its species, ${species}`);
  }
  const filesField = at(field, 'files');
  const rawFiles = readObject(raw.files, filesField, PET_FILE_KEYS);
  const file = (key: PetFile) => parseFile(rawFiles[key], at(filesField, key), id, key);
  const files = {
    pet: file('pet'),
    sheet: file('sheet'),
    blocks: file('blocks'),
    thumb: file('thumb'),
  };
  const bytes = PET_FILE_KEYS.reduce((sum, key) => sum + files[key].bytes, 0);
  if (bytes > MAX_PET_BYTES) {
    fail(filesField, `total ${bytes} bytes is over the ${MAX_PET_BYTES} byte limit`);
  }
  return {
    id,
    species,
    name: readString(raw.name, at(field, 'name')),
    emoji: readString(raw.emoji, at(field, 'emoji')),
    version: readInt(raw.version, at(field, 'version'), 1),
    added: parseIsoDate(raw.added, at(field, 'added')),
    sheet: parseSheet(raw.sheet, at(field, 'sheet')),
    files,
    poses: parsePoses(raw.poses, at(field, 'poses')),
  };
};

export const parseIndexJson = (json: unknown): IndexJson => {
  const raw = readObject(json, '', ['format', 'pets']);
  const format = parseFormat(raw.format, 'format');
  const pets = readArray(raw.pets, 'pets').map((pet, i) => parsePet(pet, at('pets', i)));
  const seen = new Set<PetId>();
  pets.forEach((pet, i) => {
    if (seen.has(pet.id)) {
      fail(at(at('pets', i), 'id'), `${pet.id} is listed twice`);
    }
    seen.add(pet.id);
    const before = pets[i - 1];
    if (before !== undefined && newestFirst(before, pet) > 0) {
      fail(at('pets', i), `${pet.id} must come before ${before.id}: newest first, then by id`);
    }
  });
  return { format, pets };
};
