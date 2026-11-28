import { describe, expect, test } from 'bun:test';
import { Window } from 'happy-dom';
import { createSite, HARNESS_IDS, HARNESS_NAMES } from '../shared/site';
import { mountHarnessSwitcher } from './switcher';

const mount = () => {
  const document = new Window().document as unknown as Document;
  const slot = document.createElement('div');
  document.body.append(slot);
  const site = createSite();
  mountHarnessSwitcher(slot, site);
  const radios = [...slot.querySelectorAll<HTMLInputElement>('input[type="radio"]')];
  const checked = () => radios.find((radio) => radio.checked)?.value;
  return { slot, site, radios, checked };
};

describe('harness switcher', () => {
  test('offers every harness by its real name, in a labelled radio group', () => {
    const { slot, radios } = mount();
    const group = slot.querySelector('[role="radiogroup"]');
    expect(group?.getAttribute('aria-label')).toBe('Harness');
    expect(radios.map((radio) => radio.value)).toEqual([...HARNESS_IDS]);
    expect(radios.map((radio) => radio.closest('label')?.textContent)).toEqual(
      HARNESS_IDS.map((id) => HARNESS_NAMES[id]),
    );
  });

  test('starts on Claude Code', () => {
    expect(mount().checked()).toBe('claude-code');
  });

  test('picking a harness updates the site', () => {
    const { site, radios } = mount();
    radios.find((radio) => radio.value === 'kilo')?.click();
    expect(site.state().harness).toBe('kilo');
  });

  test('follows harness changes made elsewhere, such as Install', () => {
    const { site, checked } = mount();
    site.update({ harness: 'pi' });
    expect(checked()).toBe('pi');
    site.update({ drawMode: 'blocks' });
    expect(checked()).toBe('pi');
  });
});
