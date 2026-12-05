import { afterEach, describe, expect, test } from 'bun:test';
import { createHash } from 'node:crypto';
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { build } from '../scripts/build';
import { parseIndexJson } from '../src/format';

const fixtures = join(import.meta.dir, 'fixtures', 'pets');
const catJson = readFileSync(join(fixtures, 'cat-1', 'pet.json'), 'utf8');
const blocksJson = readFileSync(join(fixtures, 'cat-1', 'blocks.json'), 'utf8');
const temps: string[] = [];

const temp = (): string => {
  const dir = mkdtempSync(join(tmpdir(), 'build-test-'));
  temps.push(dir);
  return dir;
};

const pet = (petsDir: string, id: string, json: string, extra: Record<string, string> = {}) => {
  mkdirSync(join(petsDir, id), { recursive: true });
  const files = { 'pet.json': json, 'blocks.json': blocksJson, ...extra };
  writeFileSync(join(petsDir, id, 'draw.ts'), 'export default () => {};\n');
  for (const [name, text] of Object.entries(files)) {
    writeFileSync(join(petsDir, id, name), text);
  }
};

const readIndex = (out: string) =>
  parseIndexJson(JSON.parse(readFileSync(join(out, 'index.json'), 'utf8')));

afterEach(() => {
  for (const dir of temps.splice(0)) {
    rmSync(dir, { recursive: true, force: true });
  }
});

describe('build', () => {
  test('writes the sheet, thumb, pet.json and blocks.json for each pet', async () => {
    const out = temp();
    const pets = await build(fixtures, out);
    expect(pets.map((p): string => p.index.id)).toEqual(['cat-1']);
    expect(readdirSync(join(out, 'pets', 'cat-1')).sort()).toEqual([
      'blocks.json',
      'pet.json',
      'sheet.png',
      'thumb.png',
    ]);
    expect(readdirSync(out).sort()).toEqual(['index.json', 'pets']);
  });

  test('lists each file in index.json with its size and hash as written', async () => {
    const out = temp();
    await build(fixtures, out);
    const [cat] = readIndex(out).pets;
    expect(cat?.sheet).toEqual({ width: 1200, height: 336 });
    for (const file of Object.values(cat!.files)) {
      const bytes = readFileSync(join(out, file.path));
      expect(file.bytes).toBe(bytes.length);
      expect<string>(file.sha256).toBe(createHash('sha256').update(bytes).digest('hex'));
    }
  });

  test('lists pets newest first', async () => {
    const petsDir = temp();
    const out = temp();
    pet(petsDir, 'cat-1', catJson);
    pet(petsDir, 'cat-2', catJson.replace('cat-1', 'cat-2').replace('2026-12-04', '2026-12-05'));
    await build(petsDir, out);
    expect(readIndex(out).pets.map((p): string => p.id)).toEqual(['cat-2', 'cat-1']);
  });

  test('writes an empty index.json for a missing or empty pets folder', async () => {
    for (const petsDir of [join(temp(), 'missing'), temp()]) {
      const out = temp();
      expect(await build(petsDir, out)).toEqual([]);
      expect(readFileSync(join(out, 'index.json'), 'utf8')).toBe(
        '{\n  "format": 1,\n  "pets": []\n}\n',
      );
    }
  });

  test('names a pet without blocks.json', async () => {
    const petsDir = temp();
    pet(petsDir, 'cat-1', catJson);
    rmSync(join(petsDir, 'cat-1', 'blocks.json'));
    await expect(build(petsDir, temp())).rejects.toThrow(
      /cat-1: missing blocks.json, run `bun run blocks cat-1`/,
    );
  });

  test('names the bad field of an invalid pet.json or blocks.json', async () => {
    const petsDir = temp();
    pet(petsDir, 'cat-1', catJson.replace('"version": 1', '"version": 0'));
    pet(petsDir, 'cat-2', catJson.replace('cat-1', 'cat-2'), {
      'blocks.json': blocksJson.replace('"format": 1', '"format": 2'),
    });
    const error = await build(petsDir, temp()).catch((e: Error) => e);
    expect(String(error).split('\n')).toEqual([
      expect.stringMatching(/cat-1\/pet\.json: version: /),
      expect.stringMatching(/cat-2\/blocks\.json: format: /),
    ]);
  });

  test('rejects a pet over the size limit', async () => {
    const petsDir = temp();
    pet(petsDir, 'cat-1', catJson, { 'blocks.json': blocksJson + ' '.repeat(2 * 1024 * 1024) });
    await expect(build(petsDir, temp())).rejects.toThrow(/cat-1: .*over the 2097152 byte limit/);
  });

  test('rejects a folder whose name is not the id', async () => {
    const petsDir = temp();
    pet(petsDir, 'cat-2', catJson);
    await expect(build(petsDir, temp())).rejects.toThrow(/folder name does not match id cat-1/);
  });

  test('names draw.ts in one line when it is missing, fails to load or throws', async () => {
    const petsDir = temp();
    const draws = {
      'cat-1': null,
      'cat-2': "throw new Error('boom at load');\n",
      'cat-3': 'export default () => {\n',
      'cat-4': "export default () => {\n  throw new Error('boom at draw');\n};\n",
    };
    for (const [id, draw] of Object.entries(draws)) {
      pet(petsDir, id, catJson.replace('cat-1', id));
      if (draw === null) {
        rmSync(join(petsDir, id, 'draw.ts'));
      } else {
        writeFileSync(join(petsDir, id, 'draw.ts'), draw);
      }
    }
    const error = await build(petsDir, temp()).catch((e: Error) => e);
    expect(String(error).split('\n')).toEqual([
      expect.stringMatching(/^BuildError: \S+cat-1\/draw\.ts: missing$/),
      expect.stringMatching(/^\S+cat-2\/draw\.ts: failed to load: boom at load$/),
      expect.stringMatching(/^\S+cat-3\/draw\.ts: failed to load: /),
      expect.stringMatching(/^\S+cat-4\/draw\.ts: draw threw while rendering: boom at draw$/),
    ]);
  });
});
