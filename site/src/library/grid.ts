import type { CellSize } from '../terminal/layout';
import { createAdopt } from './adopt';
import type { Loader } from './card';
import { kindName, type Kind, type LibraryPet } from './catalog';
import { el } from './dom';
import { fetchArt } from './loader';
import type { KindGroup } from './query';
import { createShowcase, type Showcase } from './showcase';

export const FIRST_BATCH = 24;
export const MORE_BATCH = 48;

export type GridBody =
  | { readonly layout: 'flat'; readonly pets: readonly LibraryPet[] }
  | {
      readonly layout: 'grouped';
      readonly groups: readonly KindGroup[];
      readonly seeAll: (kind: Kind) => void;
    }
  | { readonly layout: 'notice'; readonly notice: HTMLElement };

export type GridView = {
  readonly body: GridBody;
  readonly spotlight: LibraryPet | null;
  readonly open: (pet: LibraryPet) => void;
  readonly back: () => void;
};

export type Grid = {
  render(view: GridView): void;
  focus(target: 'spotlight' | 'first'): void;
};

const cardList = (
  doc: Document,
  showcase: Showcase,
  pets: readonly LibraryPet[],
): HTMLUListElement => {
  const list = el(doc, 'ul', 'lib-cards');
  list.append(...pets.map((pet) => showcase.card(pet)));
  return list;
};

const groupOf = (
  doc: Document,
  showcase: Showcase,
  { kind, newest, total }: KindGroup,
  seeAll: (kind: Kind) => void,
): HTMLElement => {
  const title = el(doc, 'h3', undefined, kindName(kind));
  const count = el(doc, 'span', 'lib-group-total');
  count.append(
    el(doc, 'span', 'visually-hidden', ', '),
    String(total),
    el(doc, 'span', 'visually-hidden', total === 1 ? ' pet' : ' pets'),
  );
  title.append(count);
  const head = el(doc, 'div', 'lib-group-head');
  head.append(title);
  if (total > newest.length) {
    const button = el(doc, 'button', 'text-button', `See all ${total}`);
    button.type = 'button';
    button.setAttribute('aria-label', `See all ${total} ${kindName(kind).toLowerCase()} pets`);
    button.addEventListener('click', () => seeAll(kind));
    head.append(button);
  }
  const group = el(doc, 'section', 'lib-group');
  group.append(head, cardList(doc, showcase, newest));
  return group;
};

const spotlightOf = (
  doc: Document,
  showcase: Showcase,
  pet: LibraryPet,
  back: () => void,
): HTMLElement => {
  const note = el(doc, 'div', 'lib-spot-note');
  const heading = el(doc, 'h3', undefined, `Meet ${pet.name}.`);
  heading.tabIndex = -1;
  const button = el(doc, 'button', 'text-button', 'Back to the library');
  button.type = 'button';
  button.addEventListener('click', back);
  note.append(
    heading,
    el(doc, 'p', undefined, 'This link opens on one pet. Tap Adopt to take it home.'),
    button,
  );
  const spot = el(doc, 'section', 'lib-spot');
  spot.append(note, cardList(doc, showcase, [pet]));
  return spot;
};

const without = (body: GridBody, spotlight: LibraryPet | null): GridBody => {
  if (spotlight === null || body.layout === 'notice') {
    return body;
  }
  const others = (pets: readonly LibraryPet[]) => pets.filter((pet) => pet.id !== spotlight.id);
  if (body.layout === 'flat') {
    return { ...body, pets: others(body.pets) };
  }
  const groups = body.groups
    .map((group) => ({ ...group, newest: others(group.newest) }))
    .filter((group) => group.newest.length > 0);
  return { ...body, groups };
};

export const mountGrid = (
  slot: HTMLElement,
  { size, load = fetchArt }: { size: CellSize; load?: Loader },
): Grid => {
  const doc = slot.ownerDocument;
  let latest: GridView | null = null;
  const showcase = createShowcase(doc, {
    size,
    load,
    adopt: createAdopt(doc),
    open: (pet) => latest?.open(pet),
  });

  const flat = (pets: readonly LibraryPet[]): HTMLElement[] => {
    const list = cardList(doc, showcase, []);
    const count = el(doc, 'p', 'lib-count');
    const more = el(doc, 'button', 'lib-more');
    more.type = 'button';
    const footer = el(doc, 'div', 'lib-footer');
    footer.append(count, more);

    let shown = 0;
    const reveal = (amount: number) => {
      const batch = pets.slice(shown, shown + amount);
      const cards = batch.map((pet) => showcase.card(pet));
      list.append(...cards);
      shown += batch.length;
      count.textContent = `Showing ${shown} of ${pets.length}`;
      more.textContent = `Show ${Math.min(MORE_BATCH, pets.length - shown)} more`;
      footer.hidden = shown === pets.length && pets.length <= FIRST_BATCH;
      more.hidden = shown === pets.length;
      return cards[0];
    };

    reveal(FIRST_BATCH);
    more.addEventListener('click', () => {
      reveal(MORE_BATCH)?.querySelector<HTMLElement>('.lib-adopt')?.focus();
    });
    return [list, footer];
  };

  return {
    render: (view) => {
      latest = view;
      showcase.clear();
      const parts: HTMLElement[] = [];
      if (view.spotlight !== null) {
        parts.push(spotlightOf(doc, showcase, view.spotlight, view.back));
      }
      const body = without(view.body, view.spotlight);
      if (body.layout === 'notice') {
        parts.push(body.notice);
      } else if (body.layout === 'grouped') {
        const { groups, seeAll } = body;
        parts.push(...groups.map((group) => groupOf(doc, showcase, group, seeAll)));
      } else if (body.pets.length > 0) {
        parts.push(...flat(body.pets));
      }
      slot.replaceChildren(...parts);
    },
    focus: (target) => {
      const selector = target === 'spotlight' ? '.lib-spot h3' : '.lib-name a';
      slot.querySelector<HTMLElement>(selector)?.focus();
    },
  };
};
