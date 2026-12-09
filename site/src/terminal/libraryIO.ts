import {
  pngSize,
  type InstalledPack,
  type LibraryId,
  type LibraryIO,
  type PackBytes,
  type PackFile,
  type SheetHandle,
} from '@agent-pets/core';

export type SheetSize = { readonly width: number; readonly height: number };

export type SiteLibrary = LibraryIO & {
  sheetSize(sheet: SheetHandle): SheetSize | null;
};

export type SiteLibraryOptions = {
  readonly base: string;
  readonly get?: (url: string) => Promise<Response>;
  readonly digest?: (bytes: Uint8Array) => Promise<ArrayBuffer>;
  readonly makeUrl?: (blob: Blob) => string;
  readonly revokeUrl?: (url: string) => void;
};

const FILES: Readonly<Record<PackFile, string>> = {
  pet: 'pet.json',
  blocks: 'blocks.json',
  sheet: 'sheet.png',
};

type Stored = { readonly pet: unknown; readonly blocks: unknown; readonly sheet: SheetHandle };

const hex = (buffer: ArrayBuffer): string =>
  [...new Uint8Array(buffer)].map((byte) => byte.toString(16).padStart(2, '0')).join('');

const jsonOf = (bytes: Uint8Array): unknown => {
  try {
    return JSON.parse(new TextDecoder().decode(bytes));
  } catch {
    return null;
  }
};

export const siteLibraryIO = ({
  base,
  get = (url) => fetch(url),
  digest = (bytes) => crypto.subtle.digest('SHA-256', bytes as BufferSource),
  makeUrl = (blob) => URL.createObjectURL(blob),
  revokeUrl = (url) => URL.revokeObjectURL(url),
}: SiteLibraryOptions): SiteLibrary => {
  const stored = new Map<LibraryId, Stored>();
  const sizes = new Map<SheetHandle, SheetSize>();

  const read = async (path: string): Promise<Response> => {
    const response = await get(`${base}library/${path}`);
    if (!response.ok) {
      throw new Error(`could not read ${path}`);
    }
    return response;
  };

  const forget = (id: LibraryId) => {
    const old = stored.get(id);
    if (old) {
      sizes.delete(old.sheet);
      revokeUrl(old.sheet);
      stored.delete(id);
    }
  };

  const bytesOf = async (id: LibraryId, file: PackFile) =>
    new Uint8Array(await (await read(`pets/${id}/${FILES[file]}`)).arrayBuffer());

  return {
    index: async () => (await read('index.json')).json(),
    fetch: async (id) => {
      const [pet, blocks, sheet] = await Promise.all([
        bytesOf(id, 'pet'),
        bytesOf(id, 'blocks'),
        bytesOf(id, 'sheet'),
      ]);
      return { pet, blocks, sheet };
    },
    sha256: async (bytes) => hex(await digest(bytes)),
    installed: async (): Promise<readonly InstalledPack[]> =>
      [...stored.values()].map(({ pet, blocks, sheet }) => ({ pet, blocks, sheet })),
    install: async (id, files: PackBytes) => {
      forget(id);
      const blob = new Blob([files.sheet as BlobPart], { type: 'image/png' });
      const sheet = makeUrl(blob) as SheetHandle;
      const size = pngSize(files.sheet);
      if (size) {
        sizes.set(sheet, size);
      }
      stored.set(id, { pet: jsonOf(files.pet), blocks: jsonOf(files.blocks), sheet });
    },
    uninstall: async (id) => {
      forget(id);
    },
    sheetSize: (sheet) => sizes.get(sheet) ?? null,
  };
};
