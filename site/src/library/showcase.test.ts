import { afterEach, beforeEach, describe, expect, jest, test } from 'bun:test';
import { Window } from 'happy-dom';
import { POSES, type CellFrame } from '@agent-pets/core';
import type { PoseBlocks } from './blocks';
import { pet } from './fixtures';
import { createShowcase, DWELL_MS } from './showcase';

beforeEach(() => jest.useFakeTimers());
afterEach(() => jest.useRealTimers());

type Entry = { target: Element; isIntersecting: boolean };

class FakeObserver {
  static all: FakeObserver[] = [];
  readonly watching = new Set<Element>();
  constructor(
    private readonly callback: (entries: Entry[]) => void,
    readonly options: { rootMargin?: string } = {},
  ) {
    FakeObserver.all.push(this);
  }
  observe(target: Element) {
    this.watching.add(target);
  }
  unobserve(target: Element) {
    this.watching.delete(target);
  }
  disconnect() {
    this.watching.clear();
  }
  report(target: Element, isIntersecting: boolean) {
    this.callback([{ target, isIntersecting }]);
  }
}

const frame: CellFrame = [
  Array.from({ length: 5 }, () => ({ ch: 'a', fg: null, bg: null })),
  Array.from({ length: 5 }, () => ({ ch: 'a', fg: null, bg: null })),
];
const blocks = Object.fromEntries(POSES.map((pose) => [pose, [frame]])) as unknown as PoseBlocks;

const open = ({ reduced = false, fail = false, hold = false, count = 3 } = {}) => {
  FakeObserver.all = [];
  const window = new Window();
  const document = window.document as unknown as Document;
  const scheduled = new Map<number, (now: number) => void>();
  let next = 0;
  const loads: string[] = [];
  const signals: AbortSignal[] = [];
  const releases: (() => void)[] = [];
  Object.assign(window, {
    IntersectionObserver: FakeObserver,
    matchMedia: () => ({ matches: reduced }),
    requestAnimationFrame: (callback: (now: number) => void) => {
      scheduled.set(++next, callback);
      return next;
    },
    cancelAnimationFrame: (id: number) => scheduled.delete(id),
  });
  const showcase = createShowcase(document, {
    size: { width: 10, height: 21 },
    adopt: async () => true,
    open: () => {},
    load: (each, signal) => {
      loads.push(each.id);
      signals.push(signal);
      if (hold) {
        const gate = new Promise<void>((resolve, reject) => {
          releases.push(resolve);
          signal.addEventListener('abort', () => reject(new Error('aborted')));
        });
        return { blocks: gate.then(() => blocks), sheetUrl: gate.then(() => 'sheet.png') };
      }
      if (fail) {
        return {
          blocks: Promise.reject(new Error('404')),
          sheetUrl: Promise.reject(new Error('404')),
        };
      }
      return { blocks: Promise.resolve(blocks), sheetUrl: Promise.resolve('sheet.png') };
    },
  });
  const [near, seen] = FakeObserver.all as [FakeObserver, FakeObserver];
  const cards = Array.from({ length: count }, (_, i) => i + 1).map((n) =>
    showcase.card(pet('cat', n, `Cat ${n}`)),
  );
  const step = (now: number) => {
    const callbacks = [...scheduled.values()];
    scheduled.clear();
    callbacks.forEach((callback) => callback(now));
  };
  const position = (card: HTMLElement) =>
    card.querySelector<HTMLElement>('.lib-sheet')!.style.backgroundPosition;
  const hide = (hidden: boolean) => {
    Object.defineProperty(document, 'hidden', { value: hidden, configurable: true });
    document.dispatchEvent(new window.Event('visibilitychange') as unknown as Event);
  };
  const settle = async () => {
    jest.advanceTimersByTime(DWELL_MS);
    for (let i = 0; i < 8; i++) {
      await Promise.resolve();
    }
  };
  return {
    showcase,
    near,
    seen,
    cards,
    loads,
    signals,
    releases,
    scheduled,
    step,
    position,
    hide,
    settle,
  };
};

describe('lazy loading', () => {
  test('asks for nothing until a card is near the screen', () => {
    const { loads, near } = open();
    expect(loads).toEqual([]);
    expect(near.options.rootMargin).toBe('120px');
    expect(near.watching.size).toBe(3);
  });

  test('loads only the card that comes near, and only once', async () => {
    const { near, seen, cards, loads, settle } = open();
    near.report(cards[1]!, true);
    near.report(cards[1]!, true);
    await settle();
    expect(loads).toEqual(['cat-2']);
    expect(near.watching.has(cards[1]!)).toBe(false);
    expect(seen.watching.size).toBe(3);
  });

  test('leaves the thumbnail when the sheet fails', async () => {
    const { near, cards, settle } = open({ fail: true });
    near.report(cards[0]!, true);
    await settle();
    expect(cards[0]!.querySelector<HTMLElement>('.lib-thumb')!.hidden).toBe(false);
    expect(cards[0]!.querySelector<HTMLElement>('.lib-sheet')!.hidden).toBe(true);
  });
});

