import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { loadImage } from '@napi-rs/canvas';
import {
  FRAME_H,
  FRAME_W,
  MAX_PET_BYTES,
  PET_FILES,
  parseBlocksJson,
  parseIndexJson,
  parsePetId,
  parsePetJson,
  sheetRow,
  type IndexPet,
  type PetFile,
} from '../../../../library/src/format';
import { errorText, report, sha256 } from './common';
import { compare, readPixels } from './pixels';

const get = async (url: string): Promise<Buffer | null> => {
  try {
    const response = await fetch(url, { signal: AbortSignal.timeout(15_000) });
    if (!response.ok) {
      report('FAIL', `${url} answered ${response.status}`);
      return null;
    }
    const type = response.headers.get('content-type') ?? '';
    if (type.startsWith('text/html') && !url.endsWith('.html')) {
      report('FAIL', `${url} answered text/html, a host that serves index.html for a missing file`);
      return null;
    }
    return Buffer.from(await response.arrayBuffer());
  } catch (error) {
    report('FAIL', `${url}: ${errorText(error)}`);
    return null;
  }
};

const parsed = <T>(label: string, parse: () => T): T | null => {
  try {
    return parse();
  } catch (error) {
    report('FAIL', `${label}: ${errorText(error)}`);
    return null;
  }
};

const adoptPet = async (base: string, entry: IndexPet, out: string) => {
  const dir = join(out, entry.id);
  mkdirSync(dir, { recursive: true });
  const files: Partial<Record<PetFile, Buffer>> = {};
  let total = 0;
  for (const key of Object.keys(PET_FILES) as PetFile[]) {
    const want = entry.files[key];
    const bytes = await get(base + want.path);
    if (bytes === null) {
      continue;
    }
    writeFileSync(join(dir, PET_FILES[key]), bytes);
    files[key] = bytes;
    total += bytes.length;
    const same = bytes.length === want.bytes && sha256(bytes) === want.sha256;
    report(
      same ? 'ok' : 'FAIL',
      `${want.path} ${bytes.length} bytes, sha256 ${same ? 'matches index.json' : `differs from index.json ${want.bytes} bytes ${want.sha256}`}`,
    );
  }
  report(
    total <= MAX_PET_BYTES ? 'ok' : 'FAIL',
    `${entry.id} is ${total} bytes in total, limit ${MAX_PET_BYTES}`,
  );
  const pet =
    files.pet &&
    parsed(`${entry.id} pet.json`, () => parsePetJson(JSON.parse(files.pet!.toString('utf8'))));
  if (pet) {
    const off = (['id', 'species', 'name', 'emoji', 'version', 'added'] as const).filter(
      (key) => pet[key] !== entry[key],
    );
    report(
      off.length === 0 ? 'ok' : 'FAIL',
      `pet.json ${off.length === 0 ? 'parses and agrees with index.json' : `disagrees with index.json on ${off.join(', ')}`}`,
    );
    const blocks =
      files.blocks &&
      parsed(`${entry.id} blocks.json`, () =>
        parseBlocksJson(JSON.parse(files.blocks!.toString('utf8')), pet),
      );
    if (blocks) {
      const fresh = blocks.sheetSha256 === entry.files.sheet.sha256;
      report(
        fresh ? 'ok' : 'FAIL',
        `blocks.json parses, sheetSha256 ${fresh ? 'is the served sheet' : 'is not the served sheet'}`,
      );
    }
  }
  if (files.sheet) {
    const image = await loadImage(files.sheet);
    const sized = image.width === entry.sheet.width && image.height === entry.sheet.height;
    report(
      sized ? 'ok' : 'FAIL',
      `sheet.png is ${image.width}x${image.height}, index.json says ${entry.sheet.width}x${entry.sheet.height}`,
    );
  }
  if (files.sheet && files.thumb) {
    const thumb = await readPixels(files.thumb);
    const sit = await readPixels(
      files.sheet,
      0,
      sheetRow('sit', 'right') * FRAME_H,
      FRAME_W,
      FRAME_H,
    );
    const sized = thumb.width === FRAME_W && thumb.height === FRAME_H;
    const { pixels } = sized ? compare(thumb, sit) : { pixels: -1 };
    report(
      pixels === 0 ? 'ok' : 'FAIL',
      `thumb.png ${sized ? `differs from the first sit frame in ${pixels} pixels` : `is ${thumb.width}x${thumb.height}`}`,
    );
  }
};

export const adopt = async (url: string, ids: readonly string[], out: string) => {
  const base = url.endsWith('/') ? url : `${url}/`;
  mkdirSync(out, { recursive: true });
  const bytes = await get(`${base}index.json`);
  if (bytes === null) {
    return;
  }
  writeFileSync(join(out, 'index.json'), bytes);
  const index = parsed('index.json', () => parseIndexJson(JSON.parse(bytes.toString('utf8'))));
  if (index === null) {
    return;
  }
  report(
    'ok',
    `${base}index.json parses, format ${index.format}, pets [${index.pets.map((pet) => pet.id).join(', ')}]`,
  );
  for (const id of ids.length > 0 ? ids : index.pets.map((pet) => pet.id)) {
    if (parsed(`id ${id}`, () => parsePetId(id)) === null) {
      continue;
    }
    const entry = index.pets.find((pet) => pet.id === id);
    if (entry === undefined) {
      report('FAIL', `${id} is not in index.json`);
      continue;
    }
    await adoptPet(base, entry, out);
  }
};
