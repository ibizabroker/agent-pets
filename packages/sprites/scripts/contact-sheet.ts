import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { createCanvas, loadImage } from '@napi-rs/canvas';
import { POSES, framePath, type ArtManifest, type Facing } from '@agent-pets/core';
import { FRAME_H, FRAME_W } from '../src/pets';

const SCALE = 2;
const LABEL_W = 190;
const GAP = 6;

/** Every frame of every pose, both facings, labeled on a dark background at 2x. */
export async function writeContactSheet(artDir: string): Promise<void> {
  const manifest = JSON.parse(readFileSync(join(artDir, 'art.json'), 'utf8')) as ArtManifest;
  const pets = Object.values(manifest.pets);
  const cols = Math.max(...pets.flatMap((p) => POSES.map((pose) => p.poses[pose].count)));
  const cw = FRAME_W * SCALE,
    ch = FRAME_H * SCALE;
  const rows = pets.length * POSES.length * 2;
  const canvas = createCanvas(LABEL_W + cols * (cw + GAP), rows * (ch + GAP));
  const g = canvas.getContext('2d');
  g.fillStyle = '#1b1d23';
  g.fillRect(0, 0, canvas.width, canvas.height);
  g.font = '20px sans-serif';
  let row = 0;
  for (const art of pets) {
    for (const pose of POSES) {
      for (const facing of ['right', 'left'] as Facing[]) {
        const y = row * (ch + GAP);
        const { count, fps } = art.poses[pose];
        g.fillStyle = '#d7dae0';
        g.fillText(`${art.kind} ${pose}`, 8, y + 40);
        g.fillStyle = '#7c818c';
        g.fillText(`${facing}  ${count}f @ ${fps}fps`, 8, y + 70);
        for (let i = 0; i < count; i++) {
          const x = LABEL_W + i * (cw + GAP);
          g.fillStyle = '#23262d';
          g.fillRect(x, y, cw, ch);
          g.drawImage(
            await loadImage(join(artDir, framePath(art.kind, pose, facing, i))),
            x,
            y,
            cw,
            ch,
          );
        }
        row++;
      }
    }
  }
  writeFileSync(join(artDir, 'contact-sheet.png'), canvas.toBuffer('image/png'));
}
