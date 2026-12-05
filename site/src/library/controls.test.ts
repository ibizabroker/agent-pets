import { describe, expect, test } from 'bun:test';
import { parseCatalog } from './catalog';
import { mountControls } from './controls';
import { rawPet } from './fixtures';
import { queryFromParams, type Query, type Results } from './query';
import { setup } from './testkit';

const KINDS = ['cat', 'fox', 'duck', 'frog', 'crab', 'owl', 'bee', 'ant', 'eel', 'yak'];

const catalog = parseCatalog({
  format: 1,
  pets: [
    rawPet('cat', 2, 'Mochi'),
    rawPet('cat', 1, 'Loaf'),
    rawPet('fox', 1, 'Rusty'),
    ...KINDS.slice(2).map((kind) => rawPet(kind, 1, `Pet ${kind}`)),
  ],
});

const mount = (url = 'https://example.test/agent-pets/library/', compact = false) => {
  const kit = setup(url);
  const regions = {
    search: kit.slot('search'),
    chips: kit.slot('chips'),
    results: kit.slot('results'),
  };
  const calls: { query: Query; results: Results }[] = [];
  const params = () => new URLSearchParams(kit.window.location.search);
  const phone = {
    matches: compact,
    listeners: [] as (() => void)[],
    addEventListener(_type: 'change', listener: () => void) {
      this.listeners.push(listener);
    },
  };
  mountControls(
    regions,
    catalog,
    queryFromParams(params(), catalog),
    (query, results) => calls.push({ query, results }),
    phone,
  );
  const input = regions.search.querySelector<HTMLInputElement>('input')!;
  const count = () => regions.results.querySelector('h2')!.textContent;
  const chip = (kind: string) =>
    regions.chips.querySelector<HTMLButtonElement>(`[data-kind="${kind}"]`)!;
  const sort = regions.results.querySelector<HTMLSelectElement>('select')!;
  const clear = regions.results.querySelector<HTMLButtonElement>('.text-button')!;
  const pick = (value: string) => {
    sort.value = value;
    sort.dispatchEvent(new kit.window.Event('change', { bubbles: true }) as unknown as Event);
  };
  const back = () => {
    kit.window.history.back();
    return new Promise((resolve) => setTimeout(resolve, 10));
  };
  return {
    ...kit,
    regions,
    phone,
    calls,
    input,
    count,
    chip,
    sort,
    clear,
    pick,
    back,
    search: () => kit.window.location.search,
  };
};

describe('typing from a single pet view', () => {
  test('adds one history entry, so Back returns to the pet', async () => {
    const { input, type, search, back, window } = mount(
      'https://example.test/agent-pets/library/?pet=cat-2',
    );
    const before = window.history.length;
    type(input, 'r');
    type(input, 'ru');
    expect(search()).toBe('?q=ru');
    expect(window.history.length).toBe(before + 1);
    await back();
    expect(search()).toBe('?pet=cat-2');
    expect(input.value).toBe('');
  });
});

