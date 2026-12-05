import type { ControlRegions } from './controls';
import { el } from './dom';

const GHOST_CARDS = 8;
const GHOST_CHIPS = 7;

const ghostCard = (doc: Document): HTMLLIElement => {
  const figure = (caption: string) => {
    const node = el(doc, 'span', 'pet-figure');
    node.append(el(doc, 'span', 'pet-picture'), el(doc, 'span', 'pet-caption', caption));
    return node;
  };
  const stage = el(doc, 'span', 'pet-stage');
  stage.append(figure('picture'), figure('blocks'));
  const label = el(doc, 'div', 'lib-label');
  label.append(el(doc, 'p', 'lib-name', 'Loaf'), el(doc, 'span', 'lib-pose', 'walking'));
  const caption = el(doc, 'div', 'lib-caption');
  caption.append(el(doc, 'p', 'lib-kind', 'Cat'), el(doc, 'span', 'lib-adopt', 'Adopt'));
  const card = el(doc, 'li', 'lib-card');
  card.append(stage, label, caption);
  return card;
};

const loadingGrid = (doc: Document): HTMLElement => {
  const wrap = el(doc, 'div', 'lib-loading');
  const status = el(doc, 'p', 'visually-hidden', 'Fetching the pets');
  status.setAttribute('role', 'status');
  const list = el(doc, 'ul', 'lib-cards lib-skeleton');
  list.setAttribute('aria-hidden', 'true');
  list.append(...Array.from({ length: GHOST_CARDS }, () => ghostCard(doc)));
  wrap.append(status, list);
  return wrap;
};

const ghost = (doc: Document, className: string): HTMLElement => {
  const node = el(doc, 'div', `lib-ghost ${className}`);
  node.setAttribute('aria-hidden', 'true');
  return node;
};

export const showLoading = (regions: ControlRegions & { readonly grid: HTMLElement }): void => {
  const doc = regions.grid.ownerDocument;
  const chips = ghost(doc, 'lib-ghost-chips');
  chips.append(...Array.from({ length: GHOST_CHIPS }, () => el(doc, 'span')));
  regions.search.replaceChildren(ghost(doc, 'lib-ghost-search'));
  regions.chips.replaceChildren(chips);
  regions.results.replaceChildren(ghost(doc, 'lib-ghost-bar'));
  regions.grid.replaceChildren(loadingGrid(doc));
};
