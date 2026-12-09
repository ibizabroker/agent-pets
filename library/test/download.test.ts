import { afterAll, beforeAll, describe, expect, test } from 'bun:test';
import { createHash } from 'node:crypto';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import {
  checkDownload,
  parseLibraryIndex,
  type LibraryEntry,
  type PackBytes,
  type PackHashes,
} from '@agent-pets/core';
import { build } from '../scripts/build';

const PETS = join(import.meta.dir, '..', 'pets');
const sha256 = (bytes: Uint8Array) => createHash('sha256').update(bytes).digest('hex');

const hashesOf = (files: PackBytes): PackHashes => ({
  pet: sha256(files.pet),
  blocks: sha256(files.blocks),
  sheet: sha256(files.sheet),
});

describe('core checkDownload against the built library', () => {
  let out = '';
  let entries: readonly LibraryEntry[] = [];

  const download = (id: string): PackBytes => {
    const file = (name: string) => new Uint8Array(readFileSync(join(out, 'pets', id, name)));
    return { pet: file('pet.json'), blocks: file('blocks.json'), sheet: file('sheet.png') };
  };

  beforeAll(async () => {
    out = mkdtempSync(join(tmpdir(), 'download-test-'));
    const built = await build(PETS, out);
    entries = parseLibraryIndex(JSON.parse(readFileSync(join(out, 'index.json'), 'utf8'))) ?? [];
    expect(entries.map((entry): string => entry.id).sort()).toEqual(
      built.map((pet): string => pet.index.id).sort(),
    );
  });

  afterAll(() => rmSync(out, { recursive: true, force: true }));

  test('every built pet passes with the files and index the build wrote', () => {
    expect(entries.length).toBeGreaterThan(0);
    for (const entry of entries) {
      const files = download(entry.id);
      expect(checkDownload(entry, files, hashesOf(files))).toBeNull();
    }
  });

  test('a built sheet with one changed byte is rejected', () => {
    const entry = entries[0] as LibraryEntry;
    const files = download(entry.id);
    const sheet = files.sheet.slice();
    sheet[sheet.length - 20] = (sheet[sheet.length - 20] ?? 0) ^ 1;
    const tampered = { ...files, sheet };
    expect(checkDownload(entry, tampered, hashesOf(tampered))?.detail).toBe(
      'sheet.png does not match the library index',
    );
  });
});
