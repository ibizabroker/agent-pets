import { describe, expect, test } from 'bun:test';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  MAX_PACK_BYTES,
  mirrorFrame,
  parsePack,
  pictureOf,
  type CellFrame,
  type Pack,
  type SheetHandle,
} from '@agent-pets/core';
import {
  FRAME_H,
  FRAME_W,
  MAX_PET_BYTES,
  parseBlocksJson,
  parsePetJson,
  POSES,
  sheetRow,
  sheetSize,
  type BlockFrame,
  type BlocksJson,
  type PetJson,
  type Pose,
  type Side,
} from '../src/format';

const PETS = join(import.meta.dir, '..', 'pets');
const read = (id: string, file: string): unknown =>
  JSON.parse(readFileSync(join(PETS, id, file), 'utf8'));

const cellsOf = (blocks: BlocksJson, frame: BlockFrame): CellFrame =>
  frame.glyphs.map((row, r) =>
    [...row].map((ch, c) => ({
      ch,
      fg: blocks.palette[[...(frame.fg[r] as string)][c] as string] ?? null,
      bg: blocks.palette[[...(frame.bg[r] as string)][c] as string] ?? null,
    })),
  );

const strictCells = (pet: PetJson, blocks: BlocksJson, side: Side, pose: Pose) => {
  const frames = (side === 'right' ? blocks.right : (blocks.left ?? blocks.right))[pose];
  const cells = frames.map((frame) => cellsOf(blocks, frame));
  return pet.facing === 'right' && side === 'left' && pose !== 'sleep'
    ? cells.map(mirrorFrame)
    : cells;
};

describe('core parsePack against the strict reader', () => {
  const ids = readdirSync(PETS);

  test('the library has pets to read', () => {
    expect(ids.length).toBeGreaterThan(0);
  });

  test.each(ids)('%s reads to the same poses, cells and sheet rows', (id) => {
    const petJson = read(id, 'pet.json');
    const blocksJson = read(id, 'blocks.json');
    const pet = parsePetJson(petJson);
    const blocks = parseBlocksJson(blocksJson, pet);
    const pack = parsePack(petJson, blocksJson, 'sheet' as SheetHandle);
    if ('reason' in pack) {
      throw new Error(pack.detail);
    }
    const parsed: Pack = pack;
    expect(parsed).toMatchObject({
      id: pet.id,
      species: pet.species,
      name: pet.name,
      version: pet.version,
      poses: pet.poses,
      behavior: pet.behavior,
    });
    expect(parsed.pictures).toMatchObject({ facing: pet.facing, ...sheetSize(pet) });
    for (const pose of POSES) {
      for (const side of ['right', 'left'] as const) {
        expect(parsed.cells[side][pose]).toEqual(strictCells(pet, blocks, side, pose));
      }
      expect(pictureOf(parsed, pose, 'right', 0)).toMatchObject({
        x: 0,
        y: sheetRow(pose, 'right') * FRAME_H,
        width: FRAME_W,
      });
    }
  });
});

test('core refuses a download at the same size the library refuses to publish', () => {
  expect(MAX_PACK_BYTES).toBe(MAX_PET_BYTES);
});
