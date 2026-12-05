import { afterEach, describe, expect, jest, test } from 'bun:test';
import { ANNOUNCE_DELAY_MS, mountBar } from './bar';
import type { Kind } from './catalog';
import { renderChips, revealSelected, VISIBLE_KINDS } from './chips';
import type { KindFacet } from './query';
import { setup } from './testkit';

const facet = (kind: string, count: number): KindFacet => ({ kind: kind as Kind, count });
const many = (n: number): KindFacet[] =>
  Array.from({ length: n }, (_, i) => facet(`kind-${'a'.repeat(i + 1)}`, 5));

const chips = (facets: KindFacet[], selected: string[] = [], expanded = false, compact = false) => {
  const kit = setup();
  const container = kit.slot('chips');
  const toggled: string[] = [];
  let expands = 0;
  renderChips(
    container,
    { facets, selected: new Set(selected as Kind[]), expanded, compact },
    (kind) => toggled.push(kind),
    () => (expands += 1),
  );
  const buttons = () => [...container.querySelectorAll<HTMLButtonElement>('button')];
  const names = () => buttons().map((b) => b.textContent);
  return { ...kit, container, toggled, expands: () => expands, buttons, names };
};

describe('kind chips', () => {
  test('show each kind with its count as a toggle button', () => {
    const { names, buttons } = chips([facet('cat', 52), facet('red-panda', 3)], ['cat']);
    expect(names()).toEqual(['Cat52', 'Red panda3']);
    expect(buttons().map((b) => b.getAttribute('aria-pressed'))).toEqual(['true', 'false']);
  });

  test('show the first few and offer the rest behind a count', () => {
    const { names } = chips(many(VISIBLE_KINDS + 3));
    expect(names().length).toBe(VISIBLE_KINDS + 1);
    expect(names().at(-1)).toBe('3 more kinds');
  });

  test('keep a selected kind visible even when it is past the first few', () => {
    const facets = many(VISIBLE_KINDS + 3);
    const { names } = chips(facets, [facets.at(-1)!.kind]);
    expect(names().length).toBe(VISIBLE_KINDS + 2);
    expect(names().at(-1)).toBe('2 more kinds');
  });

  test('on a phone show every kind in the row and no more button', () => {
    const { names } = chips(many(VISIBLE_KINDS + 12), [], false, true);
    expect(names().length).toBe(VISIBLE_KINDS + 12);
    expect(names().some((name) => /more|Fewer/.test(name!))).toBe(false);
  });

  test('expanded shows every kind and offers fewer', () => {
    const { names } = chips(many(VISIBLE_KINDS + 3), [], true);
    expect(names().length).toBe(VISIBLE_KINDS + 4);
    expect(names().at(-1)).toBe('Fewer kinds');
  });

  test('show a kind with no matches disabled, unless it is selected', () => {
    const { buttons } = chips([facet('cat', 0), facet('fox', 0)], ['fox']);
    expect(buttons().map((b) => b.disabled)).toEqual([true, false]);
  });

  test('clicking reports the kind or the expand request', () => {
    const { buttons, click, toggled, expands } = chips(many(VISIBLE_KINDS + 1));
    click(buttons()[0]!);
    click(buttons().at(-1)!);
    expect(toggled).toEqual(['kind-a']);
    expect(expands()).toBe(1);
  });
});

describe('chip focus', () => {
  const rerender = (container: HTMLElement, facets: KindFacet[], selected: string[]) =>
    renderChips(
      container,
      { facets, selected: new Set(selected as Kind[]), expanded: false, compact: false },
      () => {},
      () => {},
    );

  test('moves to the more button when the focused chip leaves the row', () => {
    const facets = many(VISIBLE_KINDS + 3);
    const last = facets.at(-1)!.kind;
    const { container, document } = chips(facets, [last]);
    container.querySelector<HTMLElement>(`[data-kind="${last}"]`)!.focus();
    expect(rerender(container, facets, [])).toBe(true);
    expect(document.activeElement).toBe(container.querySelector('[data-more]'));
  });

  test('reports lost focus when there is no more button to take it', () => {
    const facets = many(3);
    const { container } = chips(facets, [facets[2]!.kind]);
    container.querySelector<HTMLElement>(`[data-kind="${facets[2]!.kind}"]`)!.focus();
    expect(rerender(container, facets.slice(0, 2), [])).toBe(false);
  });
});

