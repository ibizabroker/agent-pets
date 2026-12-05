import { createCard, type Card, type CardEnv } from './card';
import type { LibraryPet } from './catalog';

export const NEAR = '120px';
export const DWELL_MS = 200;
export const MAX_LOADS = 4;

export type Showcase = {
  card(pet: LibraryPet): HTMLLIElement;
  clear(): void;
};

const createClock = (win: Window, tick: (elapsedMs: number) => void) => {
  let handle: number | null = null;
  let origin: number | null = null;
  const frame = (now: number) => {
    origin ??= now;
    tick(now - origin);
    handle = win.requestAnimationFrame(frame);
  };
  return {
    run: () => {
      handle ??= win.requestAnimationFrame(frame);
    },
    halt: () => {
      if (handle !== null) {
        win.cancelAnimationFrame(handle);
        handle = null;
      }
    },
  };
};

export const createShowcase = (doc: Document, env: Omit<CardEnv, 'elapsed'>): Showcase => {
  const win = doc.defaultView!;
  const cards = new Map<Element, Card>();
  const onScreen = new Set<Card>();
  const dwelling = new Map<Card, ReturnType<typeof setTimeout>>();
  let queue: Card[] = [];
  let inFlight = 0;
  let abort = new AbortController();
  let elapsed = 0;

  const clock = createClock(win, (ms) => {
    elapsed = ms;
    for (const card of onScreen) {
      card.draw(ms);
    }
  });
  const sync = () => {
    if (onScreen.size > 0 && !doc.hidden) {
      clock.run();
    } else {
      clock.halt();
    }
  };

  const pump = () => {
    while (inFlight < MAX_LOADS && queue.length > 0) {
      const card = queue.shift()!;
      inFlight++;
      void card.load(abort.signal).then(() => {
        inFlight--;
        pump();
      });
    }
  };

  const near = new win.IntersectionObserver(
    (entries) => {
      for (const { target, isIntersecting } of entries) {
        const card = cards.get(target);
        if (card === undefined) {
          continue;
        }
        if (!isIntersecting) {
          clearTimeout(dwelling.get(card));
          dwelling.delete(card);
          queue = queue.filter((queued) => queued !== card);
        } else if (!dwelling.has(card) && !queue.includes(card)) {
          dwelling.set(
            card,
            setTimeout(() => {
              dwelling.delete(card);
              near.unobserve(target);
              queue.push(card);
              pump();
            }, DWELL_MS),
          );
        }
      }
    },
    { rootMargin: NEAR },
  );

  const seen = new win.IntersectionObserver((entries) => {
    for (const { target, isIntersecting } of entries) {
      const card = cards.get(target);
      if (card === undefined) {
        continue;
      }
      if (isIntersecting) {
        onScreen.add(card);
      } else {
        onScreen.delete(card);
      }
    }
    sync();
  });

  doc.addEventListener('visibilitychange', sync);

  return {
    card: (pet) => {
      const card = createCard(doc, pet, { ...env, elapsed: () => elapsed });
      cards.set(card.element, card);
      near.observe(card.element);
      seen.observe(card.element);
      return card.element;
    },
    clear: () => {
      near.disconnect();
      seen.disconnect();
      abort.abort();
      abort = new AbortController();
      dwelling.forEach(clearTimeout);
      dwelling.clear();
      queue = [];
      cards.forEach((card) => card.dispose());
      cards.clear();
      onScreen.clear();
      sync();
    },
  };
};
