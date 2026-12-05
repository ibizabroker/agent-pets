import { el, icon } from './dom';

export type SearchBox = {
  readonly focus: () => void;
  readonly set: (value: string) => void;
};

export const mountSearch = (
  container: HTMLElement,
  initial: string,
  onInput: (value: string) => void,
): SearchBox => {
  const wrap = el(container, 'search', 'search');
  const label = el(container, 'label', 'visually-hidden', 'Search pets by name or kind');
  const input = el(container, 'input', 'search-input');
  input.id = 'library-search';
  label.htmlFor = input.id;
  input.type = 'search';
  input.placeholder = 'Search by name or kind';
  input.autocomplete = 'off';
  input.spellcheck = false;
  input.enterKeyHint = 'search';
  input.setAttribute('aria-keyshortcuts', '/');
  const hint = el(container, 'kbd', 'search-hint', '/');
  hint.setAttribute('aria-hidden', 'true');
  const clear = el(container, 'button', 'search-clear');
  clear.type = 'button';
  clear.setAttribute('aria-label', 'Clear the search');
  clear.append(icon(container, '<path d="M6 6l12 12M18 6 6 18" />', 18));

  const sync = () => {
    clear.hidden = input.value === '';
    hint.hidden = input.value !== '';
  };
  const change = (value: string) => {
    input.value = value;
    sync();
    onInput(value);
  };

  input.addEventListener('input', () => change(input.value));
  input.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && input.value !== '') {
      event.preventDefault();
      change('');
    }
  });
  clear.addEventListener('click', () => {
    change('');
    input.focus();
  });
  const glass = icon(
    container,
    '<circle cx="11" cy="11" r="6.5" /><path d="m16 16 4.5 4.5" />',
    22,
  );
  glass.setAttribute('class', 'search-icon');
  wrap.append(label, glass, input, hint, clear);
  container.replaceChildren(wrap);
  input.value = initial;
  sync();

  return {
    focus: () => input.focus(),
    set: (value) => {
      if (input.value !== value) {
        input.value = value;
        sync();
      }
    },
  };
};
