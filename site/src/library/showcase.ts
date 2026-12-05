import { createCard, type Card, type CardEnv } from './card';
import type { LibraryPet } from './catalog';

const NEAR = '120px';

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

export const createShowcase = (doc: Document, env: CardEnv): Showcase => {
  const win = doc.defaultView!;
  const reduced = win.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const cards = new Map<Element, Card>();
  const onScreen = new Set<Card>();
  let elapsed = 0;

  const clock = createClock(win, (ms) => {
    elapsed = ms;
    for (const card of onScreen) {
      card.draw(ms);
    }
  });
  const sync = () => {
    if (onScreen.size > 0 && !doc.hidden && !reduced) {
      clock.run();
    } else {
      clock.halt();
    }
  };

  const near = new win.IntersectionObserver(
    (entries) => {
      for (const { target, isIntersecting } of entries) {
        const card = cards.get(target);
        if (!isIntersecting || card === undefined) {
          continue;
        }
        near.unobserve(target);
        void card.load().then(() => {
          if (card.ready) {
            if (reduced) {
              card.still();
            } else {
              card.draw(elapsed);
            }
          }
        });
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
      const card = createCard(doc, pet, env);
      cards.set(card.element, card);
      near.observe(card.element);
      seen.observe(card.element);
      return card.element;
    },
    clear: () => {
      near.disconnect();
      seen.disconnect();
      cards.clear();
      onScreen.clear();
      sync();
    },
  };
};
