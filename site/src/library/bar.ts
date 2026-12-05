import { el, icon } from './dom';
import type { Sort } from './query';

export type BarView = {
  readonly label: string;
  readonly sort: Sort;
  readonly filtered: boolean;
};

const SORT_LABELS: ReadonlyArray<readonly [Sort, string]> = [
  ['new', 'Newest first'],
  ['name', 'Name A to Z'],
  ['kind', 'Grouped by kind'],
];

export const ANNOUNCE_DELAY_MS = 500;

export type Bar = { readonly render: (view: BarView) => void };

export const mountBar = (
  container: HTMLElement,
  onSort: (sort: Sort) => void,
  onClear: () => void,
): Bar => {
  const bar = el(container, 'div', 'bar');
  const left = el(container, 'div', 'bar-count');
  const count = el(container, 'h2');
  const status = el(container, 'p', 'visually-hidden');
  status.setAttribute('role', 'status');
  let announced: string | null = null;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const clear = el(container, 'button', 'text-button', 'Clear filters');
  clear.type = 'button';
  clear.addEventListener('click', onClear);
  left.append(count, clear);

  const select = el(container, 'select');
  select.id = 'library-sort';
  for (const [value, text] of SORT_LABELS) {
    const option = el(container, 'option', undefined, text);
    option.value = value;
    select.append(option);
  }
  select.addEventListener('change', () => {
    const picked = SORT_LABELS.find(([value]) => value === select.value);
    if (picked !== undefined) {
      onSort(picked[0]);
    }
  });
  const label = el(container, 'label', 'visually-hidden', 'Sort the pets');
  label.htmlFor = select.id;
  const tools = el(container, 'span', 'select');
  tools.append(label, select, icon(container, '<path d="m6 9 6 6 6-6" />', 14));
  bar.append(left, tools, status);
  container.replaceChildren(bar);

  return {
    render: (view) => {
      count.textContent = view.label;
      clearTimeout(timer);
      if (announced === null) {
        announced = view.label;
        status.textContent = view.label;
      } else if (view.label !== announced) {
        timer = setTimeout(() => {
          announced = view.label;
          status.textContent = view.label;
        }, ANNOUNCE_DELAY_MS);
      }
      clear.hidden = !view.filtered;
      select.value = view.sort;
    },
  };
};
