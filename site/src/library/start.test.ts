import { describe, expect, test } from 'bun:test';
import { parseCatalog, type Catalog } from './catalog';
import { rawPet } from './fixtures';
import { mountGrid } from './grid';
import { startLibrary } from './start';
import { setup } from './testkit';

const catalog = parseCatalog({
  format: 1,
  pets: [rawPet('cat', 1, 'Loaf'), rawPet('fox', 1, 'Rusty')],
});

const open = () => {
  const kit = setup();
  Object.assign(kit.window, {
    IntersectionObserver: class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
    matchMedia: () => ({ matches: false, addEventListener: () => {} }),
  });
  const regions = {
    search: kit.slot('search'),
    chips: kit.slot('chips'),
    results: kit.slot('results'),
    grid: kit.slot('grid'),
  };
  const grid = mountGrid(regions.grid, {
    size: { width: 10, height: 21 },
    load: () => {
      throw new Error('not needed');
    },
  });
  const waiting: ((value: Catalog | null) => void)[] = [];
  const read = () => new Promise<Catalog | null>((resolve) => waiting.push(resolve));
  const settle = async (value: Catalog | null) => {
    waiting.shift()!(value);
    await new Promise((resolve) => setTimeout(resolve, 0));
  };
  const started = startLibrary(regions, grid, read);
  const names = () => [...regions.grid.querySelectorAll('.lib-name')].map((n) => n.textContent);
  return { ...kit, regions, settle, started, names };
};

describe('the library while its index loads', () => {
  test('shows empty cards and a quiet status in place of the pets', () => {
    const { regions, names } = open();
    expect(regions.grid.querySelectorAll('.lib-skeleton .lib-card')).toHaveLength(8);
    expect(regions.grid.querySelector('[role="status"]')?.textContent).toBe('Fetching the pets');
    expect(regions.grid.querySelector('.lib-skeleton')?.getAttribute('aria-hidden')).toBe('true');
    expect(names()).toEqual(['Loaf', 'Loaf', 'Loaf', 'Loaf', 'Loaf', 'Loaf', 'Loaf', 'Loaf']);
  });

  test('keeps the controls out of reach until the pets arrive', () => {
    const { regions } = open();
    expect(regions.search.querySelector('input')).toBeNull();
    expect(regions.chips.querySelector('button')).toBeNull();
    expect(regions.results.querySelector('select')).toBeNull();
  });

  test('swaps in the controls and the real cards when the index arrives', async () => {
    const { regions, settle, names, started } = open();
    await settle(catalog);
    await started;
    expect(regions.grid.querySelector('.lib-skeleton')).toBeNull();
    expect(names()).toEqual(['Loaf', 'Rusty']);
    expect(regions.search.querySelector('input')).not.toBeNull();
    expect(regions.results.querySelector('h2')?.textContent).toBe('2 pets');
  });
});

describe('the library when its index does not load', () => {
  test('says so in one sentence with a Try again button and no controls', async () => {
    const { regions, settle, started } = open();
    await settle(null);
    await started;
    expect(regions.grid.querySelector('h3')?.textContent).toBe('The library didn’t load.');
    expect(regions.grid.querySelector('p')?.textContent).toContain('Check your connection');
    expect(regions.grid.querySelector('button')?.textContent).toBe('Try again');
    expect(regions.search.children).toHaveLength(0);
    expect(regions.results.children).toHaveLength(0);
  });

  test('announces the failure through the status region that was already on the page', async () => {
    const { regions, settle, started } = open();
    const status = regions.grid.querySelector('[role="status"]');
    await settle(null);
    await started;
    expect(regions.grid.querySelector('[role="status"]')).toBe(status);
    expect(status?.textContent).toContain('The library didn’t load.');
  });

  test('Try again shows the placeholder, then the pets when the retry works', async () => {
    const { regions, settle, started, click, names } = open();
    await settle(null);
    await started;
    click(regions.grid.querySelector('button')!);
    expect(regions.grid.querySelector('.lib-skeleton')).not.toBeNull();
    await settle(catalog);
    expect(names()).toEqual(['Loaf', 'Rusty']);
  });

  test('a retry that works moves focus to the search box', async () => {
    const { regions, settle, started, click, document } = open();
    await settle(null);
    await started;
    const retry = regions.grid.querySelector('button')!;
    retry.focus();
    click(retry);
    await settle(catalog);
    expect(document.activeElement).toBe(regions.search.querySelector('input'));
  });

  test('a retry that fails again puts focus back on Try again', async () => {
    const { regions, settle, started, click, document } = open();
    await settle(null);
    await started;
    click(regions.grid.querySelector('button')!);
    await settle(null);
    expect(document.activeElement?.textContent).toBe('Try again');
  });
});
