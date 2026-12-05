import { describe, expect, test } from 'bun:test';
import { parseCatalog } from './catalog';
import { mountBrowse } from './browse';
import { rawPet } from './fixtures';
import { mountGrid } from './grid';
import { EMPTY_QUERY } from './query';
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

const mount = () => {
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
    EMPTY_QUERY,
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
  const sort = regions.results.querySelector<HTMLSelectElement>('select')!;
  return { ...kit, names, input, sort };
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
