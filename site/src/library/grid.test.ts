import { describe, expect, test } from 'bun:test';
import { Window } from 'happy-dom';
import { pet } from './fixtures';
import { mountGrid } from './grid';

const pets = (count: number) =>
  Array.from({ length: count }, (_, i) => pet('cat', i + 1, `Cat ${i + 1}`));

const show = (pets: ReturnType<typeof import('./fixtures').pet>[]) => ({
  body: { layout: 'flat' as const, pets },
  spotlight: null,
  open: () => {},
  back: () => {},
});

const open = (clipboard: string[] = []) => {
  const window = new Window();
  Object.assign(window, {
    IntersectionObserver: class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
    matchMedia: () => ({ matches: false }),
  });
  Object.defineProperty(window.navigator, 'clipboard', {
    value: {
      writeText: async (text: string) => {
        clipboard.push(text);
      },
    },
  });
  const document = window.document as unknown as Document;
  const slot = document.createElement('div');
  document.body.append(slot);
  const grid = mountGrid(slot, {
    size: { width: 10, height: 21 },
    load: () => {
      throw new Error('not needed');
    },
  });
  const names = () => [...slot.querySelectorAll('.lib-name')].map((n) => n.textContent);
  const more = () => slot.querySelector<HTMLButtonElement>('.lib-more')!;
  const count = () => slot.querySelector('.lib-count')?.textContent;
  return { slot, grid, names, more, count, document };
};

describe('the library grid', () => {
  test('shows the first 24 pets in the order given', () => {
    const { grid, names } = open();
    grid.render(show(pets(500)));
    expect(names()).toHaveLength(24);
    expect(names()[0]).toBe('Cat 1');
    expect(names()[23]).toBe('Cat 24');
  });

  test('says how many it shows and offers 48 more', () => {
    const { grid, count, more } = open();
    grid.render(show(pets(500)));
    expect(count()).toBe('Showing 24 of 500');
    expect(more().textContent).toBe('Show 48 more');
  });

  test('leaves the spotlight pet out of the grid and the count below it', () => {
    const { grid, names, count, slot } = open();
    const all = pets(30);
    grid.render({ ...show(all), spotlight: all[4]! });
    expect(slot.querySelectorAll('.lib-card')).toHaveLength(25);
    expect(names().filter((name) => name === 'Cat 5')).toHaveLength(1);
    expect(count()).toBe('Showing 24 of 29');
  });

  test('adds 48 pets at a time and focuses the first new Adopt button', () => {
    const { grid, names, count, more, document } = open();
    grid.render(show(pets(500)));
    more().click();
    expect(names()).toHaveLength(72);
    expect(count()).toBe('Showing 72 of 500');
    expect(document.activeElement?.getAttribute('aria-label')).toBe('Adopt Cat 25 the cat');
  });

  test('offers only what is left and then removes the button', () => {
    const { grid, names, more, count } = open();
    grid.render(show(pets(30)));
    expect(more().textContent).toBe('Show 6 more');
    more().click();
    expect(names()).toHaveLength(30);
    expect(more().hidden).toBe(true);
    expect(count()).toBe('Showing 30 of 30');
  });

  test('has no footer for a grid that fits on one screen', () => {
    const { grid, slot } = open();
    grid.render(show(pets(24)));
    expect(slot.querySelector<HTMLElement>('.lib-footer')!.hidden).toBe(true);
  });

  test('replaces the grid on a new render and empties it for no pets', () => {
    const { grid, names, slot } = open();
    grid.render(show(pets(30)));
    grid.render(show(pets(3).slice(1)));
    expect(names()).toEqual(['Cat 2', 'Cat 3']);
    grid.render(show([]));
    expect(slot.children).toHaveLength(0);
  });

  test('Adopt on a card copies that pet`s command', async () => {
    const clipboard: string[] = [];
    const { grid, slot } = open(clipboard);
    grid.render(show(pets(3)));
    slot.querySelectorAll<HTMLButtonElement>('.lib-adopt')[2]!.click();
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(clipboard).toEqual(['/pet adopt cat-3']);
  });
});
