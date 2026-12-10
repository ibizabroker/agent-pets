import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { deflateSync } from 'node:zlib';
import { PACK_FILES, type InstalledPack, type LibraryIO, type PackBytes } from './library';
import { FRAME, type LibraryId, type SheetHandle } from './pack';
import { POSES } from './types';

const PETS = join(import.meta.dir, '../../../library/pets');

const text = (value: string) => new TextEncoder().encode(value);
const parsed = (bytes: Uint8Array) => JSON.parse(new TextDecoder().decode(bytes));

export const sha256 = (bytes: Uint8Array): string =>
  createHash('sha256').update(bytes).digest('hex');

const chunk = (type: string, body: Uint8Array): Uint8Array => {
  const out = new Uint8Array(12 + body.length);
  const view = new DataView(out.buffer);
  view.setUint32(0, body.length);
  out.set(text(type), 4);
  out.set(body, 8);
  view.setUint32(8 + body.length, Bun.hash.crc32(out.subarray(4, 8 + body.length)));
  return out;
};

export const pngOf = (
  width: number,
  height: number,
  rgba = new Uint8Array(width * height * 4),
): Uint8Array => {
  const header = new Uint8Array(13);
  const view = new DataView(header.buffer);
  view.setUint32(0, width);
  view.setUint32(4, height);
  header.set([8, 6, 0, 0, 0], 8);
  const rows = new Uint8Array(height * (1 + width * 4));
  for (let y = 0; y < height; y++) {
    rows.set(rgba.subarray(y * width * 4, (y + 1) * width * 4), y * (1 + width * 4) + 1);
  }
  const pixels = deflateSync(rows);
  return Uint8Array.from(
    [
      [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a],
      ...[chunk('IHDR', header), chunk('IDAT', pixels), chunk('IEND', new Uint8Array(0))],
    ].flatMap((part) => [...part]),
  );
};

export const blankPng = (width: number, height: number): Uint8Array => pngOf(width, height);

type PetJson = {
  facing?: string;
  poses: Record<string, { count: number }>;
  [field: string]: unknown;
};

export const libraryPet = (id: string, edit: (pet: PetJson) => PetJson = (pet) => pet) => {
  const pet = edit(JSON.parse(readFileSync(join(PETS, id, 'pet.json'), 'utf8')));
  const width = Math.max(...POSES.map((pose) => pet.poses[pose]?.count ?? 0)) * FRAME.width;
  const height = POSES.length * (pet.facing === 'both' ? 2 : 1) * FRAME.height;
  const files: PackBytes = {
    pet: text(JSON.stringify(pet)),
    blocks: new Uint8Array(readFileSync(join(PETS, id, 'blocks.json'))),
    sheet: blankPng(width, height),
  };
  return { files, sheet: { width, height } };
};

const listing = (id: string, { files, sheet }: ReturnType<typeof libraryPet>) => ({
  id,
  sheet,
  files: Object.fromEntries(
    PACK_FILES.map((file) => [
      file,
      { bytes: files[file].byteLength, sha256: sha256(files[file]) },
    ]),
  ),
});

export const fakeLibrary = (ids: readonly string[] = ['cat-1', 'cat-2', 'cat-3']) => {
  const listed = new Map<string, ReturnType<typeof listing>>();
  const served = new Map<string, PackBytes>();
  const store = new Map<string, PackBytes>();
  const sheets = new Map<string, SheetHandle>();
  const state = { online: true, format: 1, fetches: 0 };
  const serve = (id: string, files: PackBytes) => served.set(id, files);
  const publish = (id: string, pet = libraryPet(id)) => {
    listed.set(id, listing(id, pet));
    serve(id, pet.files);
  };
  ids.forEach((id) => publish(id));
  const reach = () => {
    if (!state.online) {
      throw new Error('offline');
    }
  };
  const io: LibraryIO = {
    index: async () => {
      reach();
      return { format: state.format, pets: [...listed.values()] };
    },
    fetch: async (id) => {
      reach();
      state.fetches++;
      const files = served.get(id);
      if (!files) {
        throw new Error(`404 ${id}`);
      }
      return files;
    },
    sha256: async (bytes) => sha256(bytes),
    installed: async () =>
      [...store].map(([id, files]): InstalledPack => ({
        pet: parsed(files.pet),
        blocks: parsed(files.blocks),
        sheet: sheets.get(id) ?? (`store/${id}/sheet.png` as SheetHandle),
      })),
    install: async (id, files) => {
      store.set(id, files);
      sheets.set(id, `store/${id}/sheet.png#${sheets.size + 1}` as SheetHandle);
    },
    uninstall: async (id) => {
      store.delete(id);
    },
  };
  return { io, store, state, publish, serve, served: (id: string) => served.get(id) };
};

export const lib = (id: string) => id as LibraryId;
