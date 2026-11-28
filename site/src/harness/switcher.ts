import { HARNESS_IDS, HARNESS_NAMES, type HarnessId, type Site } from '../shared/site';
import './switcher.css';

const STEPS: Readonly<Record<string, (index: number, count: number) => number>> = {
  ArrowRight: (index, count) => (index + 1) % count,
  ArrowLeft: (index, count) => (index - 1 + count) % count,
  Home: () => 0,
  End: (_, count) => count - 1,
};

const tabId = (harness: HarnessId) => `harness-tab-${harness}`;

const keepInView = (tab: HTMLElement) => {
  const list = tab.parentElement;
  if (list === null) {
    return;
  }
  const start = tab.offsetLeft;
  const end = start + tab.offsetWidth;
  if (start < list.scrollLeft) {
    list.scrollLeft = start;
  } else if (end > list.scrollLeft + list.clientWidth) {
    list.scrollLeft = end - list.clientWidth;
  }
};

export const mountHarnessSwitcher = (slot: HTMLElement, panel: HTMLElement, site: Site): void => {
  const doc = slot.ownerDocument;
  const list = doc.createElement('div');
  list.className = 'hs';
  list.setAttribute('role', 'tablist');
  list.setAttribute('aria-label', 'Harness');
  panel.setAttribute('role', 'tabpanel');
  const tabs = HARNESS_IDS.map((harness) => {
    const tab = doc.createElement('button');
    tab.type = 'button';
    tab.className = 'hs-tab';
    tab.id = tabId(harness);
    tab.setAttribute('role', 'tab');
    tab.setAttribute('aria-controls', panel.id);
    tab.textContent = HARNESS_NAMES[harness];
    tab.addEventListener('click', () => site.update({ harness }));
    list.append(tab);
    return tab;
  });
  const show = (harness: HarnessId) => {
    HARNESS_IDS.forEach((id, index) => {
      const tab = tabs[index]!;
      const selected = id === harness;
      tab.setAttribute('aria-selected', String(selected));
      tab.tabIndex = selected ? 0 : -1;
      if (selected) {
        keepInView(tab);
      }
    });
    panel.setAttribute('aria-labelledby', tabId(harness));
  };
  list.addEventListener('keydown', (event) => {
    const step = STEPS[event.key];
    const from = tabs.indexOf(event.target as HTMLButtonElement);
    if (step === undefined || from === -1) {
      return;
    }
    event.preventDefault();
    const to = step(from, tabs.length);
    site.update({ harness: HARNESS_IDS[to]! });
    tabs[to]!.focus();
  });
  site.subscribe((event) => {
    if (event.type === 'state') {
      show(event.state.harness);
    }
  });
  slot.replaceChildren(list);
  show(site.state().harness);
};
