import { describe, expect, test } from 'bun:test';
import { Window } from 'happy-dom';
import { createSite, HARNESS_IDS, HARNESS_NAMES } from '../shared/site';
import { mountHarnessSwitcher } from './switcher';

const mount = () => {
  const window = new Window();
  const document = window.document as unknown as Document;
  const slot = document.createElement('div');
  const panel = document.createElement('div');
  panel.id = 'terminal-screen';
  document.body.append(slot, panel);
  const site = createSite();
  mountHarnessSwitcher(slot, panel, site);
  const tabs = [...slot.querySelectorAll<HTMLElement>('[role="tab"]')];
  const tab = (name: string) => tabs.find((each) => each.textContent === name)!;
  const selected = () => tabs.filter((each) => each.getAttribute('aria-selected') === 'true');
  const press = (key: string) =>
    document.activeElement?.dispatchEvent(
      new window.KeyboardEvent('keydown', { key, bubbles: true }) as unknown as Event,
    );
  return { document, slot, panel, site, tabs, tab, selected, press };
};

describe('harness tabs', () => {
  test('offer every harness by its real name, in a labelled tab list', () => {
    const { slot, tabs } = mount();
    expect(slot.querySelector('[role="tablist"]')?.getAttribute('aria-label')).toBe('Harness');
    expect(tabs.map((tab) => tab.textContent)).toEqual(HARNESS_IDS.map((id) => HARNESS_NAMES[id]));
  });

  test('start on Claude Code, the only tab in the tab order, labelling the screen', () => {
    const { panel, tabs, selected } = mount();
    expect(selected().map((tab) => tab.textContent)).toEqual(['Claude Code']);
    expect(tabs.map((tab) => tab.tabIndex)).toEqual([0, -1, -1, -1, -1]);
    expect(panel.getAttribute('role')).toBe('tabpanel');
    expect(panel.getAttribute('aria-labelledby')).toBe(selected()[0]!.id);
    expect(selected()[0]!.getAttribute('aria-controls')).toBe('terminal-screen');
  });

  test('clicking a tab updates the site', () => {
    const { site, tab } = mount();
    tab('Kilo').click();
    expect(site.state().harness).toBe('kilo');
  });

  test('arrow keys, Home and End move the selection and focus, wrapping at the ends', () => {
    const { document, site, tab, press, selected } = mount();
    tab('Claude Code').focus();
    press('ArrowLeft');
    expect(site.state().harness).toBe('kilo');
    expect(document.activeElement).toBe(tab('Kilo'));
    press('ArrowRight');
    expect(site.state().harness).toBe('claude-code');
    press('End');
    press('ArrowLeft');
    expect(site.state().harness).toBe('oh-my-pi');
    press('Home');
    expect(selected()).toEqual([tab('Claude Code')]);
    expect(tab('Claude Code').tabIndex).toBe(0);
    expect(tab('oh-my-pi').tabIndex).toBe(-1);
  });

  test('follow harness changes made elsewhere, such as Install', () => {
    const { site, panel, selected } = mount();
    site.update({ harness: 'pi' });
    expect(selected().map((tab) => tab.textContent)).toEqual(['Pi']);
    expect(panel.getAttribute('aria-labelledby')).toBe(selected()[0]!.id);
    site.update({ drawMode: 'blocks' });
    expect(selected().map((tab) => tab.textContent)).toEqual(['Pi']);
  });
});
