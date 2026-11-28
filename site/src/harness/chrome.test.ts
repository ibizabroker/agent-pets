import { describe, expect, test } from 'bun:test';
import { Window } from 'happy-dom';
import { HARNESS_IDS, type HarnessId } from '../shared/site';
import { chromeFor } from './chrome';

const screenFor = (harness: HarnessId) => {
  const document = new Window().document as unknown as Document;
  const screen = document.createElement('div');
  document.body.append(screen);
  const chrome = chromeFor(harness);
  const regions = chrome.mount(screen);
  const append = (entry: Parameters<typeof chrome.renderEntry>[0]) => {
    const element = chrome.renderEntry(entry);
    regions.transcript.append(element);
    return element;
  };
  return { screen, chrome, regions, append };
};

const toast = { kind: 'reply', reply: { kind: 'toast', lines: ['Threw a ball.'] } } as const;
const list = {
  kind: 'reply',
  reply: { kind: 'log', lines: ['Your pets (1 of 3):', '🐈 Mochi · cat'] },
} as const;

const follows = (later: Element, earlier: Element) =>
  (earlier.compareDocumentPosition(later) & 4) !== 0;

describe('harness chromes', () => {
  test.each([...HARNESS_IDS])('%s lays out a transcript, a prompt and a strip', (harness) => {
    const { screen, regions } = screenFor(harness);
    for (const element of [regions.transcript, regions.prompt, regions.strip]) {
      expect(screen.contains(element)).toBe(true);
    }
    expect(new Set([regions.transcript, regions.prompt, regions.strip]).size).toBe(3);
    expect(follows(regions.strip, regions.prompt)).toBe(true);
  });

  test('mounting again replaces the previous layout', () => {
    const { screen, chrome } = screenFor('pi');
    chrome.mount(screen);
    expect(screen.children.length).toBe(1);
  });

  test('Claude Code puts the strip below the prompt and its hint line', () => {
    const { screen, regions } = screenFor('claude-code');
    const hint = [...screen.querySelectorAll('.hc-line')].find((line) =>
      line.textContent?.includes('? for shortcuts'),
    );
    expect(hint && follows(hint, regions.prompt) && follows(regions.strip, hint)).toBe(true);
    expect(screen.firstElementChild?.lastElementChild).toBe(regions.strip);
  });

  test.each(['claude-code', 'pi', 'oh-my-pi'] as const)(
    '%s prints its header into the scrollback',
    (harness) => {
      expect(screenFor(harness).regions.transcript.childElementCount).toBeGreaterThan(0);
    },
  );

  test.each(['opencode', 'kilo'] as const)(
    '%s keeps its home screen off the scrollback',
    (harness) => {
      expect(screenFor(harness).regions.transcript.childElementCount).toBe(0);
    },
  );

  test('Pi puts the strip under its footer', () => {
    const { screen, regions } = screenFor('pi');
    const footer = [...screen.querySelectorAll('.hc-line')].find((line) =>
      line.textContent?.includes('(auto)'),
    );
    expect(footer?.nextElementSibling).toBe(regions.strip);
  });

  test('Claude Code shows toasts in the corner and logs under the command', () => {
    const { append } = screenFor('claude-code');
    expect(append({ kind: 'command', text: '/pet ball' }).textContent).toContain('/pet ball');
    expect(append(toast).getAttribute('role')).toBe('status');
    append({ kind: 'command', text: '/pet list' });
    const log = append(list);
    expect(log.textContent).toBe('⎿Your pets (1 of 3):\n🐈 Mochi · cat');
  });

  test('OpenCode hides slash commands and opens logs in a dialog that closes', () => {
    const { append } = screenFor('opencode');
    expect(append({ kind: 'command', text: '/pet list' }).hidden).toBe(true);
    const dialog = append(list);
    expect(dialog.getAttribute('role')).toBe('dialog');
    dialog.querySelector<HTMLButtonElement>('.hc-dialog-ok')?.click();
    expect(dialog.isConnected).toBe(false);
  });

  test('a new reply replaces an open dialog', () => {
    const { append } = screenFor('kilo');
    const first = append(list);
    append(toast);
    expect(first.isConnected).toBe(false);
  });

  test('replaying past replies after a harness switch reopens no toast or dialog', () => {
    const { chrome, regions } = screenFor('kilo');
    for (const entry of [{ kind: 'command', text: '/pet list' } as const, list, toast]) {
      regions.transcript.append(chrome.renderEntry(entry, 'replay'));
    }
    expect(regions.transcript.querySelector('[role="dialog"], [role="status"]')).toBeNull();
  });

  test('Pi writes replies into the transcript', () => {
    const { regions, append } = screenFor('pi');
    append({ kind: 'command', text: '/pet ball' });
    append(toast);
    expect(regions.transcript.lastElementChild?.textContent).toBe('Threw a ball.');
  });

  test('a reply to typed chat reads as the agent answering', async () => {
    const { screen, append } = screenFor('opencode');
    append({ kind: 'command', text: 'hello there' });
    const answer = append(toast);
    expect(answer.classList.contains('hc-assistant')).toBe(true);
    await Promise.resolve();
    expect(screen.firstElementChild?.hasAttribute('data-session')).toBe(true);
  });
});
