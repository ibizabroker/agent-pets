import { DRAW_MODES, type DrawMode, type Site } from '../shared/site';

const MODE_LABELS: Readonly<Record<DrawMode, string>> = { pictures: 'Pictures', blocks: 'Blocks' };

export const CHIPS: readonly { readonly verb: string; readonly command: string }[] = [
  { verb: 'add', command: '/pet add ' },
  { verb: 'ball', command: '/pet ball' },
  { verb: 'adopt', command: '/pet adopt ' },
  { verb: 'unadopt', command: '/pet unadopt ' },
  { verb: 'rename', command: '/pet rename ' },
  { verb: 'remove', command: '/pet remove ' },
  { verb: 'list', command: '/pet list' },
  { verb: 'hide', command: '/pet hide' },
  { verb: 'show', command: '/pet show' },
  { verb: 'help', command: '/pet help' },
];

const button = (className: string, text: string, onClick: () => void) => {
  const element = document.createElement('button');
  element.type = 'button';
  element.className = className;
  element.textContent = text;
  element.addEventListener('click', onClick);
  return element;
};

export const mountDrawModeToggle = (slot: HTMLElement, site: Site): void => {
  const group = document.createElement('div');
  group.className = 'mode-toggle';
  group.setAttribute('role', 'group');
  group.setAttribute('aria-label', 'How pets are drawn');
  const buttons = DRAW_MODES.map((mode) =>
    button('mode-option', MODE_LABELS[mode], () => site.update({ drawMode: mode })),
  );
  const show = () =>
    DRAW_MODES.forEach((mode, index) =>
      buttons[index]?.setAttribute('aria-pressed', String(site.state().drawMode === mode)),
    );
  group.append(...buttons);
  slot.replaceChildren(group);
  show();
  site.subscribe((event) => event.type === 'state' && show());
};

export const mountChips = (slot: HTMLElement, site: Site): void => {
  slot.setAttribute('role', 'group');
  slot.setAttribute('aria-label', 'Pet commands');
  slot.replaceChildren(
    ...CHIPS.map(({ verb, command }) => {
      const chip = button('chip', verb, () => site.typeCommand(command));
      chip.setAttribute('aria-label', `Type ${command.trim()}`);
      return chip;
    }),
  );
};
