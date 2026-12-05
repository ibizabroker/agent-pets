import { afterEach, describe, expect, test } from 'bun:test';
import { createHash } from 'node:crypto';
import { cpSync, existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import {
  BlocksError,
  OXFMT_BIN,
  OXFMT_CONFIG,
  blocksText,
  oxfmt,
  preview,
  runBlocks,
} from '../scripts/blocks';
import { parseBlocksJson, parsePetJson, type BlocksJson } from '../src/format';
import { renderSheet } from '../src/render';
import draw from './fixtures/pets/cat-1/draw';

const root = join(import.meta.dir, '..');
const scratch = join(root, 'test');
const fixture = join(import.meta.dir, 'fixtures', 'pets', 'cat-1');
const cat = parsePetJson(JSON.parse(readFileSync(join(fixture, 'pet.json'), 'utf8')));
const sheetSha = createHash('sha256').update(renderSheet(cat, draw)).digest('hex');
const temps: string[] = [];

const petsDir = (): string => {
  const dir = mkdtempSync(join(scratch, '.blocks-test-'));
  temps.push(dir);
  cpSync(fixture, join(dir, 'cat-1'), { recursive: true });
  rmSync(join(dir, 'cat-1', 'blocks.json'), { force: true });
  const drawPath = join(dir, 'cat-1', 'draw.ts');
  const source = readFileSync(drawPath, 'utf8').replaceAll('../../../../src/', `${root}/src/`);
  writeFileSync(drawPath, source);
  return dir;
};

const oxfmtAccepts = (path: string): boolean =>
  Bun.spawnSync({
    cmd: [OXFMT_BIN, '--check', '-c', OXFMT_CONFIG, path],
  }).exitCode === 0;

const blocksPath = (dir: string) => join(dir, 'cat-1', 'blocks.json');

afterEach(() => {
  for (const dir of temps.splice(0)) {
    rmSync(dir, { recursive: true, force: true });
  }
});

describe('oxfmt binary', () => {
  test('names the missing binary and says to run bun install', () => {
    const missing = join(tmpdir(), 'no-such-dir', 'oxfmt');
    expect(() => oxfmt('{}', missing)).toThrow(
      new BlocksError(`${missing} is missing; run bun install`),
    );
  });
});

describe('bun run blocks', () => {
  test('drafts a blocks.json that parses and records the sheet hash', async () => {
    const dir = petsDir();
    await runBlocks(dir, 'cat-1', 'draft');
    const blocks = parseBlocksJson(JSON.parse(readFileSync(blocksPath(dir), 'utf8')), cat);
    expect(blocks.sheetSha256).toBe(sheetSha as never);
  });

  test('writes blocks.json the way oxfmt formats it', async () => {
    const dir = petsDir();
    await runBlocks(dir, 'cat-1', 'draft');
    expect(oxfmtAccepts(blocksPath(dir))).toBe(true);
  });

  test('writes blocks.json the way oxfmt formats it for a recolored pet', async () => {
    const dir = petsDir();
    const drawPath = join(dir, 'cat-1', 'draw.ts');
    writeFileSync(
      drawPath,
      readFileSync(drawPath, 'utf8').replace(/fur: '#[0-9A-Fa-f]{6}'/, "fur: '#4CA4F6'"),
    );
    await runBlocks(dir, 'cat-1', 'draft');
    expect(oxfmtAccepts(blocksPath(dir))).toBe(true);
  });

  test.each([1, 2, 3, 6])('formats poses cut to %i frames the way oxfmt does', async (count) => {
    const dir = petsDir();
    const drafted = await runBlocks(dir, 'cat-1', 'draft');
    const take = (frames: BlocksJson['right']['walk']) =>
      Array.from({ length: count }, (_, i) => frames[i % frames.length]!);
    const cut = (poses: BlocksJson['right']): BlocksJson['right'] => ({
      walk: take(poses.walk),
      sit: take(poses.sit),
      sleep: take(poses.sleep),
      play: take(poses.play),
    });
    const blocks: BlocksJson = {
      ...drafted,
      right: cut(drafted.right),
      ...(drafted.left === undefined ? {} : { left: cut(drafted.left) }),
    };
    writeFileSync(blocksPath(dir), blocksText(blocks));
    expect(oxfmtAccepts(blocksPath(dir))).toBe(true);
  });

  test('refuses to overwrite an existing blocks.json without --force', async () => {
    const dir = petsDir();
    writeFileSync(blocksPath(dir), 'polished\n');
    await expect(runBlocks(dir, 'cat-1', 'draft')).rejects.toThrow(BlocksError);
    expect(readFileSync(blocksPath(dir), 'utf8')).toBe('polished\n');
  });

  test('redrafts over an existing blocks.json with --force', async () => {
    const dir = petsDir();
    writeFileSync(blocksPath(dir), 'polished\n');
    await runBlocks(dir, 'cat-1', 'force');
    expect(parseBlocksJson(JSON.parse(readFileSync(blocksPath(dir), 'utf8')), cat)).toBeDefined();
  });

  test('changes only sheetSha256 with --confirm', async () => {
    const dir = petsDir();
    await runBlocks(dir, 'cat-1', 'draft');
    const polished = readFileSync(blocksPath(dir), 'utf8')
      .replace(sheetSha, '0'.repeat(64))
      .replace(/"a": "#[0-9a-f]{6}"/, '"a": "#123456"');
    writeFileSync(blocksPath(dir), polished);
    await runBlocks(dir, 'cat-1', 'confirm');
    expect(readFileSync(blocksPath(dir), 'utf8')).toBe(polished.replace('0'.repeat(64), sheetSha));
    expect(polished).toContain('"a": "#123456"');
  });

  test('names the missing path in one line when the pet does not exist', async () => {
    const dir = petsDir();
    const error = await runBlocks(dir, 'no-such-pet', 'draft').catch((e: unknown) => e);
    expect(error).toBeInstanceOf(BlocksError);
    expect((error as Error).message).toBe(`${join(dir, 'no-such-pet', 'pet.json')} does not exist`);
  });

  test('refuses --confirm when there is no blocks.json to confirm', async () => {
    const dir = petsDir();
    await expect(runBlocks(dir, 'cat-1', 'confirm')).rejects.toThrow(BlocksError);
    expect(existsSync(blocksPath(dir))).toBe(false);
  });

  test('refuses --confirm on a blocks.json that does not parse', async () => {
    const dir = petsDir();
    writeFileSync(blocksPath(dir), '{}\n');
    await expect(runBlocks(dir, 'cat-1', 'confirm')).rejects.toThrow('blocks.json: ');
    expect(readFileSync(blocksPath(dir), 'utf8')).toBe('{}\n');
  });

  test('previews every pose as colored block rows', async () => {
    const dir = petsDir();
    const text = preview(await runBlocks(dir, 'cat-1', 'draft'));
    expect(text).toContain('walk (');
    expect(text).toContain('\x1b[38;2;');
  });
});
