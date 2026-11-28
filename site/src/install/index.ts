import './install.css';
import { HARNESS_IDS, HARNESS_NAMES, type HarnessId, type Site } from '../shared/site';
import { INSTALLS, REPO_URL } from './harnesses';

const PANEL_ID = 'install-panel';
const tabId = (id: HarnessId) => `install-tab-${id}`;

const el = <K extends keyof HTMLElementTagNameMap>(
  tag: K,
  props: Partial<HTMLElementTagNameMap[K]> = {},
  ...children: (Node | string)[]
): HTMLElementTagNameMap[K] => {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children);
  return node;
};

const link = (href: string, text: string) => el('a', { href }, text);

const commandBlock = (command: string): HTMLElement => {
  const copy = el('button', { type: 'button', className: 'install-copy' }, 'Copy');
  copy.addEventListener('click', () => {
    void navigator.clipboard.writeText(command).then(() => {
      copy.textContent = 'Copied';
    });
  });
  return el('div', { className: 'install-command' }, el('pre', {}, el('code', {}, command)), copy);
};

const panelBody = (id: HarnessId): HTMLElement[] => {
  const { homepage, ships, install } = INSTALLS[id];
  const name = HARNESS_NAMES[id];
  const what = ships === 'plugin' ? 'a plugin' : 'an npm package';
  const body: HTMLElement[] = [
    el('p', {}, 'The pets move into ', link(homepage, name), ` as ${what}.`),
  ];
  if (install.status === 'published') {
    body.push(commandBlock(install.command));
  } else {
    body.push(
      el(
        'p',
        { className: 'install-soon' },
        el('strong', {}, 'Coming soon. '),
        `The ${ships === 'plugin' ? 'plugin' : 'package'} isn't published yet. Until then, the source is `,
        link(REPO_URL, 'on GitHub'),
        '.',
      ),
    );
  }
  if (id === 'pi' || id === 'oh-my-pi') {
    body.push(
      el(
        'p',
        { className: 'install-note' },
        'Pi and oh-my-pi share one package, so one install covers both.',
      ),
    );
  }
  return body;
};

export const mountInstall = (slot: HTMLElement, site: Site): void => {
  const tabs = new Map<HarnessId, HTMLButtonElement>();
  const list = el('div', { className: 'install-tabs', role: 'tablist' });
  list.setAttribute('aria-label', 'Coding agent');
  const panel = el('div', {
    className: 'install-panel',
    id: PANEL_ID,
    role: 'tabpanel',
    tabIndex: 0,
  });

  for (const id of HARNESS_IDS) {
    const tab = el(
      'button',
      {
        type: 'button',
        className: 'install-tab',
        id: tabId(id),
        role: 'tab',
      },
      HARNESS_NAMES[id],
    );
    tab.setAttribute('aria-controls', PANEL_ID);
    tab.addEventListener('click', () => site.update({ harness: id }));
    tabs.set(id, tab);
    list.append(tab);
  }

  list.addEventListener('keydown', (event) => {
    const at = HARNESS_IDS.indexOf(site.state().harness);
    const last = HARNESS_IDS.length - 1;
    const next = {
      ArrowRight: at === last ? 0 : at + 1,
      ArrowLeft: at === 0 ? last : at - 1,
      Home: 0,
      End: last,
    }[event.key];
    const id = next === undefined ? undefined : HARNESS_IDS[next];
    if (id === undefined) {
      return;
    }
    event.preventDefault();
    site.update({ harness: id });
    tabs.get(id)?.focus();
  });

  const show = (current: HarnessId) => {
    for (const [id, tab] of tabs) {
      const selected = id === current;
      tab.setAttribute('aria-selected', String(selected));
      tab.tabIndex = selected ? 0 : -1;
    }
    panel.setAttribute('aria-labelledby', tabId(current));
    panel.replaceChildren(...panelBody(current));
  };

  show(site.state().harness);
  site.subscribe((event) => {
    if (event.type === 'state' && event.state.harness !== event.previous.harness) {
      show(event.state.harness);
    }
  });
  slot.replaceChildren(list, panel);
};
