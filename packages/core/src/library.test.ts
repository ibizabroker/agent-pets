import { describe, expect, test } from 'bun:test';
import {
  checkDownload,
  MAX_PACK_BYTES,
  PACK_FILES,
  parseLibraryIndex,
  type LibraryEntry,
  type PackBytes,
  type PackHashes,
} from './library';
import { blankPng, fakeLibrary, libraryPet, sha256 } from './libraryKit';
import { decodePng, pngSize } from './png';

const hashesOf = (files: PackBytes): PackHashes => ({
  pet: sha256(files.pet),
  blocks: sha256(files.blocks),
  sheet: sha256(files.sheet),
});

const entryOf = (index: unknown, id: string): LibraryEntry => {
  const entry = parseLibraryIndex(index)?.find((e) => e.id === id);
  if (!entry) {
    throw new Error(`no ${id} in the index`);
  }
  return entry;
};

const listed = async (id: string, pet = libraryPet(id)) => {
  const library = fakeLibrary([]);
  library.publish(id, pet);
  return { entry: entryOf(await library.io.index(), id), files: pet.files };
};

describe('pngSize', () => {
  test('reads the pixel size a PNG declares', () => {
    const png = blankPng(1200, 336);
    expect(pngSize(png)).toEqual({ width: 1200, height: 336 });
    expect(decodePng(png)).toMatchObject({ width: 1200, height: 336 });
  });

  test('is null for bytes that are not a PNG', () => {
    expect(pngSize(new Uint8Array(40))).toBeNull();
    expect(pngSize(blankPng(100, 84).subarray(0, 20))).toBeNull();
  });
});

describe('parseLibraryIndex', () => {
  test('lists each pet with its sheet size and the size and hash of each file', async () => {
    const { entry, files } = await listed('cat-2');
    expect<string>(entry.id).toBe('cat-2');
    expect(entry.sheet).toEqual({ width: 1200, height: 336 });
    for (const file of PACK_FILES) {
      expect(entry.files[file]).toEqual({
        bytes: files[file].byteLength,
        sha256: sha256(files[file]),
      });
    }
  });

  test('drops an entry it cannot read and keeps the rest', async () => {
    const index = (await fakeLibrary(['cat-1', 'cat-2']).io.index()) as { pets: object[] };
    const pets = [{ ...index.pets[0], id: 'Cat 1' }, index.pets[1], { id: 'cat-3' }, null];
    expect(parseLibraryIndex({ format: 1, pets })?.map((e): string => e.id)).toEqual(['cat-2']);
  });

  test('is null for a newer format or anything that is not an index', () => {
    expect(parseLibraryIndex({ format: 2, pets: [] })).toBeNull();
    expect(parseLibraryIndex({ format: 1 })).toBeNull();
    expect(parseLibraryIndex('<html>')).toBeNull();
    expect(parseLibraryIndex(null)).toBeNull();
  });
});

describe('checkDownload', () => {
  test.each(['cat-1', 'cat-2', 'cat-3', 'cat-4'])('passes %s as published', async (id) => {
    const { entry, files } = await listed(id);
    expect(checkDownload(entry, files, hashesOf(files))).toBeNull();
  });

  test('rejects a sheet whose bytes changed, even at the same length', async () => {
    const { entry, files } = await listed('cat-2');
    const sheet = files.sheet.slice();
    sheet[sheet.length - 20] = (sheet[sheet.length - 20] ?? 0) ^ 1;
    const tampered = { ...files, sheet };
    expect(checkDownload(entry, tampered, hashesOf(tampered))).toEqual({
      id: 'cat-2',
      reason: 'unusable',
      detail: 'sheet.png does not match the library index',
    });
  });

  test('rejects a file whose length differs from the index', async () => {
    const { entry, files } = await listed('cat-2');
    const longer = { ...files, blocks: new Uint8Array([...files.blocks, 0x20]) };
    const problem = checkDownload(entry, longer, { ...hashesOf(files) });
    expect(problem?.detail).toBe('blocks.json does not match the library index');
  });

  test('rejects files over the size cap before anything else', async () => {
    const { entry, files } = await listed('cat-2');
    const huge = { ...files, sheet: new Uint8Array(MAX_PACK_BYTES) };
    expect(checkDownload(entry, huge, hashesOf(files))?.detail).toBe(
      `its files are over ${MAX_PACK_BYTES} bytes`,
    );
  });

  test('rejects a sheet whose pixels are not the size the index gives', async () => {
    const pet = libraryPet('cat-2');
    const wrong = { ...pet, files: { ...pet.files, sheet: blankPng(1100, 336) } };
    const { entry, files } = await listed('cat-2', wrong);
    expect(checkDownload(entry, files, hashesOf(files))?.detail).toBe(
      'sheet.png is not the size the library index gives',
    );
  });

  test('rejects a sheet too small for the poses, even when the index agrees with it', async () => {
    const pet = libraryPet('cat-2');
    const small = {
      files: { ...pet.files, sheet: blankPng(1100, 336) },
      sheet: { width: 1100, height: 336 },
    };
    const { entry, files } = await listed('cat-2', small);
    expect(checkDownload(entry, files, hashesOf(files))?.detail).toBe(
      'sheet.png does not fit its poses',
    );
  });

  test('rejects files that belong to another pet', async () => {
    const { entry } = await listed('cat-2');
    const { files } = libraryPet('cat-1');
    const swapped = { ...entry, files: (await listed('cat-1')).entry.files };
    expect(checkDownload(swapped, files, hashesOf(files))?.detail).toBe('pet.json is for cat-1');
  });

  test('reports a newer format as too new, under the id that was asked for', async () => {
    const { entry, files } = await listed(
      'cat-2',
      libraryPet('cat-2', (pet) => ({ ...pet, format: 2 })),
    );
    expect(checkDownload(entry, files, hashesOf(files))).toMatchObject({
      id: 'cat-2',
      reason: 'too-new',
    });
  });

  test('reports a pet.json that is not JSON as unusable', async () => {
    const pet = libraryPet('cat-2');
    const broken = { ...pet, files: { ...pet.files, pet: new Uint8Array([0x7b, 0xff]) } };
    const { entry, files } = await listed('cat-2', broken);
    expect(checkDownload(entry, files, hashesOf(files))?.reason).toBe('unusable');
  });
});
