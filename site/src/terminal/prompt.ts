import { completionsFor, usageFor, type Completion } from './complete';

type PromptOptions = {
  readonly choices: (verb: string) => readonly string[];
  readonly submit: (text: string) => Promise<void>;
  readonly bounds: HTMLElement;
  readonly warm: () => void;
};

const MENU_ID = 'pet-completions';

const el = <K extends keyof HTMLElementTagNameMap>(tag: K, className: string) => {
  const element = document.createElement(tag);
  element.className = className;
  return element;
};

export const createPrompt = ({ choices, submit, bounds, warm }: PromptOptions) => {
  const form = el('form', 'prompt');
  const row = el('div', 'prompt-row');
  const input = el('input', 'prompt-input');
  Object.assign(input, {
    type: 'text',
    autocomplete: 'off',
    autocapitalize: 'off',
    spellcheck: false,
    enterKeyHint: 'send',
  });
  input.setAttribute('aria-label', 'Pet command');
  input.setAttribute('role', 'combobox');
  input.setAttribute('aria-controls', MENU_ID);
  input.setAttribute('aria-autocomplete', 'list');
  const run = el('button', 'prompt-run');
  run.type = 'submit';
  run.textContent = 'Run';
  row.append(input, run);
  const menu = el('ul', 'prompt-menu');
  menu.id = MENU_ID;
  menu.setAttribute('role', 'listbox');
  menu.setAttribute('aria-label', 'Completions');
  const hint = el('div', 'prompt-hint');
  form.append(row, menu, hint);

  let options: readonly Completion[] = [];
  let selected = -1;
  const history: string[] = [];
  let back = 0;

  const place = (popup: HTMLElement) => {
    const anchor = popup.offsetParent?.getBoundingClientRect();
    if (popup.hidden || anchor === undefined) {
      return;
    }
    const frame = bounds.getBoundingClientRect();
    const above = anchor.top - frame.top;
    const below = frame.bottom - anchor.bottom;
    const up = above >= popup.scrollHeight || above >= below;
    popup.dataset.side = up ? 'up' : 'down';
    popup.style.maxHeight = `${Math.max(0, Math.floor(up ? above : below))}px`;
  };

  const render = () => {
    options = completionsFor(input.value, choices);
    selected = Math.min(selected, options.length - 1);
    menu.replaceChildren(
      ...options.map((option, index) => {
        const item = el('li', 'prompt-option');
        item.id = `${MENU_ID}-${index}`;
        item.setAttribute('role', 'option');
        item.setAttribute('aria-selected', String(index === selected));
        const label = el('span', 'prompt-option-label');
        label.textContent = option.label;
        const about = el('span', 'prompt-option-about');
        about.textContent = option.about;
        item.append(label, about);
        item.addEventListener('mousedown', (event) => event.preventDefault());
        item.addEventListener('click', () => accept(option));
        return item;
      }),
    );
    menu.hidden = options.length === 0;
    input.setAttribute('aria-expanded', String(options.length > 0));
    if (selected >= 0) {
      input.setAttribute('aria-activedescendant', `${MENU_ID}-${selected}`);
    } else {
      input.removeAttribute('aria-activedescendant');
    }
    const usage = usageFor(input.value);
    hint.textContent = usage ?? '';
    hint.hidden = usage === undefined || options.length > 0;
    place(menu);
    place(hint);
    menu.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: 'nearest' });
  };

  const fill = (text: string) => {
    input.value = text;
    selected = -1;
    render();
    input.setSelectionRange(text.length, text.length);
  };

  const accept = (option: Completion) => {
    fill(option.value);
    input.focus();
  };

  const recall = (step: number) => {
    back = Math.max(0, Math.min(history.length, back + step));
    fill(back === 0 ? '' : (history[history.length - back] ?? ''));
  };

  input.addEventListener('input', () => {
    selected = -1;
    if (/^\/pet a/i.test(input.value)) {
      warm();
    }
    render();
  });
  const close = () => {
    options = [];
    selected = -1;
    menu.hidden = true;
    input.setAttribute('aria-expanded', 'false');
    input.removeAttribute('aria-activedescendant');
  };

  input.addEventListener('blur', close);
  input.addEventListener('focus', () => {
    warm();
    render();
  });
  input.addEventListener('keydown', (event) => {
    const open = options.length > 0;
    const key = event.key;
    if (key === 'Tab' && open) {
      event.preventDefault();
      accept(options[Math.max(0, selected)]!);
    } else if ((key === 'ArrowDown' || key === 'ArrowUp') && open) {
      event.preventDefault();
      const step = key === 'ArrowDown' ? 1 : -1;
      selected = (selected + step + options.length) % options.length;
      render();
    } else if (key === 'ArrowUp' || key === 'ArrowDown') {
      event.preventDefault();
      recall(key === 'ArrowUp' ? 1 : -1);
    } else if (key === 'Enter' && open && selected >= 0) {
      event.preventDefault();
      accept(options[selected]!);
    } else if (key === 'Escape' && open) {
      close();
    }
  });
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    const text = input.value;
    if (text.trim() !== '') {
      history.push(text.trim());
    }
    back = 0;
    fill('');
    void submit(text);
  });
  render();

  return {
    element: form,
    refresh: () => {
      if (document.activeElement === input) {
        render();
      }
    },
    placeholder: (text: string) => {
      input.placeholder = text;
    },
    type: (text: string) => {
      fill(text);
      input.focus({ preventScroll: true });
    },
  };
};
