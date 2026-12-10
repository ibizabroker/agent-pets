import { describe, expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { inflateSync } from 'node:zlib';
import { BALL_PATH, decodePng, framePath, type Group, type Placed } from '@agent-pets/core';
import type { Picture } from './kitty';
import { pictureBank } from './pictures';

const ART_DIR = join(import.meta.dirname, '../art');
const CAT = framePath('cat', 'walk', 'right', 0);
const DUCK = framePath('duck', 'walk', 'left', 1);

const fileRgba = (file: string) => decodePng(readFileSync(join(ART_DIR, file))).rgba;
const rgbaOf = (picture: Picture): Uint8Array =>
  new Uint8Array(inflateSync(Buffer.from(picture.data, 'base64')));

const same = (a: Uint8Array, b: Uint8Array) => Buffer.compare(a, b) === 0;

const pet = (id: string, file: string, column: number): Placed => ({
  id,
  column,
  columns: 5,
  top: 0,
  rows: 2,
  file,
  picture: { from: 'file', path: file },
  cells: [],
  pack: null,
});
const ball = (column: number, top: number): Placed => ({
  id: 'ball',
  column,
  columns: 1,
  top,
  rows: 1,
  file: BALL_PATH,
  picture: { from: 'file', path: BALL_PATH },
  cells: [],
  pack: null,
});
const groupOf = (...items: Placed[]): Group => {
  const column = Math.min(...items.map((item) => item.column));
  const end = Math.max(...items.map((item) => item.column + item.columns));
  return { column, columns: end - column, items };
};

describe('pictureBank', () => {
  test('a lone pet is its art frame, pixel for pixel', () => {
    const picture = pictureBank(ART_DIR, () => null).of(groupOf(pet('a', CAT, 12)));
    expect([picture.width, picture.height]).toEqual([100, 84]);
    expect(same(rgbaOf(picture), fileRgba(CAT))).toBe(true);
  });

  test('a lone ball is drawn two rows tall, in the row it is on', () => {
    const bank = pictureBank(ART_DIR, () => null);
    const art = fileRgba(BALL_PATH);
    const clear = new Uint8Array(art.length);
    for (const top of [0, 1]) {
      const picture = bank.of(groupOf(ball(30, top)));
      expect([picture.width, picture.height]).toEqual([20, 84]);
      const rgba = rgbaOf(picture);
      expect(same(rgba.slice(top * art.length, (top + 1) * art.length), art)).toBe(true);
      expect(same(rgba.slice((1 - top) * art.length, (2 - top) * art.length), clear)).toBe(true);
    }
  });

  test('overlapping pets become one picture as wide as the cells they span', () => {
    const picture = pictureBank(ART_DIR, () => null).of(
      groupOf(pet('a', CAT, 10), pet('b', DUCK, 13)),
    );
    expect([picture.width, picture.height]).toEqual([160, 84]);
  });

  test('a frame seen before is not encoded again, wherever the pet has walked to', () => {
    const bank = pictureBank(ART_DIR, () => null);
    expect(bank.of(groupOf(pet('a', CAT, 40)))).toBe(bank.of(groupOf(pet('a', CAT, 12))));
    expect(bank.of(groupOf(ball(3, 1)))).not.toBe(bank.of(groupOf(ball(3, 0))));
  });
});