describe('library controls', () => {
  test('start by counting every pet', () => {
    const { count, clear } = mount();
    expect(count()).toBe('11 pets');
    expect(clear.hidden).toBe(true);
  });

  test('typing narrows the count as you go and offers Clear filters', () => {
    const { input, type, count, clear } = mount();
    type(input, 'ca');
    expect(count()).toBe('2 of 11 pets');
    expect(clear.hidden).toBe(false);
  });

  test('typing rewrites the address without adding a history step', () => {
    const { input, type, search, window } = mount();
    const before = window.history.length;
    type(input, 'fox');
    expect(search()).toBe('?q=fox');
    expect(window.history.length).toBe(before);
  });

  test('a chip filters, shows as pressed and adds one history step', () => {
    const { chip, click, count, search, window } = mount();
    const before = window.history.length;
    click(chip('cat'));
    expect(count()).toBe('2 of 11 pets');
    expect(chip('cat').getAttribute('aria-pressed')).toBe('true');
    expect(search()).toBe('?kind=cat');
    expect(window.history.length).toBe(before + 1);
  });

  test('clicking a pressed chip lets the pets back in', () => {
    const { chip, click, count } = mount();
    click(chip('cat'));
    click(chip('cat'));
    expect(count()).toBe('11 pets');
  });

  test('the chip keeps keyboard focus after it re-renders', () => {
    const { chip, click, document } = mount();
    chip('cat').focus();
    click(chip('cat'));
    expect(document.activeElement).toBe(chip('cat'));
  });

  test('deselecting a kind past the first few puts focus on the more button', () => {
    const { chip, click, regions, document } = mount(
      'https://example.test/agent-pets/library/?kind=yak',
    );
    chip('yak').focus();
    click(chip('yak'));
    expect(document.activeElement).toBe(regions.chips.querySelector('.chip-more'));
  });

  test('a chip that turns off and has no matches hands focus to the search box', () => {
    const { chip, click, input, document } = mount(
      'https://example.test/agent-pets/library/?q=mochi&kind=fox',
      true,
    );
    chip('fox').focus();
    click(chip('fox'));
    expect(document.activeElement).toBe(input);
  });

  test('more kinds opens the rest of the chips', () => {
    const { regions, click } = mount();
    const chips = () => regions.chips.querySelectorAll('.chip').length;
    expect(chips()).toBe(9);
    click(regions.chips.querySelector('.chip-more')!);
    expect(chips()).toBe(11);
  });

  test('on a phone every kind is in the row and there is no more button', () => {
    const { regions, chip } = mount(undefined, true);
    expect(regions.chips.querySelectorAll('.chip').length).toBe(KINDS.length);
    expect(regions.chips.querySelector('.chip-more')).toBeNull();
    expect(chip('yak')).not.toBeNull();
  });

  test('turning the phone on or off re-renders the row', () => {
    const { regions, phone } = mount();
    expect(regions.chips.querySelector('.chip-more')).not.toBeNull();
    phone.matches = true;
    phone.listeners.forEach((listener) => listener());
    expect(regions.chips.querySelector('.chip-more')).toBeNull();
  });

  test('sorting grouped by kind keeps the count and writes the address', () => {
    const { pick, count, search, calls } = mount();
    pick('kind');
    expect(count()).toBe('11 pets');
    expect(search()).toBe('?sort=kind');
    expect(calls.at(-1)!.results.layout).toBe('grouped');
  });

  test('Clear filters drops the search and chips but keeps the sort', () => {
    const { input, type, chip, click, clear, pick, count, search } = mount();
    pick('name');
    type(input, 'ca');
    click(chip('cat'));
    click(clear);
    expect(count()).toBe('11 pets');
    expect(input.value).toBe('');
    expect(search()).toBe('?sort=name');
  });

  test('opens from the address with its filters already applied', () => {
    const { input, count, chip, sort } = mount(
      'https://example.test/agent-pets/library/?q=mo&kind=cat&sort=name',
    );
    expect(input.value).toBe('mo');
    expect(chip('cat').getAttribute('aria-pressed')).toBe('true');
    expect(sort.value).toBe('name');
    expect(count()).toBe('1 of 11 pets');
  });

  test('the back button undoes the last chip and restores the search box', async () => {
    const { input, type, chip, click, count, back } = mount();
    type(input, 'ca');
    click(chip('cat'));
    await back();
    expect(chip('cat').getAttribute('aria-pressed')).toBe('false');
    expect(input.value).toBe('ca');
    expect(count()).toBe('2 of 11 pets');
  });

  test('/ focuses the search box, but not while typing in another field', () => {
    const { input, key, document, sort } = mount();
    sort.focus();
    key(sort, '/');
    expect(document.activeElement).toBe(sort);
    key(document.body, '/');
    expect(document.activeElement).toBe(input);
  });

  test('Esc in the search box clears the search and the count', () => {
    const { input, type, key, count, search } = mount();
    type(input, 'fox');
    key(input, 'Escape');
    expect(count()).toBe('11 pets');
    expect(search()).toBe('');
  });
});