describe('results bar', () => {
  const mount = () => {
    const kit = setup();
    const container = kit.slot('results');
    const calls: string[] = [];
    const bar = mountBar(
      container,
      (sort) => calls.push(`sort:${sort}`),
      () => calls.push('clear'),
    );
    const select = container.querySelector<HTMLSelectElement>('select')!;
    const clear = container.querySelector<HTMLButtonElement>('.text-button')!;
    return { ...kit, container, bar, select, clear, calls };
  };

  test('shows the count, and Clear filters only while a filter is on', () => {
    const { bar, container, clear } = mount();
    bar.render({ label: '37 of 500 pets', sort: 'new', filtered: true });
    expect(container.querySelector('h2')!.textContent).toBe('37 of 500 pets');
    expect(clear.hidden).toBe(false);
    bar.render({ label: '500 pets', sort: 'new', filtered: false });
    expect(clear.hidden).toBe(true);
  });

  describe('announcements', () => {
    afterEach(() => jest.useRealTimers());

    test('the count heading is not a live region', () => {
      const { container } = mount();
      expect(container.querySelector('h2')!.hasAttribute('aria-live')).toBe(false);
    });

    test('a hidden status says the count once, after the last change settles', () => {
      jest.useFakeTimers();
      const { bar, container } = mount();
      const status = container.querySelector('[role="status"]')!;
      bar.render({ label: '500 pets', sort: 'new', filtered: false });
      expect(status.textContent).toBe('500 pets');
      bar.render({ label: '37 of 500 pets', sort: 'new', filtered: true });
      jest.advanceTimersByTime(ANNOUNCE_DELAY_MS - 1);
      bar.render({ label: '3 of 500 pets', sort: 'new', filtered: true });
      jest.advanceTimersByTime(ANNOUNCE_DELAY_MS - 1);
      expect(status.textContent).toBe('500 pets');
      jest.advanceTimersByTime(1);
      expect(status.textContent).toBe('3 of 500 pets');
    });
  });

  test('offers the three sorts, newest first by default', () => {
    const { select, bar } = mount();
    bar.render({ label: '1 pet', sort: 'new', filtered: false });
    expect([...select.options].map((o) => o.textContent)).toEqual([
      'Newest first',
      'Name A to Z',
      'Grouped by kind',
    ]);
    expect(select.value).toBe('new');
  });

  test('picking a sort and pressing Clear filters tell the page', () => {
    const { select, clear, click, calls, window } = mount();
    select.value = 'name';
    select.dispatchEvent(new window.Event('change', { bubbles: true }) as unknown as Event);
    click(clear);
    expect(calls).toEqual(['sort:name', 'clear']);
  });
});

describe('revealing the selected chip', () => {
  const box = (left: number, right: number) => ({ left, right }) as DOMRect;

  test('scrolls only the chip row, never the page', () => {
    const { container } = chips(many(15), ['kind-aaaaaaaaaaaaaa'], false, true);
    const row = container.querySelector<HTMLElement>('.chips')!;
    const chip = container.querySelector<HTMLElement>('.chip[aria-pressed="true"]')!;
    row.getBoundingClientRect = () => box(0, 390);
    chip.getBoundingClientRect = () => box(900, 980);
    chip.scrollIntoView = () => {
      throw new Error('scrollIntoView moves the page');
    };
    revealSelected(container);
    expect(row.scrollLeft).toBe(590);
  });
});
