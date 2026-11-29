import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  GlobalFonts,
  createCanvas,
  loadImage,
  type Canvas,
  type Image,
  type SKRSContext2D,
} from '@napi-rs/canvas';
import { PET_KINDS } from '@agent-pets/core';
import { FRAME_H, FRAME_W, drawFrame } from '../src/pets';
import type { Ctx2D } from '../src/ctx';

const ROOT = join(import.meta.dir, '../../..');
const PUBLIC = join(ROOT, 'site/public');
const FONTS = join(ROOT, 'site/src/styles/fonts');
const TERMINAL = '#1d1814';
const LINE = '#3d332c';
const TEXT = '#ece2d6';
const DIM = '#a29383';
const TAGLINE = "Small pixel pets for your coding agent's terminal.";

const SPRITE_SCALE = 8;
const TOUCH_ICON = 180;

GlobalFonts.registerFromPath(join(FONTS, 'fredoka-latin.woff2'), 'Fredoka');
GlobalFonts.registerFromPath(join(FONTS, 'figtree-latin.woff2'), 'Figtree');

function sittingPet(kind: (typeof PET_KINDS)[number]): Canvas {
  const frame = createCanvas(FRAME_W * SPRITE_SCALE, FRAME_H * SPRITE_SCALE);
  const g = frame.getContext('2d');
  g.scale(SPRITE_SCALE, SPRITE_SCALE);
  drawFrame(g as unknown as Ctx2D, kind, 'sit', 0, 'right');
  const { data, width, height } = g.getImageData(0, 0, frame.width, frame.height);
  let left = width,
    top = height,
    right = 0,
    bottom = 0;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if ((data[(y * width + x) * 4 + 3] ?? 0) > 8) {
        left = Math.min(left, x);
        right = Math.max(right, x);
        top = Math.min(top, y);
        bottom = Math.max(bottom, y);
      }
    }
  }
  const trimmed = createCanvas(right - left + 1, bottom - top + 1);
  trimmed.getContext('2d').drawImage(frame, -left, -top);
  return trimmed;
}

function placeOnFloor(
  g: SKRSContext2D,
  img: Canvas,
  x: number,
  y: number,
  w: number,
  h: number,
): void {
  const s = Math.min(w / img.width, h / img.height);
  g.drawImage(
    img,
    x + (w - img.width * s) / 2,
    y + h - img.height * s,
    img.width * s,
    img.height * s,
  );
}

type Card = {
  readonly width: number;
  readonly height: number;
  readonly scale: number;
  readonly radius: number;
  readonly markTop: number;
  readonly markSize: number;
  readonly nameSize: number;
  readonly nameBaseline: number;
  readonly taglineSize: number;
  readonly taglineBaseline: number;
  readonly stripTop: number;
  readonly petLeft: number;
  readonly petStep: number;
  readonly petTop: number;
  readonly petWidth: number;
  readonly petHeight: number;
};

const README_BANNER: Card = {
  width: 1280,
  height: 360,
  scale: 2,
  radius: 28,
  markTop: 26,
  markSize: 96,
  nameSize: 76,
  nameBaseline: 100,
  taglineSize: 24,
  taglineBaseline: 146,
  stripTop: 168,
  petLeft: 140,
  petStep: 270,
  petTop: 190,
  petWidth: 220,
  petHeight: 150,
};

const LINK_PREVIEW: Card = {
  width: 1200,
  height: 630,
  scale: 1,
  radius: 0,
  markTop: 62,
  markSize: 150,
  nameSize: 118,
  nameBaseline: 180,
  taglineSize: 36,
  taglineBaseline: 262,
  stripTop: 318,
  petLeft: 90,
  petStep: 265,
  petTop: 362,
  petWidth: 225,
  petHeight: 215,
};

function drawCard(card: Card, mark: Image): Buffer {
  const canvas = createCanvas(card.width * card.scale, card.height * card.scale);
  const g = canvas.getContext('2d');
  g.scale(card.scale, card.scale);
  g.beginPath();
  g.roundRect(0, 0, card.width, card.height, card.radius);
  g.fillStyle = TERMINAL;
  g.fill();
  g.fillStyle = LINE;
  g.fillRect(0, card.stripTop, card.width, 2);
  PET_KINDS.forEach((kind, i) =>
    placeOnFloor(
      g,
      sittingPet(kind),
      card.petLeft + i * card.petStep,
      card.petTop,
      card.petWidth,
      card.petHeight,
    ),
  );

  g.font = `600 ${card.nameSize}px Fredoka`;
  const nameWidth = g.measureText('agent-pets').width;
  const gap = card.markSize / 24;
  const left = (card.width - (card.markSize + gap + nameWidth)) / 2;
  g.drawImage(mark, left, card.markTop, card.markSize, card.markSize);
  g.fillStyle = TEXT;
  g.textAlign = 'left';
  g.fillText('agent-pets', left + card.markSize + gap, card.nameBaseline);
  g.font = `400 ${card.taglineSize}px Figtree`;
  g.fillStyle = DIM;
  g.textAlign = 'center';
  g.fillText(TAGLINE, card.width / 2, card.taglineBaseline);
  return canvas.toBuffer('image/png');
}

function drawTouchIcon(mark: Image): Buffer {
  const canvas = createCanvas(TOUCH_ICON, TOUCH_ICON);
  const g = canvas.getContext('2d');
  g.fillStyle = TERMINAL;
  g.fillRect(0, 0, TOUCH_ICON, TOUCH_ICON);
  g.drawImage(mark, 0, 0, TOUCH_ICON, TOUCH_ICON);
  return canvas.toBuffer('image/png');
}

const mark = await loadImage(readFileSync(join(PUBLIC, 'favicon.svg')));
writeFileSync(join(PUBLIC, 'banner.png'), drawCard(README_BANNER, mark));
writeFileSync(join(PUBLIC, 'link-preview.png'), drawCard(LINK_PREVIEW, mark));
writeFileSync(join(PUBLIC, 'apple-touch-icon.png'), drawTouchIcon(mark));
