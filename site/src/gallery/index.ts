import './gallery.css';
import '../shared/pet-well.css';
import { cellFrameOf, POSES, type Cell, type PetKind, type Pose } from '@agent-pets/core';
import { ART, frameUrl } from '../shared/art';
import type { Site } from '../shared/site';
import { paintCell } from '../terminal/blocks';
import type { CellSize } from '../terminal/layout';
import { showingAt, type Showing } from './cycle';

const KINDS: readonly PetKind[] = ['cat', 'dog', 'duck', 'crab'];

const KIND_NAMES: Readonly<Record<PetKind, string>> = {
  cat: 'Cat',
  dog: 'Dog',
  duck: 'Duck',
  crab: 'Crab',
};

const POSE_WORDS: Readonly<Record<Pose, string>> = {
  walk: 'walking',
  sit: 'sitting',
  sleep: 'sleeping',
  play: 'playing',
};

const FACING = 'right';

const span = (className: string, text = ''): HTMLSpanElement => {
  const node = document.createElement('span');
  node.className = className;
  node.textContent = text;
  return node;
};

export const paintBlocks = (
  target: HTMLElement,
  cells: readonly (readonly Cell[])[],
  size: CellSize,
): void => {
  target.replaceChildren(
    ...cells.flat().map((cell) => {
      const node = span('pet-cell');
      paintCell(node, cell, size);
      return node;
    }),
  );
};

const drawBlocks = (
  target: HTMLElement,
  kind: PetKind,
  { pose, frame }: Showing,
  size: CellSize,
) => {
  paintBlocks(
    target,
    cellFrameOf(kind, pose, frame, ART.pets[kind].poses[pose].count, FACING),
    size,
  );
};

const preload = (kind: PetKind) => {
  for (const pose of POSES) {
    for (let i = 0; i < ART.pets[kind].poses[pose].count; i++) {
      new Image().src = frameUrl(kind, pose, FACING, i);
    }
  }
};

const card = (kind: PetKind, site: Site, size: CellSize) => {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'pet-card';

  const picture = document.createElement('img');
  picture.className = 'pet-picture';
  picture.width = 50;
  picture.height = 42;
  picture.alt = '';
  const blocks = span('pet-blocks');

  const stage = span('pet-stage');
  stage.setAttribute('aria-hidden', 'true');
  const pictureFigure = span('pet-figure');
  pictureFigure.append(picture, span('pet-caption', 'picture'));
  const blocksFigure = span('pet-figure');
  blocksFigure.append(blocks, span('pet-caption', 'blocks'));
  stage.append(pictureFigure, blocksFigure);

  const pose = span('pet-pose');
  pose.setAttribute('aria-hidden', 'true');
  const command = `/pet add ${kind}`;
  const label = span('pet-label');
  label.append(span('pet-name', KIND_NAMES[kind]), pose);
  const code = document.createElement('code');
  code.className = 'pet-command';
  code.textContent = command;

  button.append(stage, label, code);
  button.addEventListener('click', () => site.typeCommand(command));

  let shown = '';
  const show = (showing: Showing) => {
    const key = `${showing.pose}-${showing.frame}`;
    if (key === shown) {
      return;
    }
    shown = key;
    picture.src = frameUrl(kind, showing.pose, FACING, showing.frame);
    drawBlocks(blocks, kind, showing, size);
    pose.textContent = POSE_WORDS[showing.pose];
  };
  return { button, show };
};

export const mountGallery = (slot: HTMLElement, site: Site): void => {
  const style = getComputedStyle(slot);
  const size = {
    width: parseFloat(style.getPropertyValue('--term-col')),
    height: parseFloat(style.getPropertyValue('--term-row')),
  };
  const cards = KINDS.map((kind) => ({ kind, ...card(kind, site, size) }));
  const list = document.createElement('div');
  list.className = 'pet-cards';
  list.append(...cards.map((c) => c.button));
  slot.replaceChildren(list);
  KINDS.forEach(preload);

  let start: number | undefined;
  const tick = (now: number) => {
    start ??= now;
    for (const { kind, show } of cards) {
      show(showingAt(ART.pets[kind], now - start));
    }
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
};
