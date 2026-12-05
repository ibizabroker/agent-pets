import draws from '@pet/draws';
import {
  BOX,
  FRAME_H,
  FRAME_W,
  sidesOf,
  type BlocksJson,
  type PetJson,
  type Pose,
  type Side,
} from '../format';
import { paintCell, pickBlock } from './cells';
import { showingAt, type Showing } from './cycle';

export type ArtifactData = { readonly pet: PetJson; readonly blocks: BlocksJson | null };

type Painter = (showing: Showing) => void;

const POSE_WORDS: Readonly<Record<Pose, string>> = {
  walk: 'walking',
  sit: 'sitting',
  sleep: 'sleeping',
  play: 'playing',
};

const BLANK = { ch: ' ', fg: null, bg: null } as const;

const node = <K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className: string,
  ...children: (Node | string)[]
): HTMLElementTagNameMap[K] => {
  const element = document.createElement(tag);
  element.className = className;
  element.append(...children);
  return element;
};

const picture = (
  id: string,
  side: Side,
  className: string,
  painters: Painter[],
): HTMLCanvasElement => {
  const draw = draws[id]!;
  const canvas = node('canvas', className);
  canvas.width = FRAME_W;
  canvas.height = FRAME_H;
  const ctx = canvas.getContext('2d')!;
  painters.push(({ pose, frame }) => {
    ctx.clearRect(0, 0, FRAME_W, FRAME_H);
    draw(ctx, pose, frame, side);
  });
  return canvas;
};

const blocks = (data: ArtifactData, side: Side, painters: Painter[]): HTMLElement => {
  const cells = Array.from({ length: BOX.columns * BOX.rows }, () => node('span', 'pet-cell'));
  const element = node('span', 'pet-blocks', ...cells);
  painters.push(({ pose, frame: index }) => {
    const set = data.blocks;
    const frames = set?.[side]?.[pose];
    element.classList.toggle('pet-blocks-empty', frames === undefined);
    if (set === null || frames === undefined) {
      cells.forEach((cell) => paintCell(cell, BLANK));
      return;
    }
    const picked = pickBlock(frames, index, data.pet.poses[pose].count);
    cells.forEach((cell, i) => {
      const row = Math.floor(i / BOX.columns);
      const column = i % BOX.columns;
      paintCell(cell, {
        ch: [...picked.glyphs[row]!][column]!,
        fg: set.palette[[...picked.fg[row]!][column]!] ?? null,
        bg: set.palette[[...picked.bg[row]!][column]!] ?? null,
      });
    });
  });
  return element;
};

const figure = (art: Node, ...lines: string[]) =>
  node(
    'figure',
    'pet-figure',
    art,
    node('figcaption', 'pet-caption', ...lines.map((line) => node('span', '', line))),
  );

const sideLines = (facing: PetJson['facing'], side: Side) => (facing === 'both' ? [side] : []);

const stage = (data: ArtifactData, side: Side, painters: Painter[]) =>
  node(
    'div',
    'pet-stage',
    figure(
      picture(data.pet.id, side, 'pet-picture', painters),
      'picture',
      ...sideLines(data.pet.facing, side),
    ),
    figure(blocks(data, side, painters), 'blocks', ...sideLines(data.pet.facing, side)),
  );

const card = (data: ArtifactData, painters: Painter[]) => {
  const pose = node('span', 'pet-pose');
  painters.push((showing) => {
    pose.textContent = POSE_WORDS[showing.pose];
  });
  return node(
    'article',
    'pet-card',
    node('div', 'pet-well', ...sidesOf(data.pet.facing).map((side) => stage(data, side, painters))),
    node('p', 'pet-label', node('span', 'pet-name', data.pet.name), pose),
  );
};

const pixelCheck = ({ pet }: ArtifactData, painters: Painter[]) =>
  node(
    'section',
    'pixel-check',
    node('h2', 'section-title', 'Pixel check at 4x'),
    node(
      'div',
      'pixel-well',
      ...sidesOf(pet.facing).map((side) =>
        figure(picture(pet.id, side, 'pixel-picture', painters), ...sideLines(pet.facing, side)),
      ),
    ),
  );

const fact = (label: string, value: string, mono = false) =>
  node('div', 'fact', node('dt', '', label), node('dd', mono ? 'mono' : '', value));

const header = ({ pet, blocks: petBlocks }: ArtifactData, level: 'h1' | 'h2') =>
  node(
    'header',
    'head',
    node(level, 'title', `${pet.emoji} ${pet.name}`),
    node(
      'dl',
      'facts',
      fact('id', pet.id, true),
      fact('species', pet.species, true),
      fact('version', String(pet.version)),
      fact('format', String(pet.format)),
      fact('facing', pet.facing),
      fact('blocks', petBlocks === null ? 'no blocks.json yet' : 'blocks.json'),
    ),
  );

type Entry = { readonly pet: PetJson; readonly painters: readonly Painter[] };

const animate = (entries: readonly Entry[]) => {
  let start: number | undefined;
  const shown = new Map<Entry, string>();
  const tick = (now: number) => {
    start ??= now;
    for (const entry of entries) {
      const showing = showingAt(entry.pet, now - start);
      const key = `${showing.pose}-${showing.frame}`;
      if (key !== shown.get(entry)) {
        shown.set(entry, key);
        entry.painters.forEach((paint) => paint(showing));
      }
    }
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
};

const section = (data: ArtifactData, level: 'h1' | 'h2', entries: Entry[]) => {
  const painters: Painter[] = [];
  entries.push({ pet: data.pet, painters });
  return node(
    'section',
    'pet-section',
    header(data, level),
    node('div', 'bench', card(data, painters), pixelCheck(data, painters)),
  );
};

const mount = (app: HTMLElement, pets: readonly ArtifactData[]) => {
  const entries: Entry[] = [];
  const many = pets.length > 1;
  app.classList.toggle('many', many);
  app.replaceChildren(
    ...(many ? [node('h1', 'page-title', 'Pets for review')] : []),
    ...pets.map((data) => section(data, many ? 'h2' : 'h1', entries)),
  );
  animate(entries);
};

mount(
  document.getElementById('app')!,
  JSON.parse(document.getElementById('pet-data')!.textContent!) as ArtifactData[],
);
