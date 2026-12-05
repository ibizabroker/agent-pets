import type { CellSize } from '../terminal/layout';
import { createAdopt } from './adopt';
import type { Loader } from './card';
import type { LibraryPet } from './catalog';
import { fetchArt } from './loader';
import { createShowcase } from './showcase';

export const FIRST_BATCH = 24;
export const MORE_BATCH = 48;

export type GridBody =
  | { readonly layout: 'flat'; readonly pets: readonly LibraryPet[] }
  | { readonly layout: 'notice'; readonly notice: HTMLElement };

export type Grid = { render(body: GridBody): void };

export const mountGrid = (
  slot: HTMLElement,
  { size, load = fetchArt }: { size: CellSize; load?: Loader },
): Grid => {
  const doc = slot.ownerDocument;
  const showcase = createShowcase(doc, { size, load, adopt: createAdopt(doc) });

  return {
    render: (body) => {
      showcase.clear();
      if (body.layout === 'notice') {
        slot.replaceChildren(body.notice);
        return;
      }
      const { pets } = body;
      if (pets.length === 0) {
        slot.replaceChildren();
        return;
      }
      const list = doc.createElement('ul');
      list.className = 'lib-cards';
      const count = doc.createElement('p');
      count.className = 'lib-count';
      const more = doc.createElement('button');
      more.type = 'button';
      more.className = 'lib-more';
      const footer = doc.createElement('div');
      footer.className = 'lib-footer';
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
      slot.replaceChildren(list, footer);
    },
  };
};
