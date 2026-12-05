import { describe, expect, test } from 'bun:test';
import { Window } from 'happy-dom';
import { POSES, type CellFrame } from '@agent-pets/core';
import type { Adopt } from './adopt';
import type { PoseBlocks } from './blocks';
import { createCard, type CardArt } from './card';
import { pet } from './fixtures';

const document = new Window().document as unknown as Document;
const size = { width: 10, height: 21 };

const cellFrame = (ch: string): CellFrame => [
  Array.from({ length: 5 }, () => ({ ch, fg: null, bg: null })),
  Array.from({ length: 5 }, () => ({ ch, fg: null, bg: null })),
];

const blocks = Object.fromEntries(
  POSES.map((pose) => [pose, [cellFrame('a'), cellFrame('b')]]),
) as unknown as PoseBlocks;
const art = (): CardArt => ({
  blocks: Promise.resolve(blocks),
  sheetUrl: Promise.resolve('pets/cat-1/sheet.png'),
});
const signal = new AbortController().signal;

const open = (load: () => CardArt, adopt: Adopt = async () => true) => {
  const loads: string[] = [];
  const card = createCard(document, pet('cat', 1, 'Loaf'), {
    load: (each) => {
      loads.push(each.id);
      return load();
    },
    adopt,
    open: () => {},
    size,
    elapsed: () => 0,
  });
  const sheet = card.element.querySelector<HTMLElement>('.lib-sheet')!;
  const thumb = card.element.querySelector<HTMLImageElement>('.lib-thumb')!;
  const button = card.element.querySelector<HTMLButtonElement>('.lib-adopt')!;
  const cells = () => [...card.element.querySelectorAll('.pet-cell')].map((c) => c.textContent);
  return { card, sheet, thumb, button, loads, cells };
};

describe('a library card before its art loads', () => {
  test('shows the name, the kind and the thumbnail, and never the id', () => {
    const { card, thumb, sheet } = open(art);
    expect(card.element.querySelector('.lib-name')!.textContent).toBe('Loaf');
    expect(card.element.querySelector('.lib-kind')!.textContent).toBe('Cat');
    expect(thumb.getAttribute('src')).toBe('pets/cat-1/thumb.png');
    expect(thumb.getAttribute('loading')).toBe('lazy');
    expect(sheet.hidden).toBe(true);
    expect(card.element.textContent).not.toContain('cat-1');
  });

  test('keeps a long name on one line and offers it whole as a title', () => {
    const { card } = open(art);
    expect(card.element.querySelector<HTMLElement>('.lib-name')!.title).toBe('Loaf');
  });

  test('keeps the picture and blocks in a well hidden from screen readers', () => {
    const { card } = open(art);
    const stage = card.element.querySelector('.pet-stage')!;
    expect(stage.getAttribute('aria-hidden')).toBe('true');
    expect(stage.textContent).toBe('pictureblocks');
  });

  test('draws nothing while there is no art', () => {
    const { card, cells } = open(art);
    card.draw(0);
    expect(cells()).toEqual([]);
  });
});

describe('a library card once its art loads', () => {
  test('swaps the thumbnail for the sheet and the first walk frame', async () => {
    const { card, sheet, thumb, cells } = open(art);
    await card.load(signal);
    card.draw(0);
    expect(card.ready).toBe(true);
    expect(thumb.hidden).toBe(true);
    expect(sheet.hidden).toBe(false);
    expect(sheet.style.backgroundImage).toContain('pets/cat-1/sheet.png');
    expect(sheet.style.backgroundPosition).toBe('0px 0px');
    expect(cells()).toEqual(Array(10).fill('a'));
  });

  test('says what the pet is doing under the well, as the home card does', async () => {
    const {
      card,
      card: { element },
    } = open(art);
    await card.load(signal);
    const word = () => element.querySelector('.lib-pose')!.textContent;
    card.draw(0);
    expect(word()).toBe('walking');
    card.draw(3200);
    expect(word()).toBe('sitting');
    card.draw(6400);
    expect(word()).toBe('sleeping');
    card.draw(9600);
    expect(word()).toBe('playing');
  });

  test('moves through the poses 3.2 seconds apart, a row of the sheet each', async () => {
    const { card, sheet } = open(art);
    await card.load(signal);
    card.draw(3200 + 250);
    expect(sheet.style.backgroundPosition).toBe('-100px -42px');
    card.draw(6400);
    expect(sheet.style.backgroundPosition).toBe('0px -84px');
    card.draw(9600);
    expect(sheet.style.backgroundPosition).toBe('0px -126px');
  });

  test('picks the block frame by the spread rule', async () => {
    const { card, cells } = open(art);
    await card.load(signal);
    card.draw(0);
    expect(cells()[0]).toBe('a');
    card.draw(700);
    expect(cells()[0]).toBe('b');
  });

  test('loads once however often it is asked', async () => {
    const { card, loads } = open(art);
    await Promise.all([card.load(signal), card.load(signal)]);
    await card.load(signal);
    expect(loads).toEqual(['cat-1']);
  });
});

describe('a library card while its sheet is still coming', () => {
  test('draws the first block frame as soon as the blocks arrive', async () => {
    let arrive: (url: string) => void = () => {};
    const { card, sheet, thumb, cells } = open(() => ({
      blocks: Promise.resolve(blocks),
      sheetUrl: new Promise<string>((resolve) => (arrive = resolve)),
    }));
    const loaded = card.load(signal);
    await Promise.resolve();
    await Promise.resolve();
    expect(cells()).toEqual(Array(10).fill('a'));
    expect(thumb.hidden).toBe(false);
    expect(sheet.hidden).toBe(true);
    arrive('pets/cat-1/sheet.png');
    await loaded;
    expect(sheet.hidden).toBe(false);
  });

  test('ignores art that arrives after it was disposed', async () => {
    const { card, sheet, cells } = open(art);
    const loaded = card.load(signal);
    card.dispose();
    await loaded;
    expect(sheet.hidden).toBe(true);
    expect(cells()).toEqual([]);
  });
});

describe('a library card whose art fails', () => {
  test('keeps the thumbnail and never draws', async () => {
    const { card, thumb, sheet, cells } = open(() => ({
      blocks: Promise.reject(new Error('404')),
      sheetUrl: Promise.reject(new Error('404')),
    }));
    await card.load(signal);
    card.draw(0);
    expect(card.ready).toBe(false);
    expect(thumb.hidden).toBe(false);
    expect(sheet.hidden).toBe(true);
    expect(cells()).toEqual([]);
  });
});

describe('the Adopt button on a card', () => {
  test('names the pet it adopts and asks for that pet when pressed', async () => {
    const asked: string[] = [];
    const { button } = open(art, async (each) => {
      asked.push(each.id);
      return true;
    });
    expect(button.textContent).toBe('Adopt');
    expect(button.getAttribute('aria-label')).toBe('Adopt Loaf the cat');
    button.click();
    expect(asked).toEqual(['cat-1']);
  });

  test('says Copied for a moment after a copy', async () => {
    const { button } = open(art);
    button.click();
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(button.textContent).toBe('Copied');
  });

  test('keeps saying Adopt when the copy was blocked', async () => {
    const { button } = open(art, async () => false);
    button.click();
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(button.textContent).toBe('Adopt');
  });
});
