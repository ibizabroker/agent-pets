import { describe, expect, test } from 'bun:test';
import { parseCatalog } from './catalog';
import { mountBrowse } from './browse';
import { rawPet } from './fixtures';
import { mountGrid } from './grid';
import { EMPTY_QUERY, type Query } from './query';
import { setup } from './testkit';

const catalog = parseCatalog({
  format: 1,
  pets: [
    rawPet('cat', 1, 'Loaf'),
    rawPet('fox', 1, 'Rusty'),
    rawPet('cat', 2, 'Mochi'),
    rawPet('fox', 2, 'Ember'),
  ],
});

const mount = (initial: Query = EMPTY_QUERY) => {
  const kit = setup();
  Object.assign(kit.window, {
    IntersectionObserver: class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  });
  const grid = kit.slot('grid');
  const regions = {
    search: kit.slot('search'),
    chips: kit.slot('chips'),
    results: kit.slot('results'),
  };
  const phone = { matches: false, addEventListener: () => {} };
  mountBrowse(
    regions,
    catalog,
    initial,
    mountGrid(grid, {
      size: { width: 10, height: 21 },
      load: () => {
        throw new Error('not needed');
      },
    }),
    phone,
  );
  const names = () => [...grid.querySelectorAll('.lib-name')].map((node) => node.textContent);
  const input = regions.search.querySelector<HTMLInputElement>('input')!;
  const notice = () => grid.querySelector('.lib-notice');
  const buttons = () => [...grid.querySelectorAll('.lib-notice button')].map((b) => b.textContent);
  const count = () => regions.results.querySelector('h2')?.textContent;
  const sort = regions.results.querySelector<HTMLSelectElement>('select')!;
  return { ...kit, names, input, sort, notice, buttons, count, grid };
};

describe('the library grid follows the controls', () => {
  test('shows every pet before anything is typed', () => {
    expect(mount().names()).toHaveLength(4);
  });

  test('typing a search changes the cards on the page', () => {
    const { names, input, type } = mount();
    type(input, 'rusty');
    expect(names()).toEqual(['Rusty']);
    type(input, '');
    expect(names()).toHaveLength(4);
  });

  test('Grouped by kind lists the cards kind by kind', () => {
    const { names, sort, window } = mount();
    sort.value = 'kind';
    sort.dispatchEvent(new window.Event('change', { bubbles: true }) as unknown as Event);
    const order = names();
    expect(order).toHaveLength(4);
    expect(new Set(order.slice(0, 2))).toEqual(new Set(['Loaf', 'Mochi']));
  });
});

describe('the library when nothing matches', () => {
  test('says what was typed, keeps the count right and offers the nearest word', () => {
    const { input, type, notice, buttons, count, names } = mount();
    type(input, 'catt');
    expect(names()).toEqual([]);
    expect(notice()?.querySelector('h3')?.textContent).toBe('No pets match “catt”.');
    expect(buttons()).toEqual(['Search for “cat” instead', 'Clear filters']);
    expect(count()).toBe('0 of 4 pets');
  });

  test('Search for the suggestion applies it to the box and the grid', () => {
    const { input, type, click, grid, notice, count, names } = mount();
    type(input, 'catt');
    click(grid.querySelector('.lib-notice button')!);
    expect(input.value).toBe('cat');
    expect(notice()).toBeNull();
    expect(names()).toEqual(['Loaf', 'Mochi']);
    expect(count()).toBe('2 of 4 pets');
  });

  test('offers only Clear filters when no word is close, and it brings every pet back', () => {
    const { input, type, click, grid, buttons, names } = mount();
    type(input, 'zzzzzz');
    expect(buttons()).toEqual(['Clear filters']);
    click(grid.querySelector('.lib-notice button')!);
    expect(input.value).toBe('');
    expect(names()).toHaveLength(4);
  });

  test('a link that opens already empty shows the notice', () => {
    const { notice, buttons } = mount({ ...EMPTY_QUERY, q: 'catt' });
    expect(notice()).not.toBeNull();
    expect(buttons()[0]).toBe('Search for “cat” instead');
  });

  test('the buttons are real buttons a keyboard can reach', () => {
    const { input, type, grid } = mount();
    type(input, 'catt');
    for (const button of grid.querySelectorAll<HTMLButtonElement>('.lib-notice button')) {
      expect(button.type).toBe('button');
      expect(button.tabIndex).toBe(0);
    }
  });
});
