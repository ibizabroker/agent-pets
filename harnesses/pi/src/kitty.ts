import { deflateSync } from 'node:zlib';
import type { Bitmap } from '@agent-pets/core';

const CHUNK = 4096;

const apc = (controls: string, data = '') => `\x1b_G${controls};${data}\x1b\\`;

export type Picture = { readonly width: number; readonly height: number; readonly data: string };

export const encodePicture = ({ width, height, rgba }: Bitmap): Picture => ({
  width,
  height,
  data: deflateSync(rgba).toString('base64'),
});

type Box = { readonly id: number; readonly columns: number; readonly rows: number };

export const drawPicture = ({ width, height, data }: Picture, { id, columns, rows }: Box) => {
  const head = `a=T,f=32,o=z,s=${width},v=${height},C=1,c=${columns},r=${rows},i=${id},q=2`;
  let out = '';
  for (let at = 0; at < data.length || at === 0; at += CHUNK) {
    const more = at + CHUNK < data.length ? 1 : 0;
    out += apc(at === 0 ? `${head},m=${more}` : `m=${more}`, data.slice(at, at + CHUNK));
  }
  return out;
};

export const deletePicture = (id: number) => apc(`a=d,d=I,i=${id},q=2`);
