import { describe, expect, test } from 'bun:test';
import { parseBlocksJson, parsePetJson } from '../format';
import { blockPoses, blocksJson, petJson, rejectsAt } from './fixtures.test-util';

type Raw = Record<string, any>;

const rightPet = parsePetJson(petJson());
const bothPet = parsePetJson({ ...petJson(), facing: 'both' });

describe('parseBlocksJson', () => {
  test('parses a valid blocks.json unchanged', () => {
    expect(parseBlocksJson(blocksJson(), rightPet)).toEqual(blocksJson() as never);
  });

  test('round-trips through JSON', () => {
    const blocks = parseBlocksJson(blocksJson(), rightPet);
    expect(parseBlocksJson(JSON.parse(JSON.stringify(blocks)), rightPet)).toEqual(blocks);
  });

  test('accepts blank glyph rows', () => {
    const raw: Raw = blocksJson();
    raw.right.sit[0].glyphs[0] = '     ';
    expect(parseBlocksJson(raw, rightPet).right.sit[0]?.glyphs[0]).toBe('     ');
  });

  test('reads left grids when the pet faces both ways', () => {
    const raw = { ...blocksJson(), left: blockPoses() };
    expect(parseBlocksJson(raw, bothPet).left).toEqual(blockPoses() as never);
  });

  const cases: [string, string, (b: Raw) => unknown][] = [
    ['a newer format', 'format', (b) => (b.format = 2)],
    ['an uppercase hash', 'sheetSha256', (b) => (b.sheetSha256 = 'A'.repeat(64))],
    ['a short hash', 'sheetSha256', (b) => (b.sheetSha256 = 'a'.repeat(63))],
    ['a palette key of two characters', 'palette.ab', (b) => (b.palette.ab = '#000000')],
    ['a palette color that is not hex', 'palette.o', (b) => (b.palette.o = 'orange')],
    ['left grids on a right-facing pet', 'left', (b) => (b.left = blockPoses())],
    ['a missing pose', 'right.play', (b) => delete b.right.play],
    ['a pose with no frames', 'right.sleep', (b) => (b.right.sleep = [])],
    [
      'more frames than the pose has',
      'right.sleep',
      (b) => (b.right.sleep = Array(7).fill(b.right.sleep[0])),
    ],
    ['a third row', 'right.walk[1].glyphs', (b) => b.right.walk[1].glyphs.push('     ')],
    ['a short row', 'right.sit[0].glyphs[1]', (b) => (b.right.sit[0].glyphs[1] = '▗▟█•')],
    [
      'a color key missing from the palette',
      'right.sit[0].fg[0]',
      (b) => (b.right.sit[0].fg[0] = '...ox'),
    ],
    ['a missing bg', 'right.walk[0].bg', (b) => delete b.right.walk[0].bg],
  ];

  for (const [name, field, mutate] of cases) {
    test(`rejects ${name} at ${field}`, () => {
      const raw: Raw = blocksJson();
      mutate(raw);
      rejectsAt(() => parseBlocksJson(raw, rightPet), field);
    });
  }

  test('rejects missing left grids on a pet facing both ways', () => {
    rejectsAt(() => parseBlocksJson(blocksJson(), bothPet), 'left');
  });
});
