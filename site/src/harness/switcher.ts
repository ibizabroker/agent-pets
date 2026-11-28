import { HARNESS_IDS, HARNESS_NAMES, type HarnessId, type Site } from '../shared/site';
import './switcher.css';

const isHarness = (value: string): value is HarnessId =>
  (HARNESS_IDS as readonly string[]).includes(value);

export const mountHarnessSwitcher = (slot: HTMLElement, site: Site): void => {
  const doc = slot.ownerDocument;
  const group = doc.createElement('div');
  group.className = 'hs';
  group.setAttribute('role', 'radiogroup');
  group.setAttribute('aria-label', 'Harness');
  const inputs = HARNESS_IDS.map((id) => {
    const option = doc.createElement('label');
    option.className = 'hs-option';
    const input = doc.createElement('input');
    input.type = 'radio';
    input.name = 'harness';
    input.value = id;
    input.className = 'hs-input';
    option.append(input, HARNESS_NAMES[id]);
    group.append(option);
    return input;
  });
  const show = (harness: HarnessId) => {
    for (const input of inputs) {
      input.checked = input.value === harness;
    }
  };
  group.addEventListener('change', (event) => {
    const value = (event.target as HTMLInputElement).value;
    if (isHarness(value)) {
      site.update({ harness: value });
    }
  });
  site.subscribe((event) => {
    if (event.type === 'state') {
      show(event.state.harness);
    }
  });
  show(site.state().harness);
  slot.replaceChildren(group);
};