describe('when art loads', () => {
  const flush = async () => {
    for (let i = 0; i < 8; i++) {
      await Promise.resolve();
    }
  };

  test('waits until a card has stayed near for 200 ms', async () => {
    const { near, cards, loads } = open();
    near.report(cards[0]!, true);
    jest.advanceTimersByTime(DWELL_MS - 1);
    await flush();
    expect(loads).toEqual([]);
    jest.advanceTimersByTime(1);
    await flush();
    expect(loads).toEqual(['cat-1']);
  });

  test('drops a card that scrolls away before the 200 ms are up', async () => {
    const { near, cards, loads, settle } = open();
    near.report(cards[0]!, true);
    jest.advanceTimersByTime(100);
    near.report(cards[0]!, false);
    await settle();
    expect(loads).toEqual([]);
  });

  test('keeps at most four loads in flight and drops queued cards that leave', async () => {
    const { near, cards, loads, releases, settle } = open({ hold: true, count: 7 });
    cards.forEach((card) => near.report(card, true));
    await settle();
    expect(loads).toEqual(['cat-1', 'cat-2', 'cat-3', 'cat-4']);
    near.report(cards[4]!, false);
    releases[0]!();
    await settle();
    expect(loads).toEqual(['cat-1', 'cat-2', 'cat-3', 'cat-4', 'cat-6']);
  });

  test('keeps watching a queued card until its load starts, so one that left is dropped', async () => {
    const { near, cards, loads, releases, settle } = open({ hold: true, count: 6 });
    cards.forEach((card) => near.report(card, true));
    await settle();
    expect(loads).toEqual(['cat-1', 'cat-2', 'cat-3', 'cat-4']);
    expect(cards.map((card) => near.watching.has(card))).toEqual([
      false,
      false,
      false,
      false,
      true,
      true,
    ]);
    near.report(cards[4]!, false);
    releases[0]!();
    await settle();
    expect(loads).toEqual(['cat-1', 'cat-2', 'cat-3', 'cat-4', 'cat-6']);
    expect(near.watching.has(cards[4]!)).toBe(true);
  });

  test('aborts loads in flight and draws nothing into a cleared card', async () => {
    const { showcase, near, cards, signals, releases, settle } = open({ hold: true });
    near.report(cards[0]!, true);
    await settle();
    showcase.clear();
    expect(signals[0]!.aborted).toBe(true);
    releases[0]!();
    await settle();
    expect(cards[0]!.querySelector('.pet-cell')).toBeNull();
    expect(cards[0]!.querySelector<HTMLElement>('.lib-sheet')!.hidden).toBe(true);
  });

  test('drops cards still waiting out their dwell when cleared', async () => {
    const { showcase, near, cards, loads, settle } = open();
    near.report(cards[0]!, true);
    showcase.clear();
    await settle();
    expect(loads).toEqual([]);
  });
});

describe('the shared clock', () => {
  test('does not run while no card is on screen', () => {
    const { scheduled, seen, cards } = open();
    expect(scheduled.size).toBe(0);
    seen.report(cards[0]!, true);
    expect(scheduled.size).toBe(1);
    seen.report(cards[0]!, false);
    expect(scheduled.size).toBe(0);
  });

  test('animates only the loaded cards that are on screen', async () => {
    const { near, seen, cards, step, position, settle } = open();
    cards.forEach((card) => near.report(card, true));
    await settle();
    seen.report(cards[0]!, true);
    step(1000);
    step(1000 + 3300);
    expect(position(cards[0]!)).toBe('0px -42px');
    expect(position(cards[1]!)).toBe('0px 0px');
  });

  test('stops while the tab is hidden and resumes when it returns', () => {
    const { seen, cards, scheduled, hide } = open();
    seen.report(cards[0]!, true);
    hide(true);
    expect(scheduled.size).toBe(0);
    hide(false);
    expect(scheduled.size).toBe(1);
  });

  test('stops when the grid is cleared', () => {
    const { showcase, seen, cards, scheduled } = open();
    seen.report(cards[0]!, true);
    showcase.clear();
    expect(scheduled.size).toBe(0);
  });
});

describe('reduced motion', () => {
  test('keeps animating, as the home gallery does', async () => {
    const { near, seen, cards, scheduled, step, position, settle } = open({ reduced: true });
    near.report(cards[0]!, true);
    await settle();
    seen.report(cards[0]!, true);
    expect(scheduled.size).toBe(1);
    step(1000);
    step(1000 + 3300);
    expect(position(cards[0]!)).toBe('0px -42px');
  });
});
