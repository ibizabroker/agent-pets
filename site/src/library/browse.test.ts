import { describe, expect, test } from 'bun:test';
import { parseCatalog, type Catalog } from './catalog';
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

const mount = (initial: Query = EMPTY_QUERY, shelf: Catalog = catalog) => {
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
    shelf,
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
  const spot = () => grid.querySelector('.lib-spot');
  const heading = () => spot()?.querySelector('h3')?.textContent;
  const link = (name: string) =>
    [...grid.querySelectorAll<HTMLAnchorElement>('.lib-name a')].find(
      (a) => a.textContent === name,
    )!;
  return { ...kit, names, input, sort, notice, buttons, count, grid, spot, heading, link, regions };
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

  test('Search for the suggestion moves focus to the search box', () => {
    const { input, type, click, grid, document } = mount();
    type(input, 'catt');
    const suggestion = grid.querySelector('.lib-notice button')!;
    (suggestion as HTMLElement).focus();
    click(suggestion);
    expect(document.activeElement).toBe(input);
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

describe('a link to one pet', () => {
  const fox = (extra: Partial<Query> = {}) =>
    mount({ ...EMPTY_QUERY, pet: 'fox-1' as never, ...extra });

  test('opens on that pet above the grid and counts the pets the filters match', () => {
    const { heading, spot, names, count } = fox();
    expect(heading()).toBe('Meet Rusty.');
    expect(spot()?.querySelectorAll('.lib-adopt')).toHaveLength(1);
    expect(names()).toEqual(['Rusty', 'Loaf', 'Mochi', 'Ember']);
    expect(count()).toBe('4 pets');
  });

  test('the pet is not repeated in the grid, flat or grouped', () => {
    const { grid } = fox();
    expect(grid.querySelectorAll('.lib-spot .lib-name a')).toHaveLength(1);
    expect(grid.querySelectorAll('.lib-card')).toHaveLength(4);
    const grouped = fox({ sort: 'kind' }).grid;
    expect(grouped.querySelectorAll('.lib-name')).toHaveLength(4);
    expect(grouped.querySelectorAll('.lib-group .lib-name a[href="?pet=fox-1"]')).toHaveLength(0);
  });

  test('the note comes before the card so a phone shows it first', () => {
    const { spot } = fox();
    expect(spot()?.firstElementChild?.className).toBe('lib-spot-note');
  });

  test('a card name is a link to its own address', () => {
    const { link } = mount();
    expect(link('Mochi').getAttribute('href')).toBe('?pet=cat-2');
  });

  test('pressing a name opens that pet, adds a history entry and moves focus to it', () => {
    const { link, click, heading, window, document, spot } = mount();
    const before = window.history.length;
    click(link('Mochi'));
    expect(heading()).toBe('Meet Mochi.');
    expect(window.location.search).toBe('?pet=cat-2');
    expect(window.history.length).toBe(before + 1);
    expect(document.activeElement).toBe(spot()?.querySelector('h3') ?? null);
  });

  test('a modified click is left to the browser', () => {
    const { link, window, spot } = mount();
    link('Mochi').dispatchEvent(
      new window.MouseEvent('click', { bubbles: true, cancelable: true, ctrlKey: true }) as never,
    );
    expect(spot()).toBeNull();
  });

  test('Back to the library drops the pet and keeps the other filters', () => {
    const { regions, click, spot, window, names, grid } = fox();
    click(regions.chips.querySelector('[data-kind="fox"]')!);
    expect(window.location.search).toBe('?kind=fox&pet=fox-1');
    click(
      [...grid.querySelectorAll('.lib-spot button')].find(
        (b) => b.textContent === 'Back to the library',
      )!,
    );
    expect(spot()).toBeNull();
    expect(window.location.search).toBe('?kind=fox');
    expect(names()).toEqual(['Rusty', 'Ember']);
  });

  test('typing a search leaves the single pet view', () => {
    const { input, type, spot } = fox();
    type(input, 'ember');
    expect(spot()).toBeNull();
  });
});

describe('grouped by kind', () => {
  const shelf = parseCatalog({
    format: 1,
    pets: [
      ...[1, 2, 3, 4, 5, 6].map((n) => rawPet('cat', n, `Cat ${n}`)),
      rawPet('fox', 1, 'Rusty'),
      rawPet('fox', 2, 'Ember'),
    ],
  });
  const grouped = () => mount({ ...EMPTY_QUERY, sort: 'kind' }, shelf);
  const sections = (grid: Element) =>
    [...grid.querySelectorAll('.lib-group')].map((group) => ({
      kind: group.querySelector('h3')?.firstChild?.textContent,
      total: group.querySelector('.lib-group-total')?.textContent,
      cards: group.querySelectorAll('.lib-card').length,
      all: group.querySelector('.lib-group-head button')?.textContent ?? null,
    }));

  test('shows a section per kind with its total and at most four pets', () => {
    const { grid, count } = grouped();
    expect(sections(grid)).toEqual([
      { kind: 'Cat', total: ', 6 pets', cards: 4, all: 'See all 6' },
      { kind: 'Fox', total: ', 2 pets', cards: 2, all: null },
    ]);
    expect(count()).toBe('8 pets');
  });

  test('a spotlight pet leaves its kind four others and a heading that counts them', () => {
    const { grid, spot, count } = mount(
      { ...EMPTY_QUERY, sort: 'kind', pet: 'cat-1' as never },
      shelf,
    );
    expect(sections(grid)).toEqual([
      { kind: 'Cat', total: ', 5 pets', cards: 4, all: 'See all 5' },
      { kind: 'Fox', total: ', 2 pets', cards: 2, all: null },
    ]);
    expect(spot()?.querySelectorAll('.lib-card')).toHaveLength(1);
    expect(grid.querySelectorAll('a[href="?pet=cat-1"]')).toHaveLength(1);
    expect(count()).toBe('8 pets');
  });

  test('a heading reads with a gap between the kind and its count', () => {
    const { grid } = grouped();
    const headings = [...grid.querySelectorAll('.lib-group h3')].map((h) => h.textContent);
    expect(headings).toEqual(['Cat, 6 pets', 'Fox, 2 pets']);
  });

  test('See all names the kind for a screen reader', () => {
    const { grid } = grouped();
    expect(grid.querySelector('.lib-group-head button')?.getAttribute('aria-label')).toBe(
      'See all 6 cat pets',
    );
  });

  test('See all selects the kind chip, adds a history entry and lists every pet of it', () => {
    const { grid, click, regions, window, names, count } = grouped();
    const before = window.history.length;
    click(grid.querySelector('.lib-group-head button')!);
    expect(regions.chips.querySelector('[data-kind="cat"]')?.getAttribute('aria-pressed')).toBe(
      'true',
    );
    expect(window.location.search).toBe('?kind=cat&sort=kind');
    expect(window.history.length).toBe(before + 1);
    expect(grid.querySelector('.lib-group')).toBeNull();
    expect(names()).toHaveLength(6);
    expect(count()).toBe('6 of 8 pets');
  });

  test('a search that leaves one kind lists it without a heading', () => {
    const { grid, input, type, names } = grouped();
    type(input, 'rusty');
    expect(grid.querySelector('.lib-group')).toBeNull();
    expect(names()).toEqual(['Rusty']);
  });

  test('a search with no match still shows the notice', () => {
    const { input, type, notice } = grouped();
    type(input, 'zzzzzz');
    expect(notice()).not.toBeNull();
  });
});
