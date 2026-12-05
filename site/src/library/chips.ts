import { kindName } from './catalog';
import type { Kind } from './catalog';
import { el } from './dom';
import type { KindFacet } from './query';

export const VISIBLE_KINDS = 8;

export type ChipsView = {
  readonly facets: readonly KindFacet[];
  readonly selected: ReadonlySet<Kind>;
  readonly expanded: boolean;
  readonly compact: boolean;
};

export const renderChips = (
  container: HTMLElement,
  view: ChipsView,
  onToggle: (kind: Kind) => void,
  onExpand: () => void,
): boolean => {
  const focused = container.ownerDocument.activeElement as HTMLElement | null;
  const refocus = focused !== null && container.contains(focused) ? focused : null;
  const group = el(container, 'div', 'chips');
  group.setAttribute('role', 'group');
  group.setAttribute('aria-label', 'Kind');
  const visible = view.facets.filter(
    (facet, index) =>
      view.compact || view.expanded || index < VISIBLE_KINDS || view.selected.has(facet.kind),
  );
  for (const { kind, count } of visible) {
    const on = view.selected.has(kind);
    const chip = el(container, 'button', 'chip', kindName(kind));
    chip.type = 'button';
    chip.dataset.kind = kind;
    chip.setAttribute('aria-pressed', String(on));
    chip.disabled = count === 0 && !on;
    chip.append(el(container, 'span', 'chip-count', String(count)));
    chip.addEventListener('click', () => onToggle(kind));
    group.append(chip);
  }
  const hidden = view.facets.length - visible.length;
  if (!view.compact && (hidden > 0 || (view.expanded && view.facets.length > VISIBLE_KINDS))) {
    const more = el(
      container,
      'button',
      'chip chip-more',
      view.expanded ? 'Fewer kinds' : `${hidden} more ${hidden === 1 ? 'kind' : 'kinds'}`,
    );
    more.type = 'button';
    more.dataset.more = '';
    more.setAttribute('aria-expanded', String(view.expanded));
    more.addEventListener('click', onExpand);
    group.append(more);
  }
  container.replaceChildren(group);
  if (refocus === null) {
    return true;
  }
  const same =
    refocus.dataset.kind !== undefined
      ? group.querySelector<HTMLButtonElement>(`[data-kind="${refocus.dataset.kind}"]`)
      : null;
  const target =
    same !== null && !same.disabled ? same : group.querySelector<HTMLElement>('[data-more]');
  target?.focus();
  return target !== null;
};

export const revealSelected = (container: HTMLElement): void => {
  const chip = container.querySelector<HTMLElement>('.chip[aria-pressed="true"]');
  const row = chip?.parentElement;
  if (chip === null || chip === undefined || row === null || row === undefined) {
    return;
  }
  const rowBox = row.getBoundingClientRect();
  const chipBox = chip.getBoundingClientRect();
  if (chipBox.left < rowBox.left) {
    row.scrollLeft += chipBox.left - rowBox.left;
  } else if (chipBox.right > rowBox.right) {
    row.scrollLeft += chipBox.right - rowBox.right;
  }
};
