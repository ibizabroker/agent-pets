import { parseLibraryId, type LibraryId, type SheetHandle } from './pack';
import { PACK_FORMAT, parsePack, type PackProblem } from './parsePack';
import { pngSize } from './png';

export const PACK_FILES = ['pet', 'blocks', 'sheet'] as const;
export type PackFile = (typeof PACK_FILES)[number];

export const PACK_FILE_NAMES: Readonly<Record<PackFile, string>> = {
  pet: 'pet.json',
  blocks: 'blocks.json',
  sheet: 'sheet.png',
};

export const MAX_PACK_BYTES = 2 * 1024 * 1024;

export type PackBytes = Readonly<Record<PackFile, Uint8Array>>;
export type PackHashes = Readonly<Record<PackFile, string>>;

export type InstalledPack = {
  readonly pet: unknown;
  readonly blocks: unknown;
  readonly sheet: SheetHandle;
};

export type LibraryIO = {
  index(): Promise<unknown>;
  fetch(id: LibraryId): Promise<PackBytes>;
  sha256(bytes: Uint8Array): Promise<string>;
  installed(): Promise<readonly InstalledPack[]>;
  install(id: LibraryId, files: PackBytes): Promise<void>;
  uninstall(id: LibraryId): Promise<void>;
  stamp?(): Promise<string>;
};

type Size = { readonly width: number; readonly height: number };

export type LibraryEntry = {
  readonly id: LibraryId;
  readonly sheet: Size;
  readonly files: Readonly<Record<PackFile, { readonly bytes: number; readonly sha256: string }>>;
};

type Json = Readonly<Record<string, unknown>>;

const objectOf = (value: unknown): Json | null =>
  typeof value === 'object' && value !== null ? (value as Json) : null;

const countOf = (value: unknown): number | null =>
  typeof value === 'number' && Number.isSafeInteger(value) && value >= 1 ? value : null;

const SHA256 = /^[0-9a-f]{64}$/;

const fileOf = (value: unknown): LibraryEntry['files'][PackFile] | null => {
  const raw = objectOf(value);
  const bytes = countOf(raw?.bytes);
  const sha256 = raw?.sha256;
  return bytes !== null && typeof sha256 === 'string' && SHA256.test(sha256)
    ? { bytes, sha256 }
    : null;
};

const entryOf = (value: unknown): LibraryEntry | null => {
  const raw = objectOf(value);
  const id = typeof raw?.id === 'string' ? parseLibraryId(raw.id) : null;
  const sheet = objectOf(raw?.sheet);
  const width = countOf(sheet?.width);
  const height = countOf(sheet?.height);
  const files = objectOf(raw?.files);
  const pet = fileOf(files?.pet);
  const blocks = fileOf(files?.blocks);
  const sheetFile = fileOf(files?.sheet);
  if (!id || !width || !height || !pet || !blocks || !sheetFile) {
    return null;
  }
  return { id, sheet: { width, height }, files: { pet, blocks, sheet: sheetFile } };
};

export const parseLibraryIndex = (json: unknown): readonly LibraryEntry[] | null => {
  const raw = objectOf(json);
  const format = countOf(raw?.format);
  if (!raw || format === null || format > PACK_FORMAT || !Array.isArray(raw.pets)) {
    return null;
  }
  return raw.pets.map(entryOf).filter((entry) => entry !== null);
};

const jsonOf = (bytes: Uint8Array): unknown => {
  try {
    return JSON.parse(new TextDecoder().decode(bytes));
  } catch {
    return undefined;
  }
};

const UNPLACED = '' as SheetHandle;

export const checkDownload = (
  entry: LibraryEntry,
  files: PackBytes,
  hashes: PackHashes,
): PackProblem | null => {
  const damaged = (detail: string): PackProblem => ({ id: entry.id, reason: 'unusable', detail });
  const total = PACK_FILES.reduce((sum, file) => sum + files[file].byteLength, 0);
  if (total > MAX_PACK_BYTES) {
    return damaged(`its files are over ${MAX_PACK_BYTES} bytes`);
  }
  for (const file of PACK_FILES) {
    const listed = entry.files[file];
    if (files[file].byteLength !== listed.bytes || hashes[file] !== listed.sha256) {
      return damaged(`${PACK_FILE_NAMES[file]} does not match the library index`);
    }
  }
  const size = pngSize(files.sheet);
  const sized = (want: Size) => size?.width === want.width && size.height === want.height;
  if (!sized(entry.sheet)) {
    return damaged('sheet.png is not the size the library index gives');
  }
  const pack = parsePack(jsonOf(files.pet), jsonOf(files.blocks), UNPLACED);
  if ('reason' in pack) {
    return { ...pack, id: entry.id };
  }
  if (pack.id !== entry.id) {
    return damaged(`pet.json is for ${pack.id}`);
  }
  if (pack.pictures.from === 'sheet' && !sized(pack.pictures)) {
    return damaged('sheet.png does not fit its poses');
  }
  return null;
};
